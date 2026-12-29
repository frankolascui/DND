// ============================================================
// SONIDO sin archivos: cada efecto se fabrica con el navegador
// mezclando tonos y ruido. Así el juego pesa menos.
// ============================================================
let ctx: AudioContext | undefined;
let volumen = 0.5;
let mudo = false;

export const estaMudo = (): boolean => mudo;
export function silenciar(v: boolean): void { mudo = v; }

/** Los navegadores solo dejan sonar tras el primer toque o clic. */
export function activarSonido(): void {
  try { ctx ??= new AudioContext(); void ctx.resume(); } catch { /* sin sonido, el juego sigue */ }
}

function tono(f0: number, f1: number, dura: number, tipo: OscillatorType, vol: number, retraso = 0): void {
  if (!ctx || mudo) return;
  const t = ctx.currentTime + retraso, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = tipo;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dura);
  g.gain.setValueAtTime(vol * volumen, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dura);
  o.connect(g).connect(ctx.destination);
  o.start(t); o.stop(t + dura);
}

function ruido(dura: number, corte0: number, corte1: number, vol: number, retraso = 0): void {
  if (!ctx || mudo) return;
  const t = ctx.currentTime + retraso, n = Math.floor(ctx.sampleRate * dura);
  const b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = b; f.type = "lowpass";
  f.frequency.setValueAtTime(corte0, t); f.frequency.exponentialRampToValueAtTime(Math.max(40, corte1), t + dura);
  g.gain.setValueAtTime(vol * volumen, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dura);
  s.connect(f).connect(g).connect(ctx.destination);
  s.start(t);
}

export const sonido = {
  clic: () => tono(520, 700, 0.05, "square", 0.08),
  dado: () => { for (let i = 0; i < 4; i++) ruido(0.03, 4000, 1500, 0.25, i * 0.07); },
  paso: () => ruido(0.05, 700, 200, 0.18),
  tajo: () => ruido(0.16, 6000, 800, 0.35),
  golpe: () => { ruido(0.16, 1800, 120, 0.7); tono(160, 50, 0.16, "square", 0.25); },
  fallo: () => ruido(0.14, 2500, 500, 0.15),
  critico: () => { ruido(0.4, 5000, 80, 0.9); tono(220, 40, 0.4, "sawtooth", 0.4); tono(880, 1320, 0.25, "square", 0.12, 0.05); },
  fuego: () => ruido(0.35, 900, 3000, 0.4),
  explosion: () => { ruido(0.7, 2200, 60, 0.9); tono(90, 28, 0.6, "sine", 0.7); },
  hielo: () => { tono(1800, 2600, 0.2, "triangle", 0.2); tono(2400, 1500, 0.25, "sine", 0.15, 0.06); },
  magia: () => { tono(420, 900, 0.22, "triangle", 0.25); tono(640, 1400, 0.22, "sine", 0.18, 0.06); },
  luz: () => { [523, 659, 784].forEach((f, i) => tono(f, f, 0.35, "sine", 0.18, i * 0.05)); },
  cura: () => { [523, 659, 784, 1047].forEach((f, i) => tono(f, f, 0.25, "triangle", 0.16, i * 0.07)); },
  caer: () => { tono(300, 60, 0.6, "sawtooth", 0.25); ruido(0.25, 600, 80, 0.5, 0.25); },
  aviso: () => { tono(110, 105, 0.5, "sawtooth", 0.3); tono(116, 110, 0.5, "sawtooth", 0.3); },
  rugido: () => { tono(85, 40, 1.1, "sawtooth", 0.55); ruido(1.1, 500, 90, 0.7); },
  impetu: () => tono(660, 990, 0.12, "square", 0.1),
  conjunto: () => { [262, 392, 523, 784].forEach((f, i) => tono(f, f * 1.01, 0.5, "sawtooth", 0.12, i * 0.08)); },
  victoria: () => { [392, 523, 659, 784, 1047].forEach((f, i) => tono(f, f, 0.4, "triangle", 0.22, i * 0.12)); },
  derrota: () => { [330, 294, 247, 196].forEach((f, i) => tono(f, f * 0.98, 0.6, "triangle", 0.22, i * 0.22)); },
};
