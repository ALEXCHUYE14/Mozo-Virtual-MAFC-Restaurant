export type EstadoPedido = "nuevo" | "preparacion" | "listo" | "entregado";
export type Via = "ia" | "reglas";

export interface Categoria {
  id: number;
  nombre: string;
  emoji: string;
  orden: number;
}

export interface Producto {
  id: number;
  categoria_id: number;
  nombre: string;
  descripcion: string;
  precio: number;
  foto_url: string | null;
  disponible: boolean;
  etiquetas: string[];
  alias: string[];
  orden: number;
  categoria: { nombre: string; emoji: string; orden: number } | null;
}

/** Lo mínimo que necesita el chat para dibujar una tarjeta de producto. */
export interface ProductoCard {
  id: number;
  nombre: string;
  descripcion: string;
  precio: number;
  foto_url: string | null;
  emoji: string;
  etiquetas: string[];
}

export interface ItemCarrito {
  producto_id: number;
  cantidad: number;
  nota?: string;
}

export interface PedidoCreado {
  id: string;
  numero: number;
  mesa: number;
  total: number;
}

/** Decisión del bot (IA o reglas) antes de ejecutar efectos en la BD. */
export interface DecisionBot {
  texto: string;
  productos: ProductoCard[];
  agregar: ItemCarrito[];
  confirmar: boolean;
  derivar: { motivo: string } | null;
  quickReplies: string[];
}

/** Respuesta final de /api/chat al cliente. */
export interface RespuestaChat {
  texto: string;
  productos: ProductoCard[];
  agregar: ItemCarrito[];
  pedido: PedidoCreado | null;
  derivado: boolean;
  quickReplies: string[];
  via: Via;
  latenciaMs: number;
}

export interface ItemComanda {
  id: number;
  cantidad: number;
  nota: string | null;
  nombre: string;
}

export interface Comanda {
  id: string;
  numero: number;
  mesa: number;
  estado: EstadoPedido;
  total: number;
  origen: "chatbot" | "pos";
  created_at: string;
  items: ItemComanda[];
}

export interface SolicitudAtencion {
  id: number;
  mesa: number;
  motivo: string | null;
  created_at: string;
}

export interface Metricas {
  pedidos_hoy: number;
  latencia_promedio_ms: number;
  conversaciones_activas: number;
  pct_sin_humano: number;
  mensajes_hoy: number;
}

export interface MensajeFeed {
  id: number;
  rol: "user" | "assistant";
  contenido: string;
  via: Via | null;
  created_at: string;
  mesa: number | null;
}
