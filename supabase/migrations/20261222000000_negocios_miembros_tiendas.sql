-- Fase 1: negocios, miembros, tiendas, permisos e invitaciones.
--
-- Idea general de seguridad:
--   * Nadie sin sesión (anon) puede leer ni escribir nada.
--   * RLS decide QUÉ FILAS ve cada usuario; los GRANT deciden QUÉ COLUMNAS cambia.
--   * Crear negocios y miembros solo se puede con las funciones del final.

-- ============================================================
-- Esquema privado: funciones de apoyo que la API no publica
-- ============================================================
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated, service_role;

-- Catálogo de permisos que el dueño puede dar o quitar a un vendedor.
-- Para agregar uno: nueva migración con "create or replace" de esta función.
create function private.permisos_validos(p text[])
returns boolean language sql immutable set search_path = '' as $$
  select p <@ array[
    'sales.create',      -- vender
    'sales.credit',      -- vender fiado y recibir abonos
    'sales.void',        -- anular ventas
    'stock.view',        -- ver existencias
    'stock.adjust',      -- ajustes, mermas y conteo
    'products.manage',   -- crear y editar productos y precios
    'purchases.create',  -- registrar compras al proveedor
    'cash.manage',       -- abrir y cerrar su caja
    'costs.view',        -- ver costos
    'reports.view'       -- ver ganancias y reportes
  ]::text[];
$$;

create function private.tocar_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ============================================================
-- Tablas
-- ============================================================
create table public.businesses (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(btrim(name)) between 1 and 80),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table public.stores (
  id           uuid primary key default gen_random_uuid(),
  business_id  uuid not null references public.businesses (id),
  name         text not null check (char_length(btrim(name)) between 1 and 80),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index stores_business_id_idx on public.stores (business_id);

create table public.members (
  id            uuid primary key default gen_random_uuid(),
  business_id   uuid not null references public.businesses (id),
  -- Sin borrado en cascada: a un vendedor se le desactiva, para conservar su historial
  user_id       uuid not null references auth.users (id),
  role          text not null check (role in ('owner', 'seller')),
  display_name  text not null check (char_length(btrim(display_name)) between 1 and 60),
  -- Solo cuenta para vendedores; el dueño siempre puede todo
  permissions   text[] not null default array['sales.create', 'stock.view', 'cash.manage']
                check (private.permisos_validos(permissions)),
  active        boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (business_id, user_id),
  check (role <> 'owner' or active)
);
create index members_user_id_idx on public.members (user_id);

create table public.invitations (
  id           uuid primary key default gen_random_uuid(),
  business_id  uuid not null references public.businesses (id),
  -- 10 caracteres al azar (0-9, A-F): más de un billón de combinaciones
  code         text not null unique
               default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10)),
  permissions  text[] not null check (private.permisos_validos(permissions)),
  created_by   uuid not null references auth.users (id),
  created_at   timestamptz not null default now(),
  expires_at   timestamptz not null default now() + interval '2 days',
  used_by      uuid references auth.users (id),
  used_at      timestamptz
);
create index invitations_business_id_idx on public.invitations (business_id);

create trigger businesses_updated_at before update on public.businesses
  for each row execute function private.tocar_updated_at();
create trigger stores_updated_at before update on public.stores
  for each row execute function private.tocar_updated_at();
create trigger members_updated_at before update on public.members
  for each row execute function private.tocar_updated_at();

-- ============================================================
-- Preguntas que usan las reglas. "security definer" les permite leer members
-- sin volver a pasar por RLS (si no, las reglas se llamarían en círculo).
-- ============================================================
create function private.es_miembro(p_business_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.members m
    where m.business_id = p_business_id and m.user_id = auth.uid() and m.active
  );
$$;

create function private.es_dueno(p_business_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.members m
    where m.business_id = p_business_id and m.user_id = auth.uid()
      and m.active and m.role = 'owner'
  );
$$;

-- La usarán las tablas de las próximas fases (ventas, stock, caja...)
create function private.tiene_permiso(p_business_id uuid, p_permiso text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.members m
    where m.business_id = p_business_id and m.user_id = auth.uid()
      and m.active and (m.role = 'owner' or p_permiso = any (m.permissions))
  );
$$;

revoke all on all functions in schema private from public;
grant execute on all functions in schema private to authenticated, service_role;

-- ============================================================
-- Permisos de tabla y reglas RLS
-- ============================================================
alter table public.businesses  enable row level security;
alter table public.stores      enable row level security;
alter table public.members     enable row level security;
alter table public.invitations enable row level security;

revoke all on public.businesses, public.stores, public.members, public.invitations
  from public, anon, authenticated;

grant select on public.businesses, public.stores, public.members, public.invitations
  to authenticated;
grant update (name) on public.businesses to authenticated;
grant update (name) on public.stores to authenticated;
-- A propósito sin role, user_id ni business_id: nadie se asciende ni cambia de negocio
grant update (display_name, permissions, active) on public.members to authenticated;
grant delete on public.invitations to authenticated;
-- Para la función del servidor con la que el dueño creará cuentas de vendedor
grant select, insert on public.members to service_role;

create policy "Miembros ven su negocio" on public.businesses
  for select to authenticated using (private.es_miembro(id));
create policy "El dueño edita su negocio" on public.businesses
  for update to authenticated
  using (private.es_dueno(id)) with check (private.es_dueno(id));

create policy "Miembros ven sus tiendas" on public.stores
  for select to authenticated using (private.es_miembro(business_id));
create policy "El dueño edita sus tiendas" on public.stores
  for update to authenticated
  using (private.es_dueno(business_id)) with check (private.es_dueno(business_id));

-- Cada quien ve su propia ficha aunque esté inactiva, para poder avisarle en la app
create policy "Ver mi ficha, o todas si soy dueño" on public.members
  for select to authenticated
  using (user_id = (select auth.uid()) or private.es_dueno(business_id));
create policy "El dueño edita a sus vendedores" on public.members
  for update to authenticated
  using (role = 'seller' and private.es_dueno(business_id))
  with check (role = 'seller' and private.es_dueno(business_id));

create policy "El dueño ve sus invitaciones" on public.invitations
  for select to authenticated using (private.es_dueno(business_id));
create policy "El dueño cancela invitaciones sin usar" on public.invitations
  for delete to authenticated
  using (used_at is null and private.es_dueno(business_id));

-- ============================================================
-- Operaciones que la app puede pedir. Los errores son claves cortas;
-- la app las traduce a un mensaje para el usuario.
-- ============================================================

-- Crea negocio + tienda + dueño, todo o nada
create function public.create_business(p_business_name text, p_display_name text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_business uuid;
begin
  if v_user is null then raise exception 'sin_sesion'; end if;
  -- Un doble toque en "Crear" no debe crear dos negocios
  perform pg_advisory_xact_lock(hashtextextended(v_user::text, 0));
  if exists (select 1 from public.members where user_id = v_user) then
    raise exception 'ya_tiene_negocio';
  end if;

  insert into public.businesses (name) values (btrim(p_business_name)) returning id into v_business;
  insert into public.stores (business_id, name) values (v_business, 'Principal');
  insert into public.members (business_id, user_id, role, display_name, permissions)
    values (v_business, v_user, 'owner', btrim(p_display_name), '{}');
  return v_business;
end;
$$;

-- El dueño genera un código de un solo uso, con los permisos que tendrá el vendedor
create function public.create_invitation(p_business_id uuid, p_permissions text[])
returns public.invitations language plpgsql security definer set search_path = '' as $$
declare
  v_inv public.invitations;
begin
  if not private.es_dueno(p_business_id) then raise exception 'solo_dueno'; end if;
  insert into public.invitations (business_id, permissions, created_by)
    values (p_business_id, p_permissions, auth.uid()) returning * into v_inv;
  return v_inv;
end;
$$;

-- El vendedor, ya registrado, entra al negocio con el código
create function public.redeem_invitation(p_code text, p_display_name text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_inv public.invitations;
begin
  if v_user is null then raise exception 'sin_sesion'; end if;
  perform pg_advisory_xact_lock(hashtextextended(v_user::text, 0));
  if exists (select 1 from public.members
             where user_id = v_user and (active or role = 'owner')) then
    raise exception 'ya_tiene_negocio';
  end if;

  -- "for update": si dos personas usan el código a la vez, solo entra una
  select * into v_inv from public.invitations
    where code = upper(btrim(p_code)) and used_at is null and expires_at > now()
    for update;
  if not found then raise exception 'codigo_invalido'; end if;

  -- Si era un vendedor desactivado de este negocio, se reactiva su misma ficha
  insert into public.members (business_id, user_id, role, display_name, permissions)
    values (v_inv.business_id, v_user, 'seller', btrim(p_display_name), v_inv.permissions)
    on conflict (business_id, user_id) do update
      set active = true,
          display_name = excluded.display_name,
          permissions = excluded.permissions;
  update public.invitations set used_by = v_user, used_at = now() where id = v_inv.id;
  return v_inv.business_id;
end;
$$;

revoke all on function public.create_business(text, text),
  public.create_invitation(uuid, text[]),
  public.redeem_invitation(text, text) from public, anon;
grant execute on function public.create_business(text, text),
  public.create_invitation(uuid, text[]),
  public.redeem_invitation(text, text) to authenticated;
