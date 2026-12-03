/**
 * Límite de peticiones en memoria (ventana deslizante simple).
 * En Vercel cada instancia tiene su propia memoria, así que es un freno
 * "de mejor esfuerzo" contra abusos; los límites fuertes (por conversación)
 * se aplican además contra la base de datos.
 */
const cubetas = new Map<string, number[]>();
const MAX_CLAVES = 5000;

export function permitir(clave: string, max: number, ventanaMs: number): boolean {
  const ahora = Date.now();
  const previos = (cubetas.get(clave) ?? []).filter((t) => ahora - t < ventanaMs);
  if (previos.length >= max) {
    cubetas.set(clave, previos);
    return false;
  }
  previos.push(ahora);
  cubetas.set(clave, previos);

  // Limpieza para que el mapa no crezca sin control
  if (cubetas.size > MAX_CLAVES) {
    for (const [k, v] of cubetas) {
      if (v.every((t) => ahora - t >= ventanaMs)) cubetas.delete(k);
      if (cubetas.size <= MAX_CLAVES / 2) break;
    }
    if (cubetas.size > MAX_CLAVES) {
      const primera = cubetas.keys().next().value;
      if (primera !== undefined) cubetas.delete(primera);
    }
  }
  return true;
}

/** IP del cliente (Vercel pone la real en x-forwarded-for / x-real-ip). */
export function ipCliente(req: Request): string {
  const xff = req.headers.get("x-forwarded-for");
  const ip = xff?.split(",")[0]?.trim() || req.headers.get("x-real-ip")?.trim();
  return ip && ip.length <= 64 ? ip : "desconocida";
}
