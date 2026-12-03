import type { ProductoCard } from "@/lib/types";

export interface MensajeChat {
  id: string;
  rol: "user" | "bot";
  texto: string;
  productos?: ProductoCard[];
  quickReplies?: string[];
  error?: boolean;
  via?: "ia" | "reglas";
}
