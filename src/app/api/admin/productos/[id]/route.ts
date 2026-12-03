import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/server";
import { invalidarCarta } from "@/lib/catalogo";
import { productoPatchSchema } from "@/lib/validacion";

export const runtime = "nodejs";

function idValido(v: string): number | null {
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : null;
}

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const id = idValido(params.id);
  const parsed = productoPatchSchema.safeParse(await req.json().catch(() => null));
  if (!id || !parsed.success) return NextResponse.json({ error: "Datos inválidos" }, { status: 400 });

  const { error } = await supabaseAdmin().from("productos").update(parsed.data).eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  invalidarCarta();
  return NextResponse.json({ ok: true });
}

export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  const id = idValido(params.id);
  if (!id) return NextResponse.json({ error: "Id inválido" }, { status: 400 });

  const db = supabaseAdmin();
  const { error } = await db.from("productos").delete().eq("id", id);
  if (error) {
    // Si ya tiene pedidos, no se borra: se oculta de la carta
    const { error: e2 } = await db.from("productos").update({ disponible: false }).eq("id", id);
    if (e2) return NextResponse.json({ error: e2.message }, { status: 500 });
    invalidarCarta();
    return NextResponse.json({ ok: true, oculto: true });
  }
  invalidarCarta();
  return NextResponse.json({ ok: true });
}
