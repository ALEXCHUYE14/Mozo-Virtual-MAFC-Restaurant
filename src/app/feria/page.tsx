import type { Metadata } from "next";
import { PantallaFeria } from "@/components/feria/PantallaFeria";

export const metadata: Metadata = { title: "Feria · Mozo Virtual" };

export default function PaginaFeria() {
  const mesa = Number(process.env.NEXT_PUBLIC_MESA_DEMO ?? "4") || 4;
  return <PantallaFeria mesa={mesa} />;
}
