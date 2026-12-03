-- =====================================================================
-- Mozo Virtual · MAFC Restaurant
-- Migración completa: tablas, RLS, RPC, vista de métricas, realtime y seed
-- Desarrollado por MAFC SOFTWARE EIRL
--
-- Cómo usar: Supabase > SQL Editor > New query > pegar todo > Run.
-- Usa un proyecto de Supabase SOLO para la demo.
-- =====================================================================

-- gen_random_uuid() viene incluido en PostgreSQL 13+ (Supabase usa 15+)

-- ---------------------------------------------------------------------
-- 1. TABLAS
-- ---------------------------------------------------------------------
create table if not exists public.categorias (
  id      bigint generated always as identity primary key,
  nombre  text not null unique,
  emoji   text not null default '🍽️',
  orden   int  not null default 0
);

create table if not exists public.productos (
  id           bigint generated always as identity primary key,
  categoria_id bigint not null references public.categorias(id) on delete restrict,
  nombre       text not null,
  descripcion  text not null default '',
  precio       numeric(10,2) not null check (precio >= 0),
  foto_url     text,
  disponible   boolean not null default true,
  etiquetas    text[] not null default '{}',
  -- Palabras con las que el cliente pide el plato (las usa el motor por reglas)
  alias        text[] not null default '{}',
  orden        int not null default 0,
  created_at   timestamptz not null default now()
);
create index if not exists productos_categoria_idx on public.productos(categoria_id);

create table if not exists public.conversaciones (
  id         uuid primary key default gen_random_uuid(),
  mesa       int not null check (mesa between 1 and 200),
  estado     text not null default 'activa' check (estado in ('activa','derivada','cerrada')),
  created_at timestamptz not null default now()
);

create table if not exists public.mensajes (
  id              bigint generated always as identity primary key,
  conversacion_id uuid not null references public.conversaciones(id) on delete cascade,
  rol             text not null check (rol in ('user','assistant','system')),
  contenido       text not null,
  latencia_ms     int,
  via             text check (via in ('ia','reglas')),
  created_at      timestamptz not null default now()
);
create index if not exists mensajes_conv_idx on public.mensajes(conversacion_id, created_at);
create index if not exists mensajes_fecha_idx on public.mensajes(created_at desc);

create table if not exists public.pedidos (
  id              uuid primary key default gen_random_uuid(),
  numero          serial,
  mesa            int not null,
  conversacion_id uuid references public.conversaciones(id) on delete set null,
  estado          text not null default 'nuevo' check (estado in ('nuevo','preparacion','listo','entregado')),
  total           numeric(10,2) not null default 0,
  origen          text not null default 'chatbot' check (origen in ('chatbot','pos')),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index if not exists pedidos_fecha_idx on public.pedidos(created_at desc);

create table if not exists public.pedido_items (
  id              bigint generated always as identity primary key,
  pedido_id       uuid not null references public.pedidos(id) on delete cascade,
  producto_id     bigint not null references public.productos(id) on delete restrict,
  cantidad        int not null check (cantidad between 1 and 20),
  precio_unitario numeric(10,2) not null,
  nota            text
);
create index if not exists pedido_items_pedido_idx on public.pedido_items(pedido_id);

create table if not exists public.solicitudes_atencion (
  id              bigint generated always as identity primary key,
  mesa            int not null,
  conversacion_id uuid references public.conversaciones(id) on delete set null,
  motivo          text,
  atendida        boolean not null default false,
  created_at      timestamptz not null default now()
);

create table if not exists public.config (
  clave text primary key,
  valor jsonb not null
);
insert into public.config(clave, valor) values ('forzar_reglas', 'false'::jsonb)
on conflict (clave) do nothing;

-- ---------------------------------------------------------------------
-- 2. SEGURIDAD (RLS)
-- El público (anon) SOLO puede leer la carta. Todo lo demás pasa por
-- el servidor de Next.js con la service_role key.
-- ---------------------------------------------------------------------
alter table public.categorias           enable row level security;
alter table public.productos            enable row level security;
alter table public.conversaciones       enable row level security;
alter table public.mensajes             enable row level security;
alter table public.pedidos              enable row level security;
alter table public.pedido_items         enable row level security;
alter table public.solicitudes_atencion enable row level security;
alter table public.config               enable row level security;

drop policy if exists "carta_publica_categorias" on public.categorias;
create policy "carta_publica_categorias" on public.categorias
  for select to anon, authenticated using (true);

drop policy if exists "carta_publica_productos" on public.productos;
create policy "carta_publica_productos" on public.productos
  for select to anon, authenticated using (disponible = true);

-- ---------------------------------------------------------------------
-- 3. RPC ATÓMICA: crear_pedido
-- Los precios SIEMPRE se toman de la base de datos.
-- ---------------------------------------------------------------------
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
    v_cant := coalesce((v_item->>'cantidad')::int, 0);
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

-- ---------------------------------------------------------------------
-- 4. RPC: reiniciar_demo (botón en /admin)
-- ---------------------------------------------------------------------
create or replace function public.reiniciar_demo()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  truncate table public.pedido_items, public.pedidos, public.solicitudes_atencion,
                 public.mensajes, public.conversaciones restart identity cascade;
  alter sequence public.pedidos_numero_seq restart with 1;
  perform realtime.send(jsonb_build_object('motivo', 'reinicio'), 'reinicio', 'cocina', false);
  perform realtime.send(jsonb_build_object('motivo', 'reinicio'), 'actualizar', 'feria', false);
end;
$$;

-- Solo el servidor (service_role) puede ejecutar las RPC
revoke all on function public.crear_pedido(int, uuid, jsonb, text) from public, anon, authenticated;
revoke all on function public.reiniciar_demo() from public, anon, authenticated;
grant execute on function public.crear_pedido(int, uuid, jsonb, text) to service_role;
grant execute on function public.reiniciar_demo() to service_role;

-- ---------------------------------------------------------------------
-- 5. VISTA DE MÉTRICAS (hora de Lima)
-- ---------------------------------------------------------------------
create or replace view public.v_metricas_hoy
with (security_invoker = true) as
with hoy as (
  select (now() at time zone 'America/Lima')::date as d
)
select
  (select count(*) from public.pedidos p, hoy
    where (p.created_at at time zone 'America/Lima')::date = hoy.d)::int                    as pedidos_hoy,
  (select coalesce(round(avg(m.latencia_ms)), 0) from public.mensajes m, hoy
    where m.rol = 'assistant' and m.latencia_ms is not null
      and (m.created_at at time zone 'America/Lima')::date = hoy.d)::int                    as latencia_promedio_ms,
  (select count(distinct m.conversacion_id) from public.mensajes m
    where m.created_at > now() - interval '10 minutes')::int                                as conversaciones_activas,
  (select coalesce(round(100.0 * count(*) filter (where c.estado <> 'derivada')
                         / nullif(count(*), 0)), 100)
     from public.conversaciones c, hoy
    where (c.created_at at time zone 'America/Lima')::date = hoy.d
      and exists (select 1 from public.mensajes m where m.conversacion_id = c.id and m.rol = 'user'))::int
                                                                                            as pct_sin_humano,
  (select count(*) from public.mensajes m, hoy
    where m.rol = 'user' and (m.created_at at time zone 'America/Lima')::date = hoy.d)::int as mensajes_hoy;

revoke all on public.v_metricas_hoy from anon, authenticated;

-- ---------------------------------------------------------------------
-- 6. REALTIME (Broadcast desde la base de datos)
-- Las pantallas /cocina y /feria se suscriben a canales públicos
-- "cocina" y "feria". Solo reciben un aviso; los datos se piden al
-- servidor. Así no se expone ninguna tabla al público.
-- ---------------------------------------------------------------------
create or replace function public.tg_avisar_cocina()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_table_name = 'pedidos' then
    perform realtime.send(
      jsonb_build_object('id', new.id, 'numero', new.numero, 'mesa', new.mesa, 'estado', new.estado, 'op', tg_op),
      'pedido', 'cocina', false);
  elsif tg_table_name = 'solicitudes_atencion' then
    perform realtime.send(
      jsonb_build_object('id', new.id, 'mesa', new.mesa, 'atendida', new.atendida, 'op', tg_op),
      'atencion', 'cocina', false);
  end if;
  perform realtime.send(jsonb_build_object('tabla', tg_table_name), 'actualizar', 'feria', false);
  return new;
end;
$$;

create or replace function public.tg_avisar_feria()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform realtime.send(jsonb_build_object('tabla', tg_table_name), 'actualizar', 'feria', false);
  return new;
end;
$$;

create or replace function public.tg_pedido_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists pedidos_updated_at on public.pedidos;
create trigger pedidos_updated_at before update on public.pedidos
  for each row execute function public.tg_pedido_updated_at();

drop trigger if exists pedidos_avisar on public.pedidos;
create trigger pedidos_avisar after insert or update on public.pedidos
  for each row execute function public.tg_avisar_cocina();

drop trigger if exists atencion_avisar on public.solicitudes_atencion;
create trigger atencion_avisar after insert or update on public.solicitudes_atencion
  for each row execute function public.tg_avisar_cocina();

drop trigger if exists mensajes_avisar on public.mensajes;
create trigger mensajes_avisar after insert on public.mensajes
  for each row execute function public.tg_avisar_feria();

-- (Opcional) también se publican en supabase_realtime por si luego
-- quieres usar postgres_changes con usuarios autenticados.
do $$
begin
  begin alter publication supabase_realtime add table public.pedidos; exception when others then null; end;
  begin alter publication supabase_realtime add table public.solicitudes_atencion; exception when others then null; end;
  begin alter publication supabase_realtime add table public.mensajes; exception when others then null; end;
end $$;

-- ---------------------------------------------------------------------
-- 7. SEED · Carta piurana
-- ---------------------------------------------------------------------
insert into public.categorias(nombre, emoji, orden) values
  ('Ceviches y frescos', '🐟', 1),
  ('Platos de fondo',    '🍲', 2),
  ('Entradas',           '🥔', 3),
  ('Bebidas',            '🥤', 4),
  ('Postres',            '🍮', 5)
on conflict (nombre) do nothing;

insert into public.productos(categoria_id, nombre, descripcion, precio, etiquetas, alias, orden)
select c.id, p.nombre, p.descripcion, p.precio, p.etiquetas, p.alias, p.orden
from (values
  ('Ceviches y frescos', 'Ceviche de pescado',   'Pescado del día en limón piurano, ají limo, camote y cancha.', 28.00, array['pescado','picante','recomendado','frio'], array['ceviche de pescado','ceviche','cebiche'], 1),
  ('Ceviches y frescos', 'Ceviche mixto',        'Pescado, pulpo, calamar y langostinos en leche de tigre.',       34.00, array['pescado','mariscos','picante'],           array['ceviche mixto','cebiche mixto','mixto'], 2),
  ('Ceviches y frescos', 'Leche de tigre',       'Vaso bien levantador con trocitos de pescado y chicharrón.',     15.00, array['pescado','picante'],                      array['leche de tigre'], 3),
  ('Ceviches y frescos', 'Chicharrón de pescado','Trozos crocantes con yuca frita y salsa criolla.',               26.00, array['pescado','frito'],                        array['chicharron de pescado','chicharron'], 4),
  ('Platos de fondo',    'Arroz con mariscos',   'Arroz norteño al ají panca con mariscos frescos.',               30.00, array['mariscos','recomendado'],                 array['arroz con mariscos','arroz'], 1),
  ('Platos de fondo',    'Seco de chabelo',      'Clásico piurano: plátano verde, cecina y chifles.',              25.00, array['carne','tipico','recomendado'],           array['seco de chabelo','chabelo','seco'], 2),
  ('Platos de fondo',    'Majarisco',            'Majado de plátano con mariscos al estilo de Paita.',             32.00, array['mariscos','tipico'],                      array['majarisco'], 3),
  ('Platos de fondo',    'Sudado de pescado',    'Pescado al vapor con tomate, cebolla y chicha de jora.',          27.00, array['pescado','caliente'],                     array['sudado de pescado','sudado'], 4),
  ('Entradas',           'Causa limeña',         'Papa amarilla al ají con relleno de pollo y palta.',              16.00, array['frio','pollo'],                           array['causa limena','causa'], 1),
  ('Entradas',           'Chifles',              'Porción de chifles piuranos con zarza.',                          8.00, array['vegetariano','snack'],                    array['chifles','chifle'], 2),
  ('Bebidas',            'Chicha morada',        'Jarra de 1 L, preparada en casa con maíz morado.',               10.00, array['bebida','sin alcohol','recomendado'],     array['chicha morada','chicha'], 1),
  ('Bebidas',            'Limonada frozen',      'Limonada frappé con hierbabuena, 500 ml.',                        9.00, array['bebida','sin alcohol'],                   array['limonada frozen','limonada'], 2),
  ('Bebidas',            'Inca Kola 500 ml',     'Gaseosa personal bien helada.',                                   5.00, array['bebida','gaseosa','sin alcohol'],         array['inca kola','incakola','gaseosa'], 3),
  ('Bebidas',            'Cerveza Pilsen 620 ml','Cerveza nacional bien helada.',                                  10.00, array['bebida','alcohol'],                       array['cerveza pilsen','cerveza','pilsen','chela'], 4),
  ('Postres',            'Natillas piuranas',    'Dulce tradicional de leche de cabra y chancaca.',                 9.00, array['postre','tipico'],                        array['natillas piuranas','natillas','natilla','postre'], 1)
) as p(categoria, nombre, descripcion, precio, etiquetas, alias, orden)
join public.categorias c on c.nombre = p.categoria
where not exists (select 1 from public.productos x where x.nombre = p.nombre);
