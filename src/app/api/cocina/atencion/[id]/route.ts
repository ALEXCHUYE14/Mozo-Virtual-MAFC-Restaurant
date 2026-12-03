import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Marca una solicitud de atención como atendida. */
export async function PATCH(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id: crudo } = await params;
  const id = /^\d{1,12}$/.test(crudo) ? Number(crudo) : 0;
  if (!Number.isSafeInteger(id) || id <= 0) return NextResponse.json({ error: "Id inválido" }, { status: 400 });

  const { error } = await supabaseAdmin().from("solicitudes_atencion").update({ atendida: true }).eq("id", id);
  if (error) {
    console.error("[mozo-virtual] atender solicitud:", error.message);
    return NextResponse.json({ error: "No se pudo actualizar." }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
