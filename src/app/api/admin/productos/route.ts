import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/server";
import { invalidarCarta, mapearProducto, SELECT_PRODUCTO } from "@/lib/catalogo";
import { productoSchema } from "@/lib/validacion";
import type { Categoria } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const db = supabaseAdmin();
  const [prods, cats] = await Promise.all([
    db.from("productos").select(SELECT_PRODUCTO).order("categoria_id").order("orden"),
    db.from("categorias").select("*").order("orden"),
  ]);
  if (prods.error || cats.error) {
    console.error("[mozo-virtual] admin productos:", prods.error?.message ?? cats.error?.message);
    return NextResponse.json({ error: "No se pudo leer la carta." }, { status: 500 });
  }
  return NextResponse.json({
    productos: (prods.data ?? []).map((p) => mapearProducto(p as Parameters<typeof mapearProducto>[0])),
    categorias: (cats.data ?? []) as Categoria[],
  });
}

export async function POST(req: Request) {
  const parsed = productoSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Datos inválidos" }, { status: 400 });
  }
  const datos = { ...parsed.data, alias: parsed.data.alias.length ? parsed.data.alias : [parsed.data.nombre.toLowerCase()] };
  const { error } = await supabaseAdmin().from("productos").insert(datos);
  if (error) {
    console.error("[mozo-virtual] admin:", error.message);
    return NextResponse.json({ error: "No se pudo completar la operación." }, { status: 500 });
  }
  invalidarCarta();
  return NextResponse.json({ ok: true });
}
