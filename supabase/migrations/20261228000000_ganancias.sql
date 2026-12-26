-- Fase 5: ganancias.
--
-- Ideas:
--   * Una venta pagada cuenta el día que se vende. Un fiado cuenta cuando se
--     paga: cada abono cubre primero la deuda más vieja del cliente, y suma la
--     parte de la venta (y de su costo) que alcanza a pagar.
--   * El costo es el del momento de la venta. Si aún no se conocía, se usa el
--     promedio actual, igual que hace recalcular_costo con el inventario inicial.
--   * Lo anulado no cuenta. La rebaja se reparte entre las líneas de la venta.

-- Filas según "kind":
--   'sale'    una por producto. units: unidades vendidas en esas fechas (pagadas o no).
--             collected: lo cobrado con costo conocido, cost: su costo.
--             no_cost: lo cobrado sin saber cuánto costó.
--   'debt'    no_cost: lo cobrado de fiados anotados a mano, sin venta.
--   'waste' / 'own_use'  units y cost de lo dañado o consumido, al costo de hoy.
--   'owed'    collected: lo que deben hoy todos los clientes.
create function public.profit_report(p_business_id uuid, p_from timestamptz, p_to timestamptz)
returns table (kind text, product_id uuid, name text, units bigint, collected numeric, cost numeric, no_cost numeric)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
begin
  -- Quien ve la ganancia puede deducir el costo: hacen falta los dos permisos
  if not private.tiene_permiso(p_business_id, 'reports.view')
     or not private.tiene_permiso(p_business_id, 'costs.view') then
    raise exception 'sin_permiso';
  end if;
  if p_from is null or p_to is null then raise exception 'datos_invalidos'; end if;

  return query
  with vivos as (
    -- Fiados y abonos sin anular. "hasta" es el acumulado del cliente: el abono
    -- que va de $10 a $25 paga las deudas que ocupan ese mismo tramo.
    select m.customer_id, m.type, m.sale_id, abs(m.amount) as monto,
           coalesce(s.sold_at, m.created_at) as fecha,
           sum(abs(m.amount)) over (partition by m.customer_id, m.type order by m.seq) as hasta
    from public.customer_movements m
    left join public.sales s on s.id = m.sale_id
    where m.business_id = p_business_id and m.type in ('debt', 'payment')
      and not exists (select 1 from public.customer_movements v where v.void_of = m.id)
  ), cobros as (
    -- Qué parte de cada venta se cobró, y cuándo
    select s.id as sale_id, 1::numeric as parte, s.total as pagado, s.sold_at as fecha
      from public.sales s
      where s.business_id = p_business_id and s.method <> 'credit' and s.voided_at is null
    union all
    select d.sale_id, t.pagado / d.monto, t.pagado, greatest(d.fecha, a.fecha)
      from vivos d
      join vivos a on a.customer_id = d.customer_id and a.type = 'payment'
        and a.hasta > d.hasta - d.monto and d.hasta > a.hasta - a.monto
      cross join lateral (
        select least(d.hasta, a.hasta) - greatest(d.hasta - d.monto, a.hasta - a.monto) as pagado
      ) t
      where d.type = 'debt'
  ), lineas as (
    select s.id as sale_id, s.sold_at, i.product_id, i.units * i.quantity as latas,
           i.quantity * i.price * s.total / sum(i.quantity * i.price) over (partition by s.id) as valor,
           coalesce(c.total, pc.average * i.units * i.quantity) as costo
    from public.sales s
    join public.sale_items i on i.sale_id = s.id
    left join public.sale_costs c on c.sale_item_id = i.id
    left join public.product_costs pc on pc.product_id = i.product_id
    where s.business_id = p_business_id and s.voided_at is null
  ), por_producto as (
    select l.product_id, 0::bigint as latas,
           case when l.costo is not null then l.valor * c.parte else 0 end as cobrado,
           coalesce(l.costo * c.parte, 0) as costo,
           case when l.costo is null then l.valor * c.parte else 0 end as sin_costo
      from cobros c join lineas l on l.sale_id = c.sale_id
      where c.fecha >= p_from and c.fecha < p_to
    union all
    select l.product_id, l.latas, 0, 0, 0 from lineas l
      where l.sold_at >= p_from and l.sold_at < p_to
  )
  select 'sale', p.id, p.name, sum(x.latas)::bigint,
         round(sum(x.cobrado), 2), round(sum(x.costo), 2), round(sum(x.sin_costo), 2)
    from por_producto x join public.products p on p.id = x.product_id
    group by p.id, p.name
  union all
  select 'debt', null::uuid, null, 0::bigint, 0::numeric, 0::numeric, sum(c.pagado)
    from cobros c where c.sale_id is null and c.fecha >= p_from and c.fecha < p_to
    having sum(c.pagado) > 0
  union all
  select m.type, null::uuid, null, -sum(m.qty)::bigint, 0::numeric, round(coalesce(sum(-m.qty * pc.average), 0), 2), 0::numeric
    from public.stock_movements m left join public.product_costs pc on pc.product_id = m.product_id
    where m.business_id = p_business_id and m.type in ('waste', 'own_use')
      and m.created_at >= p_from and m.created_at < p_to
    group by m.type
  union all
  select 'owed', null::uuid, null, 0::bigint, coalesce(sum(m.amount), 0), 0::numeric, 0::numeric
    from public.customer_movements m where m.business_id = p_business_id;
end;
$$;

revoke all on function public.profit_report(uuid, timestamptz, timestamptz) from public, anon;
grant execute on function public.profit_report(uuid, timestamptz, timestamptz) to authenticated;
