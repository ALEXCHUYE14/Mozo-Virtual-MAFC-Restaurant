import { NextResponse, type NextRequest } from "next/server";
import { COOKIE_ADMIN, cookieValida } from "@/lib/auth";

const METODOS_SEGUROS = new Set(["GET", "HEAD", "OPTIONS"]);
const RUTAS_PRIVADAS = ["/admin", "/cocina", "/api/admin", "/api/cocina"];
const RUTAS_LIBRES = ["/admin/login", "/api/admin/login", "/api/admin/logout"];

function empiezaCon(pathname: string, rutas: string[]): boolean {
  return rutas.some((r) => pathname === r || pathname.startsWith(`${r}/`));
}

/** Bloquea peticiones que cambian datos si vienen desde otro sitio (CSRF). */
function origenValido(req: NextRequest): boolean {
  const origen = req.headers.get("origin");
  if (!origen) {
    // Los navegadores siempre mandan Origin en POST/PATCH/DELETE con fetch;
    // si falta, se acepta solo si sec-fetch-site no dice "cross-site".
    return req.headers.get("sec-fetch-site") !== "cross-site";
  }
  try {
    const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
    return new URL(origen).host === host;
  } catch {
    return false;
  }
}

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (pathname.startsWith("/api/") && !METODOS_SEGUROS.has(req.method) && !origenValido(req)) {
    return NextResponse.json({ error: "Origen no permitido" }, { status: 403 });
  }

  if (!empiezaCon(pathname, RUTAS_PRIVADAS) || empiezaCon(pathname, RUTAS_LIBRES)) {
    return NextResponse.next();
  }

  const ok = await cookieValida(req.cookies.get(COOKIE_ADMIN)?.value);
  if (ok) return NextResponse.next();

  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  const url = req.nextUrl.clone();
  url.pathname = "/admin/login";
  url.search = "";
  url.searchParams.set("next", pathname);
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/admin/:path*", "/cocina/:path*", "/api/:path*"],
};
