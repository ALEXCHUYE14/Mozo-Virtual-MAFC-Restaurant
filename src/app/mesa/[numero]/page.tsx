import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ChatMesa } from "@/components/chat/ChatMesa";

interface Props {
  params: { numero: string };
}

export function generateMetadata({ params }: Props): Metadata {
  return { title: `Mesa ${params.numero} · Mozo Virtual` };
}

export default function PaginaMesa({ params }: Props) {
  const mesa = Number(params.numero);
  if (!Number.isInteger(mesa) || mesa < 1 || mesa > 200) notFound();
  return <ChatMesa mesa={mesa} />;
}
