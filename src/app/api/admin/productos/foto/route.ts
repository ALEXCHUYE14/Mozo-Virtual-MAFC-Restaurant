import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/server";
import { ipCliente, permitir } from "@/lib/limite";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Bucket público de Supabase Storage donde se guardan las fotos de la carta. */
const BUCKET = "productos";
const MAX_BYTES = 4 * 1024 * 1024; // Vercel limita el cuerpo a ~4.5 MB

/** Tipos aceptados, reconocidos por sus primeros bytes (no por el nombre del archivo). */
function detectarTipo(b: Uint8Array): { mime: string; ext: string } | null {
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { mime: "image/jpeg", ext: "jpg" };
  if (b.length >= 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return { mime: "image/png", ext: "png" };
  if (
    b.length >= 12 &&
    String.fromCharCode(b[0]!, b[1]!, b[2]!, b[3]!) === "RIFF" &&
    String.fromCharCode(b[8]!, b[9]!, b[10]!, b[11]!) === "WEBP"
  ) {
    return { mime: "image/webp", ext: "webp" };
  }
  return null;
}

let bucketListo = false;

/** Crea el bucket la primera vez (si no existe). */
async function asegurarBucket(): Promise<void> {
  if (bucketListo) return;
  const storage = supabaseAdmin().storage;
  const { data } = await storage.getBucket(BUCKET);
  if (!data) {
    const { error } = await storage.createBucket(BUCKET, {
      public: true,
      fileSizeLimit: MAX_BYTES,
      allowedMimeTypes: ["image/jpeg", "image/png", "image/webp"],
    });
    if (error && !/already exists/i.test(error.message)) throw new Error(error.message);
  }
  bucketListo = true;
}

/** Sube una foto de producto y devuelve su URL pública. Ruta protegida por proxy.ts (solo admin). */
export async function POST(req: Request) {
  if (!permitir(`foto:${ipCliente(req)}`, 30, 10 * 60_000)) {
    return NextResponse.json({ error: "Demasiadas subidas seguidas. Espera un momento." }, { status: 429 });
  }

  const form = await req.formData().catch(() => null);
  const archivo = form?.get("foto");
  if (!(archivo instanceof File) || archivo.size === 0) {
    return NextResponse.json({ error: "Elige una imagen." }, { status: 400 });
  }
  if (archivo.size > MAX_BYTES) {
    return NextResponse.json({ error: "La imagen pesa más de 4 MB." }, { status: 413 });
  }

  const bytes = new Uint8Array(await archivo.arrayBuffer());
  const tipo = detectarTipo(bytes);
  if (!tipo) {
    return NextResponse.json({ error: "Formato no permitido. Usa JPG, PNG o WEBP." }, { status: 415 });
  }

  try {
    await asegurarBucket();
    const ruta = `platos/${new Date().toISOString().slice(0, 10)}/${crypto.randomUUID()}.${tipo.ext}`;
    const storage = supabaseAdmin().storage.from(BUCKET);
    const { error } = await storage.upload(ruta, bytes, {
      contentType: tipo.mime,
      cacheControl: "31536000",
      upsert: false,
    });
    if (error) throw new Error(error.message);
    const { data } = storage.getPublicUrl(ruta);
    return NextResponse.json({ url: data.publicUrl });
  } catch (e) {
    console.error("[mozo-virtual] subir foto:", e);
    return NextResponse.json({ error: "No se pudo subir la foto. Intenta de nuevo." }, { status: 500 });
  }
}
