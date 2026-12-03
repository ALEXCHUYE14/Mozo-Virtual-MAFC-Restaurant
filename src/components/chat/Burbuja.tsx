"use client";

import { motion, useReducedMotion } from "framer-motion";
import { Bot } from "lucide-react";
import type { MensajeChat } from "./tipos";
import { TarjetasProductos } from "./TarjetasProductos";
import type { ProductoCard } from "@/lib/types";

interface Props {
  mensaje: MensajeChat;
  mostrarChips: boolean;
  onChip: (texto: string) => void;
  onAgregar: (p: ProductoCard) => void;
  deshabilitado: boolean;
}

export function Burbuja({ mensaje, mostrarChips, onChip, onAgregar, deshabilitado }: Props) {
  const reducir = useReducedMotion();
  const esBot = mensaje.rol === "bot";

  return (
    <motion.li
      initial={reducir ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: "easeOut" }}
      className={`flex flex-col ${esBot ? "items-start" : "items-end"}`}
    >
      <div className={`flex max-w-[88%] items-end gap-2 md:max-w-[75%] ${esBot ? "" : "flex-row-reverse"}`}>
        {esBot && (
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-ceviche-600 text-white" aria-hidden>
            <Bot className="h-4 w-4" />
          </span>
        )}
        <p
          className={
            esBot
              ? `whitespace-pre-line break-words rounded-bubble rounded-bl-md border px-4 py-2.5 text-[15px] leading-relaxed shadow-calida ${
                  mensaje.error ? "border-ambar-500 bg-ambar-50 text-algarrobo-900" : "border-arena-200 bg-white text-algarrobo-900"
                }`
              : "whitespace-pre-line break-words rounded-bubble rounded-br-md bg-algarrobo-900 px-4 py-2.5 text-[15px] leading-relaxed text-arena-50"
          }
        >
          <span className="sr-only">{esBot ? "Mozo Virtual dice: " : "Tú: "}</span>
          {mensaje.texto}
        </p>
      </div>

      {mensaje.productos && mensaje.productos.length > 0 && (
        <TarjetasProductos productos={mensaje.productos} onAgregar={onAgregar} />
      )}

      {mostrarChips && mensaje.quickReplies && mensaje.quickReplies.length > 0 && (
        <div className="sin-scrollbar -mx-4 mt-3 flex w-[calc(100%+2rem)] gap-2 overflow-x-auto px-4 pl-14 md:-mx-6 md:w-[calc(100%+3rem)] md:flex-wrap md:overflow-visible md:px-6 md:pl-16" role="group" aria-label="Respuestas rápidas">
          {mensaje.quickReplies.map((q) => (
            <button key={q} type="button" className="chip" disabled={deshabilitado} onClick={() => onChip(q)}>
              {q}
            </button>
          ))}
        </div>
      )}
    </motion.li>
  );
}
