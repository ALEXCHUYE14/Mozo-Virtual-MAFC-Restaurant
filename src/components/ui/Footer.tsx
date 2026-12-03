export function Footer({ className = "" }: { className?: string }) {
  return (
    <footer className={`text-center text-xs text-algarrobo-500 ${className}`}>
      Desarrollado por <span className="font-semibold text-algarrobo-700">MAFC SOFTWARE EIRL</span>
    </footer>
  );
}
