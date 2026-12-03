"use client";

import { ImagePlus, Loader2, Trash2, X } from "lucide-react";
import { useRef, useState } from "react";
import { FotoProducto } from "@/components/ui/FotoProducto";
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

const LADO_MAX = 1200;

/** Reduce la foto en el navegador (máx. 1200 px, WEBP/JPG) para que suba rápido y pese poco. */
async function comprimir(archivo: File): Promise<Blob> {
  const bitmap = await createImageBitmap(archivo);
  const escala = Math.min(1, LADO_MAX / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * escala);
  canvas.height = Math.round(bitmap.height * escala);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("sin canvas");
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const aBlob = (tipo: string) => new Promise<Blob | null>((ok) => canvas.toBlob(ok, tipo, 0.82));
  const webp = await aBlob("image/webp");
  if (webp && webp.type === "image/webp") return webp;
  const jpg = await aBlob("image/jpeg");
  if (!jpg) throw new Error("no se pudo convertir");
  return jpg;
}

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
  const [subiendo, setSubiendo] = useState(false);
  const [verEnlace, setVerEnlace] = useState(false);
  const inputFoto = useRef<HTMLInputElement>(null);

  const subirFoto = async (archivo: File | undefined) => {
    if (!archivo) return;
    if (!archivo.type.startsWith("image/")) {
      setError("Elige un archivo de imagen (JPG, PNG o WEBP).");
      return;
    }
    setSubiendo(true);
    setError(null);
    try {
      const blob = await comprimir(archivo).catch(() => archivo);
      if (blob.size > 4 * 1024 * 1024) throw new Error("La imagen pesa más de 4 MB.");
      const datos = new FormData();
      datos.append("foto", blob, blob.type === "image/webp" ? "foto.webp" : "foto.jpg");
      const res = await fetch("/api/admin/productos/foto", { method: "POST", body: datos });
      const json = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
      if (res.status === 401) {
        window.location.assign("/admin/login?next=/admin");
        return;
      }
      if (!res.ok || !json.url) throw new Error(json.error ?? "No se pudo subir la foto.");
      setFoto(json.url);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo subir la foto.");
    } finally {
      setSubiendo(false);
      if (inputFoto.current) inputFoto.current.value = "";
    }
  };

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
    if (subiendo) {
      setError("Espera a que termine de subir la foto.");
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
      </div>

      <div className="text-sm font-semibold">
        Foto del plato
        <div className="mt-1.5 flex flex-col gap-3 sm:flex-row sm:items-center">
          <FotoProducto
            url={foto.trim() || null}
            nombre={nombre || "Foto del plato"}
            emoji={categorias.find((c) => c.id === categoria)?.emoji ?? "🍽️"}
            semilla={inicial?.id ?? 0}
            className="h-32 w-full shrink-0 rounded-2xl sm:h-28 sm:w-40"
          />
          <div className="flex flex-wrap gap-2">
            <input
              ref={inputFoto}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/*"
              className="sr-only"
              id="foto-producto"
              onChange={(e) => void subirFoto(e.target.files?.[0])}
            />
            <label htmlFor="foto-producto" className={`btn-secundario cursor-pointer ${subiendo ? "pointer-events-none opacity-60" : ""}`}>
              {subiendo ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <ImagePlus className="h-4 w-4" aria-hidden />}
              {subiendo ? "Subiendo…" : foto ? "Cambiar foto" : "Subir foto"}
            </label>
            {foto && !subiendo && (
              <button type="button" onClick={() => setFoto("")} className="btn-secundario">
                <Trash2 className="h-4 w-4" aria-hidden />
                Quitar
              </button>
            )}
            <button type="button" onClick={() => setVerEnlace((v) => !v)} className="min-h-[44px] px-2 text-sm font-medium text-algarrobo-500 underline">
              {verEnlace ? "Ocultar enlace" : "Usar un enlace"}
            </button>
          </div>
        </div>
        <p className="mt-1.5 font-normal text-algarrobo-500">JPG, PNG o WEBP. Desde el celular puedes tomarla con la cámara.</p>
        {verEnlace && (
          <input
            className="campo mt-2"
            type="url"
            value={foto}
            onChange={(e) => setFoto(e.target.value)}
            placeholder="https://… (enlace directo a la imagen, termina en .jpg/.png/.webp)"
            aria-label="Enlace de la foto"
          />
        )}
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
        <button type="submit" disabled={guardando || subiendo} className="btn-primario">
          {guardando && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
          Guardar
        </button>
      </div>
    </form>
  );
}
