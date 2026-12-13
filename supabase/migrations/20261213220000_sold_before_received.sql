-- Ronda 43 (ADR-0055, BR-GEN-16, BR-COPY-04): un libro se puede vender con fecha anterior a su recibido, y el recibido
-- puede quedar después de la venta. La app avisa y deja continuar. Antes se rechazaba (SOLD_BEFORE_RECEIVED y
-- DATE_AFTER_SALE): una colportora que registró el inventario días después de vender no podía guardar a sus clientes.
-- Siguen las otras dos reglas: ni el recibido ni la venta pueden ser días futuros (Bogotá).
create or replace function public.copy_guard_received_at() returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_sold_day date := (new.sold_at at time zone 'America/Bogota')::date;
  v_received_changed boolean := tg_op = 'INSERT' or new.received_at <> old.received_at;
  v_sold_changed boolean := tg_op = 'INSERT' or new.sold_at is distinct from old.sold_at;
begin
  if v_received_changed and new.received_at > public.today_bogota() then
    raise exception 'DATE_IN_FUTURE: la fecha de recibido no puede ser futura' using errcode = 'P0001';
  end if;
  if new.sold_at is not null and v_sold_changed and v_sold_day > public.today_bogota() then
    raise exception 'SOLD_IN_FUTURE: la fecha de venta no puede ser futura' using errcode = 'P0001';
  end if;
  return new;
end
$$;
