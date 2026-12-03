-- =====================================================================
-- Mozo Virtual · 002 Endurecimiento de seguridad
-- Ejecutar DESPUÉS de 001_mozo_virtual.sql (Supabase > SQL Editor > Run).
-- Es idempotente: se puede correr más de una vez.
-- =====================================================================

-- 1. search_path fijo también en la función del trigger (aviso del linter de Supabase)
create or replace function public.tg_pedido_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- 2. Validaciones también en la base de datos (defensa en profundidad)
do $$
begin
  begin
    alter table public.pedidos add constraint pedidos_mesa_rango check (mesa between 1 and 200) not valid;
  exception when duplicate_object then null; end;
  begin
    alter table public.solicitudes_atencion add constraint solicitudes_mesa_rango check (mesa between 1 and 200) not valid;
  exception when duplicate_object then null; end;
  begin
    alter table public.mensajes add constraint mensajes_largo check (char_length(contenido) <= 2000) not valid;
  exception when duplicate_object then null; end;
  begin
    alter table public.pedido_items add constraint pedido_items_nota_largo check (nota is null or char_length(nota) <= 140) not valid;
  exception when duplicate_object then null; end;
end $$;

-- 3. crear_pedido: valida la mesa y que la conversación sea de esa mesa
create or replace function public.crear_pedido(
  p_mesa            int,
  p_conversacion_id uuid,
  p_items           jsonb,
  p_origen          text default 'chatbot'
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_pedido public.pedidos;
  v_item   jsonb;
  v_prod   public.productos;
  v_cant   int;
  v_total  numeric(10,2) := 0;
begin
  if p_mesa is null or p_mesa < 1 or p_mesa > 200 then
    raise exception 'MESA_INVALIDA';
  end if;
  if p_conversacion_id is not null and not exists (
    select 1 from public.conversaciones c
     where c.id = p_conversacion_id and c.mesa = p_mesa and c.estado <> 'cerrada'
  ) then
    raise exception 'CONVERSACION_INVALIDA';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'PEDIDO_VACIO';
  end if;
  if jsonb_array_length(p_items) > 30 then
    raise exception 'DEMASIADOS_ITEMS';
  end if;

  insert into public.pedidos(mesa, conversacion_id, origen)
  values (p_mesa, p_conversacion_id, coalesce(p_origen, 'chatbot'))
  returning * into v_pedido;

  for v_item in select value from jsonb_array_elements(p_items) loop
    if jsonb_typeof(v_item) <> 'object'
       or jsonb_typeof(v_item->'producto_id') <> 'number'
       or jsonb_typeof(v_item->'cantidad') <> 'number' then
      raise exception 'CANTIDAD_INVALIDA';
    end if;

    v_cant := (v_item->>'cantidad')::int;
    if v_cant < 1 or v_cant > 20 then
      raise exception 'CANTIDAD_INVALIDA';
    end if;

    select * into v_prod
      from public.productos
     where id = (v_item->>'producto_id')::bigint
       for share;

    if not found or not v_prod.disponible then
      raise exception 'PRODUCTO_NO_DISPONIBLE';
    end if;

    insert into public.pedido_items(pedido_id, producto_id, cantidad, precio_unitario, nota)
    values (v_pedido.id, v_prod.id, v_cant, v_prod.precio,
            left(nullif(trim(coalesce(v_item->>'nota', '')), ''), 140));

    v_total := v_total + (v_prod.precio * v_cant);
  end loop;

  update public.pedidos set total = v_total where id = v_pedido.id;

  return jsonb_build_object(
    'id', v_pedido.id,
    'numero', v_pedido.numero,
    'mesa', v_pedido.mesa,
    'total', v_total
  );
end;
$$;

revoke all on function public.crear_pedido(int, uuid, jsonb, text) from public, anon, authenticated;
grant execute on function public.crear_pedido(int, uuid, jsonb, text) to service_role;

-- 4. Índice para el límite de pedidos por conversación
create index if not exists pedidos_conv_fecha_idx on public.pedidos(conversacion_id, created_at desc);
create index if not exists solicitudes_pendientes_idx on public.solicitudes_atencion(mesa) where atendida = false;
