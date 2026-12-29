// ============================================================
// MOTOR DE DIBUJO: pinta pixel art con volumen y luz
// Es la versión en TypeScript de /arte/motor.py. Vive en el juego
// para poder dibujar CUALQUIER personaje, objeto o lugar que se
// invente la IA, sin tener preparada una imagen de antemano.
//
// La idea: cada pieza es una silueta (una `Mascara`). De la distancia
// al borde sale una forma abombada, de ahí hacia dónde mira cada
// píxel (su «normal»), y con eso se calcula la luz.
// ============================================================
export type Punto = [number, number];
export type Color = string | [number, number, number];
/** Trozo rectangular con un 1 en cada píxel que ocupa la pieza. */
export interface Mascara { x: number; y: number; w: number; h: number; d: Uint8Array }
interface Forma { r?: number; bulto?: number; grano?: number; tex?: number; borde?: number; brillo?: number; sombra?: number; luz?: number }
export interface Foco { x: number; y: number; z: number; r: number; c: [number, number, number] }

export const rgb = (c: Color): [number, number, number] => typeof c === "string" ? [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)] : c;
export const hex = (c: [number, number, number]): string => "#" + c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
/** Aclara (k > 1) u oscurece (k < 1) un color. */
export const tono = (c: Color, k: number): string => hex(rgb(c).map((v) => v * k) as [number, number, number]);
export const mezcla = (a: Color, b: Color, k: number): string => { const p = rgb(a), q = rgb(b); return hex([0, 1, 2].map((i) => p[i] * (1 - k) + q[i] * k) as [number, number, number]); };

/** Azar con semilla: el mismo número da siempre el mismo dibujo. */
export function azar(semilla: number): () => number {
  let s = (semilla ^ 0x9e3779b9) >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** Un número entero a partir de un texto, para usarlo como semilla. */
export function semillaDe(t: string): number { let h = 2166136261; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); return h >>> 0; }

/** Ruido suave: manchas de tamaño `k`, entre -0,5 y 0,5. */
export function ruido(w: number, h: number, k: number, semilla: number): Float32Array {
  const g = azar(semilla), nw = Math.ceil(w / k) + 2, nh = Math.ceil(h / k) + 2, m = new Float32Array(nw * nh), s = new Float32Array(w * h);
  for (let i = 0; i < m.length; i++) m[i] = g();
  for (let y = 0; y < h; y++) {
    const fy = y / k, j = Math.floor(fy), v = fy - j;
    for (let x = 0; x < w; x++) {
      const fx = x / k, i = Math.floor(fx), u = fx - i, p = j * nw + i;
      s[y * w + x] = (m[p] * (1 - u) + m[p + 1] * u) * (1 - v) + (m[p + nw] * (1 - u) + m[p + nw + 1] * u) * v - 0.5;
    }
  }
  return s;
}
/** Curva suave que pasa por todos los puntos. */
export function curva(P: Punto[], cerrada = true, n = 8): Punto[] {
  const N = P.length, s: Punto[] = [];
  const en = (i: number) => (cerrada ? P[((i % N) + N) % N] : P[Math.max(0, Math.min(N - 1, i))]);
  for (let i = 0; i < (cerrada ? N : N - 1); i++) {
    const a = en(i - 1), b = en(i), c = en(i + 1), d = en(i + 2);
    for (let k = 0; k < n; k++) {
      const t = k / n, f = (q: 0 | 1) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3);
      s.push([f(0), f(1)]);
    }
  }
  if (!cerrada) s.push(P[N - 1]);
  return s;
}

/** Distancia de cada píxel al borde (transformada exacta, en dos pasadas). */
function distancias(m: Uint8Array, w: number, h: number): Float32Array {
  const W = w + 2, H = h + 2, f = new Float32Array(W * H), INF = 1e9;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (m[y * w + x]) f[(y + 1) * W + x + 1] = INF;
  const n = Math.max(W, H), v = new Int32Array(n), z = new Float32Array(n + 1), q = new Float32Array(n);
  const fila = (o: number, paso: number, largo: number) => {
    for (let i = 0; i < largo; i++) q[i] = f[o + i * paso];
    let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF;
    for (let i = 1; i < largo; i++) {
      let s = (q[i] + i * i - q[v[k]] - v[k] * v[k]) / (2 * i - 2 * v[k]);
      while (s <= z[k]) { k--; s = (q[i] + i * i - q[v[k]] - v[k] * v[k]) / (2 * i - 2 * v[k]); }
      v[++k] = i; z[k] = s; z[k + 1] = INF;
    }
    k = 0;
    for (let i = 0; i < largo; i++) { while (z[k + 1] < i) k++; f[o + i * paso] = (i - v[k]) ** 2 + q[v[k]]; }
  };
  for (let x = 0; x < W; x++) fila(x, W, H);
  for (let y = 0; y < H; y++) fila(y * W, 1, W);
  const s = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) s[y * w + x] = Math.sqrt(f[(y + 1) * W + x + 1]);
  return s;
}
const G = [0.0439, 0.2054, 0.5014, 0.2054, 0.0439]; // desenfoque pequeño
function suaviza(a: Float32Array, w: number, h: number): Float32Array {
  const t = new Float32Array(a.length), s = new Float32Array(a.length), c = (v: number, m: number) => (v < 0 ? 0 : v >= m ? m - 1 : v);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let q = 0; for (let k = -2; k <= 2; k++) q += a[y * w + c(x + k, w)] * G[k + 2]; t[y * w + x] = q; }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let q = 0; for (let k = -2; k <= 2; k++) q += t[c(y + k, h) * w + x] * G[k + 2]; s[y * w + x] = q; }
  return s;
}

export class Lamina {
  /** Color propio, normal, luz propia, brillo y si hay algo pintado. */
  readonly al: Float32Array; readonly n: Float32Array; readonly e: Float32Array; readonly sp: Float32Array; readonly a: Uint8Array;
  semilla = 1;
  private M?: number[]; private esc = 1; private pila: [number[] | undefined, number][] = [];
  constructor(readonly w: number, readonly h: number) {
    const t = w * h; this.al = new Float32Array(t * 3); this.n = new Float32Array(t * 3); this.e = new Float32Array(t * 3); this.sp = new Float32Array(t); this.a = new Uint8Array(t);
    for (let i = 2; i < t * 3; i += 3) this.n[i] = 1;
  }
  // ---------- poses: mientras una esté activa, todo se mueve y gira ----------
  mete(dx = 0, dy = 0, ang = 0, cx = 0, cy = 0, esc = 1): void {
    const r = ang * Math.PI / 180, c = Math.cos(r) * esc, k = Math.sin(r) * esc, m = [c, -k, cx + dx - c * cx + k * cy, k, c, cy + dy - k * cx - c * cy], a = this.M;
    this.pila.push([this.M, this.esc]);
    this.M = a ? [a[0] * m[0] + a[1] * m[3], a[0] * m[1] + a[1] * m[4], a[0] * m[2] + a[1] * m[5] + a[2], a[3] * m[0] + a[4] * m[3], a[3] * m[1] + a[4] * m[4], a[3] * m[2] + a[4] * m[5] + a[5]] : m;
    this.esc *= esc;
  }
  saca(): void { [this.M, this.esc] = this.pila.pop()!; }
  private tr(P: Punto[]): Punto[] { const a = this.M; return a ? P.map(([x, y]) => [a[0] * x + a[1] * y + a[2], a[3] * x + a[4] * y + a[5]]) : P; }
  private hueco(P: Punto[], r: number): Mascara {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const [x, y] of P) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    x0 = Math.max(0, Math.floor(x0 - r) - 3); y0 = Math.max(0, Math.floor(y0 - r) - 3); x1 = Math.min(this.w, Math.ceil(x1 + r) + 4); y1 = Math.min(this.h, Math.ceil(y1 + r) + 4);
    const w = Math.max(0, x1 - x0), h = Math.max(0, y1 - y0);
    return { x: x0, y: y0, w, h, d: new Uint8Array(w * h) };
  }
  // ---------- siluetas ----------
  poly(P0: Punto[]): Mascara {
    const P = this.tr(P0), m = this.hueco(P, 0), S = 4, cob = new Float32Array(m.w);
    for (let y = 0; y < m.h; y++) {
      cob.fill(0);
      for (let s = 0; s < S; s++) {
        const Y = m.y + y + (s + 0.5) / S, X: number[] = [];
        for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [ax, ay] = P[i], [bx, by] = P[j]; if (ay > Y !== by > Y) X.push(ax + (Y - ay) / (by - ay) * (bx - ax)); }
        X.sort((p, q) => p - q);
        for (let i = 0; i + 1 < X.length; i += 2) {
          const a = Math.max(0, X[i] - m.x), b = Math.min(m.w, X[i + 1] - m.x);
          for (let x = Math.floor(a); x < b; x++) cob[x] += Math.min(b, x + 1) - Math.max(a, x);
        }
      }
      for (let x = 0; x < m.w; x++) if (cob[x] > 0.47 * S) m.d[y * m.w + x] = 1;
    }
    return m;
  }
  blob(P: Punto[]): Mascara { return this.poly(curva(P)); }
  elipse(cx: number, cy: number, rx: number, ry: number): Mascara {
    const P: Punto[] = []; for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2; P.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]); }
    return this.poly(P);
  }
  rect(x: number, y: number, w: number, h: number): Mascara { return this.poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]]); }
  linea(P0: Punto[], g: number, g2 = g, curvada = true): Mascara {
    let P = this.tr(P0); g = Math.max(1, g * this.esc) / 2; g2 = Math.max(1, g2 * this.esc) / 2;
    if (curvada && P.length > 2) P = curva(P, false);
    const m = this.hueco(P, Math.max(g, g2)), n = P.length - 1;
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
      const X = m.x + x + 0.5, Y = m.y + y + 0.5;
      for (let i = 0; i < n; i++) {
        const [ax, ay] = P[i], dx = P[i + 1][0] - ax, dy = P[i + 1][1] - ay, q = dx * dx + dy * dy, t = q ? Math.max(0, Math.min(1, ((X - ax) * dx + (Y - ay) * dy) / q)) : 0;
        if (Math.hypot(X - ax - dx * t, Y - ay - dy * t) <= g + (g2 - g) * (i + t) / n + 0.08) { m.d[y * m.w + x] = 1; break; }
      }
    }
    return m;
  }
  /** Zona a partir de una fórmula: útil para paredes y suelos enteros. */
  zona(x0: number, y0: number, w: number, h: number, f: (x: number, y: number) => boolean): Mascara {
    const m: Mascara = { x: x0, y: y0, w, h, d: new Uint8Array(w * h) };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (f(x0 + x, y0 + y)) m.d[y * w + x] = 1;
    return m;
  }

  // ---------- pintar ----------
  parte(m: Mascara, color: Color, r = 5, op: Forma = {}): Mascara {
    const { w, h } = m; this.semilla++;
    if (!w || !h) return m;
    const { bulto = 0, grano = 2, tex = 0.06, borde = 0.42, brillo = 0, sombra = 0.55, luz = 0 } = op, c = rgb(color), W = this.w;
    r = Math.max(1, r * this.esc);
    if (sombra < 1) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { // oscurece lo de alrededor: da sensación de profundidad
      const i = y * w + x; if (m.d[i]) continue;
      if ((x && m.d[i - 1]) || (x < w - 1 && m.d[i + 1]) || (y && m.d[i - w]) || (y < h - 1 && m.d[i + w]) || (y > 1 && x && m.d[i - 2 * w - 1])) {
        const p = (m.y + y) * W + m.x + x; if (this.a[p]) for (let k = 0; k < 3; k++) this.al[p * 3 + k] *= sombra;
      }
    }
    const d = distancias(m.d, w, h), alt = new Float32Array(w * h);
    for (let i = 0; i < alt.length; i++) { const t = Math.min(1, d[i] / r); alt[i] = r * Math.sqrt(1 - (1 - t) ** 2) * 0.9; }
    const H = suaviza(alt, w, h);
    if (bulto) { const q = ruido(w, h, grano, this.semilla); for (let i = 0; i < H.length; i++) H[i] += q[i] * bulto; }
    const t = ruido(w, h, 1.5, this.semilla + 7777);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x; if (!m.d[i]) continue;
      const gx = (H[x < w - 1 ? i + 1 : i] - H[x ? i - 1 : i]) / 2, gy = (H[y < h - 1 ? i + w : i] - H[y ? i - w : i]) / 2, l = Math.sqrt(gx * gx + gy * gy + 1);
      const p = (m.y + y) * W + m.x + x, k = (1 + t[i] * 2 * tex) * (borde < 1 && d[i] <= 1.01 ? borde : 1);
      this.n[p * 3] = -gx / l; this.n[p * 3 + 1] = -gy / l; this.n[p * 3 + 2] = 1 / l;
      for (let q = 0; q < 3; q++) { this.al[p * 3 + q] = c[q] * k; this.e[p * 3 + q] = c[q] * luz; }
      this.a[p] = 1; this.sp[p] = brillo;
    }
    return m;
  }
  /** Píxeles sueltos: ojos, remaches, brillos. */
  px(P: Punto[], color: Color, luz = 0): void {
    const c = rgb(color);
    for (const [x, y] of this.tr(P)) {
      const X = this.M ? Math.round(x) : Math.floor(x), Y = this.M ? Math.round(y) : Math.floor(y);
      if (X < 0 || Y < 0 || X >= this.w || Y >= this.h) continue;
      const p = Y * this.w + X; this.a[p] = 1;
      for (let k = 0; k < 3; k++) { this.al[p * 3 + k] = c[k]; this.n[p * 3 + k] = k === 2 ? 1 : 0; this.e[p * 3 + k] = c[k] * luz; }
    }
  }
  /** Mancha de color encima de lo ya pintado. */
  tinte(m: Mascara, color: Color, k: number, solo?: (x: number, y: number) => boolean): void {
    const c = rgb(color);
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if (m.d[y * m.w + x]) {
      const X = m.x + x, Y = m.y + y, p = Y * this.w + X;
      if (this.a[p] && (!solo || solo(X, Y))) for (let q = 0; q < 3; q++) this.al[p * 3 + q] = this.al[p * 3 + q] * (1 - k) + c[q] * k;
    }
  }
  /** Sombra en el suelo, solo sobre lo pintado. */
  sombra(cx: number, cy: number, rx: number, ry: number, k = 0.6): void {
    for (let y = Math.max(0, Math.floor(cy - ry)); y < Math.min(this.h, cy + ry); y++) for (let x = Math.max(0, Math.floor(cx - rx)); x < Math.min(this.w, cx + rx); x++) {
      const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2; if (d >= 1) continue;
      const f = d < 0.55 ? (1 - k * 0.6) * (1 - k * 0.55) : 1 - k * 0.6, p = (y * this.w + x) * 3;
      for (let q = 0; q < 3; q++) this.al[p + q] *= f;
    }
  }
}

const TRAMA = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => v / 16 - 0.47);
export interface Luces { amb: [number, number, number]; sol?: { d: [number, number, number]; c: [number, number, number] }; focos?: Foco[]; q?: number; vineta?: number }
/** Calcula la luz de cada píxel y devuelve la imagen. Los tonos van en escalones con trama, como en el pixel art. */
export function revela(b: Lamina, L: Luces, fondo?: Float32Array): Uint8ClampedArray {
  const { w, h } = b, s = new Uint8ClampedArray(w * h * 4), q = L.q ?? 10, focos = L.focos ?? [], vin = L.vineta ?? 0;
  const v = L.sol ? L.sol.d.map((k) => k / Math.hypot(...L.sol!.d)) : [0, 0, 1], hl = Math.hypot(v[0], v[1], v[2] + 1), hv = [v[0] / hl, v[1] / hl, (v[2] + 1) / hl];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const p = y * w + x, i = p * 3, j = p * 4;
    if (!b.a[p]) { if (fondo) { s[j] = fondo[i]; s[j + 1] = fondo[i + 1]; s[j + 2] = fondo[i + 2]; s[j + 3] = 255; } continue; }
    const nx = b.n[i], ny = b.n[i + 1], nz = b.n[i + 2], sp = b.sp[p];
    let r = L.amb[0], g = L.amb[1], a = L.amb[2], er = 0, eg = 0, eb = 0;
    if (L.sol) {
      const k = Math.max(0, nx * v[0] + ny * v[1] + nz * v[2]), c = L.sol.c; r += k * c[0]; g += k * c[1]; a += k * c[2];
      if (sp) { const e = Math.max(0, Math.min(1, nx * hv[0] + ny * hv[1] + nz * hv[2])) ** 24 * sp; er += e * c[0]; eg += e * c[1]; eb += e * c[2]; }
    }
    for (const f of focos) {
      const dx = f.x - x, dy = f.y - y, lejos = Math.hypot(dx, dy * 1.25) / f.r; if (lejos >= 1) continue;
      const D = Math.sqrt(dx * dx + dy * dy + f.z * f.z), gg = (1 - lejos) ** 1.4, nl = (nx * dx + ny * dy + nz * f.z) / D, k = Math.max(0, Math.min(1.2, nl * 0.85 + 0.15)) * gg;
      r += k * f.c[0]; g += k * f.c[1]; a += k * f.c[2];
      if (sp) { const hz = f.z / D + 1, H = Math.sqrt((dx / D) ** 2 + (dy / D) ** 2 + hz * hz), e = Math.max(0, Math.min(1, (nx * dx / D + ny * dy / D + nz * hz) / H)) ** 20 * sp * gg; er += e * f.c[0]; eg += e * f.c[1]; eb += e * f.c[2]; }
    }
    if (vin) { const k = 1 - vin * Math.max(0, Math.min(1, (Math.hypot((x - w / 2) / (w / 2), (y - h / 2) / (h / 2)) - 0.7) / 0.7)); r *= k; g *= k; a *= k; }
    const t = TRAMA[(y & 3) * 4 + (x & 3)] * 0.8, esc = (z: number) => { const k = Math.floor(Math.sqrt(Math.max(0, Math.min(9, z))) * q + t + 0.5) / q; return k * k; };
    s[j] = Math.max(b.al[i] * esc(r) + er * 150, b.e[i]); s[j + 1] = Math.max(b.al[i + 1] * esc(g) + eg * 150, b.e[i + 1]); s[j + 2] = Math.max(b.al[i + 2] * esc(a) + eb * 150, b.e[i + 2]); s[j + 3] = 255;
  }
  return s;
}
/** Resplandor alrededor de una luz, sobre la imagen ya revelada. */
export function resplandor(s: Uint8ClampedArray, w: number, h: number, x: number, y: number, r: number, c: [number, number, number], k = 1, q = 7): void {
  for (let Y = Math.max(0, Math.floor(y - r)); Y < Math.min(h, y + r); Y++) for (let X = Math.max(0, Math.floor(x - r)); X < Math.min(w, x + r); X++) {
    const d = 1 - Math.hypot(X - x, Y - y) / r; if (d <= 0) continue;
    const v = Math.max(0, Math.min(1, Math.floor(d * d * k * q + TRAMA[(Y & 3) * 4 + (X & 3)] + 0.5) / q)), j = (Y * w + X) * 4;
    s[j] += v * c[0]; s[j + 1] += v * c[1]; s[j + 2] += v * c[2];
  }
}
export const escalon = (v: number, n: number, x: number, y: number): number => Math.max(0, Math.min(1, Math.floor(v * n + TRAMA[(y & 3) * 4 + (x & 3)] + 0.5) / n));
