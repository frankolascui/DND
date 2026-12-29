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
  rayo: () => { ruido(0.22, 9000, 1200, 0.5); tono(1600, 120, 0.2, "sawtooth", 0.16); },
  trueno: () => { ruido(1.6, 420, 50, 0.55, 0.25); tono(60, 30, 1.2, "sine", 0.3, 0.3); },
  legendario: () => { [392, 587, 784, 988, 1175].forEach((f, i) => tono(f, f, 0.6, "triangle", 0.16, i * 0.09)); ruido(0.5, 8000, 3000, 0.08, 0.3); },
  fuegoLento: () => ruido(1.2, 700, 200, 0.22),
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

// ============================================================
// MÚSICA: la compone el navegador nota a nota, en bucle
// Cada compás tiene 16 pasos. Un reloj apunta las notas un poco
// antes de que suenen, y así el ritmo no se tambalea.
// ============================================================
const BAJO = [[38, 38, 38, 41], [34, 34, 34, 38], [36, 36, 36, 40], [33, 33, 37, 40]];     // Re m, Si b, Do, La
const ACORDE = [[62, 65, 69, 74], [62, 65, 70, 74], [60, 64, 67, 72], [61, 64, 69, 73]];
const MELODIA = [74, 0, 0, 0, 77, 0, 76, 0, 74, 0, 0, 0, 69, 0, 0, 0, 70, 0, 0, 0, 74, 0, 72, 0, 70, 0, 0, 0, 65, 0, 0, 0,
  67, 0, 0, 0, 72, 0, 70, 0, 69, 0, 0, 0, 67, 0, 0, 0, 69, 0, 0, 0, 73, 0, 76, 0, 81, 0, 0, 0, 0, 0, 0, 0];
const hz = (nota: number): number => 440 * 2 ** ((nota - 69) / 12);
let reloj: ReturnType<typeof setInterval> | undefined, paso = 0, cuando = 0, intensa = false, sinMusica = false;

export const hayMusica = (): boolean => !sinMusica;
export function ponerMusica(v: boolean): void { sinMusica = !v; }
/** Con el jefe suena también la melodía y la batería completa. */
export function musica(jefe: boolean): void {
  intensa = jefe; paralaMusica(); paso = 0; cuando = 0;
  reloj = setInterval(() => {
    if (!ctx || ctx.state !== "running") return;
    if (cuando < ctx.currentTime) cuando = ctx.currentTime + 0.05;
    while (cuando < ctx.currentTime + 0.25) { if (!sinMusica && !mudo && !document.hidden) tocarPaso(cuando - ctx.currentTime); cuando += 60 / (intensa ? 132 : 112) / 4; paso++; }
  }, 60);
}
export function paralaMusica(): void { clearInterval(reloj); reloj = undefined; }
function tocarPaso(t: number): void {
  const p = paso % 16, compas = Math.floor(paso / 16) % 4, vuelta = Math.floor(paso / 64) % 4;
  if (p % 2 === 0) tono(hz(BAJO[compas][p >> 2]), hz(BAJO[compas][p >> 2]), 0.16, "sawtooth", 0.07, t);
  tono(hz(ACORDE[compas][p % 4]), hz(ACORDE[compas][p % 4]), 0.09, "square", 0.016, t);
  if (p % 8 === 0 || (intensa && p === 6)) tono(120, 38, 0.16, "sine", 0.32, t);
  if (p % 8 === 4) ruido(0.1, 3200, 900, 0.13, t);
  if (intensa && p % 2 === 0) ruido(0.03, 9000, 6000, 0.04, t);
  const m = MELODIA[paso % 64];
  if (m && (intensa || vuelta >= 2)) { tono(hz(m), hz(m), 0.34, "triangle", 0.09, t); tono(hz(m - 12), hz(m - 12), 0.3, "square", 0.018, t); }
}
