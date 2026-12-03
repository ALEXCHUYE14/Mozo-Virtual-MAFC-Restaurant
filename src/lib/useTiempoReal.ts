"use client";

import { useEffect, useRef, useState } from "react";
import { supabaseNavegador } from "@/lib/supabase/client";

export type EstadoConexion = "conectando" | "en-vivo" | "respaldo";

/** Mínimo tiempo entre dos avisos seguidos (protege contra ráfagas o abuso del canal). */
const ESPERA_MIN_MS = 800;

const HAY_REALTIME = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

/**
 * Escucha un canal de Supabase Realtime Broadcast y llama a `alAvisar`.
 * Además hace un sondeo de respaldo cada `respaldoMs` por si el WebSocket
 * se cae (wifi de feria). Así la pantalla NUNCA se queda congelada.
 * Los avisos se agrupan: como máximo uno cada 800 ms.
 */
export function useTiempoReal(
  canal: "cocina" | "feria",
  alAvisar: (evento: string, payload: Record<string, unknown>) => void,
  respaldoMs = 5000,
): EstadoConexion {
  const [estado, setEstado] = useState<EstadoConexion>(HAY_REALTIME ? "conectando" : "respaldo");
  const callback = useRef(alAvisar);
  useEffect(() => {
    callback.current = alAvisar;
  }, [alAvisar]);

  useEffect(() => {
    let ultimo = 0;
    let diferido: ReturnType<typeof setTimeout> | null = null;
    let activo = true;

    const avisar = (evento: string, payload: Record<string, unknown>) => {
      if (!activo) return;
      const espera = ultimo + ESPERA_MIN_MS - Date.now();
      if (espera <= 0) {
        ultimo = Date.now();
        callback.current(evento, payload);
      } else if (!diferido) {
        diferido = setTimeout(() => {
          diferido = null;
          if (!activo) return;
          ultimo = Date.now();
          callback.current(evento, payload);
        }, espera);
      }
    };

    // El sondeo sigue aunque la pestaña esté oculta: cocina debe sonar igual.
    const sondeo = setInterval(() => avisar("sondeo", {}), respaldoMs);
    const alVolver = () => {
      if (document.visibilityState === "visible") avisar("visible", {});
    };
    document.addEventListener("visibilitychange", alVolver);

    const sb = supabaseNavegador();
    if (!sb) {
      return () => {
        activo = false;
        clearInterval(sondeo);
        if (diferido) clearTimeout(diferido);
        document.removeEventListener("visibilitychange", alVolver);
      };
    }

    const ch = sb
      .channel(canal, { config: { broadcast: { self: false } } })
      .on("broadcast", { event: "*" }, (msg: { event: string; payload?: Record<string, unknown> }) => {
        avisar(String(msg.event).slice(0, 40), {});
      })
      .subscribe((status: string) => {
        if (!activo) return;
        setEstado(
          status === "SUBSCRIBED"
            ? "en-vivo"
            : status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED"
              ? "respaldo"
              : "conectando",
        );
      });

    return () => {
      activo = false;
      clearInterval(sondeo);
      if (diferido) clearTimeout(diferido);
      document.removeEventListener("visibilitychange", alVolver);
      void sb.removeChannel(ch);
    };
  }, [canal, respaldoMs]);

  return estado;
}
