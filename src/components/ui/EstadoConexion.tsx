import type { EstadoConexion as Estado } from "@/lib/useTiempoReal";

const TEXTO: Record<Estado, string> = {
  "en-vivo": "En vivo",
  conectando: "Conectando…",
  respaldo: "Modo respaldo (cada 5 s)",
};

export function EstadoConexion({ estado, oscuro = false }: { estado: Estado; oscuro?: boolean }) {
  const color = estado === "en-vivo" ? "bg-lima-500" : estado === "conectando" ? "bg-ambar-500 animate-pulso-suave" : "bg-ambar-500";
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-sm font-semibold ${
        oscuro ? "bg-white/10 text-arena-50" : "bg-white text-algarrobo-800 shadow-calida"
      }`}
      role="status"
    >
      <span className={`h-2.5 w-2.5 rounded-full ${color}`} aria-hidden />
      {TEXTO[estado]}
    </span>
  );
}
