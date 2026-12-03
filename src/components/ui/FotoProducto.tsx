"use client";

import { useState } from "react";

const FONDOS = ["bg-ceviche-100", "bg-lima-100", "bg-ambar-100", "bg-chicha-100", "bg-arena-200"];

interface Props {
  url: string | null;
  nombre: string;
  emoji: string;
  semilla: number;
  className?: string;
}

/** Foto del producto; si no hay URL o falla, muestra un mosaico ilustrado. */
export function FotoProducto({ url, nombre, emoji, semilla, className = "" }: Props) {
  // Recuerda QUÉ url falló: si la url cambia, se vuelve a intentar.
  const [fallida, setFallida] = useState<string | null>(null);
  const error = url !== null && fallida === url;
  const fondo = FONDOS[semilla % FONDOS.length];

  if (!url || error) {
    return (
      <div className={`relative grid place-items-center overflow-hidden ${fondo} ${className}`} role="img" aria-label={nombre}>
        <span className="absolute -right-3 -top-3 h-16 w-16 rounded-full bg-white/40" aria-hidden />
        <span className="absolute -bottom-4 -left-2 h-12 w-12 rounded-full bg-white/30" aria-hidden />
        <span className="relative text-5xl drop-shadow-sm" aria-hidden>
          {emoji}
        </span>
      </div>
    );
  }
  return (
    <img
      src={url}
      alt={nombre}
      loading="lazy"
      decoding="async"
      onError={() => setFallida(url)}
      className={`object-cover ${className}`}
    />
  );
}
