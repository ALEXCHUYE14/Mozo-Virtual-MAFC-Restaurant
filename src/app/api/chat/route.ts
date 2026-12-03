import { NextResponse } from "next/server";
import type { ModelMessage } from "ai";
import { supabaseAdmin } from "@/lib/supabase/server";
import { obtenerCarta } from "@/lib/catalogo";
import { responderConReglas } from "@/lib/reglas";
import { modeloIA, responderConIA, TIMEOUT_IA_MS } from "@/lib/ia";
import { crearPedido, derivarAHumano, ErrorPedido, guardarMensaje, modoReglasForzado } from "@/lib/pedidos";
import { chatSchema } from "@/lib/validacion";
import type { DecisionBot, PedidoCreado, RespuestaChat, Via } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 20;

const LIMITE_POR_MINUTO = 20;

function conTimeout<T>(promesa: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error("IA_TIMEOUT")), ms);
    promesa.then(
      (v) => {
        clearTimeout(t);
        resolve(v);
      },
      (e: unknown) => {
        clearTimeout(t);
        reject(e);
      },
    );
  });
}

export async function POST(req: Request) {
  const cuerpo: unknown = await req.json().catch(() => null);
  const parsed = chatSchema.safeParse(cuerpo);
  if (!parsed.success) {
    return NextResponse.json({ error: "Mensaje inválido" }, { status: 400 });
  }
  const { conversacionId, mesa, mensaje, carrito } = parsed.data;
  const db = supabaseAdmin();

  // Conversación válida + rate limit
  const haceUnMinuto = new Date(Date.now() - 60_000).toISOString();
  const [conv, recientes] = await Promise.all([
    db.from("conversaciones").select("id, mesa").eq("id", conversacionId).maybeSingle(),
    db
      .from("mensajes")
      .select("id", { count: "exact", head: true })
      .eq("conversacion_id", conversacionId)
      .eq("rol", "user")
      .gte("created_at", haceUnMinuto),
  ]);
  if (!conv.data) {
    return NextResponse.json({ error: "Conversación no encontrada" }, { status: 404 });
  }
  if ((recientes.count ?? 0) >= LIMITE_POR_MINUTO) {
    return NextResponse.json(
      { error: "Vas muy rápido 😅. Espera unos segundos y vuelve a escribir." },
      { status: 429 },
    );
  }

  const [carta, forzado, historialRes] = await Promise.all([
    obtenerCarta(),
    modoReglasForzado(),
    db
      .from("mensajes")
      .select("rol, contenido")
      .eq("conversacion_id", conversacionId)
      .in("rol", ["user", "assistant"])
      .order("created_at", { ascending: false })
      .limit(10),
  ]);
  await guardarMensaje(conversacionId, "user", mensaje);

  const historial: ModelMessage[] = ((historialRes.data ?? []) as Array<{ rol: string; contenido: string }>)
    .reverse()
    .map((m) => (m.rol === "user" ? { role: "user", content: m.contenido } : { role: "assistant", content: m.contenido }));

  const inicio = performance.now();
  let decision: DecisionBot;
  let via: Via = "reglas";

  if (!forzado && modeloIA()) {
    const control = new AbortController();
    try {
      decision = await conTimeout(
        responderConIA({ mensaje, historial, carta, carrito, mesa, signal: control.signal }),
        TIMEOUT_IA_MS,
      );
      via = "ia";
    } catch (e) {
      control.abort();
      console.warn("[mozo-virtual] IA no disponible, uso modo reglas:", e instanceof Error ? e.message : e);
      decision = responderConReglas(mensaje, carta, carrito);
    }
  } else {
    decision = responderConReglas(mensaje, carta, carrito);
  }

  // Efectos en la BD (los ejecuta SIEMPRE el servidor, nunca la IA)
  let pedido: PedidoCreado | null = null;
  let texto = decision.texto;
  let agregar = decision.agregar;

  if (decision.confirmar) {
    try {
      pedido = await crearPedido(mesa, conversacionId, [...carrito, ...decision.agregar]);
      agregar = [];
    } catch (e) {
      texto = e instanceof ErrorPedido ? e.message : "No pudimos enviar tu pedido. Intenta de nuevo, por favor.";
    }
  }

  if (decision.derivar) {
    await derivarAHumano(mesa, conversacionId, decision.derivar.motivo);
  }

  const latenciaMs = Math.round(performance.now() - inicio);
  await guardarMensaje(conversacionId, "assistant", texto, { latencia_ms: latenciaMs, via });

  const respuesta: RespuestaChat = {
    texto,
    productos: decision.productos,
    agregar,
    pedido,
    derivado: Boolean(decision.derivar),
    quickReplies: decision.quickReplies,
    via,
    latenciaMs,
  };
  return NextResponse.json(respuesta);
}
