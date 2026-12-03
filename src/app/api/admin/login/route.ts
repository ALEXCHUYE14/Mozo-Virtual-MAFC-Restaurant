import { NextResponse } from "next/server";
import { z } from "zod";
import { claveCorrecta, COOKIE_ADMIN, crearTokenAdmin, DURACION_SESION_S } from "@/lib/auth";
import { ipCliente, permitir } from "@/lib/limite";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.object({ clave: z.string().min(1).max(200) });

export async function POST(req: Request) {
  if (!process.env.ADMIN_PASSWORD) {
    return NextResponse.json({ error: "Configura ADMIN_PASSWORD en las variables de entorno." }, { status: 500 });
  }
  // Máximo 8 intentos cada 5 minutos por IP (freno a fuerza bruta)
  if (!permitir(`login:${ipCliente(req)}`, 8, 5 * 60_000)) {
    return NextResponse.json({ error: "Demasiados intentos. Espera unos minutos." }, { status: 429 });
  }

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success || !(await claveCorrecta(parsed.data.clave))) {
    await new Promise((r) => setTimeout(r, 600));
    return NextResponse.json({ error: "Contraseña incorrecta" }, { status: 401 });
  }

  const token = await crearTokenAdmin();
  if (!token) return NextResponse.json({ error: "No se pudo iniciar sesión." }, { status: 500 });
  const res = NextResponse.json({ ok: true });
  res.cookies.set(COOKIE_ADMIN, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: DURACION_SESION_S,
  });
  return res;
}
