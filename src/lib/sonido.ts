"use client";

let ctx: AudioContext | null = null;

/** Debe llamarse desde un clic (los navegadores bloquean el audio sin interacción). */
export function activarAudio(): boolean {
  try {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return false;
    ctx = ctx ?? new AC();
    void ctx.resume();
    return true;
  } catch {
    return false;
  }
}

/** "Ding" de cocina generado con Web Audio (sin archivos). */
export function ding(veces = 1): void {
  if (!ctx) return;
  const c = ctx;
  for (let i = 0; i < veces; i++) {
    const t0 = c.currentTime + i * 0.35;
    for (const [freq, retraso] of [[1046.5, 0], [1568, 0.09]] as const) {
      const osc = c.createOscillator();
      const gan = c.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gan.gain.setValueAtTime(0.0001, t0 + retraso);
      gan.gain.exponentialRampToValueAtTime(0.35, t0 + retraso + 0.01);
      gan.gain.exponentialRampToValueAtTime(0.0001, t0 + retraso + 0.6);
      osc.connect(gan).connect(c.destination);
      osc.start(t0 + retraso);
      osc.stop(t0 + retraso + 0.65);
    }
  }
}
