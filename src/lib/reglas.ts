/**
 * Motor por reglas del Mozo Virtual.
 * Se usa cuando la IA tarda más de 6 s, falla, no hay API key
 * o cuando el admin fuerza el "modo reglas". Es 100 % determinista.
 */
import { normalizar } from "@/lib/format";
import type { DecisionBot, ItemCarrito, Producto, ProductoCard } from "@/lib/types";

export const QR_INICIO = ["🍽️ Ver carta", "⭐ Recomiéndame", "🛒 Mi pedido", "🙋 Llamar al mozo"];
export const QR_PEDIDO = ["✅ Confirmar pedido", "🍽️ Ver carta", "⭐ Recomiéndame"];

const NUMEROS: Record<string, number> = {
  un: 1, una: 1, uno: 1, otro: 1, otra: 1,
  dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10,
};

const RX = {
  derivar: /\b(mozo|mozos|mesero|mesera|persona|humano|alguien|queja|reclamo|alergia|alergico|alergica|molesto|molesta|gerente|encargado)\b/,
  confirmar: /^(si+|sip|confirmo|confirmar|confirma|confirmalo|dale|listo|ok|okay|de acuerdo|perfecto|claro|correcto|ya|eso es todo|nada mas|asi esta bien|envialo|mandalo)\b|confirmar pedido|confirmo el pedido/,
  negar: /^(no|nop|nada|todavia no|aun no)\b/,
  verPedido: /\b(mi pedido|el pedido|carrito|total|cuanto (es|va|seria|sale|esta)|la cuenta|que pedi|ver pedido)\b/,
  carta: /\b(carta|menu|platos|platillos|que tienen|que hay|que ofrecen|opciones|ver todo)\b/,
  recomendar: /\b(recomienda|recomiendas|recomiendame|recomendacion|sugerencia|sugieres|especialidad|lo mejor|que me das|algo rico)\b/,
  saludo: /^(hola|holi|buenas|buenos dias|buenas tardes|buenas noches|hey|que tal)\b/,
  gracias: /\b(gracias|muchas gracias|graciasss|te pasaste|genial)\b/,
  pedir: /\b(quiero|quisiera|queremos|dame|deme|denos|danos|traeme|traigame|traenos|pideme|pido|pedir|agrega|agregame|agregue|anota|anotame|ponme|pongame|me das|me da|me trae|para mi|voy a querer|vamos a querer|sumale|y un|y una)\b/,
  pregunta: /^(tienen|tiene|hay|que|cual|cuales|como|cuanto|cuesta|precio)\b/,
};

const ETIQUETAS: Array<{ rx: RegExp; etiqueta: string; titulo: string }> = [
  { rx: /\b(pescado|pescados|pescadito)\b/, etiqueta: "pescado", titulo: "con pescado 🐟" },
  { rx: /\b(marisco|mariscos)\b/, etiqueta: "mariscos", titulo: "con mariscos 🦐" },
  { rx: /\b(bebida|bebidas|tomar|refresco|refrescos|beber)\b/, etiqueta: "bebida", titulo: "para tomar 🥤" },
  { rx: /\b(postre|postres|dulce|dulces)\b/, etiqueta: "postre", titulo: "de postre 🍮" },
  { rx: /\b(picante|picantito|picosito)\b/, etiqueta: "picante", titulo: "picantes 🌶️" },
  { rx: /\b(tipico|tipicos|piurano|piuranos|regional)\b/, etiqueta: "tipico", titulo: "típicos piuranos" },
  { rx: /\b(carne|carnes)\b/, etiqueta: "carne", titulo: "con carne" },
  { rx: /\b(vegetariano|vegetariana|sin carne)\b/, etiqueta: "vegetariano", titulo: "vegetarianos" },
];

function escaparRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function aCardRegla(p: Producto): ProductoCard {
  return {
    id: p.id,
    nombre: p.nombre,
    descripcion: p.descripcion,
    precio: p.precio,
    foto_url: p.foto_url,
    emoji: p.categoria?.emoji ?? "🍽️",
    etiquetas: p.etiquetas,
  };
}

/** Detecta productos mencionados con su cantidad: "dos ceviches y una chicha". */
export function detectarProductos(textoNormal: string, carta: Producto[]): ItemCarrito[] {
  let t = ` ${textoNormal} `;
  const pares = carta
    .flatMap((p) => [...p.alias, p.nombre].map((a) => ({ a: normalizar(a), p })))
    .filter((x) => x.a.length >= 3)
    .sort((x, y) => y.a.length - x.a.length);

  // producto -> { cantidad, posición en el texto } (para respetar el orden en que lo pidió)
  const encontrados = new Map<number, { cantidad: number; pos: number }>();
  for (const { a, p } of pares) {
    // Acepta plurales en cada palabra: "ceviches mixtos", "chichas moradas"
    const patron = a.split(" ").map(escaparRegex).join("(?:es|s)?\\s+");
    const rx = new RegExp(`(^|\\s)${patron}(?:es|s)?(?=\\s|$)`, "g");
    let m: RegExpExecArray | null;
    while ((m = rx.exec(t)) !== null) {
      const previa = t.slice(0, m.index).trim().split(" ").pop() ?? "";
      const n = /^\d+$/.test(previa) ? Number(previa) : NUMEROS[previa] ?? 1;
      const cantidad = Math.max(1, Math.min(20, n));
      const previo = encontrados.get(p.id);
      encontrados.set(p.id, {
        cantidad: Math.min(20, (previo?.cantidad ?? 0) + cantidad),
        pos: Math.min(previo?.pos ?? Infinity, m.index),
      });
      // Borra lo encontrado para que "ceviche mixto" no cuente también como "ceviche"
      t = t.slice(0, m.index) + " ".repeat(m[0].length) + t.slice(m.index + m[0].length);
      rx.lastIndex = 0;
    }
  }
  return Array.from(encontrados.entries())
    .sort((x, y) => x[1].pos - y[1].pos)
    .map(([producto_id, v]) => ({ producto_id, cantidad: v.cantidad }));
}

function resumen(items: ItemCarrito[], carta: Producto[]): { texto: string; total: number } {
  let total = 0;
  const partes: string[] = [];
  for (const it of items) {
    const p = carta.find((x) => x.id === it.producto_id);
    if (!p) continue;
    total += p.precio * it.cantidad;
    partes.push(`${it.cantidad} × ${p.nombre}`);
  }
  return { texto: partes.join(", "), total };
}

function sumarCarrito(base: ItemCarrito[], extra: ItemCarrito[]): ItemCarrito[] {
  const mapa = new Map<number, number>();
  for (const it of [...base, ...extra]) mapa.set(it.producto_id, (mapa.get(it.producto_id) ?? 0) + it.cantidad);
  return Array.from(mapa.entries()).map(([producto_id, cantidad]) => ({ producto_id, cantidad }));
}

function decision(parcial: Partial<DecisionBot> & { texto: string }): DecisionBot {
  return {
    productos: [],
    agregar: [],
    confirmar: false,
    derivar: null,
    quickReplies: QR_INICIO,
    ...parcial,
  };
}

export function responderConReglas(mensaje: string, carta: Producto[], carrito: ItemCarrito[]): DecisionBot {
  const t = normalizar(mensaje);
  const recomendados = carta.filter((p) => p.etiquetas.includes("recomendado"));

  if (!t) {
    return decision({ texto: "¡Hola! 👋 Soy tu mozo virtual. ¿Qué se te antoja hoy?" });
  }

  // 1. Atención humana (prioridad máxima)
  if (RX.derivar.test(t)) {
    return decision({
      texto: "¡Claro! Ya le avisé al equipo y un mozo se acerca a tu mesa en un momento. 🙋",
      derivar: { motivo: mensaje.slice(0, 140) },
      quickReplies: ["🍽️ Ver carta", "🛒 Mi pedido"],
    });
  }

  // 2. Pedido con productos ("quiero un ceviche y una chicha")
  const mencionados = detectarProductos(t, carta);
  const esPregunta = /\?/.test(mensaje) || RX.pregunta.test(t);
  const quierePedir = RX.pedir.test(t) || /^(\d+|un|una|uno|dos|tres|cuatro|cinco)\b/.test(t);

  if (mencionados.length > 0 && (quierePedir || !esPregunta)) {
    const nuevo = sumarCarrito(carrito, mencionados);
    const agregado = resumen(mencionados, carta);
    const totalNuevo = resumen(nuevo, carta).total;
    return decision({
      texto: `¡Anotado! 📝 Agregué ${agregado.texto}. Tu pedido va en S/ ${totalNuevo.toFixed(2)}. ¿Lo confirmo o te provoca algo más?`,
      agregar: mencionados,
      productos: mencionados
        .map((m) => carta.find((p) => p.id === m.producto_id))
        .filter((p): p is Producto => Boolean(p))
        .map(aCardRegla),
      quickReplies: QR_PEDIDO,
    });
  }

  // 3. Confirmar pedido
  if (RX.confirmar.test(t)) {
    if (carrito.length === 0) {
      return decision({
        texto: "Todavía no tienes nada en tu pedido. ¿Te muestro la carta? 🍽️",
        quickReplies: ["🍽️ Ver carta", "⭐ Recomiéndame"],
      });
    }
    const r = resumen(carrito, carta);
    return decision({
      texto: `¡Listo! Envié a cocina: ${r.texto}. Total S/ ${r.total.toFixed(2)}. 👨‍🍳`,
      confirmar: true,
      quickReplies: ["🍽️ Ver carta", "🙋 Llamar al mozo"],
    });
  }

  if (mencionados.length > 0) {
    const cards = mencionados
      .map((m) => carta.find((p) => p.id === m.producto_id))
      .filter((p): p is Producto => Boolean(p))
      .map(aCardRegla);
    return decision({
      texto: "¡Sí tenemos! 😊 Te los dejo aquí; toca «Agregar» para sumarlos a tu pedido.",
      productos: cards,
    });
  }

  // 4. Ver pedido / total
  if (RX.verPedido.test(t)) {
    if (carrito.length === 0) {
      return decision({ texto: "Tu pedido está vacío por ahora. ¿Te recomiendo algo? ⭐", quickReplies: ["⭐ Recomiéndame", "🍽️ Ver carta"] });
    }
    const r = resumen(carrito, carta);
    return decision({
      texto: `Llevas: ${r.texto}. Total S/ ${r.total.toFixed(2)}. ¿Lo confirmo?`,
      quickReplies: QR_PEDIDO,
    });
  }

  // 5. Búsqueda por etiqueta ("¿qué platos tienen con pescado?")
  const filtro = ETIQUETAS.find((e) => e.rx.test(t));
  if (filtro) {
    const lista = carta.filter((p) => p.etiquetas.includes(filtro.etiqueta)).slice(0, 8);
    if (lista.length === 0) {
      return decision({ texto: "Uy, hoy no tenemos opciones así. ¿Te muestro la carta completa?", quickReplies: ["🍽️ Ver carta"] });
    }
    return decision({
      texto: `Estos son nuestros platos ${filtro.titulo}. ¿Cuál te provoca?`,
      productos: lista.map(aCardRegla),
    });
  }

  // 6. Recomendaciones
  if (RX.recomendar.test(t)) {
    return decision({
      texto: "Los favoritos de la casa: el ceviche con limón piurano y el seco de chabelo. Para acompañar, una chicha morada bien helada. 🌶️",
      productos: (recomendados.length ? recomendados : carta.slice(0, 4)).map(aCardRegla),
    });
  }

  // 7. Carta completa
  if (RX.carta.test(t)) {
    return decision({
      texto: "Esta es nuestra carta. Desliza para ver todo y toca «Agregar» en lo que te guste. 🍽️",
      productos: carta.slice(0, 15).map(aCardRegla),
    });
  }

  if (RX.saludo.test(t)) {
    return decision({ texto: "¡Hola! 👋 Soy tu mozo virtual. Puedo mostrarte la carta, recomendarte algo o tomar tu pedido." });
  }

  if (RX.gracias.test(t)) {
    return decision({ texto: "¡Con gusto! Aquí estoy si se te antoja algo más. 😊", quickReplies: ["🍽️ Ver carta", "🛒 Mi pedido"] });
  }

  if (RX.negar.test(t)) {
    return decision({ texto: "Perfecto, tómate tu tiempo. Cuando quieras me escribes. 😊", quickReplies: QR_INICIO });
  }

  return decision({
    texto: "No te entendí del todo 🙈. Puedo mostrarte la carta, recomendarte algo o llamar a un mozo.",
  });
}
