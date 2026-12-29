// ============================================================
// ESCENARIOS: dibuja el fondo de cualquier lugar
// La IA elige un sitio, un suelo, una hora y un clima, y de ahí
// sale un paisaje entero. La misma semilla da siempre el mismo.
// ============================================================
import { azar, Lamina, mezcla, revela, rgb, ruido, tono, type Color, type Foco, type Luces, type Mascara, type Punto } from "./motor";

export const SITIOS = ["casa", "taberna", "salon", "templo", "biblioteca", "mazmorra", "cueva", "pueblo", "ciudad", "bosque", "pantano", "campo", "montana", "nieve", "desierto", "costa", "ruinas", "cementerio", "volcan", "cielo", "dojo", "bambu", "abismo", "barco"] as const;
export type Sitio = typeof SITIOS[number];
export const HORAS = ["amanecer", "dia", "tarde", "noche"] as const;
export type Hora = typeof HORAS[number];
export const CLIMAS = ["nada", "lluvia", "nieve", "niebla", "ceniza", "luciernagas", "petalos"] as const;
export type Clima = typeof CLIMAS[number];
export interface Fondo { sitio: Sitio; hora: Hora; clima: Clima; tinte?: string }

/** Tamaño del fondo y altura a la que empieza el suelo: los mismos que en el combate. */
export const FW = 640, FH = 310, SUELO = 118;
export const esInterior = (s: Sitio): boolean => ["casa", "taberna", "salon", "templo", "biblioteca", "mazmorra", "cueva", "dojo", "abismo"].includes(s);

type Suelo = "tablas" | "losas" | "tierra" | "hierba" | "arena" | "nieve" | "roca" | "tatami" | "nubes" | "adoquin";
type Pared = "madera" | "piedra" | "roca" | "papel" | "ladrillo" | "sillar";
const PLANO: Record<Sitio, { suelo: Suelo; c: string; pared?: Pared; pc?: string; lejos?: string; medio?: "casas" | "torres" | "arboles" | "bambu" | "picos" | "dunas" | "mar" | "arcos" | "tumbas" | "nada"; mc?: string }> = {
  casa: { suelo: "tablas", c: "#7a5238", pared: "madera", pc: "#8a6848" }, taberna: { suelo: "tablas", c: "#6a442c", pared: "madera", pc: "#6e4a30" }, salon: { suelo: "losas", c: "#6c6678", pared: "sillar", pc: "#6a6478" }, templo: { suelo: "losas", c: "#8a8490", pared: "sillar", pc: "#8c869a" }, biblioteca: { suelo: "tablas", c: "#5c3c2c", pared: "madera", pc: "#54382a" },
  mazmorra: { suelo: "losas", c: "#565264", pared: "piedra", pc: "#5a5668" }, cueva: { suelo: "roca", c: "#5c5260", pared: "roca", pc: "#564c5c" }, dojo: { suelo: "tatami", c: "#a89a62", pared: "papel", pc: "#e6dcc0" }, abismo: { suelo: "roca", c: "#3c3a5e", pared: "roca", pc: "#34325a" },
  pueblo: { suelo: "tierra", c: "#7c6850", lejos: "#4c6a5c", medio: "casas", mc: "#8a7460" }, ciudad: { suelo: "adoquin", c: "#77727e", lejos: "#5a6076", medio: "torres", mc: "#7c7688" }, bosque: { suelo: "hierba", c: "#4e6a3a", lejos: "#33504a", medio: "arboles", mc: "#3e6a3c" }, pantano: { suelo: "tierra", c: "#4c5038", lejos: "#3c4c48", medio: "arboles", mc: "#44523a" },
  campo: { suelo: "hierba", c: "#6a8a42", lejos: "#5a7c72", medio: "nada" }, montana: { suelo: "roca", c: "#76707a", lejos: "#6a7490", medio: "picos", mc: "#706c7e" }, nieve: { suelo: "nieve", c: "#c4d2e4", lejos: "#7c90b0", medio: "picos", mc: "#a8b8d0" }, desierto: { suelo: "arena", c: "#cba266", lejos: "#b08858", medio: "dunas", mc: "#d0a468" },
  costa: { suelo: "arena", c: "#c8b080", lejos: "#5a7c98", medio: "mar", mc: "#3a7ca0" }, ruinas: { suelo: "losas", c: "#7a7664", lejos: "#56706a", medio: "arcos", mc: "#8a8474" }, cementerio: { suelo: "tierra", c: "#565248", lejos: "#40485a", medio: "tumbas", mc: "#6c6a78" }, volcan: { suelo: "roca", c: "#4c3a3c", lejos: "#5a2c2c", medio: "picos", mc: "#4a3438" },
  cielo: { suelo: "nubes", c: "#d8dcf0", lejos: "#a0a8d8", medio: "arcos", mc: "#d8d0c0" }, bambu: { suelo: "hierba", c: "#6a7c44", lejos: "#4c6c58", medio: "bambu", mc: "#6c9a4a" }, barco: { suelo: "tablas", c: "#8a6440", lejos: "#4c6c88", medio: "mar", mc: "#2f6888" },
};
const CIELO: Record<Hora, [string, string, string]> = { amanecer: ["#3a4a80", "#c87a8a", "#ffd0a0"], dia: ["#3a78b8", "#7ab4dc", "#cfe6ee"], tarde: ["#3c2c5c", "#b0505a", "#ffa860"], noche: ["#0c1028", "#1c2450", "#3c4c80"] };
/** Color con el que se tiñen los dibujos para que peguen con la hora. */
export const AMBIENTE: Record<Hora, string> = { amanecer: "#ffe4d8", dia: "#ffffff", tarde: "#ffd8c0", noche: "#a4b0dc" };
const LUZ: Record<Hora, Luces> = {
  amanecer: { amb: [0.42, 0.4, 0.5], sol: { d: [-0.6, -0.6, 0.6], c: [0.66, 0.5, 0.42] } }, dia: { amb: [0.5, 0.52, 0.58], sol: { d: [-0.45, -0.8, 0.65], c: [0.62, 0.6, 0.54] } },
  tarde: { amb: [0.36, 0.32, 0.44], sol: { d: [0.7, -0.5, 0.6], c: [0.74, 0.46, 0.32] } }, noche: { amb: [0.27, 0.3, 0.48], sol: { d: [-0.4, -0.8, 0.6], c: [0.26, 0.32, 0.52] } } };

export function pintaFondo(f: Fondo, semilla: number): Uint8ClampedArray {
  const b = new Lamina(FW, FH), g = azar(semilla), P = PLANO[f.sitio], dentro = !!P.pared, focos: Foco[] = [];
  const mancha = ruido(FW, FH, 60, semilla + 1), fina = ruido(FW, FH, 9, semilla + 2), tinta = (c: string) => f.tinte ? mezcla(c, f.tinte, 0.3) : c;
  const suelo = tinta(P.c), F = (q: Punto[], c: Color, r = 4, o = {}) => b.parte(b.blob(q), c, r, o), R = (q: Punto[], c: Color, r = 3, o = {}) => b.parte(b.poly(q), c, r, o), E = (x: number, y: number, rx: number, ry: number, c: Color, r = 3, o = {}) => b.parte(b.elipse(x, y, rx, ry), c, r, o), L = (q: Punto[], a: number, c: Color, r = 1.4, o = {}, a2 = a) => b.parte(b.linea(q, a, a2), c, r, o);
  const banda = (m: Mascara, c: string, r: number, o = {}) => b.parte(m, c, r, { sombra: 1, borde: 1, ...o });

  // ---------- cielo ----------
  let cielo: Float32Array | undefined;
  if (!dentro) {
    cielo = new Float32Array(FW * FH * 3); let [a, m, z] = CIELO[f.hora].map(rgb); if (f.sitio === "volcan") [a, m, z] = ["#1c0c14", "#5c1c1c", "#d85a28"].map(rgb); if (f.tinte) [a, m, z] = [a, m, z].map((c) => rgb(mezcla(c, f.tinte!, 0.25)));
    const nub = ruido(FW, FH, 70, semilla + 5), nub2 = ruido(FW, FH, 18, semilla + 6), noche = f.hora === "noche", sx = 120 + g() * 400, sy = noche ? 26 + g() * 14 : f.hora === "dia" ? 20 : 78;
    for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) {
      const t0 = Math.min(1, y / 122), t = Math.round((t0 + ((x + y) & 1 ? 0.012 : -0.012)) * 26) / 26, [p, q, k] = t < 0.5 ? [a, m, t * 2] : [m, z, t * 2 - 1], i = (y * FW + x) * 3;
      const n = Math.max(0, Math.min(1, (nub[y * FW + x] * 0.7 + nub2[y * FW + x] * 0.3) * 2.2 + 0.1 - Math.abs(y - 48) / 90)), nn = f.clima === "lluvia" ? 0.55 : 0.34, kn = Math.round(n * 4) / 4 * nn;
      const cn = f.clima === "lluvia" ? [70, 76, 96] : noche ? [70, 84, 130] : f.hora === "dia" ? [255, 255, 255] : [255, 190, 170], hal = Math.max(0, 1 - Math.hypot(x - sx, y - sy) / 90) ** 2 * (f.clima === "lluvia" ? 0.1 : 0.5);
      for (let c = 0; c < 3; c++) cielo[i + c] = (p[c] * (1 - k) + q[c] * k) * (1 - kn) + cn[c] * kn + hal * (noche ? 60 : 110);
    }
    const punto = (x: number, y: number, c: number[]) => { if (x >= 0 && y >= 0 && x < FW && y < FH) for (let q = 0; q < 3; q++) cielo![((y | 0) * FW + (x | 0)) * 3 + q] = c[q]; };
    if (noche) for (let i = 0; i < 130; i++) { const v = 130 + g() * 125; punto(g() * FW, g() * 100, [v, v, 255]); }
    if (f.clima !== "lluvia") { const r = noche ? 13 : 15; for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y < r * r && !(noche && (x - 5) ** 2 + (y + 3) ** 2 < 100)) punto(sx + x, sy + y, noche ? [236, 238, 255] : f.hora === "dia" ? [255, 250, 220] : [255, 214, 150]); }
    // capas de monte cada vez más cercanas, cada una con más color y menos niebla
    const lejos = tinta(P.lejos!), cal = "#" + [0, 1, 2].map((i) => Math.round(rgb(lejos)[i] * 0.45 + z[i] * 0.55).toString(16).padStart(2, "0")).join("");
    if (P.medio !== "mar" || f.sitio === "costa") for (let c = 0; c < 3; c++) {
      const per = ruido(FW, 4, 90 - c * 22, semilla + 20 + c), pf = ruido(FW, 4, 14, semilla + 30 + c), pico = P.medio === "picos", base = 74 + c * 15, alto = (pico ? 70 : 34) - c * 6;
      banda(b.zona(0, 0, FW, 150, (x, y) => y > base - Math.max(-0.2, per[x] * (pico ? 1.6 : 1)) * alto - pf[x] * (pico ? 14 : 5)), mezcla(cal, lejos, c / 2.6), 6, { bulto: pico ? 2.6 : 1.4, grano: 10 });
    }
  }

  // ---------- pared o plano medio ----------
  if (dentro) {
    const pc = tinta(P.pc!), pc1 = tono(pc, 0.6);
    banda(b.zona(0, 0, FW, SUELO + 4, () => true), tono(pc, 0.72), 4, { bulto: 0.5 });
    if (P.pared === "madera") { for (let x = -4; x < FW; x += 15 + g() * 5) b.parte(b.rect(x, 0, 14, SUELO - 6), tono(pc, 0.62 + g() * 0.2), 3, { bulto: 0.7, grano: 9, borde: 0.6 }); for (const y of [4, 58, SUELO - 12]) b.parte(b.rect(-4, y, FW + 8, 8), tono(pc, 0.86), 3, { bulto: 0.8, grano: 8 }); for (let x = 20; x < FW; x += 150) b.parte(b.rect(x, -4, 13, SUELO + 2), tono(pc, 0.95), 5, { bulto: 0.8, grano: 8 }); }
    if (P.pared === "piedra" || P.pared === "sillar") {
      const fh = P.pared === "sillar" ? 20 : 14; for (let fila = 0; fila * fh < SUELO - 4; fila++) for (let x = -20 + (fila % 2) * 14; x < FW;) { const a = (P.pared === "sillar" ? 36 : 18) + g() * 12; b.parte(b.rect(x + 0.6, fila * fh + 0.6, a - 1.4, fh - 1.4), tono(pc, 0.62 + g() * 0.28), 3, { bulto: 1.6, tex: 0.12, borde: 0.5 }); x += a; }
      for (let x = 50; x < FW; x += 180) { b.parte(b.rect(x - 12, -4, 24, SUELO), tono(pc, 1.05), 10, { bulto: 1.6, tex: 0.1 }); b.parte(b.rect(x - 16, SUELO - 14, 32, 14), tono(pc, 0.95), 4, { bulto: 1.4 }); b.parte(b.rect(x - 16, 4, 32, 9), tono(pc, 1.1), 3, { bulto: 1 }); }
    }
    if (P.pared === "papel") { for (let x = 0; x < FW; x += 64) { b.parte(b.rect(x + 3, 8, 58, SUELO - 16), pc, 1, { bulto: 0.2, luz: f.hora === "noche" ? 0 : 0.35, tex: 0.03 }); for (let k = 1; k < 4; k++) L([[x + 3 + k * 14.5, 8], [x + 3 + k * 14.5, SUELO - 9]], 1.6, "#4a3226", 1, { borde: 0.8 }); for (const y of [30, 54, 78]) L([[x + 3, y], [x + 61, y]], 1.6, "#4a3226", 1, { borde: 0.8 }); b.parte(b.rect(x - 3, 0, 6, SUELO), "#5a3a2a", 3); } b.parte(b.rect(-2, 0, FW + 4, 9), "#5a3a2a", 4); }
    if (P.pared === "roca") { for (let i = 0; i < 150; i++) { const x = g() * FW, y = g() * SUELO, r = 14 + g() * 20; F([[x - r, y], [x - r * 0.4, y - r * 0.7], [x + r * 0.6, y - r * 0.6], [x + r, y + r * 0.2], [x + r * 0.2, y + r * 0.7]], tono(pc, 0.5 + g() * 0.42), 8, { bulto: 3.2, tex: 0.14, borde: 0.6 }); } for (let i = 0; i < 26; i++) { const x = g() * FW, l = 14 + g() * 42, a = 5 + g() * 7; R([[x - a, -2], [x + a, -2], [x + 1, l]], tono(pc, 0.8 + g() * 0.3), 5, { bulto: 2 }); } }
    // detalles de cada interior
    if (f.sitio === "salon" || f.sitio === "templo") for (const x of [140, 320, 500]) { const c = f.sitio === "templo" ? ["#4a8ad8", "#d8a040", "#58b088"] : ["#c04848", "#d8a040", "#5a6ad0"]; F([[x - 20, 96], [x - 20, 38], [x, 10], [x + 20, 38], [x + 20, 96]], "#3c3648", 3); b.parte(b.blob([[x - 16, 93], [x - 16, 40], [x, 16], [x + 16, 40], [x + 16, 93]]), c[0], 2, { luz: f.hora === "noche" ? 0.25 : 0.75, bulto: 0.2 }); for (let i = 0; i < 9; i++) b.parte(b.poly([[x - 14 + g() * 28, 34 + g() * 50], [x - 14 + g() * 28, 34 + g() * 50], [x - 14 + g() * 28, 34 + g() * 50]]), c[1 + (i % 2)], 1, { luz: f.hora === "noche" ? 0.25 : 0.8, borde: 0.5, sombra: 1 }); L([[x, 18], [x, 94]], 1.6, "#2c2838"); L([[x - 16, 54], [x + 16, 54]], 1.6, "#2c2838"); }
    if (f.sitio === "casa" || f.sitio === "taberna") for (const x of [100, 540]) { b.parte(b.rect(x - 22, 24, 44, 44), "#4a3020", 4); b.parte(b.rect(x - 18, 28, 36, 36), f.hora === "noche" ? "#26305c" : f.hora === "tarde" ? "#f0a060" : "#a8d4ec", 1, { luz: f.hora === "noche" ? 0.4 : 0.9, bulto: 0 }); L([[x, 28], [x, 64]], 2.4, "#4a3020"); L([[x - 18, 46], [x + 18, 46]], 2.4, "#4a3020"); if (f.hora !== "noche") focos.push({ x, y: 80, z: 40, r: 170, c: [0.4, 0.34, 0.26] }); }
    if (f.sitio === "taberna") for (let x = 210; x < 430; x += 20) { b.parte(b.rect(x, 40, 16, 3), "#8a6038", 1); b.parte(b.rect(x + 3, 28, 7, 12), ["#4a7a5a", "#8a3a3a", "#c89a4a", "#5a5a8a"][Math.floor(g() * 4)], 3, { brillo: 0.9 }); }
    if (f.sitio === "biblioteca") for (let x = 60; x < FW - 40; x += 74) for (let y = 14; y < 100; y += 21) { b.parte(b.rect(x, y, 66, 18), "#1c1216", 2); for (let k = x + 2; k < x + 62;) { const a = 3 + g() * 4, h = 10 + g() * 6; b.parte(b.rect(k, y + 18 - h, a, h), tono(["#8a3038", "#3a5a8a", "#4a7a4a", "#a8803a", "#6a4a8a", "#c8b890"][Math.floor(g() * 6)], 0.8), 1.4, { bulto: 0, borde: 0.6 }); k += a; } b.parte(b.rect(x - 2, y + 18, 70, 3), "#8a5c3a", 1.4); }
    if (f.sitio === "abismo" || f.sitio === "cueva") for (let i = 0; i < 9; i++) { const x = g() * FW, y = 60 + g() * 50, c = f.sitio === "abismo" ? "#7a5aff" : "#58c8d8"; for (let k = 0; k < 3; k++) { const a = -0.5 + k * 0.5; R([[x - 3, y], [x + Math.sin(a) * 18 - 2, y - 14 - g() * 8], [x + Math.sin(a) * 18 + 2, y - 14], [x + 3, y]], c, 2, { luz: 0.55, brillo: 1 }); } focos.push({ x, y, z: 20, r: 80, c: f.sitio === "abismo" ? [0.4, 0.26, 0.9] : [0.16, 0.5, 0.6] }); }
    if (["mazmorra", "salon", "taberna", "templo", "biblioteca", "casa"].includes(f.sitio)) for (const x of f.sitio === "mazmorra" ? [140, 320, 500] : [230, 410]) { const y = 62; L([[x, y + 14], [x, y]], 3.4, "#4a4452", 1.6, { brillo: 0.6 }); for (const [a, l, c] of [[5, 14, "#d64a18"], [3.4, 10, "#ffa034"], [1.8, 6, "#fff6c8"]] as [number, number, string][]) b.parte(b.blob([[x - a, y], [x - a * 0.6, y - l * 0.6], [x + 0.6, y - l], [x + a * 0.8, y - l * 0.5], [x + a, y], [x, y + 2]]), c, 2, { luz: 1.1, borde: 1, sombra: 1 }); focos.push({ x, y: y + 6, z: 30, r: 190, c: [0.95, 0.56, 0.26] }); }
    b.parte(b.rect(-4, SUELO - 6, FW + 8, 8), pc1, 3, { bulto: 0.6 });
  } else {
    const mc = tinta(P.mc ?? "#777777");
    if (P.medio === "mar") { banda(b.zona(0, 0, FW, 160, (_x, y) => y > 78), mc, 40, { bulto: 0.4, brillo: 0.6 }); for (let i = 0; i < 90; i++) { const x = g() * FW, y = 80 + g() * 40, l = 6 + g() * 20 * (y - 70) / 40; L([[x, y], [x + l, y + (g() - 0.5)]], 1, tono(mc, 1.5), 1, { borde: 1, sombra: 1, luz: 0.2 }); } }
    if (P.medio === "dunas") for (let c = 0; c < 2; c++) { const per = ruido(FW, 4, 120, semilla + 40 + c); banda(b.zona(0, 0, FW, 150, (x, y) => y > 92 + c * 12 - per[x] * 26), tono(mc, 0.85 + c * 0.12), 20, { bulto: 0.8, grano: 14 }); }
    if (P.medio === "arboles" || P.medio === "bambu") for (let c = 0; c < 2; c++) { const n = P.medio === "bambu" ? 46 : 20 + c * 4; for (let i = 0; i < n; i++) {
      const x = (i + g()) * FW / n, y = 108 + c * 9 + g() * 6, q = c ? 0.92 : 0.6;
      if (P.medio === "bambu") { const a = 3 + c * 2, s = (g() - 0.5) * 12; L([[x, y], [x + s, -6]], a, tono(mc, q * (0.8 + g() * 0.4)), 2, { brillo: 0.3 }); for (let k = 14; k < y; k += 22) L([[x + s * (1 - k / y) - a * 0.6, k], [x + s * (1 - k / y) + a * 0.6, k]], 1.4, tono(mc, q * 0.6), 1, { borde: 1 }); if (g() > 0.4) for (let k = 0; k < 4; k++) { const Y = g() * 70, d = g() > 0.5 ? 1 : -1; L([[x + s * (1 - Y / y), Y], [x + d * 13, Y + 7]], 3, tono(mc, q * 1.2), 1.2, { borde: 0.7 }, 0.8); } }
      else { const seco = f.sitio === "pantano" && g() > 0.45, al = 60 + g() * 40; L([[x, y + 4], [x + g() * 6 - 3, y - al]], 7 + c * 4, tono("#54402f", q), 4, { bulto: 2 }, 3); if (seco) for (let k = 0; k < 5; k++) { const Y = y - al * (0.4 + g() * 0.6), d = g() > 0.5 ? 1 : -1; L([[x, Y], [x + d * (12 + g() * 14), Y - 8 - g() * 12]], 2.6, tono("#54402f", q), 1.4, {}, 1); } else for (let k = 0; k < 15; k++) { const r = 9 + g() * 9, X = x + (g() - 0.5) * 50, Y = y - al - 14 + (g() - 0.4) * 46; F([[X - r, Y], [X - r * 0.3, Y - r * 0.7], [X + r * 0.6, Y - r * 0.6], [X + r, Y + 2], [X, Y + r * 0.6]], tono(mc, q * (0.72 + g() * 0.5)), 4, { bulto: 2.4, tex: 0.16, borde: 0.62 }); } } } }
    if (P.medio === "casas" || P.medio === "torres") for (let i = 0; i < 9; i++) {
      const x = -30 + i * 78 + g() * 16, a = 48 + g() * 22, h = (P.medio === "torres" ? 60 : 36) + g() * 26, y = 120, c = tono(P.medio === "torres" ? mc : ["#a08868", "#b09a7c", "#8c7860", "#9a7a5c"][i % 4], 0.8 + g() * 0.25), t = ["#7a3a38", "#4a5a78", "#6a4a34", "#5a6a4c"][Math.floor(g() * 4)];
      b.parte(b.rect(x, y - h, a, h), c, 5, { bulto: 1.4, tex: 0.12 }); if (P.medio === "casas") for (const q of [0, a / 2 - 1.5, a - 3.4]) b.parte(b.rect(x + q, y - h, 3.4, h), "#54382a", 1.4); else for (let k = 0; k < h; k += 9) L([[x, y - k], [x + a, y - k]], 1, tono(c, 0.7), 1, { borde: 1 });
      if (P.medio === "torres" && g() > 0.45) for (let k = 0; k < a; k += 11) b.parte(b.rect(x + k, y - h - 8, 7, 9), tono(c, 1.1), 2); else R([[x - 7, y - h + 3], [x + a / 2, y - h - 26 - g() * 12], [x + a + 7, y - h + 3]], t, 6, { bulto: 2, grano: 3 });
      for (let k = 0; k < 2 + (P.medio === "torres" ? 2 : 0); k++) { const X = x + 9 + (k % 2) * (a - 28), Y = y - h + 9 + Math.floor(k / 2) * 24, enc = f.hora !== "dia" && g() > 0.3; b.parte(b.rect(X, Y, 10, 12), enc ? "#ffc060" : "#2a2c40", 1.6, { luz: enc ? 0.9 : 0, borde: 0.5 }); if (enc && k === 0) focos.push({ x: X + 5, y: Y + 14, z: 18, r: 60, c: [0.6, 0.38, 0.16] }); }
    }
    if (P.medio === "arcos") for (let i = 0; i < 6; i++) { const x = 30 + i * 112 + g() * 20, h = 56 + g() * 34; for (const d of [0, 44]) { const k = d && g() > 0.6 ? 0.5 : 1; b.parte(b.rect(x + d, 122 - h * k, 13, h * k), tono(mc, 0.8 + g() * 0.2), 6, { bulto: 2, tex: 0.14 }); b.parte(b.rect(x + d - 3, 116, 19, 8), tono(mc, 0.9), 3, { bulto: 1.6 }); } if (g() > 0.35) { L([[x + 6, 126 - h], [x + 14, 110 - h], [x + 28, 104 - h], [x + 42, 110 - h], [x + 50, 126 - h]], 9, tono(mc, 0.9), 4, { bulto: 2, tex: 0.14 }); } if (f.sitio === "ruinas") for (let k = 0; k < 6; k++) { const X = x + g() * 56, Y = 126 - h + g() * 30; L([[X, Y], [X + 2, Y + 8 + g() * 14]], 2.6, "#4a7a3c", 1.2, { bulto: 1.6, borde: 0.7 }); } }
    if (P.medio === "tumbas") for (let i = 0; i < 24; i++) { const x = g() * FW, y = 106 + g() * 16, k = 0.6 + (y - 106) / 30; if (g() > 0.3) F([[x - 7 * k, y], [x - 7 * k, y - 16 * k], [x, y - 23 * k], [x + 7 * k, y - 16 * k], [x + 7 * k, y]], tono(mc, 0.6 + g() * 0.4), 4, { bulto: 2 }); else { L([[x, y], [x, y - 26 * k]], 4 * k, tono(mc, 0.8), 1.6); L([[x - 7 * k, y - 18 * k], [x + 7 * k, y - 18 * k]], 4 * k, tono(mc, 0.8), 1.6); } }
    if (f.sitio === "volcan") for (let i = 0; i < 5; i++) { const x = 60 + g() * 520; L([[x, 60 + g() * 20], [x + 6, 84], [x - 4, 100], [x + 8, 122]], 3, "#ff7a28", 1.4, { luz: 1.1, borde: 1, sombra: 1 }); focos.push({ x, y: 116, z: 16, r: 90, c: [0.9, 0.36, 0.12] }); }
  }

  // ---------- suelo ----------
  const zona = b.zona(0, SUELO - 6, FW, FH - SUELO + 6, (x, y) => dentro || f.sitio === "barco" ? y >= SUELO : y > SUELO - 2 + fina[x] * 7), S = (r: number, o = {}) => b.parte(zona, suelo, r, { sombra: 1, ...o });
  if (P.suelo === "tablas") { S(3); for (let y = SUELO, i = 0; y < FH; y += 12, i++) for (let x = -60 + (i % 3) * 34; x < FW;) { const a = 70 + g() * 60; b.parte(b.rect(x + 0.5, y + 0.5, a - 1, 11), tono(suelo, 0.8 + g() * 0.3), 2.4, { bulto: 0.9, grano: 10, borde: 0.62, tex: 0.1 }); if (g() > 0.5) b.px([[x + 4, y + 3], [x + 4, y + 8]], "#2c1c18"); x += a; } }
  else if (P.suelo === "losas" || P.suelo === "adoquin") { S(3); const A = P.suelo === "losas" ? 32 : 16, H = P.suelo === "losas" ? 24 : 12; for (let j = 0; SUELO + j * H < FH; j++) for (let x = -A + (P.suelo === "adoquin" ? (j % 2) * 8 : 0); x < FW; x += A) { const k = 0.82 + g() * 0.26, roto = f.sitio === "ruinas" && g() > 0.72; if (roto) { F([[x + 4, SUELO + j * H + 12], [x + A / 2, SUELO + j * H + 3], [x + A - 4, SUELO + j * H + 13], [x + A / 2, SUELO + j * H + H - 3]], "#5a7a42", 3, { bulto: 2.6, grano: 2 }); continue; } b.parte(b.rect(x + 0.6, SUELO + j * H + 0.6, A - 1.2, H - 1.2), tono(suelo, k), 3, { bulto: 1.1, tex: 0.1, borde: 0.6, brillo: f.sitio === "templo" ? 0.4 : 0.1 }); if (g() > 0.86) { const X = x + 6 + g() * (A - 12), Y = SUELO + j * H + 4; L([[X, Y], [X + 5, Y + 6], [X + 2, Y + H - 8]], 1, tono(suelo, 0.5), 1, { borde: 1 }); } } }
  else if (P.suelo === "tatami") { S(2); for (let j = 0; SUELO + j * 24 < FH; j++) for (let x = -64 + (j % 2) * 48; x < FW; x += 96) { b.parte(b.rect(x + 1, SUELO + j * 24 + 1, 94, 22), tono(suelo, 0.92 + g() * 0.14), 2, { bulto: 0.5, grano: 1.4, tex: 0.12 }); b.parte(b.rect(x + 1, SUELO + j * 24 + 1, 94, 3), "#3c4a34", 1); } }
  else {
    S(7, { bulto: P.suelo === "nieve" || P.suelo === "nubes" ? 1.6 : 2, grano: P.suelo === "arena" ? 12 : 6, tex: 0.1 }); b.tinte(zona, tono(suelo, 0.7), 0.5, (x, y) => mancha[y * FW + x] + fina[y * FW + x] * 0.5 + ((x * 7 + y * 13) % 5) * 0.05 > 0.3); b.tinte(zona, tono(suelo, 1.22), 0.35, (x, y) => mancha[y * FW + x] + fina[y * FW + x] * 0.5 - ((x * 3 + y * 11) % 5) * 0.05 < -0.3);
    const camino = f.sitio === "pueblo" || f.sitio === "campo" || f.sitio === "bosque" || f.sitio === "bambu" || f.sitio === "cementerio"; if (camino) { const c = mezcla(suelo, "#8a6c4a", 0.75), ond = ruido(FW, 4, 130, semilla + 50); b.tinte(zona, c, 0.85, (x, y) => Math.abs(y - 214 - ond[x] * 46) < 24 + fina[y * FW + x] * 14); }
    for (let i = 0; i < (P.suelo === "hierba" ? 520 : 170); i++) {
      const x = g() * FW, y = SUELO + 4 + g() * (FH - SUELO - 6), k = 0.6 + (y - SUELO) / 260;
      if (P.suelo === "hierba" || (P.suelo === "tierra" && g() > 0.5)) { const v = P.suelo === "hierba" ? suelo : f.sitio === "cementerio" ? "#5a6048" : "#6a7a48"; for (let q = -1; q < 2; q++) b.parte(b.linea([[x + q * 2, y], [x + q * 3.4, y - (4 + g() * 5) * k]], 1.6, 0.7), tono(v, 0.85 + g() * 0.5), 1, { borde: 0.8, sombra: 1 }); if (P.suelo === "hierba" && g() > 0.93) E(x, y - 7 * k, 1.8, 1.8, ["#f0e8d0", "#e8a0b8", "#f0d060", "#a8a0f0"][Math.floor(g() * 4)], 1, { sombra: 1 }); }
      else if (i % 3 === 0) { const r = (2 + g() * 4) * k; F([[x - r, y], [x - r * 0.4, y - r * 0.8], [x + r * 0.6, y - r * 0.7], [x + r, y]], tono(suelo, P.suelo === "nieve" || P.suelo === "nubes" ? 1.12 : 0.75 + g() * 0.5), 2.4, { bulto: 1.4, borde: 0.65 }); }
    }
    if (!dentro && f.sitio !== "cielo" && f.sitio !== "volcan" && (f.sitio === "pantano" || f.clima === "lluvia")) for (let i = 0; i < 9; i++) { const x = g() * FW, y = 150 + g() * 140, r = 20 + g() * 30; F([[x - r, y], [x - r * 0.3, y - r * 0.2], [x + r * 0.7, y - r * 0.16], [x + r, y + 1], [x, y + r * 0.2]], f.sitio === "pantano" ? "#3a5a4c" : mezcla(suelo, "#4a6a90", 0.6), 2, { brillo: 1, bulto: 0.6, sombra: 1 }); }
    if (f.sitio === "volcan") for (let i = 0; i < 7; i++) { const x = g() * FW, y = 150 + g() * 140, q: Punto[] = [[x, y]]; for (let k = 0; k < 4; k++) q.push([q[k][0] + 10 + g() * 16, q[k][1] + (g() - 0.5) * 16]); L(q, 3.4, "#7a1c10", 1, { sombra: 1 }); L(q, 1.8, "#ff8a30", 1, { luz: 1.1, borde: 1, sombra: 1 }); focos.push({ x: x + 25, y, z: 14, r: 60, c: [0.7, 0.28, 0.1] }); }
  }
  if (f.sitio === "barco") { b.parte(b.rect(-4, SUELO - 22, FW + 8, 7), "#6a4830", 3); for (let x = 10; x < FW; x += 40) b.parte(b.rect(x, SUELO - 18, 6, 22), "#7a5438", 2); }
  // sombra al pie de la pared
  if (dentro) b.tinte(b.zona(0, SUELO, FW, 12, () => true), "#0c0814", 0.45, (_x, y) => y < SUELO + 5 || ((_x + y) & 1) === 0);

  const luz = dentro ? { ...LUZ.noche, amb: f.sitio === "abismo" ? [0.24, 0.22, 0.42] : f.sitio === "dojo" ? [0.46, 0.44, 0.42] : f.hora === "noche" ? [0.27, 0.26, 0.38] : [0.38, 0.36, 0.42] } as Luces : LUZ[f.hora];
  if (dentro && f.sitio !== "abismo") luz.sol = { d: [-0.4, -0.7, 0.8], c: [0.34, 0.32, 0.36] };
  const s = revela(b, { ...luz, focos, vineta: 0.3 }, cielo);
  if (f.clima === "niebla") { const c = rgb(f.sitio === "abismo" ? "#5a4aa0" : dentro ? "#8a90a8" : CIELO[f.hora][2]); for (let y = 40; y < FH; y++) for (let x = 0; x < FW; x++) { const k = Math.max(0, Math.min(0.7, 0.55 - Math.abs(y - 126) / 170 + mancha[y * FW + x] * 0.5)), i = (y * FW + x) * 4; for (let q = 0; q < 3; q++) s[i + q] = s[i + q] * (1 - k) + c[q] * 0.8 * k; } }
  return s;
}
export { tono };
