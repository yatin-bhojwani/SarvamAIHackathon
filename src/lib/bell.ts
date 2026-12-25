/**
 * Synthesizes a warm Indian brass temple bell (ghanta) chime via Web Audio API
 * for workout round transitions and session completion — zero external audio assets.
 */
export function playBrassBell(variant: "round" | "complete" = "round"): void {
  if (typeof window === "undefined") return;
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return;

  try {
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const partials = variant === "complete" ? [440, 880, 1320, 1760] : [528, 1056, 1584];

    partials.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx === 0 ? "sine" : "triangle";
      osc.frequency.setValueAtTime(freq, now);

      const amp = 0.16 / (idx + 1);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(amp, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + (variant === "complete" ? 1.8 : 1.0));

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + (variant === "complete" ? 1.9 : 1.1));
    });

    window.setTimeout(() => {
      ctx.close().catch(() => {});
    }, 2100);
  } catch {
    // Browser autoplay policies may block audio without gesture; fail silently
  }
}
