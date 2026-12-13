-- Ronda 44 (ADR-0056, BR-CUS-18): clientes sin guardar. Lo que se escribe en «Nuevo cliente» se guarda solo, a cada
-- cambio: en el teléfono al instante y aquí cuando hay señal, para verlo en todos los equipos. Un cliente sin guardar
-- NO es cliente: no cuenta en nada (ni en Clientes, ni en Inventario, ni en Dinero) hasta pulsar «Guardar cliente».
--
-- `id` es el del cliente que será: «Guardar cliente» crea el cliente con ese id y borra esta fila en la misma
-- transacción (save_new_customer). `data` es lo escrito, tal cual (lo valida la app al leerlo). `edited_at` es cuándo
-- se escribió en el teléfono: un equipo que sube tarde (estuvo sin señal) no pisa algo más nuevo.
create table public.customer_draft (
  id uuid primary key,
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  data jsonb not null,
  edited_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Solo texto y referencias a fotos (las fotos van a Storage): 256 KB es de sobra.
  constraint customer_draft_data_size check (octet_length(data::text) <= 262144),
  constraint customer_draft_data_object check (jsonb_typeof(data) = 'object')
);

create index customer_draft_owner_edited_idx on public.customer_draft (owner_id, edited_at desc);

create trigger customer_draft_set_updated_at before update on public.customer_draft
  for each row execute function public.set_updated_at();

alter table public.customer_draft enable row level security;

create policy customer_draft_owner on public.customer_draft for all to authenticated
  using (owner_id = (select auth.uid()) and (select public.is_active_user()))
  with check (owner_id = (select auth.uid()) and (select public.is_active_user()));

-- Se lee y se borra («Descartar») directo; se escribe solo con save_customer_draft (gana lo más nuevo).
grant select, delete on public.customer_draft to authenticated;

-- Guarda (o actualiza) un cliente sin guardar. Devuelve qué pasó:
--   'saved'    quedó escrito;
--   'stale'    no hacía falta: en la nube hay algo escrito después (gana lo más nuevo);
--   'customer' el cliente ya se guardó (en otro equipo): no se revive su borrador. Quien lo subía entrega las fotos
--              que solo tenía él a la ficha del cliente.
-- Errores: FORBIDDEN (usuario inactivo).
create function public.save_customer_draft(p_id uuid, p_data jsonb, p_edited_at timestamptz)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if not (select public.is_active_user()) then
    raise exception 'FORBIDDEN: usuario inactivo' using errcode = 'P0001';
  end if;

  if exists (select 1 from public.customer c where c.id = p_id) then
    return 'customer';
  end if;

  insert into public.customer_draft (id, owner_id, data, edited_at)
  values (p_id, auth.uid(), p_data, p_edited_at)
  on conflict (id) do update
    set data = excluded.data, edited_at = excluded.edited_at
    where public.customer_draft.owner_id = auth.uid()
      and public.customer_draft.edited_at <= excluded.edited_at;
  return case when found then 'saved' else 'stale' end;
end
$$;

revoke all on function public.save_customer_draft(uuid, jsonb, timestamptz) from public, anon, authenticated, service_role;
grant execute on function public.save_customer_draft(uuid, jsonb, timestamptz) to authenticated;

-- «Guardar cliente» borra el cliente sin guardar en la misma transacción (ADR-0056 §7). Mismo cuerpo que la ronda 35
-- más ese borrado, también en el reintento (el cliente ya existía).
create or replace function public.save_new_customer(p_customer jsonb, p_books jsonb, p_down jsonb, p_plan jsonb)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_id uuid := (p_customer ->> 'id')::uuid;
  v_owner uuid;
  v_book jsonb;
  v_public integer;
begin
  if not (select public.is_active_user()) then
    raise exception 'FORBIDDEN: usuario inactivo' using errcode = 'P0001';
  end if;

  select c.owner_id into v_owner from public.customer c where c.id = v_id;
  if found then
    if v_owner = auth.uid() then
      delete from public.customer_draft d where d.id = v_id and d.owner_id = auth.uid();
      return v_id;
    end if;
    raise exception 'CONFLICT: el id ya existe' using errcode = 'P0001';
  end if;

  insert into public.customer (
    id, name, phone, address, info, avatar_emoji, maps_url, latitude, longitude, location_accuracy_m
  )
  values (
    v_id,
    btrim(p_customer ->> 'name'),
    nullif(btrim(p_customer ->> 'phone'), ''),
    nullif(btrim(p_customer ->> 'address'), ''),
    nullif(btrim(p_customer ->> 'info'), ''),
    nullif(p_customer ->> 'avatar_emoji', ''),
    nullif(p_customer ->> 'maps_url', ''),
    (p_customer ->> 'latitude')::numeric,
    (p_customer ->> 'longitude')::numeric,
    (p_customer ->> 'accuracy_m')::integer
  );

  for v_book in select * from jsonb_array_elements(coalesce(p_books, '[]'::jsonb)) loop
    perform public.assign_copy_to_customer(
      (v_book ->> 'copy_id')::uuid, v_id, (v_book ->> 'sold_on')::date
    );
    select c.public_price_snapshot into v_public from public.copy c where c.id = (v_book ->> 'copy_id')::uuid;
    if (v_book ->> 'agreed_price') is not null
      and (v_book ->> 'agreed_price')::integer is distinct from v_public then
      perform public.update_agreed_price((v_book ->> 'copy_id')::uuid, (v_book ->> 'agreed_price')::integer);
    end if;
  end loop;

  if p_down is not null and coalesce((p_down ->> 'amount')::integer, 0) > 0 then
    perform public.set_creation_down_payment(
      (p_down ->> 'payment_id')::uuid,
      v_id,
      (p_down ->> 'amount')::integer,
      (p_down ->> 'method')::public.pay_method,
      (p_down ->> 'paid_on')::date
    );
  end if;

  if p_plan is not null and jsonb_array_length(p_plan) > 0 then
    perform public.apply_payment_plan(v_id, 'replace_all', p_plan);
  end if;

  delete from public.customer_draft d where d.id = v_id and d.owner_id = auth.uid();
  return v_id;
end
$$;
