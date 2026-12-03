import { NextResponse } from "next/server";
import { crearPedido, ErrorPedido, guardarMensaje } from "@/lib/pedidos";
import { pedidoSchema } from "@/lib/validacion";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Confirmación directa desde el botón "Confirmar pedido" del carrito. */
export async function POST(req: Request) {
  const parsed = pedidoSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Pedido inválido" }, { status: 400 });
  const { conversacionId, mesa, items } = parsed.data;

  try {
    const pedido = await crearPedido(mesa, conversacionId, items);
    if (conversacionId) {
      await guardarMensaje(
        conversacionId,
        "assistant",
        `¡Listo! Tu pedido #${pedido.numero} ya está en cocina. Total S/ ${pedido.total.toFixed(2)}. 👨‍🍳`,
        { via: "reglas" },
      );
    }
    return NextResponse.json({ pedido });
  } catch (e) {
    const msg = e instanceof ErrorPedido ? e.message : "No pudimos registrar el pedido.";
    return NextResponse.json({ error: msg }, { status: 422 });
  }
}
