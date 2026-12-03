import { NextResponse } from "next/server";
import { z } from "zod";
import { supabaseAdmin } from "@/lib/supabase/server";
import { modeloIA } from "@/lib/ia";
import { modoReglasForzado } from "@/lib/pedidos";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({
    forzarReglas: await modoReglasForzado(),
    iaConfigurada: modeloIA() !== null,
    proveedor: process.env.AI_PROVIDER ?? "google",
  });
}

const schema = z.object({ forzarReglas: z.boolean() });

export async function POST(req: Request) {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Datos inválidos" }, { status: 400 });
  const { error } = await supabaseAdmin()
    .from("config")
    .upsert({ clave: "forzar_reglas", valor: parsed.data.forzarReglas });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
