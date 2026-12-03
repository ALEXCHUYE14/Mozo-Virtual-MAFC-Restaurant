"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Bot, Gauge, MessagesSquare, ShieldCheck, UtensilsCrossed, User } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Logo } from "@/components/ui/Logo";
import { EstadoConexion } from "@/components/ui/EstadoConexion";
import { horaCorta } from "@/lib/format";
import { useTiempoReal } from "@/lib/useTiempoReal";
import type { MensajeFeed, Metricas } from "@/lib/types";

const INICIALES: Metricas = { pedidos_hoy: 0, latencia_promedio_ms: 0, conversaciones_activas: 0, pct_sin_humano: 100, mensajes_hoy: 0 };

function Numero({ valor }: { valor: string }) {
  const reducir = useReducedMotion();
  return (
    <AnimatePresence mode="popLayout" initial={false}>
      <motion.span
        key={valor}
        initial={reducir ? false : { y: 24, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: -24, opacity: 0 }}
        transition={{ type: "spring", damping: 20, stiffness: 260 }}
        className="block font-display text-4xl font-semibold leading-none tabular-nums sm:text-5xl lg:text-6xl xl:text-7xl"
      >
        {valor}
      </motion.span>
    </AnimatePresence>
  );
}

export function PantallaFeria({ mesa }: { mesa: number }) {
  const [metricas, setMetricas] = useState<Metricas>(INICIALES);
  const [feed, setFeed] = useState<MensajeFeed[]>([]);
  const [url, setUrl] = useState("");
  const cargando = useRef(false);

  useEffect(() => {
    const base = process.env.NEXT_PUBLIC_APP_URL && !process.env.NEXT_PUBLIC_APP_URL.includes("localhost")
      ? process.env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "")
      : window.location.origin;
    setUrl(`${base}/mesa/${mesa}`);
  }, [mesa]);

  const cargar = useCallback(async () => {
    if (cargando.current) return;
    cargando.current = true;
    try {
      const res = await fetch("/api/metricas", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as Partial<{ metricas: Metricas; mensajes: MensajeFeed[] }>;
      if (data.metricas) setMetricas({ ...INICIALES, ...data.metricas });
      if (Array.isArray(data.mensajes)) setFeed(data.mensajes);
    } catch {
      /* el sondeo vuelve a intentar */
    } finally {
      cargando.current = false;
    }
  }, []);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  const estado = useTiempoReal("feria", () => void cargar(), 5000);

  const tarjetas = [
    { etiqueta: "Pedidos atendidos hoy", valor: String(metricas.pedidos_hoy), Icono: UtensilsCrossed, acento: "text-ceviche-600" },
    {
      etiqueta: "Tiempo promedio de respuesta",
      valor: metricas.latencia_promedio_ms ? `${(metricas.latencia_promedio_ms / 1000).toFixed(1)} s` : "—",
      Icono: Gauge,
      acento: "text-lima-700",
    },
    { etiqueta: "Conversaciones activas", valor: String(metricas.conversaciones_activas), Icono: MessagesSquare, acento: "text-chicha-600" },
    { etiqueta: "Resuelto sin intervención humana", valor: `${metricas.pct_sin_humano}%`, Icono: ShieldCheck, acento: "text-ambar-700" },
  ];

  return (
    <div className="flex min-h-dvh flex-col bg-arena-50 px-4 py-4 sm:px-6 lg:px-10 lg:py-5">
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-3">
        <Logo tamano="lg" />
        <EstadoConexion estado={estado} />
      </header>

      <main className="mt-4 grid flex-1 grid-cols-1 gap-6 sm:mt-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-8">
        {/* QR */}
        <section className="flex flex-col items-center justify-center rounded-[28px] bg-algarrobo-900 p-5 text-center text-arena-50 shadow-calida-lg sm:p-7 lg:rounded-[32px]">
          <p className="font-display text-2xl font-semibold leading-tight sm:text-4xl xl:text-5xl [@media(max-height:820px)]:lg:text-3xl">
            Escanéame y <span className="text-ceviche-300">haz tu pedido</span>
          </p>
          <div className="mt-5 rounded-[24px] bg-white p-4 shadow-calida-lg sm:rounded-[28px] sm:p-5">
            {url ? (
              <QRCodeSVG
                value={url}
                size={340}
                level="M"
                fgColor="#2B1D14"
                bgColor="#FFFFFF"
                marginSize={0}
                title="Código QR para abrir el chat"
                className="h-[min(62vw,300px)] w-[min(62vw,300px)] lg:h-[min(32vh,340px)] lg:w-[min(32vh,340px)]"
              />
            ) : (
              <div className="aspect-square w-[min(62vw,300px)] animate-pulso-suave rounded-2xl bg-arena-200 lg:w-[min(32vh,340px)]" />
            )}
          </div>
          <p className="mt-4 text-lg text-arena-200 sm:text-xl">
            Mesa <strong className="text-white">{mesa}</strong> · sin descargar nada
          </p>
          <p className="mt-1 max-w-full break-all font-mono text-xs text-arena-400 sm:text-sm">{url.replace(/^https?:\/\//, "")}</p>
        </section>

        {/* Métricas + feed */}
        <section className="flex min-w-0 flex-col gap-4 sm:gap-5">
          <div className="grid grid-cols-2 gap-3 sm:gap-5">
            {tarjetas.map(({ etiqueta, valor, Icono, acento }) => (
              <article key={etiqueta} className="tarjeta overflow-hidden p-3 sm:p-5">
                <Icono className={`h-6 w-6 sm:h-8 sm:w-8 ${acento}`} aria-hidden />
                <div className="mt-2 h-11 overflow-hidden sm:mt-3 sm:h-14 lg:h-[4.5rem] [@media(max-height:820px)]:lg:h-14">
                  <Numero valor={valor} />
                </div>
                <p className="mt-1 text-sm font-medium leading-snug text-algarrobo-600 sm:mt-2 sm:text-lg">{etiqueta}</p>
              </article>
            ))}
          </div>

          <div className="tarjeta flex min-h-[18rem] flex-col p-4 sm:p-6 lg:min-h-[14rem] lg:flex-1">
            <h2 className="flex items-center gap-2 text-lg font-bold">
              <span className="h-2.5 w-2.5 animate-pulso-suave rounded-full bg-ceviche-600" aria-hidden />
              Conversaciones en vivo
            </h2>
            <div className="relative mt-4 flex-1">
            {/* En PC la lista no estira la pantalla: ocupa el espacio libre y lo que no cabe se desvanece abajo */}
            <ul
              className="flex h-full flex-col gap-2.5 overflow-hidden lg:absolute lg:inset-0 lg:[mask-image:linear-gradient(to_bottom,black_80%,transparent)]"
              aria-live="polite"
              aria-label="Últimos mensajes"
            >
              {feed.length === 0 && (
                <li className="m-auto text-center text-algarrobo-500">Escanea el QR y escribe el primer mensaje 👋</li>
              )}
              <AnimatePresence initial={false}>
                {feed.map((m) => (
                  <motion.li
                    key={m.id}
                    layout
                    initial={{ opacity: 0, y: -12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    className="flex items-start gap-3"
                  >
                    <span
                      className={`grid h-9 w-9 shrink-0 place-items-center rounded-full ${
                        m.rol === "user" ? "bg-arena-200 text-algarrobo-700" : "bg-ceviche-600 text-white"
                      }`}
                      aria-hidden
                    >
                      {m.rol === "user" ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
                    </span>
                    <p className="min-w-0 flex-1 break-words text-sm leading-snug sm:text-base">
                      <span className="mr-2 text-sm font-semibold text-algarrobo-500">
                        {m.rol === "user" ? `Mesa ${m.mesa ?? "?"}` : "Mozo Virtual"} · {horaCorta(m.created_at)}
                        {m.via === "reglas" && m.rol === "assistant" ? " · respaldo" : ""}
                      </span>
                      {m.contenido}
                    </p>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
            </div>
          </div>
        </section>
      </main>

      <footer className="mt-5 flex shrink-0 flex-col gap-2 border-t border-arena-200 pt-3 text-sm text-algarrobo-600 sm:flex-row sm:items-end sm:justify-between sm:gap-6">
        <div className="min-w-0 flex-1">
          <p className="font-display text-base font-semibold leading-snug text-algarrobo-900 lg:text-lg">
            Análisis de la implementación de chatbots como herramienta de comunicación y atención al usuario
          </p>
          <p className="mt-0.5">Universidad César Vallejo · Ingeniería de Sistemas</p>
        </div>
        <p className="shrink-0">
          Desarrollado por <span className="font-semibold text-algarrobo-900">MAFC SOFTWARE EIRL</span>
        </p>
      </footer>
    </div>
  );
}
