-- Fase 3: ventas.
--
-- Ideas:
--   * Toda venta lleva cliente. Si es nuevo, se crea en la misma operación.
--   * Una venta descuenta inventario y, si es fiada, anota la deuda: todo o nada.
--   * El "id" lo genera el celular: reintentar la misma venta no la duplica.
--   * Una venta sin internet puede llegar horas después. No se rechaza por un
--     precio que cambió: ya se vendió. Se guarda también el precio de lista.

-- ============================================================
-- Tablas
-- ============================================================
create table public.sales (
  id           uuid primary key,
  business_id  uuid not null references public.businesses (id),
  store_id     uuid not null references public.stores (id),
  customer_id  uuid not null,
  method       text not null check (method in ('cash', 'transfer', 'credit')),
  discount     numeric(14, 2) not null default 0 check (discount >= 0),
  total        numeric(14, 2) not null check (total >= 0),   -- ya con la rebaja
  created_by   uuid not null references auth.users (id),
  sold_at      timestamptz not null,                         -- cuándo se vendió
  created_at   timestamptz not null default now(),           -- cuándo llegó a la base
  voided_by    uuid references auth.users (id),
  voided_at    timestamptz,
  unique (id, business_id),
  foreign key (customer_id, business_id) references public.customers (id, business_id),
  check (method <> 'credit' or total > 0)
);
create index sales_business_id_idx on public.sales (business_id, sold_at desc);
create index sales_customer_id_idx on public.sales (customer_id);
create index sales_created_by_idx on public.sales (created_by);

create table public.sale_items (
  id            uuid primary key default gen_random_uuid(),
  business_id   uuid not null,
  sale_id       uuid not null,
  product_id    uuid not null,
  -- Copia de la presentación: puede cambiar o desaparecer después
  presentation  text not null check (char_length(btrim(presentation)) between 1 and 30),
  units         integer not null check (units between 1 and 10000),
  quantity      integer not null check (quantity between 1 and 10000),
  price         numeric(14, 2) not null check (price > 0),
  list_price    numeric(14, 2),    -- el del producto al llegar la venta; nulo si ya no se vende así
  foreign key (sale_id, business_id) references public.sales (id, business_id),
  foreign key (product_id, business_id) references public.products (id, business_id)
);
create index sale_items_sale_id_idx on public.sale_items (sale_id);
create index sale_items_product_id_idx on public.sale_items (product_id);

-- Lo que costó cada línea al venderla. Solo para quien tenga 'costs.view'.
-- Sin fila = todavía no se conocía el costo.
create table public.sale_costs (
  sale_item_id  uuid primary key references public.sale_items (id),
  business_id   uuid not null references public.businesses (id),
  total         numeric(14, 2) not null check (total >= 0)
);
create index sale_costs_business_id_idx on public.sale_costs (business_id);

-- Enlace de los libros existentes con la venta
alter table public.stock_movements
  add column sale_id uuid,
  add foreign key (sale_id, business_id) references public.sales (id, business_id),
  drop constraint stock_movements_type_check,
  add constraint stock_movements_type_check
    check (type in ('purchase', 'sale', 'count', 'waste', 'own_use', 'void')),
  drop constraint stock_movements_check,
  -- En cero: un conteo sin diferencia, o algo que un conteo ya tenía en cuenta
  add constraint stock_movements_cero check (qty <> 0 or type in ('count', 'void', 'sale')),
  add constraint stock_movements_venta check (type <> 'sale' or (sale_id is not null and qty <= 0));
create index stock_movements_sale_id_idx on public.stock_movements (sale_id);

alter table public.customer_movements
  add column sale_id uuid,
  add foreign key (sale_id, business_id) references public.sales (id, business_id);
create index customer_movements_sale_id_idx on public.customer_movements (sale_id);

-- ============================================================
-- Permisos de tabla y reglas RLS
-- ============================================================
alter table public.sales      enable row level security;
alter table public.sale_items enable row level security;
alter table public.sale_costs enable row level security;

revoke all on public.sales, public.sale_items, public.sale_costs from public, anon, authenticated;
grant select on public.sales, public.sale_items, public.sale_costs to authenticated;

-- Cada quien ve sus ventas; todas, quien puede anular o ver reportes
create policy "Ver ventas" on public.sales
  for select to authenticated
  using (business_id in (select private.negocios_con(array['sales.void', 'reports.view']))
    or (created_by = (select auth.uid()) and private.es_miembro(business_id)));
-- La subconsulta respeta la regla de arriba
create policy "Ver lineas de venta" on public.sale_items
  for select to authenticated using (exists (select 1 from public.sales s where s.id = sale_id));
create policy "Ver costos de venta" on public.sale_costs
  for select to authenticated
  using (business_id in (select private.negocios_con(array['costs.view'])));

-- Para vender hay que poder buscar al cliente, y para revisar ventas, saber quién compró.
-- Lo que debe sigue pidiendo 'sales.credit'.
drop policy "Ver clientes" on public.customers;
create policy "Ver clientes" on public.customers
  for select to authenticated
  using (business_id in (select private.negocios_con(array['sales.create', 'sales.credit', 'sales.void', 'reports.view'])));

-- ============================================================
-- Operaciones que la app puede pedir
-- ============================================================

-- p_items: [{product_id, presentation, units, quantity, price}]
-- p_paid / p_paid_method: abono en el momento, solo si es fiado.
-- p_seconds_ago: hace cuánto se vendió. Se manda la espera y no la hora, para
-- que un celular con el reloj mal puesto no dañe las cuentas.
create function public.register_sale(
  p_id uuid, p_business_id uuid, p_customer_id uuid, p_customer_name text, p_method text, p_items jsonb,
  p_discount numeric default 0, p_paid numeric default 0, p_paid_method text default null,
  p_seconds_ago integer default 0
) returns void language plpgsql security definer set search_path = '' as $$
declare
  v_item record;
  v_item_id uuid;
  v_customer_business uuid;
  v_store uuid := private.tienda_principal(p_business_id);
  v_sold_at timestamptz := now() - make_interval(secs => greatest(coalesce(p_seconds_ago, 0), 0));
  v_discount numeric := coalesce(p_discount, 0);
  v_paid numeric := coalesce(p_paid, 0);
  v_total numeric;
begin
  if not private.tiene_permiso(p_business_id, 'sales.create') then raise exception 'sin_permiso'; end if;
  -- Reintento de una venta que sí había llegado
  if exists (select 1 from public.sales
             where id = p_id and business_id = p_business_id and created_by = auth.uid()) then return; end if;

  if p_method is null or p_method not in ('cash', 'transfer', 'credit') then raise exception 'datos_invalidos'; end if;
  if p_method = 'credit' and not private.tiene_permiso(p_business_id, 'sales.credit') then raise exception 'sin_permiso'; end if;
  if v_discount <> 0 and not private.es_dueno(p_business_id) then raise exception 'solo_dueno'; end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0
     or exists (select 1 from jsonb_to_recordset(p_items) as x (product_id uuid, units integer, quantity integer, price numeric)
                where x.product_id is null or coalesce(x.units, 0) < 1 or coalesce(x.quantity, 0) < 1 or coalesce(x.price, 0) <= 0) then
    raise exception 'datos_invalidos';
  end if;
  select sum(x.quantity * x.price) - v_discount into v_total
    from jsonb_to_recordset(p_items) as x (quantity integer, price numeric);
  if v_discount < 0 or v_total < 0 or (p_method = 'credit' and v_total = 0) then raise exception 'datos_invalidos'; end if;
  if v_paid <> 0 and (p_method <> 'credit' or v_paid < 0 or v_paid >= v_total
                      or p_paid_method is null or p_paid_method not in ('cash', 'transfer')) then
    raise exception 'datos_invalidos';
  end if;

  -- Cliente: el que ya existe, o uno nuevo con ese nombre
  if nullif(btrim(p_customer_name), '') is not null then
    insert into public.customers (id, business_id, name, created_by)
      values (p_customer_id, p_business_id, btrim(p_customer_name), auth.uid())
      on conflict (id) do nothing;
  end if;
  select business_id into v_customer_business from public.customers where id = p_customer_id for update;
  if not found then raise exception 'falta_cliente'; end if;
  if v_customer_business <> p_business_id then raise exception 'sin_permiso'; end if;

  insert into public.sales (id, business_id, store_id, customer_id, method, discount, total, created_by, sold_at)
    values (p_id, p_business_id, v_store, p_customer_id, p_method, v_discount, v_total, auth.uid(), v_sold_at)
    on conflict (id) do nothing;
  if not found then
    -- El mismo envío llegó dos veces a la vez, o el id es de otra venta
    if exists (select 1 from public.sales
               where id = p_id and business_id = p_business_id and created_by = auth.uid()) then return; end if;
    raise exception 'sin_permiso';
  end if;

  -- En orden de producto: dos ventas a la vez no se bloquean entre sí
  for v_item in
    select x.* from jsonb_to_recordset(p_items)
      as x (product_id uuid, presentation text, units integer, quantity integer, price numeric)
      order by x.product_id, x.units
  loop
    if (private.abrir_producto(v_item.product_id, 'sales.create')).business_id <> p_business_id then
      raise exception 'sin_permiso';
    end if;
    insert into public.sale_items (business_id, sale_id, product_id, presentation, units, quantity, price, list_price)
      values (p_business_id, p_id, v_item.product_id, btrim(v_item.presentation), v_item.units, v_item.quantity, v_item.price,
              (select price from public.presentations
               where product_id = v_item.product_id and units = v_item.units and for_sale))
      returning id into v_item_id;
    insert into public.sale_costs (sale_item_id, business_id, total)
      select v_item_id, p_business_id, average * v_item.units * v_item.quantity
      from public.product_costs where product_id = v_item.product_id;
    -- Si contaron después de vender y antes de que llegara, el conteo ya la incluye
    insert into public.stock_movements (business_id, store_id, product_id, type, qty, sale_id, created_by)
      values (p_business_id, v_store, v_item.product_id, 'sale',
              case when exists (select 1 from public.stock_movements
                                where product_id = v_item.product_id and type = 'count' and created_at > v_sold_at)
                then 0 else -v_item.units * v_item.quantity end,
              p_id, auth.uid());
  end loop;

  if p_method = 'credit' then
    insert into public.customer_movements (id, business_id, customer_id, type, amount, sale_id, created_by)
      values (gen_random_uuid(), p_business_id, p_customer_id, 'debt', v_total, p_id, auth.uid());
    if v_paid > 0 then
      insert into public.customer_movements (id, business_id, customer_id, type, amount, method, sale_id, created_by)
        values (gen_random_uuid(), p_business_id, p_customer_id, 'payment', -v_paid, p_paid_method, p_id, auth.uid());
    end if;
  end if;
end;
$$;

-- Anula una venta: devuelve las latas y quita la deuda con movimientos contrarios.
-- Como en las compras, un conteo posterior manda: esas latas ya se contaron.
create function public.void_sale(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_sale public.sales;
  v_mov record;
begin
  select * into v_sale from public.sales where id = p_id;
  if not found or not private.tiene_permiso(v_sale.business_id, 'sales.void') then raise exception 'sin_permiso'; end if;
  -- Mismo orden de bloqueo que al vender: cliente, venta, productos
  perform 1 from public.customers where id = v_sale.customer_id for update;
  select * into v_sale from public.sales where id = p_id for update;
  if v_sale.voided_at is not null then return; end if;

  -- El fiado y el abono que se recibió en la misma venta
  insert into public.customer_movements (id, business_id, customer_id, type, amount, void_of, sale_id, created_by)
    select gen_random_uuid(), m.business_id, m.customer_id, 'void', -m.amount, m.id, p_id, auth.uid()
    from public.customer_movements m
    where m.sale_id = p_id and m.type <> 'void'
      and not exists (select 1 from public.customer_movements v where v.void_of = m.id)
    order by m.seq;
  if (select sum(amount) from public.customer_movements where customer_id = v_sale.customer_id) < 0 then
    raise exception 'fiado_con_abonos';
  end if;

  update public.sales set voided_at = now(), voided_by = auth.uid() where id = p_id;
  for v_mov in
    select product_id, sum(qty)::integer as qty, max(seq) as seq from public.stock_movements
    where sale_id = p_id and type = 'sale' group by product_id order by product_id
  loop
    perform private.abrir_producto(v_mov.product_id, 'sales.void');
    insert into public.stock_movements (business_id, store_id, product_id, type, qty, sale_id, created_by)
      values (v_sale.business_id, v_sale.store_id, v_mov.product_id, 'void',
              case when exists (select 1 from public.stock_movements
                                where product_id = v_mov.product_id and type = 'count' and seq > v_mov.seq)
                then 0 else -v_mov.qty end,
              p_id, auth.uid());
  end loop;
end;
$$;

-- Igual que antes, pero un fiado que viene de una venta se anula anulando la venta
create or replace function public.void_customer_movement(p_id uuid, p_movement_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_mov public.customer_movements;
  v_balance numeric;
begin
  select * into v_mov from public.customer_movements where id = p_movement_id;
  if not found or not private.tiene_permiso(v_mov.business_id, 'sales.credit')
     or not private.tiene_permiso(v_mov.business_id, 'sales.void') then
    raise exception 'sin_permiso';
  end if;
  perform 1 from public.customers where id = v_mov.customer_id for update;
  if exists (select 1 from public.customer_movements where void_of = p_movement_id) then return; end if;
  if v_mov.type = 'void' then raise exception 'datos_invalidos'; end if;
  if v_mov.type = 'debt' and v_mov.sale_id is not null then raise exception 'fiado_de_venta'; end if;

  select sum(amount) into v_balance from public.customer_movements where customer_id = v_mov.customer_id;
  -- Anular un fiado ya abonado dejaría al cliente con saldo a favor
  if v_balance - v_mov.amount < 0 then raise exception 'fiado_con_abonos'; end if;
  insert into public.customer_movements (id, business_id, customer_id, type, amount, void_of, created_by)
    values (p_id, v_mov.business_id, v_mov.customer_id, 'void', -v_mov.amount, p_movement_id, auth.uid());
end;
$$;

revoke all on function
  public.register_sale(uuid, uuid, uuid, text, text, jsonb, numeric, numeric, text, integer),
  public.void_sale(uuid)
  from public, anon;
grant execute on function
  public.register_sale(uuid, uuid, uuid, text, text, jsonb, numeric, numeric, text, integer),
  public.void_sale(uuid)
  to authenticated;
