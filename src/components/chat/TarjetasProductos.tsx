"use client";

import { Plus } from "lucide-react";
import { FotoProducto } from "@/components/ui/FotoProducto";
import { formatoSoles } from "@/lib/format";
import type { ProductoCard } from "@/lib/types";

interface Props {
  productos: ProductoCard[];
  onAgregar: (p: ProductoCard) => void;
}

export function TarjetasProductos({ productos, onAgregar }: Props) {
  return (
    <ul
      className="sin-scrollbar -mx-4 mt-3 flex w-[calc(100%+2rem)] snap-x snap-mandatory scroll-pl-14 gap-3 overflow-x-auto px-4 pb-1 pl-14 md:-mx-6 md:w-[calc(100%+3rem)] md:px-6 md:pl-16"
      aria-label="Productos sugeridos"
    >
      {productos.map((p) => (
        <li key={p.id} className="tarjeta flex w-44 shrink-0 snap-start flex-col overflow-hidden sm:w-48 lg:w-52">
          <FotoProducto url={p.foto_url} nombre={p.nombre} emoji={p.emoji} semilla={p.id} className="h-28 w-full" />
          <div className="flex flex-1 flex-col p-3">
            <h3 className="text-sm font-bold leading-snug text-algarrobo-900">{p.nombre}</h3>
            <p className="mt-0.5 line-clamp-2 text-xs text-algarrobo-500">{p.descripcion}</p>
            {p.etiquetas.includes("recomendado") && (
              <span className="mt-1.5 w-fit rounded-full bg-chicha-50 px-2 py-0.5 text-[11px] font-semibold text-chicha-600">
                ⭐ Favorito
              </span>
            )}
            <span className="mt-auto whitespace-nowrap pt-3 font-display text-lg font-semibold text-algarrobo-900">{formatoSoles(p.precio)}</span>
            <button
              type="button"
              onClick={() => onAgregar(p)}
              className="mt-2 inline-flex h-11 w-full items-center justify-center gap-1 rounded-full bg-ceviche-600 text-sm font-semibold text-white transition hover:bg-ceviche-700 active:scale-95"
              aria-label={`Agregar ${p.nombre} al pedido`}
            >
              <Plus className="h-4 w-4" aria-hidden />
              Agregar
            </button>
          </div>
        </li>
      ))}
    </ul>
  );
}
