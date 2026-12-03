import { NextResponse } from "next/server";
import { z } from "zod";
import { supabaseAdmin } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.object({
  mesa: z.number().int().min(1).max(200),
  conversacionId: z.string().uuid().nullable().optional(),
});

/** Crea (o reutiliza) la conversación de una mesa. */
export async function POST(req: Request) {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Mesa inválida" }, { status: 400 });
  const { mesa, conversacionId } = parsed.data;
  const db = supabaseAdmin();

  if (conversacionId) {
    const { data } = await db
      .from("conversaciones")
      .select("id")
      .eq("id", conversacionId)
      .eq("mesa", mesa)
      .neq("estado", "cerrada")
      .maybeSingle();
    if (data) return NextResponse.json({ id: (data as { id: string }).id, nueva: false });
  }

  const { data, error } = await db.from("conversaciones").insert({ mesa }).select("id").single();
  if (error || !data) return NextResponse.json({ error: "No se pudo iniciar el chat" }, { status: 500 });
  return NextResponse.json({ id: (data as { id: string }).id, nueva: true });
}
