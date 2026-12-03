/**
 * Autenticación mínima por contraseña (ADMIN_PASSWORD) para /admin y /cocina.
 * Funciona en el runtime Edge (middleware) y en Node (route handlers).
 */
export const COOKIE_ADMIN = "mafc_admin";

export async function tokenAdmin(): Promise<string | null> {
  const clave = process.env.ADMIN_PASSWORD;
  if (!clave) return null;
  const datos = new TextEncoder().encode(`mozo-virtual::${clave}`);
  const hash = await crypto.subtle.digest("SHA-256", datos);
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function cookieValida(valor: string | undefined): Promise<boolean> {
  if (!valor) return false;
  const esperado = await tokenAdmin();
  return esperado !== null && valor === esperado;
}
