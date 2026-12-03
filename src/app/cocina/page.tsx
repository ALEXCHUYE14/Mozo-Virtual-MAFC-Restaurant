import type { Metadata } from "next";
import { TableroCocina } from "@/components/cocina/TableroCocina";

export const metadata: Metadata = { title: "Cocina · Mozo Virtual" };

export default function PaginaCocina() {
  return <TableroCocina />;
}
