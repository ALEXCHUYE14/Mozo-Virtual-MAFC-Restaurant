"use client";

import { useEffect, useRef, useState } from "react";
import { supabaseNavegador } from "@/lib/supabase/client";

export type EstadoConexion = "conectando" | "en-vivo" | "respaldo";

/**
 * Escucha un canal de Supabase Realtime Broadcast y llama a `alAvisar`.
 * Además hace un sondeo de respaldo cada `respaldoMs` por si el WebSocket
 * se cae (wifi de feria). Así la pantalla NUNCA se queda congelada.
 */
export function useTiempoReal(
  canal: "cocina" | "feria",
  alAvisar: (evento: string, payload: Record<string, unknown>) => void,
  respaldoMs = 5000,
): EstadoConexion {
  const [estado, setEstado] = useState<EstadoConexion>("conectando");
  const callback = useRef(alAvisar);
  callback.current = alAvisar;

  useEffect(() => {
    const sb = supabaseNavegador();
    const sondeo = setInterval(() => {
      callback.current("sondeo", {});
    }, respaldoMs);

    if (!sb) {
      setEstado("respaldo");
      return () => clearInterval(sondeo);
    }

    const ch = sb
      .channel(canal, { config: { broadcast: { self: false } } })
      .on("broadcast", { event: "*" }, (msg: { event: string; payload?: Record<string, unknown> }) => {
        callback.current(msg.event, msg.payload ?? {});
      })
      .subscribe((status: string) => {
 setEstado(status === "SUBSCRIBED" ? "en-vivo" : status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED" ? "respaldo" : "conectando");
      });

    return () => {
      clearInterval(sondeo);
      void sb.removeChannel(ch);
    };
  }, [canal, respaldoMs]);

  return estado;
}
