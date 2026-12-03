import { NextResponse } from "next/server";
import { z } from "zod";
import { supabaseAdmin } from "@/lib/supabase/server";
import { estadoPedidoSchema } from "@/lib/validacion";

export const runtime = "nodejs";

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const id = z.string().uuid().safeParse(params.id);
  const body = estadoPedidoSchema.safeParse(await req.json().catch(() => null));
  if (!id.success || !body.success) return NextResponse.json({ error: "Datos inválidos" }, { status: 400 });

  const { error } = await supabaseAdmin().from("pedidos").update({ estado: body.data.estado }).eq("id", id.data);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
