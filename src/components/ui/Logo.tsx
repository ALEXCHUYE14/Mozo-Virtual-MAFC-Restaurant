interface Props {
  tamano?: "sm" | "md" | "lg";
  claro?: boolean;
}

const MEDIDAS = { sm: "h-8 w-8", md: "h-10 w-10", lg: "h-16 w-16" } as const;
const TEXTO = { sm: "text-base", md: "text-lg", lg: "text-3xl" } as const;

/** Marca MAFC Restaurant: un plato hondo con vapor, en rojo ají. */
export function Logo({ tamano = "md", claro = false }: Props) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <svg viewBox="0 0 48 48" className={MEDIDAS[tamano]} aria-hidden>
        <rect width="48" height="48" rx="14" fill="#C8421C" />
        <path d="M17 11c-1.5 2 1.5 3.5 0 5.5M24 9c-1.5 2 1.5 3.5 0 5.5M31 11c-1.5 2 1.5 3.5 0 5.5" stroke="#FBDFD4" strokeWidth="2" strokeLinecap="round" fill="none" />
        <path d="M9 22h30c0 8.3-6.7 15-15 15S9 30.3 9 22Z" fill="#FBF7F0" />
        <path d="M14 26h20" stroke="#7CB518" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
      <span className={`font-display font-semibold leading-none ${TEXTO[tamano]} ${claro ? "text-white" : "text-algarrobo-900"}`}>
        MAFC <span className={claro ? "text-ceviche-200" : "text-ceviche-600"}>Restaurant</span>
      </span>
    </span>
  );
}
