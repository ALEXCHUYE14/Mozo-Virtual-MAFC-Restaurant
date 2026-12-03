"use client";

import { Loader2, X } from "lucide-react";
import { useState } from "react";
import type { Categoria, Producto } from "@/lib/types";

export interface DatosProducto {
  categoria_id: number;
  nombre: string;
  descripcion: string;
  precio: number;
  foto_url: string | null;
  disponible: boolean;
  etiquetas: string[];
  alias: string[];
}

interface Props {
  inicial: Producto | null;
  categorias: Categoria[];
  onGuardar: (datos: DatosProducto) => Promise<string | null>;
  onCancelar: () => void;
}

const lista = (s: string) =>
  s
    .split(",")
    .map((x) => x.trim().toLowerCase())
    .filter(Boolean);

export function FormProducto({ inicial, categorias, onGuardar, onCancelar }: Props) {
  const [nombre, setNombre] = useState(inicial?.nombre ?? "");
  const [categoria, setCategoria] = useState(inicial?.categoria_id ?? categorias[0]?.id ?? 0);
  const [precio, setPrecio] = useState(inicial ? String(inicial.precio) : "");
  const [descripcion, setDescripcion] = useState(inicial?.descripcion ?? "");
  const [foto, setFoto] = useState(inicial?.foto_url ?? "");
  const [etiquetas, setEtiquetas] = useState((inicial?.etiquetas ?? []).join(", "));
  const [alias, setAlias] = useState((inicial?.alias ?? []).join(", "));
  const [disponible, setDisponible] = useState(inicial?.disponible ?? true);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    const p = Number(precio.replace(",", "."));
    if (precio.trim() === "" || !Number.isFinite(p) || p < 0 || p > 9999) {
      setError("Ingresa un precio válido (de 0 a 9999).");
      return;
    }
    if (!categorias.some((c) => c.id === categoria)) {
      setError("Elige una categoría.");
      return;
    }
    const url = foto.trim();
    if (url && !/^https?:\/\//i.test(url)) {
      setError("La foto debe ser un enlace que empiece con http:// o https://");
      return;
    }
    setGuardando(true);
    setError(null);
    const err = await onGuardar({
      categoria_id: categoria,
      nombre: nombre.trim(),
      descripcion: descripcion.trim(),
      precio: Math.round(p * 100) / 100,
      foto_url: foto.trim() || null,
      disponible,
      etiquetas: lista(etiquetas),
      alias: lista(alias),
    });
    setGuardando(false);
    setError(err);
  };

  return (
    <form onSubmit={enviar} className="tarjeta space-y-4 p-4 sm:p-5" aria-label={inicial ? "Editar producto" : "Nuevo producto"}>
      <div className="flex items-center justify-between">
        <h3 className="min-w-0 truncate font-display text-xl font-semibold">{inicial ? `Editar: ${inicial.nombre}` : "Nuevo producto"}</h3>
        <button type="button" onClick={onCancelar} className="grid h-11 w-11 place-items-center rounded-full hover:bg-arena-100" aria-label="Cancelar">
          <X className="h-5 w-5" aria-hidden />
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-semibold">
          Nombre
          <input className="campo mt-1.5" value={nombre} onChange={(e) => setNombre(e.target.value)} required minLength={2} maxLength={80} />
        </label>
        <label className="block text-sm font-semibold">
          Categoría
          <select className="campo mt-1.5" value={categoria} onChange={(e) => setCategoria(Number(e.target.value))}>
            {categorias.map((c) => (
              <option key={c.id} value={c.id}>
                {c.emoji} {c.nombre}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm font-semibold">
          Precio (S/)
          <input className="campo mt-1.5" inputMode="decimal" value={precio} onChange={(e) => setPrecio(e.target.value)} required placeholder="28.00" />
        </label>
        <label className="block text-sm font-semibold">
          Foto (URL)
          <input className="campo mt-1.5" type="url" value={foto} onChange={(e) => setFoto(e.target.value)} placeholder="https://…" />
        </label>
      </div>

      <label className="block text-sm font-semibold">
        Descripción (1 línea)
        <input className="campo mt-1.5" value={descripcion} onChange={(e) => setDescripcion(e.target.value)} maxLength={200} />
      </label>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-semibold">
          Etiquetas <span className="font-normal text-algarrobo-500">(separadas por coma)</span>
          <input className="campo mt-1.5" value={etiquetas} onChange={(e) => setEtiquetas(e.target.value)} placeholder="pescado, picante, recomendado" />
        </label>
        <label className="block text-sm font-semibold">
          Cómo lo piden <span className="font-normal text-algarrobo-500">(alias, separados por coma)</span>
          <input className="campo mt-1.5" value={alias} onChange={(e) => setAlias(e.target.value)} placeholder="ceviche, cebiche" />
        </label>
      </div>

      <label className="flex min-h-[44px] items-center gap-3 text-sm font-semibold">
        <input type="checkbox" checked={disponible} onChange={(e) => setDisponible(e.target.checked)} className="h-5 w-5 accent-ceviche-600" />
        Disponible en la carta
      </label>

      {error && (
        <p role="alert" className="rounded-card bg-ambar-50 px-3 py-2 text-sm">
          {error}
        </p>
      )}

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <button type="button" onClick={onCancelar} className="btn-secundario">
          Cancelar
        </button>
        <button type="submit" disabled={guardando} className="btn-primario">
          {guardando && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
          Guardar
        </button>
      </div>
    </form>
  );
}
