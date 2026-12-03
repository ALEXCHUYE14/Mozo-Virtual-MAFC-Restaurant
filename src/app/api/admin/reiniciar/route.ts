import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/server";

export const runtime = "nodejs";

/** Borra pedidos, mensajes y conversaciones para empezar la demo limpia. */
export async function POST() {
  const { error } = await supabaseAdmin().rpc("reiniciar_demo");
  if (error) {
    console.error("[mozo-virtual] admin:", error.message);
    return NextResponse.json({ error: "No se pudo completar la operación." }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
