-- =====================================================================
-- Mozo Virtual · 003 Permisos de la API
-- Los proyectos nuevos de Supabase ya NO dan permisos automáticos sobre
-- las tablas a los roles de la API. Sin esto el servidor recibe
-- "permission denied" (42501) y el chat muestra "No pudimos conectar".
-- Ejecutar en Supabase > SQL Editor > Run. Es idempotente.
-- =====================================================================

-- El servidor (service_role) necesita acceso completo a las tablas de la app.
grant usage on schema public to service_role;
grant select, insert, update, delete on
  public.categorias,
  public.productos,
  public.conversaciones,
  public.mensajes,
  public.pedidos,
  public.pedido_items,
  public.solicitudes_atencion,
  public.config
to service_role;
grant select on public.v_metricas_hoy to service_role;
grant usage, select on all sequences in schema public to service_role;

-- La carta es pública (lectura solamente; RLS ya limita qué filas se ven).
grant usage on schema public to anon, authenticated;
grant select on public.categorias, public.productos to anon, authenticated;
