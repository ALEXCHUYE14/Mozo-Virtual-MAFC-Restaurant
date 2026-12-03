import type { Metadata } from "next";
import { PanelAdmin } from "@/components/admin/PanelAdmin";

export const metadata: Metadata = { title: "Administración · Mozo Virtual" };

export default function PaginaAdmin() {
  return <PanelAdmin />;
}
