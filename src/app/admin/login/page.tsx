"use client";

import { Loader2, Lock } from "lucide-react";
import { useState } from "react";
import { Logo } from "@/components/ui/Logo";
import { Footer } from "@/components/ui/Footer";

/** Solo permite volver a /admin o /cocina del mismo sitio (evita redirecciones abiertas). */
function destinoSeguro(destino: string | null): string {
  if (!destino) return "/admin";
  try {
    const url = new URL(destino, window.location.origin);
    const permitido = /^\/(admin|cocina)(\/|$)/.test(url.pathname) && !url.pathname.startsWith("/admin/login");
    if (url.origin === window.location.origin && permitido) return url.pathname;
  } catch {
    /* destino inválido */
  }
  return "/admin";
}

export default function Login() {
  const [clave, setClave] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const entrar = async (e: React.FormEvent) => {
    e.preventDefault();
    setEnviando(true);
    setError(null);
    const res = await fetch("/api/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ clave }),
    }).catch(() => null);
    if (res?.ok) {
      window.location.href = destinoSeguro(new URLSearchParams(window.location.search).get("next"));
      return;
    }
    const data = (await res?.json().catch(() => ({}))) as { error?: string } | undefined;
    setError(data?.error ?? "No se pudo conectar.");
    setEnviando(false);
  };

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-5">
      <form onSubmit={entrar} className="tarjeta w-full max-w-sm p-7">
        <Logo />
        <h1 className="mt-6 font-display text-2xl font-semibold">Acceso del personal</h1>
        <p className="mt-1 text-sm text-algarrobo-500">Cocina y administración del Mozo Virtual.</p>
        <label htmlFor="clave" className="mt-6 block text-sm font-semibold">
          Contraseña
        </label>
        <div className="relative mt-2">
          <Lock className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-algarrobo-400" aria-hidden />
          <input
            id="clave"
            type="password"
            autoComplete="current-password"
            value={clave}
            onChange={(e) => setClave(e.target.value)}
            className="campo pl-10"
            required
          />
        </div>
        {error && (
          <p role="alert" className="mt-3 text-sm font-semibold text-ceviche-700">
            {error}
          </p>
        )}
        <button type="submit" disabled={enviando || !clave} className="btn-primario mt-6 w-full">
          {enviando && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
          Entrar
        </button>
      </form>
      <Footer className="mt-8" />
    </main>
  );
}
