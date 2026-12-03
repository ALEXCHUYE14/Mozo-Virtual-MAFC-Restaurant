"use client";

import { AnimatePresence, motion } from "framer-motion";
import { BellRing, SendHorizontal, ShoppingBag } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Logo } from "@/components/ui/Logo";
import { Footer } from "@/components/ui/Footer";
import { formatoSoles, pluralizar } from "@/lib/format";
import { QR_INICIO } from "@/lib/reglas";
import type { ItemCarrito, PedidoCreado, ProductoCard, RespuestaChat } from "@/lib/types";
import { Burbuja } from "./Burbuja";
import { Escribiendo } from "./Escribiendo";
import { HojaCarrito } from "./HojaCarrito";
import { PantallaExito } from "./PantallaExito";
import type { MensajeChat } from "./tipos";

const uid = () => Math.random().toString(36).slice(2, 10);

function leerSesion(clave: string): string | null {
  try {
    return window.sessionStorage.getItem(clave);
  } catch {
    return null;
  }
}
function guardarSesion(clave: string, valor: string): void {
  try {
    window.sessionStorage.setItem(clave, valor);
  } catch {
    /* modo privado: seguimos sin persistir */
  }
}

function vibrar(ms: number) {
  if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate?.(ms);
}

function sumar(carrito: ItemCarrito[], nuevos: ItemCarrito[]): ItemCarrito[] {
  const copia = carrito.map((i) => ({ ...i }));
  for (const n of nuevos) {
    const previo = copia.find((i) => i.producto_id === n.producto_id);
    if (previo) previo.cantidad = Math.min(20, previo.cantidad + n.cantidad);
    else copia.push({ ...n, cantidad: Math.min(20, n.cantidad) });
  }
  return copia;
}

export function ChatMesa({ mesa }: { mesa: number }) {
  const claveSesion = `mozo-virtual:conv:${mesa}`;
  const [conversacionId, setConversacionId] = useState<string | null>(null);
  const [errorInicio, setErrorInicio] = useState(false);
  const [mensajes, setMensajes] = useState<MensajeChat[]>([
    {
      id: "bienvenida",
      rol: "bot",
      texto: `¡Hola! 👋 Soy tu mozo virtual de la mesa ${mesa}. Puedo mostrarte la carta, recomendarte algo o tomar tu pedido. ¿Qué se te antoja hoy?`,
      quickReplies: QR_INICIO,
    },
  ]);
  const [texto, setTexto] = useState("");
  const [escribiendo, setEscribiendo] = useState(false);
  const [carrito, setCarrito] = useState<ItemCarrito[]>([]);
  const [catalogo, setCatalogo] = useState<Map<number, ProductoCard>>(new Map());
  const [hojaAbierta, setHojaAbierta] = useState(false);
  const [enviandoPedido, setEnviandoPedido] = useState(false);
  const [errorPedido, setErrorPedido] = useState<string | null>(null);
  const [pedidoExito, setPedidoExito] = useState<PedidoCreado | null>(null);
  const [mozoEnCamino, setMozoEnCamino] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);

  const finRef = useRef<HTMLLIElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Iniciar o recuperar conversación
  const iniciar = useCallback(async () => {
    setErrorInicio(false);
    try {
      const res = await fetch("/api/conversacion", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mesa, conversacionId: leerSesion(claveSesion) }),
      });
      if (!res.ok) throw new Error();
      const data = (await res.json()) as { id: string };
      setConversacionId(data.id);
      guardarSesion(claveSesion, data.id);
    } catch {
      setErrorInicio(true);
    }
  }, [mesa, claveSesion]);

  useEffect(() => {
    void iniciar();
  }, [iniciar]);

  useEffect(() => {
    finRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [mensajes, escribiendo]);

  useEffect(() => {
    if (!aviso) return;
    const t = setTimeout(() => setAviso(null), 1800);
    return () => clearTimeout(t);
  }, [aviso]);

  const recordar = useCallback((productos: ProductoCard[]) => {
    if (productos.length === 0) return;
    setCatalogo((prev) => {
      const m = new Map(prev);
      for (const p of productos) m.set(p.id, p);
      return m;
    });
  }, []);

  const enviar = useCallback(
    async (contenido: string) => {
      const limpio = contenido.trim();
      if (!limpio || escribiendo) return;
      if (!conversacionId) {
        setAviso("Conectando con el mozo virtual…");
        return;
      }
      setTexto("");
      setMensajes((m) => [...m, { id: uid(), rol: "user", texto: limpio }]);
      setEscribiendo(true);

      try {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ conversacionId, mesa, mensaje: limpio, carrito }),
        });
        if (!res.ok) {
          const err = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(err.error ?? "Error");
        }
        const data = (await res.json()) as RespuestaChat;
        recordar(data.productos);
        if (data.agregar.length) {
          setCarrito((c) => sumar(c, data.agregar));
          vibrar(20);
        }
        if (data.pedido) {
          setCarrito([]);
          setPedidoExito(data.pedido);
        }
        if (data.derivado) setMozoEnCamino(true);
        setMensajes((m) => [
          ...m,
          { id: uid(), rol: "bot", texto: data.texto, productos: data.productos, quickReplies: data.quickReplies, via: data.via },
        ]);
      } catch (e) {
        const msg = e instanceof Error && e.message !== "Error" && e.message !== "Failed to fetch"
          ? e.message
          : "Se me cortó la señal 📶. ¿Me lo repites?";
        setMensajes((m) => [...m, { id: uid(), rol: "bot", texto: msg, error: true, quickReplies: [limpio] }]);
      } finally {
        setEscribiendo(false);
        inputRef.current?.focus();
      }
    },
    [escribiendo, conversacionId, mesa, carrito, recordar],
  );

  const agregarDesdeTarjeta = useCallback(
    (p: ProductoCard) => {
      recordar([p]);
      setCarrito((c) => sumar(c, [{ producto_id: p.id, cantidad: 1 }]));
      vibrar(20);
      setAviso(`${p.nombre} agregado ✓`);
    },
    [recordar],
  );

  const cambiarCantidad = useCallback((productoId: number, delta: number) => {
    setCarrito((c) =>
      c
        .map((i) => (i.producto_id === productoId ? { ...i, cantidad: Math.max(0, Math.min(20, i.cantidad + delta)) } : i))
        .filter((i) => i.cantidad > 0),
    );
  }, []);

  const quitar = useCallback((productoId: number) => {
    setCarrito((c) => c.filter((i) => i.producto_id !== productoId));
  }, []);

  const confirmarPedido = useCallback(async () => {
    if (carrito.length === 0) return;
    setEnviandoPedido(true);
    setErrorPedido(null);
    try {
      const res = await fetch("/api/pedidos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversacionId, mesa, items: carrito }),
      });
      const data = (await res.json()) as { pedido?: PedidoCreado; error?: string };
      if (!res.ok || !data.pedido) throw new Error(data.error ?? "No pudimos enviar tu pedido.");
      const pedido = data.pedido;
      setCarrito([]);
      setHojaAbierta(false);
      setPedidoExito(pedido);
      setMensajes((m) => [
        ...m,
        {
          id: uid(),
          rol: "bot",
          texto: `¡Listo! Tu pedido #${pedido.numero} ya está en cocina. Total ${formatoSoles(pedido.total)}. 👨‍🍳`,
          quickReplies: ["🍽️ Ver carta", "🙋 Llamar al mozo"],
        },
      ]);
    } catch (e) {
      setErrorPedido(e instanceof Error ? e.message : "No pudimos enviar tu pedido.");
    } finally {
      setEnviandoPedido(false);
    }
  }, [carrito, conversacionId, mesa]);

  const cantidadTotal = carrito.reduce((s, i) => s + i.cantidad, 0);
  const totalCarrito = carrito.reduce((s, i) => s + (catalogo.get(i.producto_id)?.precio ?? 0) * i.cantidad, 0);
  const ultimoBot = [...mensajes].reverse().find((m) => m.rol === "bot")?.id;

  return (
    <div className="mx-auto flex h-dvh max-w-md flex-col bg-arena-50">
      {/* Header */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-arena-200 bg-arena-50/95 px-4 py-3 backdrop-blur">
        <div>
          <Logo tamano="sm" />
          <p className="mt-1 flex items-center gap-1.5 text-xs font-medium text-lima-700">
            <span className={`h-2 w-2 rounded-full ${conversacionId ? "bg-lima-500" : "animate-pulso-suave bg-ambar-500"}`} aria-hidden />
            {conversacionId ? "En línea · responde al instante" : "Conectando…"}
          </p>
        </div>
        <span className="rounded-full bg-algarrobo-900 px-3.5 py-1.5 text-sm font-bold text-arena-50">Mesa {mesa}</span>
      </header>

      {mozoEnCamino && (
        <div className="flex items-center gap-2 bg-chicha-600 px-4 py-2 text-sm font-semibold text-white" role="status">
          <BellRing className="h-4 w-4" aria-hidden /> Un mozo viene a tu mesa
        </div>
      )}

      {errorInicio && (
        <div className="flex items-center justify-between gap-3 bg-ambar-50 px-4 py-2 text-sm" role="alert">
          <span>No pudimos conectar con el restaurante.</span>
          <button type="button" className="font-semibold text-ceviche-700 underline" onClick={() => void iniciar()}>
            Reintentar
          </button>
        </div>
      )}

      {/* Mensajes */}
      <main className="flex-1 overflow-y-auto px-4 pb-4 pt-4">
        <ol className="space-y-4" aria-live="polite" aria-relevant="additions" aria-label="Conversación">
          {mensajes.map((m) => (
            <Burbuja
              key={m.id}
              mensaje={m}
              mostrarChips={m.id === ultimoBot && !escribiendo}
              onChip={(q) => void enviar(q)}
              onAgregar={agregarDesdeTarjeta}
              deshabilitado={escribiendo}
            />
          ))}
          {escribiendo && <Escribiendo />}
          <li ref={finRef} aria-hidden className="h-1" />
        </ol>
      </main>

      {/* Aviso flotante */}
      <AnimatePresence>
        {aviso && (
          <motion.p
            role="status"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="pointer-events-none fixed inset-x-0 top-20 z-40 mx-auto w-fit rounded-full bg-algarrobo-900 px-4 py-2 text-sm font-semibold text-arena-50 shadow-calida-lg"
          >
            {aviso}
          </motion.p>
        )}
      </AnimatePresence>

      {/* Barra inferior */}
      <div className="pb-seguro border-t border-arena-200 bg-arena-50 px-4 pt-3">
        <AnimatePresence>
          {cantidadTotal > 0 && (
            <motion.button
              type="button"
              onClick={() => setHojaAbierta(true)}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              className="mb-3 flex min-h-[52px] w-full items-center justify-between rounded-full bg-algarrobo-900 px-5 text-arena-50 shadow-calida-lg"
            >
              <span className="flex items-center gap-2 font-semibold">
                <ShoppingBag className="h-5 w-5" aria-hidden />
                {pluralizar(cantidadTotal, "producto", "productos")} · {formatoSoles(totalCarrito)}
              </span>
              <span className="text-sm font-bold text-ceviche-200">Ver pedido →</span>
            </motion.button>
          )}
        </AnimatePresence>

        <form
          className="flex items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void enviar(texto);
          }}
        >
          <label htmlFor="mensaje" className="sr-only">
            Escribe tu mensaje
          </label>
          <input
            ref={inputRef}
            id="mensaje"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            placeholder="Escribe aquí… ej. «quiero un ceviche»"
            autoComplete="off"
            enterKeyHint="send"
            maxLength={500}
            className="campo rounded-full text-[16px]"
          />
          <button
            type="submit"
            disabled={!texto.trim() || escribiendo}
            className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-ceviche-600 text-white shadow-boton transition hover:bg-ceviche-700 active:scale-95 disabled:bg-arena-300 disabled:shadow-none"
            aria-label="Enviar mensaje"
          >
            <SendHorizontal className="h-5 w-5" aria-hidden />
          </button>
        </form>
        <Footer className="mt-2" />
      </div>

      <HojaCarrito
        abierta={hojaAbierta}
        items={carrito}
        catalogo={catalogo}
        enviando={enviandoPedido}
        error={errorPedido}
        onCerrar={() => setHojaAbierta(false)}
        onCambiar={cambiarCantidad}
        onQuitar={quitar}
        onConfirmar={() => void confirmarPedido()}
      />

      <AnimatePresence>
        {pedidoExito && <PantallaExito pedido={pedidoExito} onCerrar={() => setPedidoExito(null)} />}
      </AnimatePresence>
    </div>
  );
}
