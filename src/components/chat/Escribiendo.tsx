import { Bot } from "lucide-react";

export function Escribiendo() {
  return (
    <li className="flex items-end gap-2" aria-label="El mozo virtual está escribiendo">
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-ceviche-600 text-white" aria-hidden>
        <Bot className="h-4 w-4" />
      </span>
      <span className="flex items-center gap-1 rounded-bubble rounded-bl-md border border-arena-200 bg-white px-4 py-3.5 shadow-calida">
        <span className="punto h-2 w-2 rounded-full bg-algarrobo-400" />
        <span className="punto h-2 w-2 rounded-full bg-algarrobo-400" />
        <span className="punto h-2 w-2 rounded-full bg-algarrobo-400" />
      </span>
    </li>
  );
}
