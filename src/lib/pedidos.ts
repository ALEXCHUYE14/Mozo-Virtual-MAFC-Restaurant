import "server-only";
import { supabaseAdmin } from "@/lib/supabase/server";
import { unirItems } from "@/lib/catalogo";
import type { ItemCarrito, PedidoCreado } from "@/lib/types";

const ERRORES: Record<string, string> = {
  PEDIDO_VACIO: "Tu pedido está vacío.",
  DEMASIADOS_ITEMS: "El pedido tiene demasiados productos.",
  CANTIDAD_INVALIDA: "Revisa las cantidades (de 1 a 20 por producto).",
  PRODUCTO_NO_DISPONIBLE: "Uno de los productos ya no está disponible.",
};

export class ErrorPedido extends Error {}

/** Crea el pedido con la RPC atómica. Los precios salen de la BD. */
export async function crearPedido(mesa: number, conversacionId: string | null, items: ItemCarrito[]): Promise<PedidoCreado> {
  const unidos = unirItems(items);
  const { data, error } = await supabaseAdmin().rpc("crear_pedido", {
    p_mesa: mesa,
    p_conversacion_id: conversacionId,
    p_items: unidos,
    p_origen: "chatbot",
  });
  if (error) {
    const clave = Object.keys(ERRORES).find((k) => error.message.includes(k));
    throw new ErrorPedido(clave ? ERRORES[clave] : "No pudimos registrar el pedido. Intenta de nuevo.");
  }
  const d = data as { id: string; numero: number; mesa: number; total: number | string };
  return { id: d.id, numero: Number(d.numero), mesa: Number(d.mesa), total: Number(d.total) };
}

/** Registra la solicitud de atención humana y marca la conversación como derivada. */
export async function derivarAHumano(mesa: number, conversacionId: string, motivo: string): Promise<void> {
  const db = supabaseAdmin();
  await Promise.all([
    db.from("solicitudes_atencion").insert({ mesa, conversacion_id: conversacionId, motivo: motivo.slice(0, 140) }),
    db.from("conversaciones").update({ estado: "derivada" }).eq("id", conversacionId),
  ]);
}

export async function guardarMensaje(
  conversacionId: string,
  rol: "user" | "assistant" | "system",
  contenido: string,
  extra: { latencia_ms?: number; via?: "ia" | "reglas" } = {},
): Promise<void> {
  await supabaseAdmin()
    .from("mensajes")
    .insert({ conversacion_id: conversacionId, rol, contenido: contenido.slice(0, 2000), ...extra });
}

export async function modoReglasForzado(): Promise<boolean> {
  const { data } = await supabaseAdmin().from("config").select("valor").eq("clave", "forzar_reglas").maybeSingle();
  return (data as { valor: unknown } | null)?.valor === true;
}
