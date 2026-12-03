import "server-only";
import { supabaseAdmin } from "@/lib/supabase/server";
import type { ItemCarrito, Producto, ProductoCard } from "@/lib/types";

interface FilaProducto {
  id: number;
  categoria_id: number;
  nombre: string;
  descripcion: string | null;
  precio: number | string;
  foto_url: string | null;
  disponible: boolean;
  etiquetas: string[] | null;
  alias: string[] | null;
  orden: number;
  categoria: { nombre: string; emoji: string; orden: number } | null;
}

let cache: { datos: Producto[]; vence: number } | null = null;
const TTL_MS = 15_000;

export function mapearProducto(f: FilaProducto): Producto {
  return {
    id: Number(f.id),
    categoria_id: Number(f.categoria_id),
    nombre: f.nombre,
    descripcion: f.descripcion ?? "",
    precio: Number(f.precio),
    foto_url: f.foto_url,
    disponible: f.disponible,
    etiquetas: f.etiquetas ?? [],
    alias: f.alias ?? [],
    orden: f.orden,
    categoria: f.categoria,
  };
}

export const SELECT_PRODUCTO = "*, categoria:categorias(nombre, emoji, orden)";

/** Carta disponible, ordenada por categoría y orden. Cache corto para responder rápido. */
export async function obtenerCarta(forzar = false): Promise<Producto[]> {
  if (!forzar && cache && cache.vence > Date.now()) return cache.datos;
  const { data, error } = await supabaseAdmin()
    .from("productos")
    .select(SELECT_PRODUCTO)
    .eq("disponible", true)
    .order("orden", { ascending: true });
  if (error) throw new Error(`No se pudo leer la carta: ${error.message}`);
  const datos = ((data ?? []) as FilaProducto[])
    .map(mapearProducto)
    .sort((a, b) => (a.categoria?.orden ?? 99) - (b.categoria?.orden ?? 99) || a.orden - b.orden);
  cache = { datos, vence: Date.now() + TTL_MS };
  return datos;
}

export function invalidarCarta(): void {
  cache = null;
}

export function aCard(p: Producto): ProductoCard {
  return {
    id: p.id,
    nombre: p.nombre,
    descripcion: p.descripcion,
    precio: p.precio,
    foto_url: p.foto_url,
    emoji: p.categoria?.emoji ?? "🍽️",
    etiquetas: p.etiquetas,
  };
}

/** Une ítems repetidos (mismo producto) sumando cantidades. */
export function unirItems(items: ItemCarrito[]): ItemCarrito[] {
  const mapa = new Map<number, ItemCarrito>();
  for (const it of items) {
    const previo = mapa.get(it.producto_id);
    if (previo) {
      previo.cantidad = Math.min(20, previo.cantidad + it.cantidad);
      if (it.nota) previo.nota = previo.nota ? `${previo.nota}; ${it.nota}` : it.nota;
    } else {
      mapa.set(it.producto_id, { ...it, cantidad: Math.min(20, it.cantidad) });
    }
  }
  return Array.from(mapa.values());
}

/** Resumen del carrito con precios de la BD (para el prompt y para el texto del bot). */
export function resumirCarrito(items: ItemCarrito[], carta: Producto[]): { lineas: string[]; total: number } {
  let total = 0;
  const lineas: string[] = [];
  for (const it of items) {
    const p = carta.find((x) => x.id === it.producto_id);
    if (!p) continue;
    const sub = p.precio * it.cantidad;
    total += sub;
    lineas.push(`${it.cantidad} × ${p.nombre}${it.nota ? ` (${it.nota})` : ""} — S/ ${sub.toFixed(2)}`);
  }
  return { lineas, total };
}
