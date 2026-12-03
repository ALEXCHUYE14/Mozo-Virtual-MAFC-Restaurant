"use client";

import { motion, useReducedMotion } from "framer-motion";
import { Bot, ChevronRight, Clock } from "lucide-react";
import { horaCorta } from "@/lib/format";
import type { Comanda, EstadoPedido } from "@/lib/types";

const SIGUIENTE: Record<Exclude<EstadoPedido, "entregado">, { estado: EstadoPedido; texto: string }> = {
  nuevo: { estado: "preparacion", texto: "Empezar" },
  preparacion: { estado: "listo", texto: "Marcar listo" },
  listo: { estado: "entregado", texto: "Entregado" },
};

function cronometro(desdeIso: string, ahora: number): { texto: string; clase: string } {
  const seg = Math.max(0, Math.floor((ahora - new Date(desdeIso).getTime()) / 1000));
  const min = Math.floor(seg / 60);
  const texto = `${String(min).padStart(2, "0")}:${String(seg % 60).padStart(2, "0")}`;
  if (min < 10) return { texto, clase: "bg-lima-100 text-lima-700" };
  if (min < 20) return { texto, clase: "bg-ambar-100 text-ambar-700" };
  return { texto, clase: "bg-ceviche-600 text-white" };
}

interface Props {
  comanda: Comanda;
  ahora: number;
  nueva: boolean;
  onAvanzar: (id: string, estado: EstadoPedido) => void;
}

export function TarjetaComanda({ comanda, ahora, nueva, onAvanzar }: Props) {
  const reducir = useReducedMotion();
  const crono = cronometro(comanda.created_at, ahora);
  const sig = comanda.estado === "entregado" ? null : SIGUIENTE[comanda.estado];

  return (
    <motion.article
      layout={!reducir}
      initial={reducir ? false : { opacity: 0, x: -40, scale: 0.96 }}
      animate={{ opacity: 1, x: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95 }}
      transition={{ type: "spring", damping: 22, stiffness: 260 }}
      className={`min-w-0 rounded-card bg-white p-3 text-algarrobo-900 shadow-calida-lg lg:p-4 ${nueva ? "animate-llegada ring-4 ring-ambar-500" : ""}`}
      aria-label={`Comanda ${comanda.numero}, mesa ${comanda.mesa}`}
    >
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-display text-2xl font-semibold leading-none lg:text-3xl">#{comanda.numero}</p>
          <p className="mt-1 text-lg font-bold text-ceviche-700">Mesa {comanda.mesa}</p>
        </div>
        <div className="flex flex-col items-end gap-1.5">
          <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-mono text-base font-bold tabular-nums ${crono.clase}`}>
            <Clock className="h-4 w-4" aria-hidden />
            {crono.texto}
          </span>
          <span className="text-xs text-algarrobo-500">{horaCorta(comanda.created_at)}</span>
        </div>
      </header>

      {comanda.origen === "chatbot" && (
        <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-chicha-50 px-2.5 py-0.5 text-xs font-bold text-chicha-600">
          <Bot className="h-3.5 w-3.5" aria-hidden /> Mozo Virtual
        </span>
      )}

      <ul className="mt-3 space-y-1.5 border-t border-dashed border-arena-300 pt-3">
        {comanda.items.map((it) => (
          <li key={it.id} className="break-words text-base leading-snug lg:text-lg">
            <span className="mr-2 inline-block min-w-[2ch] font-bold text-ceviche-700">{it.cantidad}×</span>
            <span className="font-semibold">{it.nombre}</span>
            {it.nota && <span className="block pl-8 text-sm italic text-ambar-700">“{it.nota}”</span>}
          </li>
        ))}
      </ul>

      {sig && (
        <button
          type="button"
          onClick={() => onAvanzar(comanda.id, sig.estado)}
          className={`mt-4 flex min-h-[48px] w-full items-center justify-center gap-1 rounded-full text-base font-bold transition active:scale-[0.98] ${
            comanda.estado === "listo" ? "bg-lima-700 text-white hover:bg-lima-600" : "bg-algarrobo-900 text-arena-50 hover:bg-algarrobo-800"
          }`}
        >
          {sig.texto} <ChevronRight className="h-5 w-5" aria-hidden />
        </button>
      )}
    </motion.article>
  );
}
