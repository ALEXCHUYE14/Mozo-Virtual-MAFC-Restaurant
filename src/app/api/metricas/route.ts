import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/server";
import type { MensajeFeed, Metricas } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const VACIAS: Metricas = {
  pedidos_hoy: 0,
  latencia_promedio_ms: 0,
  conversaciones_activas: 0,
  pct_sin_humano: 100,
  mensajes_hoy: 0,
};

/** Métricas públicas para /feria (sin datos personales). */
export async function GET() {
  const db = supabaseAdmin();
  const [met, feed] = await Promise.all([
    db.from("v_metricas_hoy").select("*").maybeSingle(),
    db
      .from("mensajes")
      .select("id, rol, contenido, via, created_at, conversacion:conversaciones(mesa)")
      .in("rol", ["user", "assistant"])
      .order("created_at", { ascending: false })
      .limit(8),
  ]);

  const metricas: Metricas = { ...VACIAS, ...((met.data as Partial<Metricas> | null) ?? {}) };

  type Fila = {
    id: number;
    rol: "user" | "assistant";
    contenido: string;
    via: "ia" | "reglas" | null;
    created_at: string;
    conversacion: { mesa: number } | { mesa: number }[] | null;
  };
  const mensajes: MensajeFeed[] = ((feed.data ?? []) as Fila[]).map((m) => {
    const c = Array.isArray(m.conversacion) ? m.conversacion[0] : m.conversacion;
    const texto = m.contenido.length > 90 ? `${m.contenido.slice(0, 87)}…` : m.contenido;
    return { id: m.id, rol: m.rol, contenido: texto, via: m.via, created_at: m.created_at, mesa: c?.mesa ?? null };
  });

  return NextResponse.json(
    { metricas, mensajes },
    { headers: { "Cache-Control": "no-store" } },
  );
}
