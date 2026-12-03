import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/server";

export const runtime = "nodejs";

/** Borra pedidos, mensajes y conversaciones para empezar la demo limpia. */
export async function POST() {
  const { error } = await supabaseAdmin().rpc("reiniciar_demo");
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
