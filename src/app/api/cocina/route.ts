import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/server";
import type { Comanda, SolicitudAtencion } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type FilaPedido = Omit<Comanda, "items" | "total"> & {
  total: number | string;
  items: Array<{ id: number; cantidad: number; nota: string | null; producto: { nombre: string } | { nombre: string }[] | null }>;
};

/** Comandas activas + solicitudes de atención (protegido por middleware). */
export async function GET() {
  const db = supabaseAdmin();
  const desde = new Date(Date.now() - 12 * 60 * 60 * 1000).toISOString();

  const [ped, sol] = await Promise.all([
    db
      .from("pedidos")
      .select("id, numero, mesa, estado, total, origen, created_at, items:pedido_items(id, cantidad, nota, producto:productos(nombre))")
      .in("estado", ["nuevo", "preparacion", "listo"])
      .gte("created_at", desde)
      .order("created_at", { ascending: true }),
    db
      .from("solicitudes_atencion")
      .select("id, mesa, motivo, created_at")
      .eq("atendida", false)
      .order("created_at", { ascending: true }),
  ]);

  if (ped.error || sol.error) {
    console.error("[mozo-virtual] cocina:", ped.error?.message ?? sol.error?.message);
    return NextResponse.json({ error: "No se pudieron leer las comandas." }, { status: 500 });
  }

  const comandas: Comanda[] = ((ped.data ?? []) as FilaPedido[]).map((p) => ({
    id: p.id,
    numero: p.numero,
    mesa: p.mesa,
    estado: p.estado,
    total: Number(p.total),
    origen: p.origen,
    created_at: p.created_at,
    items: p.items.map((i) => {
      const prod = Array.isArray(i.producto) ? i.producto[0] : i.producto;
      return { id: i.id, cantidad: i.cantidad, nota: i.nota, nombre: prod?.nombre ?? "Producto" };
    }),
  }));

  return NextResponse.json(
    { comandas, solicitudes: (sol.data ?? []) as SolicitudAtencion[] },
    { headers: { "Cache-Control": "no-store" } },
  );
}
