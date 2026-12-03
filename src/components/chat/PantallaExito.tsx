"use client";

import { motion, useReducedMotion } from "framer-motion";
import { useEffect, useMemo, useRef } from "react";
import { formatoSoles } from "@/lib/format";
import type { PedidoCreado } from "@/lib/types";

const COLORES = ["#E4572E", "#7CB518", "#F2A541", "#6B2D5C", "#F09372"];

interface Props {
  pedido: PedidoCreado;
  onCerrar: () => void;
}

export function PantallaExito({ pedido, onCerrar }: Props) {
  const reducir = useReducedMotion();
  const botonRef = useRef<HTMLButtonElement>(null);
  const confeti = useMemo(
    () =>
      Array.from({ length: 28 }, (_, i) => ({
        left: `${(i * 37) % 100}%`,
        delay: `${(i % 7) * 0.08}s`,
        color: COLORES[i % COLORES.length],
      })),
    [],
  );

  useEffect(() => {
    botonRef.current?.focus();
    if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate?.([30, 60, 30]);
  }, []);

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-labelledby="titulo-exito"
      className="fixed inset-0 z-[60] flex flex-col items-center justify-center overflow-hidden bg-arena-50 px-8 text-center"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      {confeti.map((c, i) => (
        <span key={i} className="confeti" style={{ left: c.left, animationDelay: c.delay, backgroundColor: c.color }} aria-hidden />
      ))}

      <motion.svg
        viewBox="0 0 96 96"
        className="h-28 w-28"
        initial={reducir ? false : { scale: 0.6, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", damping: 12, stiffness: 180 }}
        aria-hidden
      >
        <circle cx="48" cy="48" r="44" fill="#7CB518" />
        <motion.path
          d="M28 50 L42 64 L68 34"
          fill="none"
          stroke="#fff"
          strokeWidth="8"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={reducir ? false : { pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ delay: 0.25, duration: 0.45, ease: "easeOut" }}
        />
      </motion.svg>

      <h2 id="titulo-exito" className="mt-6 font-display text-3xl font-semibold leading-tight">
        ¡Tu pedido ya está en cocina! 👨‍🍳
      </h2>
      <p className="mt-3 text-algarrobo-600">
        Comanda <strong className="text-algarrobo-900">#{pedido.numero}</strong> · Mesa {pedido.mesa}
      </p>
      <dl className="mt-6 grid w-full max-w-xs grid-cols-2 gap-3">
        <div className="tarjeta p-3">
          <dt className="text-xs text-algarrobo-500">Total</dt>
          <dd className="font-display text-xl font-semibold">{formatoSoles(pedido.total)}</dd>
        </div>
        <div className="tarjeta p-3">
          <dt className="text-xs text-algarrobo-500">Tiempo estimado</dt>
          <dd className="font-display text-xl font-semibold">15–20 min</dd>
        </div>
      </dl>
      <button ref={botonRef} type="button" onClick={onCerrar} className="btn-primario mt-8 h-14 w-full max-w-xs">
        Seguir conversando
      </button>
    </motion.div>
  );
}
