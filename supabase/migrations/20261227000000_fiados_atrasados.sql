-- Fase 4: desde cuándo no paga cada cliente, para recordar los fiados atrasados.
--
-- "owing_since" es la fecha del último abono o, si no ha abonado a la deuda
-- actual, la del fiado con el que empezó. Quien está al día no la tiene.
-- Lo anulado no cuenta. Cuántos días son "mucho" lo decide la app.

create or replace view public.customer_balances with (security_invoker = true) as
  with movimientos as (
    select m.*, v.id is not null as anulado,
           -- Lo que debía después de cada movimiento, sin contar lo anulado
           sum(m.amount) filter (where m.type <> 'void' and v.id is null)
             over (partition by m.business_id, m.customer_id order by m.seq) as debia
    from public.customer_movements m
    left join public.customer_movements v on v.void_of = m.id
  ), marcados as (
    -- La última vez que quedó al día
    select *, max(seq) filter (where type <> 'void' and not anulado and debia <= 0)
                over (partition by business_id, customer_id) as al_dia
    from movimientos
  )
  select business_id, customer_id, sum(amount) as balance,
         -- Un abono anulado no cuenta como abono
         max(created_at) filter (where type = 'payment' and not anulado) as last_payment_at,
         max(created_at) as last_movement_at,
         case when sum(amount) > 0 then coalesce(
           max(created_at) filter (where type = 'payment' and not anulado and seq > coalesce(al_dia, 0)),
           min(created_at) filter (where type = 'debt' and not anulado and seq > coalesce(al_dia, 0))
         ) end as owing_since
  from marcados
  group by business_id, customer_id;
