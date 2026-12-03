import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/server";
import { invalidarCarta } from "@/lib/catalogo";
import { productoPatchSchema } from "@/lib/validacion";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface Contexto {
  params: Promise<{ id: string }>;
}

function idValido(v: string): number | null {
  if (!/^\d{1,12}$/.test(v)) return null;
  const n = Number(v);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

export async function PATCH(req: Request, { params }: Contexto) {
  const id = idValido((await params).id);
  const parsed = productoPatchSchema.safeParse(await req.json().catch(() => null));
  if (!id || !parsed.success) {
    const msg = parsed.success ? "Id inválido" : (parsed.error.issues[0]?.message ?? "Datos inválidos");
    return NextResponse.json({ error: msg }, { status: 400 });
  }
  if (Object.keys(parsed.data).length === 0) return NextResponse.json({ error: "Nada que actualizar" }, { status: 400 });

  const { data, error } = await supabaseAdmin().from("productos").update(parsed.data).eq("id", id).select("id");
  if (error) {
    console.error("[mozo-virtual] editar producto:", error.message);
    return NextResponse.json({ error: "No se pudo guardar el producto." }, { status: 500 });
  }
  if (!data?.length) return NextResponse.json({ error: "Producto no encontrado" }, { status: 404 });
  invalidarCarta();
  return NextResponse.json({ ok: true });
}

export async function DELETE(_req: Request, { params }: Contexto) {
  const id = idValido((await params).id);
  if (!id) return NextResponse.json({ error: "Id inválido" }, { status: 400 });

  const db = supabaseAdmin();
  const { error } = await db.from("productos").delete().eq("id", id);
  if (error) {
    // 23503 = tiene pedidos asociados: no se borra, se oculta de la carta
    if (error.code !== "23503") {
      console.error("[mozo-virtual] eliminar producto:", error.message);
      return NextResponse.json({ error: "No se pudo eliminar." }, { status: 500 });
    }
    const { error: e2 } = await db.from("productos").update({ disponible: false }).eq("id", id);
    if (e2) {
      console.error("[mozo-virtual] ocultar producto:", e2.message);
      return NextResponse.json({ error: "No se pudo eliminar." }, { status: 500 });
    }
    invalidarCarta();
    return NextResponse.json({ ok: true, oculto: true });
  }
  invalidarCarta();
  return NextResponse.json({ ok: true });
}
