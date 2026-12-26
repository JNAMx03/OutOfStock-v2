-- Ganancia de varios días en una sola consulta, para la gráfica de Inicio.
--
-- p_days trae las medianoches del celular, de la más vieja a la más nueva: cada
-- día va de una a la siguiente. Los días no se calculan aquí porque la base no
-- sabe la hora local. Usa profit_report: las reglas y los permisos son los mismos.

create function public.profit_by_day(p_business_id uuid, p_days timestamptz[])
returns table (day timestamptz, profit numeric, received numeric)
language plpgsql stable set search_path = '' as $$
#variable_conflict use_column
begin
  -- 32 medianoches son 31 días: lo más que hace falta, un mes
  if coalesce(cardinality(p_days), 0) not between 2 and 32 or array_position(p_days, null) is not null then
    raise exception 'datos_invalidos';
  end if;
  return query
  select p_days[i],
         coalesce(sum(r.collected - r.cost) filter (where r.kind = 'sale'), 0),
         coalesce(sum(r.collected + r.no_cost) filter (where r.kind = 'sale'), 0)
           + coalesce(sum(r.no_cost) filter (where r.kind = 'debt'), 0)
    from generate_series(1, cardinality(p_days) - 1) i
    cross join lateral public.profit_report(p_business_id, p_days[i], p_days[i + 1]) r
    group by i order by i;
end;
$$;

revoke all on function public.profit_by_day(uuid, timestamptz[]) from public, anon;
grant execute on function public.profit_by_day(uuid, timestamptz[]) to authenticated;
