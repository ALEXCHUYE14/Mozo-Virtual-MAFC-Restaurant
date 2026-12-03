import { z } from "zod";

/** Solo URLs http(s): bloquea javascript:, data:, file:, etc. */
const urlFoto = z
  .string()
  .trim()
  .max(500)
  .url()
  .refine((u) => /^https?:\/\//i.test(u), "La foto debe ser una URL http(s).");

const fotoUrl = urlFoto.nullable().or(z.literal("").transform(() => null));

export const itemCarritoSchema = z.object({
  producto_id: z.number().int().positive(),
  cantidad: z.number().int().min(1).max(20),
  nota: z.string().trim().max(140).optional(),
});

export const chatSchema = z.object({
  conversacionId: z.string().uuid(),
  mesa: z.number().int().min(1).max(200),
  mensaje: z.string().trim().min(1).max(500),
  carrito: z.array(itemCarritoSchema).max(30).default([]),
});

export const pedidoSchema = z.object({
  conversacionId: z.string().uuid(),
  mesa: z.number().int().min(1).max(200),
  items: z.array(itemCarritoSchema).min(1).max(30),
});

export const productoSchema = z.object({
  categoria_id: z.number().int().positive(),
  nombre: z.string().trim().min(2).max(80),
  descripcion: z.string().trim().max(200).default(""),
  precio: z.number().min(0).max(9999),
  foto_url: fotoUrl,
  disponible: z.boolean().default(true),
  etiquetas: z.array(z.string().trim().min(1).max(30)).max(10).default([]),
  alias: z.array(z.string().trim().min(2).max(40)).max(10).default([]),
});

/** Para editar: todos opcionales y SIN valores por defecto (no pisa datos). */
export const productoPatchSchema = z
  .object({
    categoria_id: z.number().int().positive(),
    nombre: z.string().trim().min(2).max(80),
    descripcion: z.string().trim().max(200),
    precio: z.number().min(0).max(9999),
    foto_url: fotoUrl,
    disponible: z.boolean(),
    etiquetas: z.array(z.string().trim().min(1).max(30)).max(10),
    alias: z.array(z.string().trim().min(2).max(40)).max(10),
  })
  .partial();

export const estadoPedidoSchema = z.object({
  estado: z.enum(["nuevo", "preparacion", "listo", "entregado"]),
});
