import "server-only";
import { generateText, stepCountIs, tool, type LanguageModel, type ModelMessage } from "ai";
import { createAnthropic } from "@ai-sdk/anthropic";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { z } from "zod";
import { aCard, resumirCarrito } from "@/lib/catalogo";
import { normalizar } from "@/lib/format";
import { QR_INICIO, QR_PEDIDO } from "@/lib/reglas";
import type { DecisionBot, ItemCarrito, Producto } from "@/lib/types";

export const TIMEOUT_IA_MS = 6000;

/** Devuelve el modelo configurado o null si no hay API key (=> modo reglas). */
export function modeloIA(): LanguageModel | null {
  const proveedor = (process.env.AI_PROVIDER ?? "google").toLowerCase();
  const modelo = process.env.AI_MODEL?.trim();
  if (proveedor === "anthropic" && process.env.ANTHROPIC_API_KEY) {
    return createAnthropic({ apiKey: process.env.ANTHROPIC_API_KEY })(modelo || "claude-haiku-4-5");
  }
  if (proveedor === "google" && process.env.GOOGLE_GENERATIVE_AI_API_KEY) {
    return createGoogleGenerativeAI({ apiKey: process.env.GOOGLE_GENERATIVE_AI_API_KEY })(modelo || "gemini-3.5-flash-lite");
  }
  return null;
}

function promptSistema(carta: Producto[], carrito: ItemCarrito[], mesa: number): string {
  const lineasCarta = carta
    .map((p) => `- id ${p.id} · ${p.nombre} · S/ ${p.precio.toFixed(2)} · [${p.etiquetas.join(", ")}]`)
    .join("\n");
  const { lineas, total } = resumirCarrito(carrito, carta);
  const carritoTxt = lineas.length ? `${lineas.join("\n")}\nTOTAL: S/ ${total.toFixed(2)}` : "(vacío)";

  return `Eres "Mozo Virtual", el asistente de atención de MAFC Restaurant en Piura, Perú. Atiendes a la mesa ${mesa}.
Hablas en español peruano, cálido y breve: máximo 2 o 3 oraciones y como máximo 1 emoji por mensaje.
Solo hablas de la carta, pedidos, horarios y atención del restaurante. Si te preguntan otra cosa, redirige con amabilidad hacia la carta.

REGLAS:
1. NUNCA inventes productos ni precios. Para mostrar platos usa SIEMPRE la herramienta buscar_productos (el cliente verá tarjetas con foto y precio, así que no repitas la lista completa en tu texto).
2. Cuando el cliente pida algo, usa agregar_al_carrito con el id correcto de la carta. Luego muestra un resumen corto con el total y pregunta si confirmas el pedido.
3. Solo usa confirmar_pedido cuando el cliente confirme de forma explícita ("sí", "confirmo", "dale", "listo"). Después dile que su pedido ya está en cocina.
4. Si el cliente pide hablar con una persona, está molesto, tiene una queja o menciona una alergia, usa derivar_a_humano y dile que un mozo se acerca.
5. Los precios están en soles (S/). No ofrezcas descuentos ni promociones que no existan.
6. Horario de atención: lunes a domingo de 11:00 a 17:00.

CARTA DISPONIBLE HOY (id · nombre · precio · etiquetas):
${lineasCarta}

PEDIDO ACTUAL DE LA MESA:
${carritoTxt}`;
}

interface ParamsIA {
  mensaje: string;
  historial: ModelMessage[];
  carta: Producto[];
  carrito: ItemCarrito[];
  mesa: number;
  signal: AbortSignal;
}

/**
 * Responde con IA + tool calling. Las herramientas NO escriben en la BD:
 * solo registran la intención. El servidor ejecuta los efectos después,
 * así si la IA se cae a mitad de camino nunca se duplica un pedido.
 */
export async function responderConIA(p: ParamsIA): Promise<DecisionBot> {
  const modelo = modeloIA();
  if (!modelo) throw new Error("SIN_IA");

  const mostrar = new Map<number, Producto>();
  const agregar: ItemCarrito[] = [];
  let confirmar = false;
  let derivar: { motivo: string } | null = null;

  const carritoActual = (): ItemCarrito[] => [...p.carrito, ...agregar];

  const tools = {
    buscar_productos: tool({
      description: "Busca platos y bebidas disponibles en la carta. Úsala para mostrar opciones al cliente.",
      inputSchema: z.object({
        consulta: z.string().max(80).optional().describe("Texto libre, ej. 'ceviche', 'algo frío'"),
        etiquetas: z.array(z.string()).max(5).optional().describe("Ej. pescado, mariscos, bebida, postre, picante, recomendado, tipico"),
        categoria: z.string().max(40).optional(),
      }),
      execute: async ({ consulta, etiquetas, categoria }) => {
        const q = consulta ? normalizar(consulta).split(" ").filter((w) => w.length > 2) : [];
        const tags = (etiquetas ?? []).map(normalizar);
        const cat = categoria ? normalizar(categoria) : "";
        const lista = p.carta.filter((prod) => {
          const texto = normalizar(`${prod.nombre} ${prod.descripcion} ${prod.alias.join(" ")} ${prod.etiquetas.join(" ")}`);
          const okQ = q.length === 0 || q.some((w) => texto.includes(w));
          const okT = tags.length === 0 || tags.some((tg) => prod.etiquetas.map(normalizar).includes(tg));
          const okC = !cat || normalizar(prod.categoria?.nombre ?? "").includes(cat);
          return okQ && okT && okC;
        });
        for (const prod of lista.slice(0, 8)) mostrar.set(prod.id, prod);
        return lista.slice(0, 8).map((x) => ({ id: x.id, nombre: x.nombre, precio: x.precio, descripcion: x.descripcion }));
      },
    }),
    agregar_al_carrito: tool({
      description: "Agrega un producto de la carta al pedido de la mesa.",
      inputSchema: z.object({
        producto_id: z.number().int().positive(),
        cantidad: z.number().int().min(1).max(20),
        nota: z.string().max(140).optional().describe("Ej. 'sin cebolla', 'bien helada'"),
      }),
      execute: async ({ producto_id, cantidad, nota }) => {
        const prod = p.carta.find((x) => x.id === producto_id);
        if (!prod) return { ok: false, error: "Ese producto no existe o no está disponible." };
        agregar.push({ producto_id, cantidad, ...(nota ? { nota } : {}) });
        mostrar.set(prod.id, prod);
        const { total } = resumirCarrito(carritoActual(), p.carta);
        return { ok: true, agregado: `${cantidad} × ${prod.nombre}`, total_pedido: `S/ ${total.toFixed(2)}` };
      },
    }),
    confirmar_pedido: tool({
      description: "Envía el pedido actual a cocina. Úsala SOLO cuando el cliente confirmó explícitamente.",
      inputSchema: z.object({
        comentario: z.string().max(140).optional().describe("Comentario opcional para cocina"),
      }),
      execute: async () => {
        if (carritoActual().length === 0) return { ok: false, error: "El pedido está vacío." };
        confirmar = true;
        const { total } = resumirCarrito(carritoActual(), p.carta);
        return { ok: true, total: `S/ ${total.toFixed(2)}`, nota: "El sistema lo envía a cocina al terminar tu respuesta." };
      },
    }),
    derivar_a_humano: tool({
      description: "Avisa al personal para que un mozo atienda a la mesa en persona.",
      inputSchema: z.object({
        motivo: z.string().max(140).describe("Motivo breve, ej. 'quiere hablar con una persona', 'alergia a mariscos'"),
      }),
      execute: async ({ motivo }) => {
        derivar = { motivo };
        return { ok: true };
      },
    }),
  };

  const resultado = await generateText({
    model: modelo,
    system: promptSistema(p.carta, p.carrito, p.mesa),
    messages: [...p.historial, { role: "user", content: p.mensaje }],
    tools,
    stopWhen: stepCountIs(5),
    maxRetries: 0,
    abortSignal: p.signal,
    temperature: 0.4,
  });

  const texto = resultado.text.trim();
  if (!texto) throw new Error("IA_SIN_TEXTO");

  return {
    texto,
    productos: Array.from(mostrar.values()).map(aCard),
    agregar,
    confirmar,
    derivar,
    quickReplies: confirmar || derivar ? ["🍽️ Ver carta", "🛒 Mi pedido"] : agregar.length ? QR_PEDIDO : QR_INICIO,
  };
}
