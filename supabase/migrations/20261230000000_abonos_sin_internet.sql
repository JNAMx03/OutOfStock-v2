-- Fase 6: abonos y fiados sin internet.
--
-- El abono puede subir horas después de recibirlo. Como en las ventas, la app
-- manda hace cuánto fue y no la hora, para que un celular con el reloj mal
-- puesto no dañe las cuentas. No cambia ningún dato guardado.

-- Se borra la anterior: con las dos, la base no sabría cuál usar. La app vieja
-- sigue funcionando, porque el dato nuevo es opcional.
drop function public.register_customer_movement(uuid, uuid, numeric, text, text);

-- Fiado (p_method nulo) o abono (p_method 'cash' o 'transfer')
create function public.register_customer_movement(
  p_id uuid, p_customer_id uuid, p_amount numeric, p_method text, p_note text,
  p_seconds_ago integer default 0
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
  insert into public.customer_movements (id, business_id, customer_id, type, amount, method, note, created_by, created_at)
    values (p_id, v_customer.business_id, p_customer_id,
            case when p_method is null then 'debt' else 'payment' end,
            case when p_method is null then p_amount else -p_amount end,
            p_method, nullif(btrim(p_note), ''), auth.uid(),
            now() - make_interval(secs => greatest(coalesce(p_seconds_ago, 0), 0)));
end;
$$;

revoke all on function public.register_customer_movement(uuid, uuid, numeric, text, text, integer) from public, anon;
grant execute on function public.register_customer_movement(uuid, uuid, numeric, text, text, integer) to authenticated;
