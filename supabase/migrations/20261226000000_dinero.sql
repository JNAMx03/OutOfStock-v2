-- Fase 4: dinero.
--
-- Ideas:
--   * El dinero es uno solo y compartido. No se abre ni se cierra caja.
--   * El saldo no se guarda: se calcula con lo que ya está registrado (ventas
--     pagadas, abonos y compras) más lo que se mete o se saca a mano.
--   * Las compras siempre se pagan en efectivo, con el dinero de las ventas.
--   * Lo anulado no cuenta.

-- Plata que se mete (+) o se saca (-) a mano
create table public.money_movements (
  id           uuid primary key,
  business_id  uuid not null references public.businesses (id),
  amount       numeric(14, 2) not null check (amount <> 0),
  method       text not null check (method in ('cash', 'transfer')),
  note         text not null check (char_length(btrim(note)) between 1 and 200),
  created_by   uuid not null references auth.users (id),
  created_at   timestamptz not null default now(),
  voided_by    uuid references auth.users (id),
  voided_at    timestamptz
);
create index money_movements_business_id_idx on public.money_movements (business_id, created_at desc);

-- Se lee y se escribe solo con las funciones de abajo
alter table public.money_movements enable row level security;
revoke all on public.money_movements from public, anon, authenticated;

-- Todo lo que entró y salió. Es interna y no aplica RLS: el saldo tiene que
-- sumar todo, aunque quien consulta no pueda ver, por ejemplo, los costos.
create view private.dinero as
  select s.business_id, 'sale' as kind, s.id, s.total as amount, s.method, c.name as detail, s.sold_at as happened_at, s.created_by
    from public.sales s join public.customers c on c.id = s.customer_id
    where s.method <> 'credit' and s.voided_at is null and s.total > 0
  union all
  select m.business_id, 'payment', m.id, -m.amount, m.method, c.name, m.created_at, m.created_by
    from public.customer_movements m join public.customers c on c.id = m.customer_id
    where m.type = 'payment' and not exists (select 1 from public.customer_movements v where v.void_of = m.id)
  union all
  select p.business_id, 'purchase', p.id, -sum(k.total), 'cash', p.supplier, p.created_at, p.created_by
    from public.purchases p
    join public.stock_movements m on m.purchase_id = p.id and m.type = 'purchase'
    join public.purchase_costs k on k.movement_id = m.id
    where p.voided_at is null
    group by p.id having sum(k.total) > 0
  union all
  select business_id, 'manual', id, amount, method, note, created_at, created_by
    from public.money_movements where voided_at is null;
revoke all on private.dinero from public, anon, authenticated;

-- Cuánto debería haber en efectivo y en transferencias
create function public.money_balance(p_business_id uuid)
returns table (cash numeric, transfer numeric)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.tiene_permiso(p_business_id, 'reports.view') then raise exception 'sin_permiso'; end if;
  return query
    select coalesce(sum(d.amount) filter (where d.method = 'cash'), 0),
           coalesce(sum(d.amount) filter (where d.method = 'transfer'), 0)
    from private.dinero d where d.business_id = p_business_id;
end;
$$;

-- Los últimos 100 movimientos
create function public.money_entries(p_business_id uuid)
returns table (kind text, id uuid, amount numeric, method text, detail text, happened_at timestamptz, created_by uuid)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.tiene_permiso(p_business_id, 'reports.view') then raise exception 'sin_permiso'; end if;
  return query
    select d.kind, d.id, d.amount, d.method, d.detail, d.happened_at, d.created_by
    from private.dinero d where d.business_id = p_business_id
    order by d.happened_at desc, d.id limit 100;
end;
$$;

-- p_amount: positivo si se mete, negativo si se saca. Se permite quedar en
-- negativo: puede faltar por anotar el dinero que ya había.
create function public.register_money(p_id uuid, p_business_id uuid, p_amount numeric, p_method text, p_note text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.tiene_permiso(p_business_id, 'reports.view') then raise exception 'sin_permiso'; end if;
  if coalesce(p_amount, 0) = 0 or p_method is null or p_method not in ('cash', 'transfer')
     or nullif(btrim(p_note), '') is null then
    raise exception 'datos_invalidos';
  end if;
  insert into public.money_movements (id, business_id, amount, method, note, created_by)
    values (p_id, p_business_id, p_amount, p_method, btrim(p_note), auth.uid())
    on conflict (id) do nothing;
  -- Si ya estaba, es un reintento; de otro negocio, no
  if not exists (select 1 from public.money_movements where id = p_id and business_id = p_business_id) then
    raise exception 'sin_permiso';
  end if;
end;
$$;

create function public.void_money(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_mov public.money_movements;
begin
  select * into v_mov from public.money_movements where id = p_id for update;
  if not found or not private.tiene_permiso(v_mov.business_id, 'reports.view') then raise exception 'sin_permiso'; end if;
  if v_mov.voided_at is not null then return; end if;
  update public.money_movements set voided_at = now(), voided_by = auth.uid() where id = p_id;
end;
$$;

revoke all on function
  public.money_balance(uuid), public.money_entries(uuid),
  public.register_money(uuid, uuid, numeric, text, text), public.void_money(uuid)
  from public, anon;
grant execute on function
  public.money_balance(uuid), public.money_entries(uuid),
  public.register_money(uuid, uuid, numeric, text, text), public.void_money(uuid)
  to authenticated;
