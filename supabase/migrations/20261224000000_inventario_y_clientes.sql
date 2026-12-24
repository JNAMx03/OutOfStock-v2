-- Fase 2: productos con presentaciones, movimientos de inventario, compras,
-- clientes con fiados y abonos, y segundo dueño.
--
-- Ideas:
--   * Todo se cuenta en unidades (latas). Paca y sixpack son presentaciones.
--   * Las existencias son la SUMA de los movimientos: nadie edita un número.
--   * Movimientos, compras y fiados solo se escriben con las funciones del final.
--   * El "id" lo genera el celular: reintentar la misma operación no la duplica.
--   * Los costos van en tablas aparte, porque RLS protege filas y no columnas.

-- Negocios donde el usuario tiene ALGUNO de estos permisos. Se usa como
-- "business_id in (select ...)": Postgres la calcula una vez, no una por fila.
create function private.negocios_con(p_permisos text[])
returns setof uuid language sql stable security definer set search_path = '' as $$
  select m.business_id from public.members m
  where m.user_id = auth.uid() and m.active
    and (m.role = 'owner' or m.permissions && p_permisos);
$$;

-- ============================================================
-- Tablas
-- ============================================================
create table public.products (
  id           uuid primary key default gen_random_uuid(),
  business_id  uuid not null references public.businesses (id),
  name         text not null check (char_length(btrim(name)) between 1 and 60),
  -- Avisar cuando queden estas unidades o menos (0 = sin aviso)
  min_units    integer not null default 0 check (min_units between 0 and 1000000),
  active       boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  -- Para que las otras tablas no puedan mezclar negocios
  unique (id, business_id)
);
create unique index products_nombre_unico on public.products (business_id, lower(btrim(name)));

create table public.presentations (
  id            uuid primary key default gen_random_uuid(),
  business_id   uuid not null,
  product_id    uuid not null,
  name          text not null check (char_length(btrim(name)) between 1 and 30),
  units         integer not null check (units between 1 and 10000),
  price         numeric(14, 2) check (price >= 0),
  for_sale      boolean not null default false,
  for_purchase  boolean not null default false,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  foreign key (product_id, business_id) references public.products (id, business_id),
  unique (product_id, units),
  constraint precio_si_se_vende check (not for_sale or coalesce(price, 0) > 0)
);
create index presentations_business_id_idx on public.presentations (business_id);

create table public.purchases (
  id           uuid primary key,
  business_id  uuid not null references public.businesses (id),
  supplier     text check (char_length(supplier) <= 80),
  created_by   uuid not null references auth.users (id),
  created_at   timestamptz not null default now(),
  voided_by    uuid references auth.users (id),
  voided_at    timestamptz,
  unique (id, business_id)
);
create index purchases_business_id_idx on public.purchases (business_id, created_at desc);

create table public.stock_movements (
  id           uuid primary key default gen_random_uuid(),
  -- Orden real de llegada, aunque dos movimientos tengan la misma hora
  seq          bigint generated always as identity,
  business_id  uuid not null,
  store_id     uuid not null references public.stores (id),
  product_id   uuid not null,
  type         text not null check (type in ('purchase', 'count', 'waste', 'own_use', 'void')),
  qty          integer not null check (abs(qty) <= 1000000),
  counted      integer check (counted >= 0),      -- lo que se contó (solo 'count')
  purchase_id  uuid,
  note         text check (char_length(note) <= 200),
  created_by   uuid not null references auth.users (id),
  created_at   timestamptz not null default now(),
  foreign key (product_id, business_id) references public.products (id, business_id),
  foreign key (purchase_id, business_id) references public.purchases (id, business_id),
  -- En cero: un conteo sin diferencia, o anular una compra que un conteo ya corrigió
  check (qty <> 0 or type in ('count', 'void')),
  check ((type = 'count') = (counted is not null))
);
create index stock_movements_producto_idx on public.stock_movements (product_id, seq);
create index stock_movements_business_id_idx on public.stock_movements (business_id);
create index stock_movements_purchase_id_idx on public.stock_movements (purchase_id);

-- Costos: solo para quien tenga 'costs.view'
create table public.purchase_costs (
  movement_id  uuid primary key references public.stock_movements (id),
  business_id  uuid not null references public.businesses (id),
  total        numeric(14, 2) not null check (total >= 0)
);
create index purchase_costs_business_id_idx on public.purchase_costs (business_id);

create table public.product_costs (
  product_id   uuid primary key references public.products (id),
  business_id  uuid not null references public.businesses (id),
  average      numeric(14, 4) not null check (average >= 0),  -- por unidad
  updated_at   timestamptz not null default now()
);
create index product_costs_business_id_idx on public.product_costs (business_id);

create table public.customers (
  id           uuid primary key default gen_random_uuid(),
  business_id  uuid not null references public.businesses (id),
  name         text not null check (char_length(btrim(name)) between 1 and 80),
  phone        text check (char_length(phone) <= 30),
  note         text check (char_length(note) <= 200),
  active       boolean not null default true,
  created_by   uuid not null default auth.uid() references auth.users (id),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (id, business_id)
);
create index customers_business_id_idx on public.customers (business_id);

-- Cuaderno de fiados. Lo que debe un cliente es la suma de "amount".
create table public.customer_movements (
  id           uuid primary key,
  seq          bigint generated always as identity,
  business_id  uuid not null,
  customer_id  uuid not null,
  type         text not null check (type in ('debt', 'payment', 'void')),
  amount       numeric(14, 2) not null check (amount <> 0),  -- + debe más, - debe menos
  method       text check (method in ('cash', 'transfer')),
  note         text check (char_length(note) <= 200),
  void_of      uuid unique references public.customer_movements (id),
  created_by   uuid not null references auth.users (id),
  created_at   timestamptz not null default now(),
  foreign key (customer_id, business_id) references public.customers (id, business_id),
  check (type <> 'debt' or amount > 0),
  check (type <> 'payment' or amount < 0),
  check ((type = 'payment') = (method is not null)),
  check ((type = 'void') = (void_of is not null))
);
create index customer_movements_cliente_idx on public.customer_movements (customer_id, seq);
create index customer_movements_business_id_idx on public.customer_movements (business_id);

create trigger products_updated_at before update on public.products
  for each row execute function private.tocar_updated_at();
create trigger presentations_updated_at before update on public.presentations
  for each row execute function private.tocar_updated_at();
create trigger customers_updated_at before update on public.customers
  for each row execute function private.tocar_updated_at();

-- ============================================================
-- Vistas. "security_invoker": respetan las reglas de quien consulta.
-- ============================================================
create view public.product_stock with (security_invoker = true) as
  select business_id, product_id, sum(qty)::integer as units,
         max(created_at) filter (where type = 'count') as last_count_at
  from public.stock_movements
  group by business_id, product_id;

create view public.customer_balances with (security_invoker = true) as
  select m.business_id, m.customer_id, sum(m.amount) as balance,
         -- Un abono anulado no cuenta como abono
         max(m.created_at) filter (where m.type = 'payment' and v.id is null) as last_payment_at,
         max(m.created_at) as last_movement_at
  from public.customer_movements m
  left join public.customer_movements v on v.void_of = m.id
  group by m.business_id, m.customer_id;

-- ============================================================
-- Permisos de tabla y reglas RLS
-- ============================================================
alter table public.products           enable row level security;
alter table public.presentations      enable row level security;
alter table public.purchases          enable row level security;
alter table public.stock_movements    enable row level security;
alter table public.purchase_costs     enable row level security;
alter table public.product_costs      enable row level security;
alter table public.customers          enable row level security;
alter table public.customer_movements enable row level security;

revoke all on public.products, public.presentations, public.purchases, public.stock_movements,
  public.purchase_costs, public.product_costs, public.customers, public.customer_movements,
  public.product_stock, public.customer_balances
  from public, anon, authenticated;
grant select on public.products, public.presentations, public.purchases, public.stock_movements,
  public.purchase_costs, public.product_costs, public.customers, public.customer_movements,
  public.product_stock, public.customer_balances
  to authenticated;
grant insert (id, business_id, name, phone, note) on public.customers to authenticated;
grant update (name, phone, note, active) on public.customers to authenticated;

create policy "Miembros ven los productos" on public.products
  for select to authenticated using (private.es_miembro(business_id));
create policy "Miembros ven las presentaciones" on public.presentations
  for select to authenticated using (private.es_miembro(business_id));

create policy "Ver movimientos de inventario" on public.stock_movements
  for select to authenticated
  using (business_id in (select private.negocios_con(array['stock.view', 'stock.adjust', 'purchases.create'])));
create policy "Ver compras" on public.purchases
  for select to authenticated
  using (business_id in (select private.negocios_con(array['stock.view', 'stock.adjust', 'purchases.create'])));

create policy "Ver costos de compra" on public.purchase_costs
  for select to authenticated
  using (business_id in (select private.negocios_con(array['costs.view'])));
create policy "Ver costo promedio" on public.product_costs
  for select to authenticated
  using (business_id in (select private.negocios_con(array['costs.view'])));

create policy "Ver clientes" on public.customers
  for select to authenticated
  using (business_id in (select private.negocios_con(array['sales.credit'])));
create policy "Crear clientes" on public.customers
  for insert to authenticated
  with check (private.tiene_permiso(business_id, 'sales.credit') and created_by = (select auth.uid()));
create policy "Editar clientes" on public.customers
  for update to authenticated
  using (private.tiene_permiso(business_id, 'sales.credit'))
  with check (private.tiene_permiso(business_id, 'sales.credit'));
create policy "Ver fiados y abonos" on public.customer_movements
  for select to authenticated
  using (business_id in (select private.negocios_con(array['sales.credit'])));

-- ============================================================
-- Apoyo interno (la app no puede llamarlas)
-- ============================================================

-- Bloquea el producto mientras se escribe, para que dos celulares no calculen
-- a la vez con el mismo dato, y comprueba el permiso.
create function private.abrir_producto(p_product_id uuid, p_permiso text)
returns public.products language plpgsql security definer set search_path = '' as $$
declare
  v_product public.products;
begin
  select * into v_product from public.products where id = p_product_id for update;
  if not found or not private.tiene_permiso(v_product.business_id, p_permiso) then
    raise exception 'sin_permiso';
  end if;
  return v_product;
end;
$$;

create function private.tienda_principal(p_business_id uuid)
returns uuid language sql stable security definer set search_path = '' as $$
  select id from public.stores where business_id = p_business_id order by created_at, id limit 1;
$$;

-- Costo promedio ponderado: recorre la historia en orden. Al recalcular desde
-- cero, anular una compra lo deja como si nunca hubiera existido.
create function private.recalcular_costo(p_product_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_mov record;
  v_stock bigint := 0;
  v_average numeric;
begin
  for v_mov in
    select m.qty, m.type, m.counted, c.total
    from public.stock_movements m
    left join public.purchase_costs c on c.movement_id = m.id
    left join public.purchases p on p.id = m.purchase_id
    where m.product_id = p_product_id and p.voided_at is null
    order by m.seq
  loop
    if v_mov.type = 'purchase' then
      -- Lo que había sin costo conocido (inventario inicial) toma el de esta compra
      v_average := (greatest(v_stock, 0) * coalesce(v_average, v_mov.total / v_mov.qty) + v_mov.total)
                   / (greatest(v_stock, 0) + v_mov.qty);
    end if;
    -- Un conteo dice cuánto había de verdad, sin importar lo anterior
    v_stock := coalesce(v_mov.counted, v_stock + v_mov.qty);
  end loop;

  if v_average is null then
    delete from public.product_costs where product_id = p_product_id;
  else
    insert into public.product_costs (product_id, business_id, average)
      select id, business_id, v_average from public.products where id = p_product_id
      on conflict (product_id) do update set average = excluded.average, updated_at = now();
  end if;
end;
$$;

-- ============================================================
-- Operaciones que la app puede pedir
-- ============================================================

-- Crea o edita un producto con todas sus presentaciones, todo o nada.
-- p_presentations: [{id, name, units, price, for_sale, for_purchase}]
create function public.save_product(
  p_id uuid, p_business_id uuid, p_name text, p_min_units integer, p_active boolean, p_presentations jsonb
) returns void language plpgsql security definer set search_path = '' as $$
declare
  v_owner uuid;
begin
  if not private.tiene_permiso(p_business_id, 'products.manage') then raise exception 'sin_permiso'; end if;
  select business_id into v_owner from public.products where id = p_id for update;
  if found and v_owner <> p_business_id then raise exception 'sin_permiso'; end if;
  if exists (select 1 from public.products
             where business_id = p_business_id and lower(btrim(name)) = lower(btrim(p_name)) and id <> p_id) then
    raise exception 'producto_repetido';
  end if;

  insert into public.products (id, business_id, name, min_units, active)
    values (p_id, p_business_id, btrim(p_name), p_min_units, p_active)
    on conflict (id) do update
      set name = excluded.name, min_units = excluded.min_units, active = excluded.active;

  -- Los movimientos guardan unidades, así que cambiar o quitar presentaciones
  -- nunca altera las existencias ni el historial
  delete from public.presentations where product_id = p_id;
  insert into public.presentations (id, business_id, product_id, name, units, price, for_sale, for_purchase)
    select x.id, p_business_id, p_id, btrim(x.name), x.units, x.price, x.for_sale, x.for_purchase
    from jsonb_to_recordset(p_presentations)
      as x (id uuid, name text, units integer, price numeric, for_sale boolean, for_purchase boolean);
  if not exists (select 1 from public.presentations where product_id = p_id and units = 1) then
    raise exception 'falta_unidad';
  end if;
end;
$$;

-- p_items: [{product_id, units, total}] donde "total" es lo pagado por esa línea
create function public.register_purchase(p_id uuid, p_business_id uuid, p_supplier text, p_items jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_item record;
  v_movement uuid;
begin
  if not private.tiene_permiso(p_business_id, 'purchases.create') then raise exception 'sin_permiso'; end if;
  insert into public.purchases (id, business_id, supplier, created_by)
    values (p_id, p_business_id, nullif(btrim(p_supplier), ''), auth.uid())
    on conflict (id) do nothing;
  if not found then
    -- Reintento de una compra que sí había llegado
    if exists (select 1 from public.purchases where id = p_id and business_id = p_business_id) then return; end if;
    raise exception 'sin_permiso';
  end if;
  if jsonb_array_length(p_items) = 0 then raise exception 'datos_invalidos'; end if;

  -- En orden de producto: dos compras a la vez no se bloquean entre sí
  for v_item in
    select x.product_id, x.units, x.total from jsonb_to_recordset(p_items)
      as x (product_id uuid, units integer, total numeric) order by x.product_id
  loop
    if v_item.units is null or v_item.units <= 0 or v_item.total is null then raise exception 'datos_invalidos'; end if;
    if (private.abrir_producto(v_item.product_id, 'purchases.create')).business_id <> p_business_id then
      raise exception 'sin_permiso';
    end if;
    insert into public.stock_movements (business_id, store_id, product_id, type, qty, purchase_id, created_by)
      values (p_business_id, private.tienda_principal(p_business_id), v_item.product_id, 'purchase',
              v_item.units, p_id, auth.uid())
      returning id into v_movement;
    insert into public.purchase_costs (movement_id, business_id, total)
      values (v_movement, p_business_id, v_item.total);
    perform private.recalcular_costo(v_item.product_id);
  end loop;
end;
$$;

-- Anula una compra mal registrada: agrega el movimiento contrario, no borra nada.
-- Si el producto se contó DESPUÉS de esa compra, el conteo ya corrigió las
-- existencias: restar otra vez las dañaría, así que el movimiento queda en 0.
create function public.void_purchase(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_purchase public.purchases;
  v_mov record;
begin
  select * into v_purchase from public.purchases where id = p_id for update;
  if not found or not private.tiene_permiso(v_purchase.business_id, 'purchases.create') then
    raise exception 'sin_permiso';
  end if;
  if v_purchase.voided_at is not null then return; end if;

  update public.purchases set voided_at = now(), voided_by = auth.uid() where id = p_id;
  for v_mov in
    select product_id, store_id, sum(qty)::integer as qty, max(seq) as seq from public.stock_movements
    where purchase_id = p_id group by product_id, store_id order by product_id
  loop
    perform private.abrir_producto(v_mov.product_id, 'purchases.create');
    insert into public.stock_movements (business_id, store_id, product_id, type, qty, purchase_id, created_by)
      values (v_purchase.business_id, v_mov.store_id, v_mov.product_id, 'void',
              case when exists (select 1 from public.stock_movements
                                where product_id = v_mov.product_id and type = 'count' and seq > v_mov.seq)
                then 0 else -v_mov.qty end,
              p_id, auth.uid());
    perform private.recalcular_costo(v_mov.product_id);
  end loop;
end;
$$;

-- Conteo físico: la base calcula la diferencia con lo que debería haber
create function public.register_count(p_id uuid, p_product_id uuid, p_counted integer, p_note text)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  v_product public.products := private.abrir_producto(p_product_id, 'stock.adjust');
  v_qty integer;
begin
  select qty into v_qty from public.stock_movements where id = p_id and product_id = p_product_id;
  if found then return v_qty; end if;
  if p_counted is null or p_counted < 0 then raise exception 'datos_invalidos'; end if;

  select p_counted - coalesce(sum(qty), 0) into v_qty
    from public.stock_movements where product_id = p_product_id;
  insert into public.stock_movements
      (id, business_id, store_id, product_id, type, qty, counted, note, created_by)
    values (p_id, v_product.business_id, private.tienda_principal(v_product.business_id), p_product_id,
            'count', v_qty, p_counted, nullif(btrim(p_note), ''), auth.uid());
  return v_qty;
end;
$$;

-- Latas dañadas ('waste') o consumidas por la casa ('own_use')
create function public.register_loss(p_id uuid, p_product_id uuid, p_type text, p_units integer, p_note text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_product public.products := private.abrir_producto(p_product_id, 'stock.adjust');
begin
  if exists (select 1 from public.stock_movements where id = p_id and product_id = p_product_id) then return; end if;
  if p_type is null or p_type not in ('waste', 'own_use') or p_units is null or p_units <= 0 then
    raise exception 'datos_invalidos';
  end if;
  insert into public.stock_movements
      (id, business_id, store_id, product_id, type, qty, note, created_by)
    values (p_id, v_product.business_id, private.tienda_principal(v_product.business_id), p_product_id,
            p_type, -p_units, nullif(btrim(p_note), ''), auth.uid());
end;
$$;

-- Fiado (p_method nulo) o abono (p_method 'cash' o 'transfer')
create function public.register_customer_movement(
  p_id uuid, p_customer_id uuid, p_amount numeric, p_method text, p_note text
) returns void language plpgsql security definer set search_path = '' as $$
declare
  v_customer public.customers;
  v_balance numeric;
begin
  -- "for update": dos abonos a la vez no pueden pasarse de lo que se debe
  select * into v_customer from public.customers where id = p_customer_id for update;
  if not found or not private.tiene_permiso(v_customer.business_id, 'sales.credit') then
    raise exception 'sin_permiso';
  end if;
  if exists (select 1 from public.customer_movements where id = p_id and customer_id = p_customer_id) then return; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'datos_invalidos'; end if;

  if p_method is not null then
    select coalesce(sum(amount), 0) into v_balance
      from public.customer_movements where customer_id = p_customer_id;
    if p_amount > v_balance then raise exception 'abono_mayor'; end if;
  end if;
  insert into public.customer_movements (id, business_id, customer_id, type, amount, method, note, created_by)
    values (p_id, v_customer.business_id, p_customer_id,
            case when p_method is null then 'debt' else 'payment' end,
            case when p_method is null then p_amount else -p_amount end,
            p_method, nullif(btrim(p_note), ''), auth.uid());
end;
$$;

-- Anula un fiado o un abono mal anotado con el movimiento contrario
create function public.void_customer_movement(p_id uuid, p_movement_id uuid)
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

  select sum(amount) into v_balance from public.customer_movements where customer_id = v_mov.customer_id;
  -- Anular un fiado ya abonado dejaría al cliente con saldo a favor
  if v_balance - v_mov.amount < 0 then raise exception 'fiado_con_abonos'; end if;
  insert into public.customer_movements (id, business_id, customer_id, type, amount, void_of, created_by)
    values (p_id, v_mov.business_id, v_mov.customer_id, 'void', -v_mov.amount, p_movement_id, auth.uid());
end;
$$;

-- Nombres del equipo, para mostrar quién hizo cada cosa. Un vendedor no puede
-- leer las fichas de los demás, pero sí saber cómo se llaman.
create function public.team_names(p_business_id uuid)
returns table (user_id uuid, display_name text)
language sql stable security definer set search_path = '' as $$
  select m.user_id, m.display_name from public.members m
  where m.business_id = p_business_id and private.es_miembro(p_business_id);
$$;

-- Convierte a un vendedor en dueño, o al revés. Cualquier dueño puede ascender;
-- solo quien creó el negocio puede quitarle ese rol a otro dueño, así nadie
-- puede sacarlo de su propio negocio.
create function public.set_member_role(p_member_id uuid, p_role text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_member public.members;
  v_founder uuid;
begin
  select * into v_member from public.members where id = p_member_id for update;
  if not found or not private.es_dueno(v_member.business_id) then raise exception 'solo_dueno'; end if;
  if p_role is null or p_role not in ('owner', 'seller') then raise exception 'datos_invalidos'; end if;
  if v_member.role = p_role then return; end if;

  if p_role = 'owner' then
    if not v_member.active then raise exception 'miembro_inactivo'; end if;
  else
    select user_id into v_founder from public.members
      where business_id = v_member.business_id order by created_at, id limit 1;
    if auth.uid() <> v_founder or v_member.user_id = v_founder then raise exception 'solo_fundador'; end if;
  end if;
  update public.members set role = p_role where id = p_member_id;
end;
$$;

revoke all on all functions in schema private from public;
revoke execute on function private.abrir_producto(uuid, text), private.tienda_principal(uuid),
  private.recalcular_costo(uuid) from authenticated;
grant execute on function private.negocios_con(text[]) to authenticated;

revoke all on function
  public.save_product(uuid, uuid, text, integer, boolean, jsonb),
  public.register_purchase(uuid, uuid, text, jsonb),
  public.void_purchase(uuid),
  public.register_count(uuid, uuid, integer, text),
  public.register_loss(uuid, uuid, text, integer, text),
  public.register_customer_movement(uuid, uuid, numeric, text, text),
  public.void_customer_movement(uuid, uuid),
  public.team_names(uuid),
  public.set_member_role(uuid, text)
  from public, anon;
grant execute on function
  public.save_product(uuid, uuid, text, integer, boolean, jsonb),
  public.register_purchase(uuid, uuid, text, jsonb),
  public.void_purchase(uuid),
  public.register_count(uuid, uuid, integer, text),
  public.register_loss(uuid, uuid, text, integer, text),
  public.register_customer_movement(uuid, uuid, numeric, text, text),
  public.void_customer_movement(uuid, uuid),
  public.team_names(uuid),
  public.set_member_role(uuid, text)
  to authenticated;
