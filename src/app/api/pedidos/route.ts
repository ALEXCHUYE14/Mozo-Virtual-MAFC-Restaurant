import { NextResponse } from "next/server";
import { conversacionDeMesa, crearPedido, ErrorPedido, guardarMensaje } from "@/lib/pedidos";
import { ipCliente, permitir } from "@/lib/limite";
import { pedidoSchema } from "@/lib/validacion";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Confirmación directa desde el botón "Confirmar pedido" del carrito. */
export async function POST(req: Request) {
  if (!permitir(`pedido:${ipCliente(req)}`, 10, 10 * 60_000)) {
    return NextResponse.json({ error: "Demasiados pedidos seguidos. Llama al mozo, por favor." }, { status: 429 });
  }
  const parsed = pedidoSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Pedido inválido" }, { status: 400 });
  const { conversacionId, mesa, items } = parsed.data;

  try {
    // El pedido solo se acepta si la conversación es real y es de esa mesa
    const conv = await conversacionDeMesa(conversacionId, mesa);
    if (!conv) {
      return NextResponse.json({ error: "Tu sesión expiró. Recarga la página para seguir pidiendo." }, { status: 409 });
    }
    const pedido = await crearPedido(mesa, conv.id, items);
    await guardarMensaje(
      conv.id,
      "assistant",
      `¡Listo! Tu pedido #${pedido.numero} ya está en cocina. Total S/ ${pedido.total.toFixed(2)}. 👨‍🍳`,
      { via: "reglas" },
    );
    return NextResponse.json({ pedido });
  } catch (e) {
    if (!(e instanceof ErrorPedido)) console.error("[mozo-virtual] /api/pedidos:", e);
    const msg = e instanceof ErrorPedido ? e.message : "No pudimos registrar el pedido.";
    return NextResponse.json({ error: msg }, { status: 422 });
  }
}
