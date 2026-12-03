"use client";

import { AnimatePresence, motion } from "framer-motion";
import { BellRing, Check, LogOut, Volume2, VolumeX } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Logo } from "@/components/ui/Logo";
import { EstadoConexion } from "@/components/ui/EstadoConexion";
import { activarAudio, ding } from "@/lib/sonido";
import { horaCorta } from "@/lib/format";
import { useTiempoReal } from "@/lib/useTiempoReal";
import type { Comanda, EstadoPedido, SolicitudAtencion } from "@/lib/types";
import { TarjetaComanda } from "./TarjetaComanda";

const COLUMNAS: Array<{ estado: EstadoPedido; titulo: string; color: string }> = [
  { estado: "nuevo", titulo: "Nuevos", color: "bg-ceviche-600" },
  { estado: "preparacion", titulo: "En preparación", color: "bg-ambar-500" },
  { estado: "listo", titulo: "Listos", color: "bg-lima-500" },
];

export function TableroCocina() {
  const [comandas, setComandas] = useState<Comanda[]>([]);
  const [solicitudes, setSolicitudes] = useState<SolicitudAtencion[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sonido, setSonido] = useState(false);
  const [nuevas, setNuevas] = useState<Set<string>>(new Set());
  const [ahora, setAhora] = useState(0); // 0 hasta montar (evita desajuste de hidratación)

  const conocidas = useRef<Set<string> | null>(null);
  const solicitudesConocidas = useRef<Set<number> | null>(null);
  const sonidoRef = useRef(false);
  useEffect(() => {
    sonidoRef.current = sonido;
  }, [sonido]);
  const cargandoRef = useRef(false);
  const pendienteRef = useRef(false); // llegó un aviso mientras se cargaba
  const timersRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());
  const montadoRef = useRef(true);

  useEffect(() => {
    montadoRef.current = true;
    const timers = timersRef.current;
    return () => {
      montadoRef.current = false;
      timers.forEach(clearTimeout);
      timers.clear();
    };
  }, []);

  const cargar = useCallback(async (): Promise<void> => {
    if (cargandoRef.current) {
      pendienteRef.current = true;
      return;
    }
    cargandoRef.current = true;
    pendienteRef.current = false;
    try {
      const res = await fetch("/api/cocina", { cache: "no-store" });
      if (res.status === 401) {
        window.location.href = "/admin/login?next=/cocina";
        return;
      }
      if (!res.ok) throw new Error();
      const data = (await res.json()) as { comandas: Comanda[]; solicitudes: SolicitudAtencion[] };

      // Detectar comandas y solicitudes nuevas (no suena en la primera carga)
      const ids = new Set(data.comandas.map((c) => c.id));
      if (conocidas.current) {
        const recien = data.comandas.filter((c) => !conocidas.current?.has(c.id)).map((c) => c.id);
        if (recien.length) {
          setNuevas((prev) => new Set([...prev, ...recien]));
          if (sonidoRef.current) ding(1);
          const t = setTimeout(() => {
            timersRef.current.delete(t);
            setNuevas((prev) => {
              const s = new Set(prev);
              recien.forEach((id) => s.delete(id));
              return s;
            });
          }, 6000);
          timersRef.current.add(t);
        }
      }
      const idsSol = new Set(data.solicitudes.map((s) => s.id));
      if (solicitudesConocidas.current && data.solicitudes.some((s) => !solicitudesConocidas.current?.has(s.id))) {
        if (sonidoRef.current) ding(2);
      }
      conocidas.current = ids;
      solicitudesConocidas.current = idsSol;

      setComandas(data.comandas);
      setSolicitudes(data.solicitudes);
      setError(null);
    } catch {
      setError("Sin conexión con el servidor. Reintentando…");
    } finally {
      cargandoRef.current = false;
      setCargando(false);
      if (pendienteRef.current && montadoRef.current) void cargar();
    }
  }, []);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  useEffect(() => {
    setAhora(Date.now());
    const t = setInterval(() => setAhora(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const estado = useTiempoReal("cocina", () => void cargar(), 5000);

  const avanzar = useCallback(
    async (id: string, nuevoEstado: EstadoPedido) => {
      setComandas((cs) =>
        nuevoEstado === "entregado" ? cs.filter((c) => c.id !== id) : cs.map((c) => (c.id === id ? { ...c, estado: nuevoEstado } : c)),
      );
      const res = await fetch(`/api/cocina/pedidos/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ estado: nuevoEstado }),
      }).catch(() => null);
      if (!res?.ok) void cargar();
    },
    [cargar],
  );

  const atender = useCallback(
    async (id: number) => {
      setSolicitudes((s) => s.filter((x) => x.id !== id));
      const res = await fetch(`/api/cocina/atencion/${id}`, { method: "PATCH" }).catch(() => null);
      if (!res?.ok) void cargar();
    },
    [cargar],
  );

  const alternarSonido = () => {
    if (!sonido) {
      const ok = activarAudio();
      if (ok) ding(1);
      setSonido(ok);
    } else {
      setSonido(false);
    }
  };

  return (
    <div className="flex min-h-dvh flex-col bg-algarrobo-900 text-arena-50">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-4 py-3 sm:px-6 sm:py-4">
        <div className="flex flex-wrap items-center gap-3 sm:gap-5">
          <Logo claro />
          <h1 className="font-display text-2xl font-semibold sm:text-3xl">Cocina</h1>
          <EstadoConexion estado={estado} oscuro />
        </div>
        <div className="flex items-center gap-2 sm:gap-3">
          <span className="font-mono text-lg tabular-nums sm:text-2xl" aria-label="Hora actual">
            {ahora
              ? new Date(ahora).toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit", second: "2-digit", timeZone: "America/Lima" })
              : "--:--:--"}
          </span>
          <button
            type="button"
            onClick={alternarSonido}
            className={`inline-flex min-h-[44px] items-center gap-2 rounded-full px-4 font-semibold transition ${
              sonido ? "bg-lima-700 text-white" : "animate-pulso-suave bg-ambar-500 text-algarrobo-900"
            }`}
            aria-pressed={sonido}
          >
            {sonido ? <Volume2 className="h-5 w-5" aria-hidden /> : <VolumeX className="h-5 w-5" aria-hidden />}
            <span className="hidden sm:inline">{sonido ? "Sonido activo" : "Activar sonido"}</span>
            <span className="sr-only sm:hidden">{sonido ? "Sonido activo" : "Activar sonido"}</span>
          </button>
          <button
            type="button"
            onClick={() => void fetch("/api/admin/logout", { method: "POST" }).then(() => (window.location.href = "/"))}
            className="grid h-11 w-11 place-items-center rounded-full hover:bg-white/10"
            aria-label="Cerrar sesión"
          >
            <LogOut className="h-5 w-5" aria-hidden />
          </button>
        </div>
      </header>

      {/* Alertas de atención humana */}
      <AnimatePresence>
        {solicitudes.map((s) => (
          <motion.div
            key={s.id}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
            role="alert"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 bg-ceviche-600 px-4 py-3 sm:px-6">
              <p className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-lg font-bold sm:text-xl">
                <BellRing className="h-6 w-6 shrink-0 animate-pulso-suave sm:h-7 sm:w-7" aria-hidden />
                Mesa {s.mesa} solicita atención
                <span className="break-words text-sm font-medium text-ceviche-100 sm:text-base">
                  · {horaCorta(s.created_at)}
                  {s.motivo ? ` · “${s.motivo}”` : ""}
                </span>
              </p>
              <button
                type="button"
                onClick={() => void atender(s.id)}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-white px-5 font-bold text-ceviche-700 hover:bg-ceviche-50"
              >
                <Check className="h-5 w-5" aria-hidden /> Atendido
              </button>
            </div>
          </motion.div>
        ))}
      </AnimatePresence>

      {error && (
        <p className="bg-ambar-500 px-4 py-2 font-semibold text-algarrobo-900 sm:px-6" role="alert">
          {error}
        </p>
      )}

      <main className="grid flex-1 grid-cols-1 gap-4 p-3 sm:p-4 md:grid-cols-3 md:gap-3 lg:gap-5 lg:p-6">
        {COLUMNAS.map((col) => {
          const lista = comandas.filter((c) => c.estado === col.estado);
          return (
            <section key={col.estado} className="flex min-h-[160px] min-w-0 flex-col rounded-[20px] bg-white/5 p-3 lg:p-4" aria-labelledby={`col-${col.estado}`}>
              <h2 id={`col-${col.estado}`} className="mb-3 flex items-center gap-2 text-lg font-bold lg:mb-4 lg:gap-3 lg:text-xl">
                <span className={`h-3 w-3 rounded-full ${col.color}`} aria-hidden />
                {col.titulo}
                <span className="ml-auto rounded-full bg-white/10 px-3 py-0.5 text-base tabular-nums">{lista.length}</span>
              </h2>
              <div className="flex flex-1 flex-col gap-4">
                {cargando && col.estado === "nuevo" && (
                  <>
                    <div className="h-40 animate-pulso-suave rounded-card bg-white/10" />
                    <div className="h-40 animate-pulso-suave rounded-card bg-white/10" />
                  </>
                )}
                <AnimatePresence initial={false}>
                  {lista.map((c) => (
                    <TarjetaComanda key={c.id} comanda={c} ahora={ahora} nueva={nuevas.has(c.id)} onAvanzar={(id, e) => void avanzar(id, e)} />
                  ))}
                </AnimatePresence>
                {!cargando && lista.length === 0 && (
                  <p className="m-auto py-8 text-center text-arena-300">
                    {col.estado === "nuevo" ? "Esperando pedidos del Mozo Virtual… 🍽️" : "Sin comandas"}
                  </p>
                )}
              </div>
            </section>
          );
        })}
      </main>

      <footer className="px-6 pb-4 text-center text-sm text-arena-300">
        Desarrollado por <span className="font-semibold text-arena-100">MAFC SOFTWARE EIRL</span>
      </footer>
    </div>
  );
}
