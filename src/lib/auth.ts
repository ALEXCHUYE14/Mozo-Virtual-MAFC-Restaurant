/**
 * Autenticación mínima por contraseña (ADMIN_PASSWORD) para /admin y /cocina.
 * La cookie lleva un token firmado con HMAC-SHA256 y fecha de vencimiento:
 *   "<vence_en_segundos>.<firma_hex>"
 * - Si cambias ADMIN_PASSWORD (o AUTH_SECRET) todas las sesiones se invalidan.
 * - Un token robado deja de servir al vencer (12 h).
 * Funciona en el proxy y en los route handlers (Web Crypto).
 */
export const COOKIE_ADMIN = "mafc_admin";
export const DURACION_SESION_S = 60 * 60 * 12;

const codificador = new TextEncoder();

function secreto(): string | null {
  const clave = process.env.ADMIN_PASSWORD;
  if (!clave) return null;
  // AUTH_SECRET es opcional: si existe, refuerza la firma.
  return `mozo-virtual::${process.env.AUTH_SECRET ?? ""}::${clave}`;
}

async function firmar(texto: string, llave: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", codificador.encode(llave), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const firma = await crypto.subtle.sign("HMAC", key, codificador.encode(texto));
  return Array.from(new Uint8Array(firma))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/** Comparación en tiempo constante (evita ataques por tiempo). */
export function igualesSeguro(a: string, b: string): boolean {
  const x = codificador.encode(a);
  const y = codificador.encode(b);
  let dif = x.length ^ y.length;
  const n = Math.max(x.length, y.length);
  for (let i = 0; i < n; i++) dif |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return dif === 0;
}

export async function crearTokenAdmin(): Promise<string | null> {
  const llave = secreto();
  if (!llave) return null;
  const vence = Math.floor(Date.now() / 1000) + DURACION_SESION_S;
  return `${vence}.${await firmar(String(vence), llave)}`;
}

export async function cookieValida(valor: string | undefined): Promise<boolean> {
  if (!valor || valor.length > 200) return false;
  const llave = secreto();
  if (!llave) return false;
  const [venceTxt, firma] = valor.split(".");
  if (!venceTxt || !firma || !/^\d{1,12}$/.test(venceTxt)) return false;
  if (Number(venceTxt) < Math.floor(Date.now() / 1000)) return false;
  return igualesSeguro(firma, await firmar(venceTxt, llave));
}

/** Compara la contraseña ingresada con ADMIN_PASSWORD sin filtrar tiempos. */
export async function claveCorrecta(ingresada: string): Promise<boolean> {
  const esperada = process.env.ADMIN_PASSWORD;
  if (!esperada) return false;
  // Se comparan los HMAC para que la longitud no influya en el tiempo.
  const [a, b] = await Promise.all([firmar(ingresada, "cmp"), firmar(esperada, "cmp")]);
  return igualesSeguro(a, b);
}
