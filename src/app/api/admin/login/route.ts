import { NextResponse } from "next/server";
import { z } from "zod";
import { COOKIE_ADMIN, tokenAdmin } from "@/lib/auth";

export const runtime = "nodejs";

const schema = z.object({ clave: z.string().min(1).max(200) });

export async function POST(req: Request) {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  const esperado = process.env.ADMIN_PASSWORD;
  if (!esperado) {
    return NextResponse.json({ error: "Configura ADMIN_PASSWORD en las variables de entorno." }, { status: 500 });
  }
  if (!parsed.success || parsed.data.clave !== esperado) {
    await new Promise((r) => setTimeout(r, 600)); // frena intentos por fuerza bruta
    return NextResponse.json({ error: "Contraseña incorrecta" }, { status: 401 });
  }
  const token = await tokenAdmin();
  const res = NextResponse.json({ ok: true });
  res.cookies.set(COOKIE_ADMIN, token ?? "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 12,
  });
  return res;
}
