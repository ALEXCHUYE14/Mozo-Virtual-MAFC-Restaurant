import "server-only";
import { supabaseAdmin } from "@/lib/supabase/server";
import { unirItems } from "@/lib/catalogo";
import type { ItemCarrito, PedidoCreado } from "@/lib/types";

const ERRORES: Record<string, string> = {
  PEDIDO_VACIO: "Tu pedido está vacío.",
  DEMASIADOS_ITEMS: "El pedido tiene demasiados productos.",
  CANTIDAD_INVALIDA: "Revisa las cantidades (de 1 a 20 por producto).",
  PRODUCTO_NO_DISPONIBLE: "Uno de los productos ya no está disponible.",
  MESA_INVALIDA: "La mesa no es válida.",
  CONVERSACION_INVALIDA: "Tu sesión expiró. Recarga la página para seguir pidiendo.",
};

export class ErrorPedido extends Error {}

export interface ConversacionValida {
  id: string;
  mesa: number;
  estado: "activa" | "derivada" | "cerrada";
}

/**
 * Devuelve la conversación solo si existe, pertenece a ESA mesa y no está cerrada.
 * Evita que alguien use un id ajeno para pedir a nombre de otra mesa.
 */
export async function conversacionDeMesa(conversacionId: string, mesa: number): Promise<ConversacionValida | null> {
  const { data, error } = await supabaseAdmin()
    .from("conversaciones")
    .select("id, mesa, estado")
    .eq("id", conversacionId)
    .eq("mesa", mesa)
    .neq("estado", "cerrada")
    .maybeSingle();
  if (error || !data) return null;
  return data as ConversacionValida;
}

/** Cuántos pedidos hizo la conversación en los últimos `minutos`. */
export async function pedidosRecientes(conversacionId: string, minutos: number): Promise<number> {
  const desde = new Date(Date.now() - minutos * 60_000).toISOString();
  const { count } = await supabaseAdmin()
    .from("pedidos")
    .select("id", { count: "exact", head: true })
    .eq("conversacion_id", conversacionId)
    .gte("created_at", desde);
  return count ?? 0;
}

export const MAX_PEDIDOS_10_MIN = 6;

/** Crea el pedido con la RPC atómica. Los precios salen de la BD. */
export async function crearPedido(mesa: number, conversacionId: string | null, items: ItemCarrito[]): Promise<PedidoCreado> {
  if (conversacionId && (await pedidosRecientes(conversacionId, 10)) >= MAX_PEDIDOS_10_MIN) {
    throw new ErrorPedido("Ya enviaste varios pedidos seguidos. Si necesitas algo más, llama al mozo. 🙋");
  }
  const unidos = unirItems(items);
  const { data, error } = await supabaseAdmin().rpc("crear_pedido", {
    p_mesa: mesa,
    p_conversacion_id: conversacionId,
    p_items: unidos,
    p_origen: "chatbot",
  });
  if (error || !data) {
    const clave = error ? Object.keys(ERRORES).find((k) => error.message.includes(k)) : undefined;
    if (!clave) console.error("[mozo-virtual] crear_pedido falló:", error?.message ?? "sin datos");
    throw new ErrorPedido(clave ? ERRORES[clave]! : "No pudimos registrar el pedido. Intenta de nuevo.");
  }
  const d = data as { id: string; numero: number; mesa: number; total: number | string };
  return { id: d.id, numero: Number(d.numero), mesa: Number(d.mesa), total: Number(d.total) };
}

/**
 * Registra la solicitud de atención humana y marca la conversación como derivada.
 * Si la mesa ya tiene una solicitud pendiente no se duplica (evita spam en cocina).
 */
export async function derivarAHumano(mesa: number, conversacionId: string, motivo: string): Promise<void> {
  const db = supabaseAdmin();
  const { count } = await db
    .from("solicitudes_atencion")
    .select("id", { count: "exact", head: true })
    .eq("mesa", mesa)
    .eq("atendida", false);
  const tareas: PromiseLike<unknown>[] = [db.from("conversaciones").update({ estado: "derivada" }).eq("id", conversacionId)];
  if ((count ?? 0) === 0) {
    tareas.push(db.from("solicitudes_atencion").insert({ mesa, conversacion_id: conversacionId, motivo: motivo.slice(0, 140) }));
  }
  const resultados = await Promise.allSettled(tareas);
  for (const r of resultados) {
    if (r.status === "rejected") console.error("[mozo-virtual] derivar falló:", r.reason);
  }
}

export async function guardarMensaje(
  conversacionId: string,
  rol: "user" | "assistant" | "system",
  contenido: string,
  extra: { latencia_ms?: number; via?: "ia" | "reglas" } = {},
): Promise<void> {
  const { error } = await supabaseAdmin()
    .from("mensajes")
    .insert({ conversacion_id: conversacionId, rol, contenido: contenido.slice(0, 2000), ...extra });
  if (error) console.error("[mozo-virtual] no se guardó el mensaje:", error.message);
}

export async function modoReglasForzado(): Promise<boolean> {
  const { data } = await supabaseAdmin().from("config").select("valor").eq("clave", "forzar_reglas").maybeSingle();
  return (data as { valor: unknown } | null)?.valor === true;
}
