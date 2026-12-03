"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Loader2, Minus, Plus, Trash2, X } from "lucide-react";
import { useEffect, useRef } from "react";
import { FotoProducto } from "@/components/ui/FotoProducto";
import { formatoSoles } from "@/lib/format";
import type { ItemCarrito, ProductoCard } from "@/lib/types";

interface Props {
  abierta: boolean;
  items: ItemCarrito[];
  catalogo: Map<number, ProductoCard>;
  enviando: boolean;
  error: string | null;
  onCerrar: () => void;
  onCambiar: (productoId: number, delta: number) => void;
  onQuitar: (productoId: number) => void;
  onConfirmar: () => void;
}

export function HojaCarrito({ abierta, items, catalogo, enviando, error, onCerrar, onCambiar, onQuitar, onConfirmar }: Props) {
  const reducir = useReducedMotion();
  const cerrarRef = useRef<HTMLButtonElement>(null);
  const onCerrarRef = useRef(onCerrar);
  useEffect(() => {
    onCerrarRef.current = onCerrar;
  }, [onCerrar]);
  const total = items.reduce((s, it) => s + (catalogo.get(it.producto_id)?.precio ?? 0) * it.cantidad, 0);

  // Solo al abrir: foco en "Cerrar", Escape cierra y el fondo no se desplaza
  useEffect(() => {
    if (!abierta) return;
    cerrarRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCerrarRef.current();
    };
    const overflowPrevio = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflowPrevio;
    };
  }, [abierta]);

  return (
    <AnimatePresence>
      {abierta && (
        <>
          <motion.div
            className="fixed inset-0 z-40 bg-algarrobo-900/40"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onCerrar}
            aria-hidden
          />
          <motion.section
            role="dialog"
            aria-modal="true"
            aria-labelledby="titulo-carrito"
            className="pb-seguro fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[85dvh] max-w-md flex-col rounded-t-[28px] bg-arena-50 shadow-calida-lg md:bottom-6 md:max-h-[80dvh] md:max-w-lg md:rounded-[28px] md:pb-5"
            initial={reducir ? { opacity: 0 } : { y: "100%" }}
            animate={reducir ? { opacity: 1 } : { y: 0 }}
            exit={reducir ? { opacity: 0 } : { y: "100%" }}
            transition={{ type: "spring", damping: 30, stiffness: 320 }}
          >
            <div className="mx-auto mt-2.5 h-1.5 w-12 rounded-full bg-arena-300 md:hidden" aria-hidden />
            <header className="flex items-center justify-between px-5 pb-2 pt-3">
              <h2 id="titulo-carrito" className="font-display text-2xl font-semibold">
                Tu pedido
              </h2>
              <button ref={cerrarRef} type="button" onClick={onCerrar} className="grid h-11 w-11 place-items-center rounded-full hover:bg-arena-200" aria-label="Cerrar">
                <X className="h-5 w-5" aria-hidden />
              </button>
            </header>

            {items.length === 0 ? (
              <div className="px-5 py-10 text-center">
                <p className="text-4xl" aria-hidden>🍽️</p>
                <p className="mt-3 font-semibold">Tu pedido está vacío</p>
                <p className="mt-1 text-sm text-algarrobo-500">Pídele al mozo virtual la carta o una recomendación.</p>
              </div>
            ) : (
              <ul className="flex-1 space-y-3 overflow-y-auto px-5 py-2">
                {items.map((it) => {
                  const p = catalogo.get(it.producto_id);
                  if (!p) return null;
                  return (
                    <li key={it.producto_id} className="tarjeta flex items-center gap-3 p-2.5">
                      <FotoProducto url={p.foto_url} nombre={p.nombre} emoji={p.emoji} semilla={p.id} className="h-14 w-14 shrink-0 rounded-xl" />
                      <div className="min-w-0 flex-1">
                        <p className="line-clamp-2 text-sm font-bold leading-snug">{p.nombre}</p>
                        <p className="text-sm text-algarrobo-500">{formatoSoles(p.precio * it.cantidad)}</p>
                      </div>
                      <div className="flex shrink-0 items-center gap-0.5 sm:gap-1">
                        {it.cantidad === 1 ? (
                          <button type="button" onClick={() => onQuitar(it.producto_id)} className="grid h-11 w-11 place-items-center rounded-full text-ceviche-700 hover:bg-ceviche-50" aria-label={`Quitar ${p.nombre}`}>
                            <Trash2 className="h-4 w-4" aria-hidden />
                          </button>
                        ) : (
                          <button type="button" onClick={() => onCambiar(it.producto_id, -1)} className="grid h-11 w-11 place-items-center rounded-full hover:bg-arena-200" aria-label={`Quitar uno de ${p.nombre}`}>
                            <Minus className="h-4 w-4" aria-hidden />
                          </button>
                        )}
                        <span className="w-6 text-center font-bold tabular-nums" aria-label={`${it.cantidad} unidades`}>
                          {it.cantidad}
                        </span>
                        <button type="button" onClick={() => onCambiar(it.producto_id, 1)} disabled={it.cantidad >= 20} className="grid h-11 w-11 place-items-center rounded-full hover:bg-arena-200 disabled:opacity-40" aria-label={`Agregar uno más de ${p.nombre}`}>
                          <Plus className="h-4 w-4" aria-hidden />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}

            {items.length > 0 && (
              <div className="border-t border-arena-200 px-5 pt-4">
                {error && (
                  <p role="alert" className="mb-3 rounded-card bg-ambar-50 px-3 py-2 text-sm text-algarrobo-900">
                    {error}
                  </p>
                )}
                <div className="flex items-baseline justify-between">
                  <span className="text-algarrobo-600">Total</span>
                  <span className="font-display text-2xl font-semibold tabular-nums sm:text-3xl">{formatoSoles(total)}</span>
                </div>
                <button type="button" onClick={onConfirmar} disabled={enviando} className="btn-primario mt-4 h-14 w-full text-base">
                  {enviando ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> : null}
                  {enviando ? "Enviando a cocina…" : "Confirmar pedido"}
                </button>
                <p className="mt-2 text-center text-xs text-algarrobo-500">Pagas al final con el mozo. Precios incluyen IGV.</p>
              </div>
            )}
          </motion.section>
        </>
      )}
    </AnimatePresence>
  );
}
