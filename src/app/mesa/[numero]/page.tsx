import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ChatMesa } from "@/components/chat/ChatMesa";

interface Props {
  params: Promise<{ numero: string }>;
}

/** Solo acepta "1" a "200" (sin ceros a la izquierda, decimales ni hexadecimales). */
function mesaValida(valor: string): number | null {
  if (!/^[1-9]\d{0,2}$/.test(valor)) return null;
  const n = Number(valor);
  return n >= 1 && n <= 200 ? n : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const mesa = mesaValida((await params).numero);
  return { title: mesa ? `Mesa ${mesa} · Mozo Virtual` : "Mozo Virtual" };
}

export default async function PaginaMesa({ params }: Props) {
  const mesa = mesaValida((await params).numero);
  if (!mesa) notFound();
  return <ChatMesa mesa={mesa} />;
}
