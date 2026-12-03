"use client";

import { Bot, ChefHat, ExternalLink, LogOut, MessageCircle, MonitorPlay, Pencil, Plus, RotateCcw, Trash2, Zap } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Logo } from "@/components/ui/Logo";
import { Footer } from "@/components/ui/Footer";
import { FotoProducto } from "@/components/ui/FotoProducto";
import { formatoSoles } from "@/lib/format";
import type { Categoria, Producto } from "@/lib/types";
import { FormProducto, type DatosProducto } from "./FormProducto";

interface Config {
  forzarReglas: boolean;
  iaConfigurada: boolean;
  proveedor: string;
}

const MESA = process.env.NEXT_PUBLIC_MESA_DEMO ?? "4";

/** Si la sesión venció, vuelve al login en vez de mostrar errores raros. */
function revisarSesion(res: Response | null): Response | null {
  if (res?.status === 401) window.location.href = "/admin/login?next=/admin";
  return res;
}

export function PanelAdmin() {
  const [productos, setProductos] = useState<Producto[]>([]);
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [config, setConfig] = useState<Config | null>(null);
  const [cargando, setCargando] = useState(true);
  const [editando, setEditando] = useState<Producto | "nuevo" | null>(null);
  const [confirmarReinicio, setConfirmarReinicio] = useState(false);
  const [mensaje, setMensaje] = useState<{ tipo: "ok" | "error"; texto: string } | null>(null);

  const cargar = useCallback(async () => {
    const [p, c] = await Promise.all([
      fetch("/api/admin/productos", { cache: "no-store" }).then((r) => (revisarSesion(r)?.ok ? r.json() : null)),
      fetch("/api/admin/config", { cache: "no-store" }).then((r) => (revisarSesion(r)?.ok ? r.json() : null)),
    ]).catch(() => [null, null] as const);
    if (p) {
      const d = p as { productos: Producto[]; categorias: Categoria[] };
      setProductos(d.productos);
      setCategorias(d.categorias);
    }
    if (c) setConfig(c as Config);
    if (!p || !c) setMensaje({ tipo: "error", texto: "No se pudo cargar. Revisa las variables de entorno de Supabase." });
    setCargando(false);
  }, []);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  useEffect(() => {
    if (!mensaje) return;
    const t = setTimeout(() => setMensaje(null), 3500);
    return () => clearTimeout(t);
  }, [mensaje]);

  const alternarReglas = async () => {
    if (!config) return;
    const nuevo = !config.forzarReglas;
    setConfig({ ...config, forzarReglas: nuevo });
    const res = revisarSesion(
      await fetch("/api/admin/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ forzarReglas: nuevo }),
      }).catch(() => null),
    );
    if (!res?.ok) {
      setConfig({ ...config, forzarReglas: !nuevo });
      setMensaje({ tipo: "error", texto: "No se pudo cambiar el modo." });
    }
  };

  const reiniciar = async () => {
    setConfirmarReinicio(false);
    const res = revisarSesion(await fetch("/api/admin/reiniciar", { method: "POST" }).catch(() => null));
    setMensaje(res?.ok ? { tipo: "ok", texto: "Demo reiniciada. ¡Todo limpio para sustentar! ✨" } : { tipo: "error", texto: "No se pudo reiniciar." });
  };

  const guardar = async (datos: DatosProducto): Promise<string | null> => {
    const esNuevo = editando === "nuevo";
    const url = esNuevo ? "/api/admin/productos" : `/api/admin/productos/${(editando as Producto).id}`;
    const res = revisarSesion(
      await fetch(url, {
        method: esNuevo ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(datos),
      }).catch(() => null),
    );
    if (!res?.ok) {
      const d = (await res?.json().catch(() => ({}))) as { error?: string } | undefined;
      return d?.error ?? "No se pudo guardar.";
    }
    setEditando(null);
    setMensaje({ tipo: "ok", texto: "Producto guardado." });
    await cargar();
    return null;
  };

  const alternarDisponible = async (p: Producto) => {
    setProductos((ps) => ps.map((x) => (x.id === p.id ? { ...x, disponible: !x.disponible } : x)));
    const res = revisarSesion(
      await fetch(`/api/admin/productos/${p.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ disponible: !p.disponible }),
      }).catch(() => null),
    );
    if (!res?.ok) {
      setMensaje({ tipo: "error", texto: "No se pudo cambiar la disponibilidad." });
      void cargar();
    }
  };

  const eliminar = async (p: Producto) => {
    if (!window.confirm(`¿Eliminar «${p.nombre}» de la carta? No se puede deshacer.`)) return;
    if (editando !== null && editando !== "nuevo" && editando.id === p.id) setEditando(null);
    const res = revisarSesion(await fetch(`/api/admin/productos/${p.id}`, { method: "DELETE" }).catch(() => null));
    const d = (await res?.json().catch(() => ({}))) as { oculto?: boolean } | undefined;
    setMensaje(
      res?.ok
        ? { tipo: "ok", texto: d?.oculto ? `${p.nombre} tiene pedidos: se ocultó de la carta.` : `${p.nombre} eliminado.` }
        : { tipo: "error", texto: "No se pudo eliminar." },
    );
    await cargar();
  };

  const enlaces = [
    { href: `/mesa/${MESA}`, texto: `Chat mesa ${MESA}`, Icono: MessageCircle },
    { href: "/feria", texto: "Pantalla feria", Icono: MonitorPlay },
    { href: "/cocina", texto: "Cocina", Icono: ChefHat },
  ];

  return (
    <div className="mx-auto min-h-dvh max-w-5xl px-4 py-6 sm:px-5 sm:py-8">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Logo />
          <h1 className="mt-3 font-display text-2xl font-semibold sm:text-3xl">Administración</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          {enlaces.map(({ href, texto, Icono }) => (
            <a key={href} href={href} target="_blank" rel="noreferrer" className="btn-secundario text-sm">
              <Icono className="h-4 w-4" aria-hidden /> {texto} <ExternalLink className="h-3.5 w-3.5 opacity-60" aria-hidden />
            </a>
          ))}
          <button
            type="button"
            onClick={() => void fetch("/api/admin/logout", { method: "POST" }).then(() => (window.location.href = "/"))}
            className="btn-secundario text-sm"
          >
            <LogOut className="h-4 w-4" aria-hidden /> Salir
          </button>
        </div>
      </header>

      {mensaje && (
        <p
          role="status"
          className={`fixed inset-x-4 top-4 z-50 mx-auto w-fit max-w-md rounded-full px-5 py-2.5 text-center font-semibold shadow-calida-lg ${
            mensaje.tipo === "ok" ? "bg-lima-700 text-white" : "bg-ambar-500 text-algarrobo-900"
          }`}
        >
          {mensaje.texto}
        </p>
      )}

      {/* Controles de la demo */}
      <section className="mt-8 grid gap-4 md:grid-cols-2" aria-label="Controles de la demo">
        <article className="tarjeta p-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="flex items-center gap-2 text-lg font-bold">
                <Bot className="h-5 w-5 text-ceviche-600" aria-hidden /> Motor del chatbot
              </h2>
              <p className="mt-1 text-sm text-algarrobo-500">
                {config
                  ? config.iaConfigurada
                    ? `IA activa (${config.proveedor}). Si tarda más de 6 s, cambia sola a reglas.`
                    : "Sin API key de IA: el bot funciona solo con reglas."
                  : "Cargando…"}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={config?.forzarReglas ?? false}
              aria-label="Forzar modo reglas"
              disabled={!config}
              onClick={() => void alternarReglas()}
              className={`relative h-8 w-14 shrink-0 rounded-full transition ${config?.forzarReglas ? "bg-ceviche-600" : "bg-arena-300"}`}
            >
              <span className={`absolute top-1 h-6 w-6 rounded-full bg-white shadow transition-all ${config?.forzarReglas ? "left-7" : "left-1"}`} />
            </button>
          </div>
          <p className="mt-3 flex items-center gap-1.5 text-sm font-semibold">
            <Zap className="h-4 w-4 text-ambar-600" aria-hidden />
            {config?.forzarReglas ? "Modo reglas FORZADO (ideal si el wifi está lento)" : "Modo automático: IA + respaldo por reglas"}
          </p>
        </article>

        <article className="tarjeta p-5">
          <h2 className="flex items-center gap-2 text-lg font-bold">
            <RotateCcw className="h-5 w-5 text-ceviche-600" aria-hidden /> Reiniciar demo
          </h2>
          <p className="mt-1 text-sm text-algarrobo-500">Borra pedidos, mensajes y métricas. La carta no se toca.</p>
          {confirmarReinicio ? (
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold">¿Seguro? No se puede deshacer.</span>
              <button type="button" onClick={() => void reiniciar()} className="btn-primario text-sm">
                Sí, reiniciar
              </button>
              <button type="button" onClick={() => setConfirmarReinicio(false)} className="btn-secundario text-sm">
                Cancelar
              </button>
            </div>
          ) : (
            <button type="button" onClick={() => setConfirmarReinicio(true)} className="btn-secundario mt-4 text-sm">
              <RotateCcw className="h-4 w-4" aria-hidden /> Reiniciar demo
            </button>
          )}
        </article>
      </section>

      {/* Carta */}
      <section className="mt-10" aria-labelledby="titulo-carta">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="titulo-carta" className="font-display text-2xl font-semibold">
            Carta <span className="text-base font-normal text-algarrobo-500">({productos.length} productos)</span>
          </h2>
          {editando === null && (
            <button type="button" onClick={() => setEditando("nuevo")} className="btn-primario text-sm" disabled={categorias.length === 0}>
              <Plus className="h-4 w-4" aria-hidden /> Nuevo producto
            </button>
          )}
        </div>

        {editando !== null && (
          <div className="mt-4">
            <FormProducto
              key={editando === "nuevo" ? "nuevo" : editando.id}
              inicial={editando === "nuevo" ? null : editando}
              categorias={categorias}
              onGuardar={guardar}
              onCancelar={() => setEditando(null)}
            />
          </div>
        )}

        <ul className="mt-4 space-y-2.5">
          {cargando &&
            Array.from({ length: 5 }, (_, i) => <li key={i} className="h-[76px] animate-pulso-suave rounded-card bg-arena-200" />)}
          {!cargando && productos.length === 0 && (
            <li className="tarjeta p-8 text-center text-algarrobo-500">Aún no hay productos. Ejecuta el SQL de la carpeta supabase o crea uno.</li>
          )}
          {productos.map((p) => (
            <li key={p.id} className={`tarjeta flex items-center gap-2 p-2.5 sm:gap-4 sm:p-3 ${p.disponible ? "" : "opacity-60"}`}>
              <FotoProducto url={p.foto_url} nombre={p.nombre} emoji={p.categoria?.emoji ?? "🍽️"} semilla={p.id} className="h-12 w-12 shrink-0 rounded-xl text-2xl sm:h-14 sm:w-14" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-bold">{p.nombre}</p>
                <p className="truncate text-sm text-algarrobo-500">
                  <span className="font-semibold text-algarrobo-700 sm:hidden">{formatoSoles(p.precio)} · </span>
                  {p.categoria?.nombre} · {p.etiquetas.join(", ") || "sin etiquetas"}
                </p>
              </div>
              <span className="hidden font-display text-lg font-semibold tabular-nums sm:block">{formatoSoles(p.precio)}</span>
              <button
                type="button"
                role="switch"
                aria-checked={p.disponible}
                aria-label={`${p.nombre} disponible`}
                onClick={() => void alternarDisponible(p)}
                className={`relative h-7 w-12 shrink-0 rounded-full transition ${p.disponible ? "bg-lima-500" : "bg-arena-300"}`}
              >
                <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ${p.disponible ? "left-6" : "left-1"}`} />
              </button>
              <button type="button" onClick={() => setEditando(p)} className="grid h-11 w-11 place-items-center rounded-full hover:bg-arena-100" aria-label={`Editar ${p.nombre}`}>
                <Pencil className="h-4 w-4" aria-hidden />
              </button>
              <button type="button" onClick={() => void eliminar(p)} className="grid h-11 w-11 place-items-center rounded-full text-ceviche-700 hover:bg-ceviche-50" aria-label={`Eliminar ${p.nombre}`}>
                <Trash2 className="h-4 w-4" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      </section>

      <Footer className="mt-12" />
    </div>
  );
}
