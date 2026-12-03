import Link from "next/link";
import { ChefHat, MessageCircle, MonitorPlay, Settings } from "lucide-react";
import { Logo } from "@/components/ui/Logo";
import { Footer } from "@/components/ui/Footer";

const ENLACES = [
  { href: `/mesa/${process.env.NEXT_PUBLIC_MESA_DEMO ?? "4"}`, titulo: "Chat del cliente", texto: "Lo que ve el cliente al escanear el QR.", Icono: MessageCircle },
  { href: "/feria", titulo: "Pantalla de feria", texto: "QR gigante y métricas en vivo para el proyector.", Icono: MonitorPlay },
  { href: "/cocina", titulo: "Cocina (KDS)", texto: "Comandas en tiempo real y alertas de atención.", Icono: ChefHat },
  { href: "/admin", titulo: "Administración", texto: "Carta, modo reglas y reinicio de la demo.", Icono: Settings },
];

export default function Inicio() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-3xl flex-col px-5 py-10">
      <Logo />
      <h1 className="mt-8 font-display text-4xl font-semibold leading-tight text-algarrobo-900 sm:text-5xl">
        Mozo Virtual
      </h1>
      <p className="mt-3 max-w-xl text-lg text-algarrobo-600">
        Chatbot de atención y pedidos para MAFC Restaurant: responde al instante, toma pedidos y los envía directo a cocina.
      </p>
      <nav className="mt-10 grid gap-4 sm:grid-cols-2" aria-label="Pantallas del sistema">
        {ENLACES.map(({ href, titulo, texto, Icono }) => (
          <Link key={href} href={href} className="tarjeta group flex gap-4 p-5 transition hover:-translate-y-0.5 hover:shadow-calida-lg">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-ceviche-50 text-ceviche-700">
              <Icono aria-hidden className="h-6 w-6" />
            </span>
            <span>
              <span className="block font-semibold text-algarrobo-900">{titulo}</span>
              <span className="mt-1 block text-sm text-algarrobo-500">{texto}</span>
            </span>
          </Link>
        ))}
      </nav>
      <div className="mt-auto pt-12">
        <Footer />
      </div>
    </main>
  );
}
