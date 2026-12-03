import { NextResponse } from "next/server";
import { z } from "zod";
import { supabaseAdmin } from "@/lib/supabase/server";
import { conversacionDeMesa } from "@/lib/pedidos";
import { ipCliente, permitir } from "@/lib/limite";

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

  try {
    if (conversacionId) {
      const conv = await conversacionDeMesa(conversacionId, mesa);
      if (conv) return NextResponse.json({ id: conv.id, nueva: false });
    }

    // Freno a la creación masiva de conversaciones desde una misma IP
    if (!permitir(`conv:${ipCliente(req)}`, 20, 10 * 60_000)) {
      return NextResponse.json({ error: "Demasiados intentos. Espera un momento." }, { status: 429 });
    }

    const { data, error } = await supabaseAdmin().from("conversaciones").insert({ mesa }).select("id").single();
    if (error || !data) throw new Error(error?.message ?? "sin datos");
    return NextResponse.json({ id: (data as { id: string }).id, nueva: true });
  } catch (e) {
    console.error("[mozo-virtual] /api/conversacion:", e);
    return NextResponse.json({ error: "No se pudo iniciar el chat" }, { status: 500 });
  }
}
