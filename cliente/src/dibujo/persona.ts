// ============================================================
// PERSONA: dibuja a cualquiera a partir de una ficha de aspecto
// Raza, cuerpo, pelo, ropa, arma... Lo usan el creador de personaje
// y toda la gente que se inventa la IA. Cada pieza se dibuja en
// capas, de atrás hacia delante, como un muñeco de recortables.
// ============================================================
import { Lamina, mezcla, revela, tono, type Luces, type Mascara, type Punto } from "./motor";

export type Rasgo3 = "humano" | "elfo" | "enano" | "mediano" | "gnomo" | "orco" | "goliat" | "tiefling" | "draconido" | "zorro" | "felino" | "limo" | "automata";
export type Pelo = "calvo" | "corto" | "largo" | "coleta" | "trenza" | "mono" | "cresta" | "rizado" | "salvaje" | "flequillo";
export type Barba = "no" | "bigote" | "corta" | "larga" | "trenzada";
export type Ropa = "placas" | "malla" | "cuero" | "tunica" | "pieles" | "gi" | "campesino" | "noble" | "harapos";
export type Cabeza = "nada" | "capucha" | "sombrero" | "corona" | "casco" | "diadema" | "cinta";
export type Arma = "nada" | "espada" | "mandoble" | "hacha" | "maza" | "dagas" | "baston" | "vara" | "arco" | "lanza" | "katana" | "laud" | "libro";
export interface Aspecto {
  raza: Rasgo3; cuerpo: "fino" | "medio" | "ancho";
  piel: string; ojos: string; pelo: Pelo; tinte: string; barba: Barba;
  ropa: Ropa; c1: string; c2: string; cabeza: Cabeza; capa: boolean; arma: Arma; escudo: boolean;
  marca: "nada" | "cicatriz" | "tatuaje" | "parche" | "pintura";
}
export const ASPECTO: Aspecto = { raza: "humano", cuerpo: "medio", piel: "#e3ab80", ojos: "#3b7fd1", pelo: "corto", tinte: "#5a3a28", barba: "no", ropa: "cuero", c1: "#3f6a8a", c2: "#7a2c34", cabeza: "nada", capa: true, arma: "espada", escudo: false, marca: "nada" };
export const ESCALA: Partial<Record<Rasgo3, number>> = { enano: 0.86, mediano: 0.78, gnomo: 0.74, orco: 1.06, goliat: 1.12, draconido: 1.05, limo: 0.94 };

/** Tamaño de cada cuadro y dónde van los pies: igual que las hojas de /arte. */
export const CW = 150, CH = 112, PX = 62, PY = 102;
type Pose = Partial<Record<"todo" | "torso" | "capa" | "brazo" | "brazo2" | "piernaA" | "piernaB", [number, number, number]>>;
const quieto: Pose[] = [[0, 0, 0], [1, 2, 2], [1, 3, 3], [0, 1, 1]].map(([d, c, a]) => ({ torso: [0, d, 0], capa: [0, d * 0.5, c], brazo: [0, 0, a], brazo2: [0, 0, -a] }));
const andar: Pose[] = [[0, 16, 6], [-2, 4, 9], [0, -16, 7], [-2, -4, 4]].map(([d, a, c]) => ({ torso: [0, d, 2], capa: [-1, d, c], piernaA: [0, d * 0.5, a], piernaB: [0, d * 0.5, -a], brazo: [0, 0, -a * 0.35], brazo2: [0, 0, a * 0.6] }));
const ataque: Pose[] = [
  { torso: [-3, 1, -6], capa: [0, 0, -4], brazo: [-3, -2, -62], brazo2: [0, 0, 20], piernaA: [-2, 0, 6] },
  { torso: [6, 1, 9], capa: [0, 0, 14], brazo: [3, 1, 34], brazo2: [2, 0, -30], piernaB: [4, 0, -10], piernaA: [-2, 0, 10] },
  { torso: [5, 2, 7], capa: [0, 0, 9], brazo: [2, 3, 58], brazo2: [2, 0, -18], piernaB: [4, 0, -8], piernaA: [-1, 0, 6] }];
const conBaston: Pose[] = [{ torso: [-2, 1, -4], brazo: [-3, 1, -10], capa: [0, 0, 3] }, { torso: [4, 0, 6], brazo: [6, -5, 14], capa: [0, 0, -5] }, { torso: [3, 1, 4], brazo: [4, -2, 8], capa: [0, 0, -3] }];
/** 0-3 quieto, 4-7 andar, 8-10 atacar, 11 golpe recibido, 12 caído, 13 magia. */
function poses(a: Aspecto): Pose[] {
  return [...quieto, ...andar, ...(["baston", "vara", "laud", "libro", "arco"].includes(a.arma) ? conBaston : ataque),
    { torso: [-4, 1, -10], capa: [0, 0, -8], brazo: [-2, 2, 16], brazo2: [0, 0, 20], piernaB: [2, 0, -6] },
    { todo: [26, -26, -82], brazo: [2, 4, 60], capa: [0, 0, 8] }, { torso: [-1, 0, -3], brazo: [0, -4, -34], capa: [0, 0, 4] }];
}
const ACERO = "#9aa6bd", ACERO2 = "#6f7b94", ORO = "#d8a83c", CUERO = "#6d4630", CUERO2 = "#4a2f22", MADERA = "#7c5334";

function dibuja(a: Aspecto, p: Pose, desnudo = false): Lamina {
  const b = new Lamina(CW, CH); b.mete(PX - 44, PY - 84);
  const po = (k: keyof Pose, x: number, y: number) => { const [dx, dy, g] = p[k] ?? [0, 0, 0]; b.mete(dx, dy, g, x, y); };
  const L = (P: Punto[], g: number, c: string, r = 1, o = {}, g2 = g) => b.parte(b.linea(P, g, g2), c, r, o), F = (P: Punto[], c: string, r = 4, o = {}) => b.parte(b.blob(P), c, r, o), R = (P: Punto[], c: string, r = 2, o = {}) => b.parte(b.poly(P), c, r, o), E = (x: number, y: number, rx: number, ry: number, c: string, r = 3, o = {}) => b.parte(b.elipse(x, y, rx, ry), c, r, o);
  const { raza, ropa, c1, c2, piel } = a, metal = ropa === "placas" ? mezcla(ACERO, c1, 0.18) : ACERO, tunica = ropa === "tunica" || ropa === "noble", o1 = tono(c1, 0.6), limo = raza === "limo", auto = raza === "automata";
  const pielO = { tex: 0.03, borde: 0.5, luz: limo ? 0.22 : 0, brillo: limo ? 0.9 : auto ? 0.8 : 0 }, pelaje = raza === "zorro" || raza === "felino";
  const k = ESCALA[raza] ?? 1; b.mete(0, 0, 0, 44, 84, k);
  po("todo", 44, 82);

  // ---------- detrás: cola y capa ----------
  if (!desnudo && (raza === "tiefling" || raza === "draconido" || pelaje)) {
    po("capa", 42, 52);
    if (raza === "tiefling") { L([[40, 56], [28, 64], [16, 62], [10, 52]], 3.6, piel, 1.6, {}, 1.8); R([[10, 54], [4, 50], [8, 42], [14, 48]], tono(piel, 0.75)); }
    if (raza === "draconido") { L([[42, 56], [28, 68], [14, 76], [2, 74]], 10, piel, 4, { bulto: 1.2 }, 2.4); for (let i = 0; i < 4; i++) R([[32 - i * 8, 62 + i * 3.4], [28 - i * 8, 56 + i * 3.6], [26 - i * 8, 65 + i * 3]], tono(piel, 1.3), 1); }
    if (raza === "felino") { L([[42, 56], [28, 66], [14, 62], [12, 48], [18, 42]], 4.4, a.tinte, 2, {}, 3.2); E(18, 42, 2.6, 2.6, tono(a.tinte, 0.5), 2); }
    if (raza === "zorro") { F([[42, 54], [30, 60], [14, 58], [2, 44], [2, 30], [12, 36], [22, 46], [36, 48]], a.tinte, 7, { bulto: 2, grano: 2 }); F([[2, 30], [2, 44], [8, 48], [12, 38]], "#f4ead8", 3, { bulto: 1 }); }
    b.saca();
  }
  if (a.capa) {
    po("capa", 42, 36);
    F([[36, 33], [27, 40], [16, 50], [9, 62], [6, 74], [16, 72], [21, 77], [29, 72], [36, 75], [42, 58], [45, 40]], c2, 7, { bulto: 2.2, grano: 4 });
    for (const q of [[[31, 44], [22, 56], [16, 69]], [[36, 46], [31, 60], [28, 70]]] as Punto[][]) L(q, 1.4, tono(c2, 0.68), 1, { borde: 1 });
    L([[8, 73], [16, 70], [21, 75], [29, 70], [36, 73]], 1.8, ropa === "harapos" ? tono(c2, 0.7) : ORO, 1, { borde: 0.8 });
    b.saca();
  }
  if (["largo", "trenza", "coleta", "salvaje"].includes(a.pelo) && a.cabeza !== "capucha") { // melena por detrás
    po("torso", 46, 56); const h = a.tinte;
    if (a.pelo === "largo") F([[38, 12], [33, 20], [30, 34], [27, 46], [33, 50], [40, 44], [44, 30]], h, 4, { bulto: 1.6 });
    if (a.pelo === "coleta") F([[36, 12], [28, 15], [22, 26], [18, 36], [21, 39], [28, 32], [34, 22]], h, 4, { bulto: 1.5 });
    if (a.pelo === "salvaje") F([[40, 8], [28, 12], [30, 18], [22, 24], [28, 28], [21, 38], [30, 38], [30, 46], [38, 40], [44, 28]], h, 4, { bulto: 2.2 });
    if (a.pelo === "trenza") for (let i = 0; i < 5; i++) E(33 - i * 2.6, 24 + i * 6, 3.6 - i * 0.3, 3.8, i === 4 ? c2 : h, 3, { bulto: 0.8 });
    b.saca();
  }

  // ---------- piernas ----------
  const pant = ropa === "placas" ? metal : ropa === "malla" ? "#5c5a68" : ropa === "gi" ? tono(c1, 0.85) : ropa === "pieles" ? "#6a5240" : ropa === "campesino" ? "#6a5a48" : ropa === "harapos" ? "#5a5046" : ropa === "noble" ? tono(c2, 0.8) : "#54423a";
  const bota = (x: number, y: number, q: number) => {
    if (ropa === "gi" || limo) { E(x + 1, y - 1, 6.4, 3.2, piel, 3, pielO); if (ropa === "gi") L([[x - 3, y - 6], [x + 3, y - 5]], 3, "#e8e0d0", 1.4); return; }
    const c = ropa === "placas" ? metal : tono(CUERO, q), c_ = ropa === "placas" ? tono(metal, 1.25) : tono(CUERO2, q);
    F([[x - 4, y - 9], [x + 4, y - 9], [x + 4, y - 3], [x + 9, y - 1], [x + 9, y + 2], [x - 5, y + 2], [x - 5, y - 4]], c, 4); R([[x - 5, y - 10], [x + 5, y - 10], [x + 5, y - 7], [x - 5, y - 7]], c_); b.px([[x - 1, y - 5], [x + 1, y - 5]], ORO);
  };
  po("piernaA", 40, 58); L([[40, 57], [33, 66], [28, 76]], 9, tono(pant, 0.8), 4, { bulto: 0.8 }, 7); bota(26, 80, 0.8); b.saca();
  po("piernaB", 50, 58); L([[50, 57], [57, 65], [58, 76]], 10, pant, 4, { bulto: 0.8, brillo: ropa === "placas" ? 0.8 : 0 }, 7); if (ropa === "placas") E(57, 66, 4.5, 4.5, tono(metal, 1.25), 4, { brillo: 1 }); bota(58, 80, 1); b.saca();

  // ---------- cuerpo ----------
  po("torso", 46, 56);
  const g = a.cuerpo === "fino" ? -2 : a.cuerpo === "ancho" ? 3 : 0, manga = ropa === "placas" ? tono(metal, 0.8) : ropa === "pieles" || ropa === "gi" ? piel : ropa === "malla" ? "#7c869c" : ropa === "cuero" ? "#d8c8a8" : ropa === "campesino" || ropa === "harapos" ? tono(c1, 0.9) : c1;
  if (tunica) { // falda larga
    F([[34 - g, 48], [58 + g, 48], [63 + g, 66], [66, 81], [54, 79], [46, 83], [36, 79], [24, 81], [28, 66]], c1, 9, { bulto: 2.2, grano: 4 });
    for (const q of [[[38, 54], [34, 68], [32, 78]], [[54, 54], [57, 68], [59, 78]]] as Punto[][]) L(q, 1.4, o1, 1, { borde: 1 });
    F([[43, 50], [51, 50], [53, 79], [47, 82], [41, 79]], c2, 4, { bulto: 1, grano: 3 }); L([[25, 80], [36, 78], [46, 82], [54, 78], [65, 80]], 2.2, ORO, 1, { borde: 0.7 });
  } else if (ropa !== "gi" || true) {
    F([[36 - g, 50], [56 + g, 50], [60 + g, 63], [53, 61], [48, 67], [42, 61], [33 - g, 63]], ropa === "pieles" ? "#8a6a4c" : ropa === "harapos" ? tono(c1, 0.8) : c1, 4, { bulto: ropa === "pieles" ? 2.4 : 1.2, grano: ropa === "pieles" ? 1.6 : 3 });
    if (ropa === "placas") for (const x of [36, 42, 49, 55]) R([[x - 1, 50], [x + 6, 50], [x + 6, 57], [x + 2, 59], [x - 1, 57]], metal, 2, { brillo: 0.8 });
    if (ropa === "malla" || ropa === "cuero") L([[34 - g, 62], [42, 60], [48, 66], [53, 60], [59 + g, 62]], 1.4, ORO, 1, { borde: 0.8 });
  }
  // brazo de atrás
  po("brazo2", 38, 37);
  L([[38 - g, 38], [30 - g, 45], [32 - g, 53]], ropa === "placas" ? 7.4 : 7, tono(manga, 0.82), 3, { bulto: 0.6 }, 5.4); E(32 - g, 54, 3.2, 3.2, ropa === "placas" || ropa === "malla" ? CUERO2 : piel, 2, pielO);
  if (a.arma === "dagas") { R([[31 - g, 53], [15 - g, 47], [11 - g, 45], [15 - g, 44], [33 - g, 50]], "#d5e2f5", 2, { brillo: 1, borde: 0.6 }); L([[30 - g, 48], [28 - g, 56]], 2.2, ORO, 1, { brillo: 1 }); }
  if (a.arma === "libro") { R([[20 - g, 50], [32 - g, 46], [37 - g, 56], [25 - g, 61]], c2, 2); R([[22 - g, 50], [31 - g, 47], [35 - g, 55], [26 - g, 59]], "#efe2bd", 1.5); b.px([[26 - g, 52], [28 - g, 51], [28 - g, 55], [30 - g, 54]], "#7a6a4a"); }
  b.saca();
  // tronco
  const tronco: Punto[] = [[35 - g, 34], [46, 31], [57 + g, 34], [58 + g, 44], [55 + g, 52], [37 - g, 52], [34 - g, 44]];
  if (ropa === "placas") {
    F(tronco, metal, 9, { brillo: 1 }); L([[47, 33], [48, 42], [47, 51]], 1.2, tono(metal, 0.7), 1, { borde: 1 }); L([[37 - g, 45], [47, 48], [57 + g, 45]], 1.2, tono(metal, 0.7), 1, { borde: 1 }); L([[38 - g, 35], [47, 38], [56 + g, 35]], 1.8, ORO, 1, { brillo: 1, borde: 0.8 }); E(48, 41, 3, 3, ORO, 2, { brillo: 1 }); b.px([[48, 41], [47, 41], [48, 40]], c2, 0.5);
  } else if (ropa === "malla") {
    F(tronco, "#8b95aa", 7, { bulto: 2.4, grano: 1, brillo: 0.7 }); const q: Punto[] = []; for (let y = 36; y < 51; y += 2) for (let x = 37; x < 57; x += 2) q.push([x + (y % 4 ? 1 : 0), y]); b.px(q, "#626c82"); F([[39, 33], [54, 33], [54, 52], [39, 52]], c1, 4, { bulto: 0.8 }); L([[46, 37], [46, 48]], 2, ORO, 1, { brillo: 1 }); L([[42, 41], [50, 41]], 2, ORO, 1, { brillo: 1 });
  } else if (ropa === "gi" || ropa === "pieles") {
    F(tronco, piel, 8, pielO); L([[46, 38], [47, 48]], 1, tono(piel, 0.78), 1, { borde: 1 }); b.px([[42, 44], [51, 44], [43, 48], [50, 48]], tono(piel, 0.72));
    if (ropa === "gi") { F([[35 - g, 34], [42, 31], [46, 44], [44, 52], [36 - g, 52], [33 - g, 44]], c1, 5, { bulto: 1 }); F([[57 + g, 34], [50, 31], [46, 42], [44, 52], [56 + g, 52], [59 + g, 44]], tono(c1, 1.12), 5, { bulto: 1 }); }
    else { L([[36 - g, 36], [46, 44], [56 + g, 51]], 4, CUERO, 1.6); F([[33 - g, 32], [40, 30], [47, 34], [42, 39], [34 - g, 40], [30 - g, 36]], "#a88860", 4, { bulto: 3, grano: 1.5 }); F([[47, 34], [54, 30], [61 + g, 33], [62 + g, 40], [54, 39]], "#b8986c", 4, { bulto: 3, grano: 1.5 }); for (let i = 0; i < 4; i++) R([[40 + i * 4, 38], [42 + i * 4, 38], [41 + i * 4, 42]], "#f0e8d0", 1); }
  } else if (ropa === "cuero") {
    F(tronco, "#e0d0b0", 6, { bulto: 1 }); F([[37 - g, 34], [43, 33], [46, 37], [50, 33], [56 + g, 34], [56 + g, 52], [37 - g, 52]], mezcla(CUERO, c1, 0.45), 6, { bulto: 1.4 }); for (let i = 0; i < 4; i++) b.px([[45, 38 + i * 3.4], [48, 38 + i * 3.4], [46, 39 + i * 3.4], [47, 39 + i * 3.4]], "#e8dcc0"); L([[37 - g, 38], [55 + g, 50]], 2, CUERO2, 1, { borde: 0.9 });
  } else {
    F(tronco, c1, 6, { bulto: ropa === "harapos" ? 2.4 : 1.4 });
    if (ropa === "noble") { F([[42, 32], [52, 32], [51, 52], [43, 52]], "#f0e8d8", 3, { bulto: 1 }); L([[42, 33], [43, 51]], 1.6, ORO, 1, { borde: 0.8 }); L([[52, 33], [51, 51]], 1.6, ORO, 1, { borde: 0.8 }); E(47, 36, 2.4, 2.4, c2, 1.6, { brillo: 1, luz: 0.3 }); }
    if (ropa === "tunica") { F([[34 - g, 34], [40, 31], [54, 31], [60 + g, 35], [55, 41], [46, 44], [37, 41]], tono(c1, 1.2), 4, { bulto: 1 }); L([[36, 39], [46, 43], [57, 38]], 1.6, ORO, 1, { borde: 0.8 }); }
    if (ropa === "campesino") { R([[41, 34], [44, 33], [44, 52], [40, 52]], CUERO, 1.4); R([[51, 33], [54, 34], [55, 52], [51, 52]], CUERO, 1.4); }
    if (ropa === "harapos") { R([[50, 42], [55, 41], [56, 46], [51, 47]], tono(c2, 0.9), 1.2); b.px([[40, 39], [41, 40], [40, 47], [43, 49]], tono(c1, 0.5)); }
  }
  R([[35 - g, 49], [58 + g, 49], [58 + g, 53], [35 - g, 53]], ropa === "gi" ? c2 : CUERO2); if (ropa !== "gi") { R([[45, 48], [51, 48], [51, 54], [45, 54]], ORO, 2, { brillo: 1 }); R([[37 - g, 51], [42 - g, 51], [42 - g, 57], [37 - g, 57]], CUERO, 2); } else R([[43, 52], [47, 52], [45, 62], [41, 61]], c2, 1.4);

  // ---------- cabeza ----------
  if (a.cabeza === "capucha") F([[34, 34], [32, 20], [36, 9], [47, 4], [57, 9], [60, 20], [57, 34], [47, 38]], tono(c2, 0.7), 5, { bulto: 1.5 });
  if (raza === "draconido") { for (const [x, y] of [[36, 12], [33, 18], [34, 25]] as Punto[]) L([[x + 5, y + 2], [x - 5, y - 4]], 3.4, tono(piel, 0.7), 1.4, {}, 1); }
  F([[39, 16], [47, 12], [55, 16], [56, 23], [53, 29], [48, 31], [42, 29], [38, 23]], piel, 8, { ...pielO, bulto: raza === "draconido" ? 1.6 : 0, grano: 1.6 });
  const oreja = (P: Punto[]) => F(P, piel, 2.4, pielO);
  if (raza === "elfo") oreja([[40, 20], [31, 14], [27, 12], [31, 19], [38, 25]]); else if (raza === "gnomo" || raza === "mediano") oreja([[40, 20], [33, 17], [31, 21], [35, 25], [40, 25]]); else if (raza === "orco" || raza === "tiefling") oreja([[40, 20], [32, 17], [31, 19], [38, 25]]); else if (!pelaje && !auto && raza !== "draconido") oreja([[40, 20], [37, 20], [37, 25], [40, 25]]);
  const e = raza === "draconido" ? 1 : 0;
  b.px([[48, 22], [48, 23], [48, 24], [54, 22], [54, 23], [54, 24]], "#2a1a20"); b.px([[49, 22], [49, 23], [55, 22], [55, 23]], a.ojos, auto || limo || raza === "tiefling" ? 0.9 : 0); if (!auto) b.px([[49, 22], [55, 22]], "#ffffff"); b.px([[49, 24], [55, 24]], tono(piel, 0.86));
  if (!limo && !auto && !e) b.px([[47, 20], [48, 19], [49, 19], [50, 20], [54, 19], [55, 20]], tono(a.pelo === "calvo" ? "#4a3428" : a.tinte, 0.8));
  if (e) { F([[49, 23], [56, 22], [62, 25], [62, 29], [55, 31], [48, 30]], tono(piel, 1.08), 4, { bulto: 1, grano: 1.6 }); b.px([[60, 25], [61, 26]], "#1c1218"); L([[52, 28], [61, 28]], 1, tono(piel, 0.55), 1, { borde: 1 }); b.px([[54, 29], [57, 29], [60, 29]], "#f4ecd8"); }
  else if (auto) { L([[47, 28], [54, 28]], 1, "#2a2430", 1, { borde: 1 }); b.px([[42, 18], [42, 26], [51, 27]], "#e8dcc0"); L([[51, 14], [51, 20]], 1, tono(piel, 0.6), 1, { borde: 1 }); }
  else if (pelaje) { F([[49, 25], [54, 24], [57, 26], [54, 30], [49, 29]], "#f4ead8", 2.4, { borde: 0.7 }); b.px([[55, 25], [56, 25]], "#2a1a20"); b.px([[52, 28], [53, 28], [54, 28]], "#8a4a44"); }
  else { b.px([[52, 25], [53, 25]], tono(piel, 0.8)); b.px([[52, 24]], tono(piel, 1.12)); b.px([[50, 28], [51, 28], [52, 28]], mezcla(piel, "#8a3038", 0.55)); b.px([[45, 26], [46, 26]], mezcla(piel, "#e07060", 0.4)); if (raza === "orco") { b.px([[49, 27], [49, 26], [54, 27], [54, 26]], "#f4ecd8"); } }
  if (raza === "goliat") b.px([[44, 15], [44, 16], [45, 17], [46, 18], [52, 14], [52, 15], [51, 16]], tono(piel, 0.6));
  if (a.marca === "cicatriz") b.px([[53, 19], [53, 20], [54, 21], [54, 25], [55, 26]], mezcla(piel, "#a03038", 0.6)); if (a.marca === "pintura") b.px([[45, 25], [46, 25], [47, 25], [45, 27], [46, 27], [47, 27], [54, 26], [55, 26]], c2); if (a.marca === "tatuaje") b.px([[44, 20], [43, 21], [44, 22], [43, 23], [44, 24], [45, 25], [44, 26]], mezcla(piel, "#2a4a8a", 0.7)); if (a.marca === "parche") { L([[40, 17], [48, 21], [56, 19]], 1, "#1c1418", 1, { borde: 1 }); E(49, 23, 2.6, 2.4, "#241a20", 1.4); }
  // barba y pelo
  const h = a.tinte, ho = tono(h, 0.68);
  if (a.barba === "bigote") L([[47, 27], [51, 26.4], [56, 27.6]], 2, h, 1, { borde: 0.7 });
  if (a.barba === "corta" || a.barba === "larga" || a.barba === "trenzada") {
    const y = a.barba === "corta" ? 34 : a.barba === "larga" ? 46 : 40; F([[40, 23], [43, 27], [49, 26], [55, 26], [57, 24], [57, 31], [53, y - 1], [49, y + 2], [44, y - 2], [40, 30]], h, 5, { bulto: 1.8 }); b.px([[50, 28], [51, 28], [52, 28]], mezcla(piel, "#8a3038", 0.55));
    if (a.barba === "larga") for (const q of [[[45, 30], [48, 44]], [[53, 30], [51, 42]]] as Punto[][]) L(q, 1, ho, 1, { borde: 1 });
    if (a.barba === "trenzada") for (const x of [46, 52]) { E(x, 42, 2.6, 3, h, 2); E(x, 46, 2.2, 1.6, ORO, 1.2, { brillo: 1 }); E(x, 49, 2, 2.4, h, 2); }
  }
  const casco = a.cabeza === "casco", tapado = a.cabeza === "capucha" || casco || a.cabeza === "sombrero";
  if (pelaje) { for (const s of [0, 1]) { const x = s ? 53 : 41; if (!tapado) { F([[x - 4, 14], [x - (s ? 1 : 4), 2], [x + (s ? 4 : 1), 6], [x + 4, 14]], h, 3, { bulto: 0.8 }); R([[x - 1.6, 13], [x - (s ? 0 : 2.4), 6], [x + 2, 13]], "#e8b0a0", 1, { borde: 0.8 }); } } }
  if (limo && a.pelo !== "calvo") { F([[38, 20], [37, 12], [43, 6], [52, 6], [57, 12], [56, 17], [50, 14], [43, 16]], tono(piel, 1.15), 5, { brillo: 1, luz: 0.25, borde: 0.6 }); E(43, 9, 2, 1.4, "#ffffff", 1, { luz: 0.6, borde: 1 }); }
  else if (a.pelo !== "calvo" && raza !== "draconido" && !auto) {
    if (a.pelo === "cresta") { if (!tapado) { F([[40, 14], [38, 6], [44, 8], [44, 0], [50, 6], [54, 1], [56, 9], [56, 15], [48, 12]], h, 4, { bulto: 1.6 }); } }
    else if (a.pelo === "rizado") { for (const [x, y] of [[38, 22], [37, 16], [40, 10], [46, 7], [52, 8], [56, 12], [39, 27], [43, 13], [50, 12]] as Punto[]) if (!tapado || y > 15) E(x, y, 4, 3.8, h, 3, { bulto: 1.6 }); }
    else {
      F([[37, 26], [35, 15], [39, 8], [48, 5], [56, 8], [58, 16], [54, 14], [49, 13], [44, 15], [41, 20], [40, 27]], h, 5, { bulto: 2 });
      if (a.pelo === "flequillo") F([[41, 12], [50, 9], [57, 12], [58, 20], [54, 17], [51, 20], [48, 17], [45, 20], [42, 18]], h, 3, { bulto: 1.4 });
      for (const q of [[[39, 13], [38, 23]], [[45, 8], [41, 16]], [[51, 7], [48, 12]]] as Punto[][]) L(q, 1, ho, 1, { borde: 1 });
      if (a.pelo === "mono" && !tapado) { E(40, 5, 5, 4.6, h, 4, { bulto: 1.6 }); L([[37, 9], [43, 8]], 1.8, c2, 1); }
      if (a.pelo === "coleta" || a.pelo === "trenza") E(36, 14, 2.2, 2.6, c2, 1.6);
      if (a.pelo === "largo" || a.pelo === "salvaje") F([[37, 16], [40, 20], [40, 34], [36, 42], [33, 38], [34, 26]], h, 3, { bulto: 1.6 });
    }
  }
  if (raza === "tiefling") for (const s of [0, 1]) { const x = s ? 53 : 42; L([[x, 12], [x + (s ? 3 : -4), 5], [x + (s ? 1 : -10), s ? -1 : 4], [x + (s ? -2 : -12), s ? -4 : 10]], 4, "#4a3a44", 2, { bulto: 1, brillo: 0.4 }, 1.4); }
  if (raza === "draconido" && !tapado) { L([[43, 13], [34, 6], [27, 7]], 4, "#d8ccb0", 2, { brillo: 0.4 }, 1.2); L([[49, 11], [42, 3], [35, 2]], 3.6, "#d8ccb0", 2, { brillo: 0.4 }, 1.2); }
  if (a.cabeza === "capucha") { F([[36, 32], [34, 18], [39, 8], [49, 4], [58, 8], [61, 17], [57, 15], [51, 11], [44, 14], [41, 21], [42, 31], [48, 36], [38, 37]], c2, 5, { bulto: 1.8 }); L([[42, 30], [41, 21], [44, 14], [51, 11], [58, 15]], 1.4, tono(c2, 1.5), 1, { borde: 0.9 }); }
  if (casco) { F([[37, 21], [37, 11], [43, 5], [52, 5], [58, 11], [58, 18], [52, 16], [44, 17], [41, 22]], metal, 6, { brillo: 1 }); L([[38, 18], [47, 15], [58, 17]], 2, ORO, 1, { brillo: 1 }); L([[52, 16], [53, 25]], 2.4, metal, 1.4, { brillo: 1 }); F([[42, 6], [34, 1], [26, 6], [24, 14], [32, 9], [40, 10]], c2, 3, { bulto: 1.6 }); }
  if (a.cabeza === "sombrero") { F([[25, 17], [35, 13], [48, 12], [61, 14], [71, 19], [62, 20], [48, 17], [35, 19]], tono(c1, 0.8), 4, { bulto: 1 }); F([[34, 15], [36, 5], [38, -3], [31, -8], [43, -9], [52, -3], [57, 5], [60, 15], [48, 13]], c1, 8, { bulto: 2 }); L([[34, 14], [47, 10], [60, 14]], 3.2, c2, 2, { borde: 0.7 }); R([[49, 8], [55, 9], [54, 14], [48, 13]], ORO, 2, { brillo: 1 }); }
  if (a.cabeza === "corona") { R([[38, 13], [36, 3], [41, 8], [44, 1], [48, 7], [53, 1], [55, 8], [60, 4], [57, 13], [48, 10]], ORO, 2, { brillo: 1 }); b.px([[44, 8], [48, 9], [54, 8]], c2, 0.6); }
  if (a.cabeza === "diadema") { L([[38, 17], [47, 13], [57, 15]], 2, ORO, 1, { brillo: 1, borde: 0.8 }); b.px([[52, 13], [52, 14], [53, 14]], c2, 0.7); }
  if (a.cabeza === "cinta") { L([[38, 17], [47, 14], [58, 16]], 3, c2, 1.4); L([[38, 17], [30, 22], [27, 30]], 2.2, c2, 1.2, {}, 1.4); }

  // ---------- brazo de delante, con el arma ----------
  po("brazo", 57, 37);
  const mx = 68, my = 41, bas = a.arma === "baston" || a.arma === "vara" || a.arma === "lanza";
  if (a.arma === "espada" || a.arma === "katana") { const K = a.arma === "katana"; b.parte(K ? b.linea([[73, 36], [90, 24], [108, 8]], 4.2, 2.4) : b.poly([[73, 34], [103, 10], [107, 8], [105, 13], [76, 39]]), "#d5e2f5", 3, { brillo: 1, borde: 0.55 }); if (!K) L([[75, 36], [102, 13]], 1, "#7f8fae", 1, { borde: 1 }); L(K ? [[71, 33], [76, 40]] : [[69, 29], [79, 42]], 3, ORO, 2, { brillo: 1 }); L([[73, 36], [65, 43]], 3, K ? c2 : CUERO, 1); E(64, 44, 2.5, 2.5, ORO, 2, { brillo: 1 }); }
  if (a.arma === "mandoble") { R([[72, 32], [106, -2], [113, -5], [111, 2], [78, 39]], "#c8d4e8", 4, { brillo: 1, borde: 0.55 }); L([[76, 35], [108, 0]], 1.4, "#7f8fae", 1, { borde: 1 }); L([[66, 26], [82, 44]], 4, ORO, 2, { brillo: 1 }); L([[74, 36], [59, 50]], 3.4, CUERO, 1.4); E(58, 51, 3, 3, ORO, 2, { brillo: 1 }); }
  if (a.arma === "hacha") { L([[60, 52], [88, 14]], 3.4, MADERA, 1.6); F([[80, 18], [90, 6], [102, 8], [104, 20], [97, 30], [90, 25]], ACERO, 5, { brillo: 1 }); L([[101, 8], [105, 19], [98, 30]], 1.6, "#e8eefb", 1, { borde: 1 }); F([[84, 14], [76, 8], [74, 16], [80, 20]], ACERO2, 3, { brillo: 1 }); }
  if (a.arma === "maza") { L([[64, 48], [80, 20]], 3, CUERO, 1.4); E(82, 16, 6, 6, "#c9a045", 4, { brillo: 1 }); for (let i = 0; i < 6; i++) { const q = i * Math.PI / 3, s = (r: number, d: number): Punto => [82 + r * Math.cos(q + d), 16 + r * Math.sin(q + d)]; R([s(5, -0.3), s(10.4, 0), s(5, 0.3)], "#e8c76a", 2, { brillo: 1 }); } }
  if (a.arma === "dagas") { R([[71, 38], [88, 27], [93, 22], [90, 30], [74, 42]], "#d5e2f5", 2, { brillo: 1, borde: 0.6 }); L([[69, 34], [75, 44]], 2.2, ORO, 1, { brillo: 1 }); }
  if (a.arma === "baston") { L([[70, 84], [69, 56], [72, 28], [71, 12]], 3.4, MADERA, 2, { bulto: 0.8 }); L([[71, 18], [65, 11], [67, 3], [71, 0]], 2.6, MADERA, 1.3, {}, 1.6); L([[71, 18], [78, 11], [77, 3], [73, 1]], 2.6, MADERA, 1.3, {}, 1.6); R([[71, 2], [75, 8], [71, 15], [68, 8]], c2, 2, { brillo: 1, luz: 1, borde: 0.9 }); b.px([[70, 6], [70, 7], [71, 5]], "#fff6e0", 1); }
  if (a.arma === "vara") { L([[66, 48], [86, 22]], 2.4, MADERA, 1.2, {}, 1.6); E(87, 21, 2.6, 2.6, c2, 2, { luz: 1, brillo: 1 }); b.px([[87, 20]], "#ffffff", 1); }
  if (a.arma === "lanza") { L([[52, 66], [98, 2]], 2.8, MADERA, 1.4); R([[95, 7], [101, -9], [104, 4], [99, 9]], "#d5e2f5", 2, { brillo: 1 }); L([[94, 6], [100, 10]], 2.4, c2, 1); }
  if (a.arma === "arco") { L([[76, 12], [86, 24], [86, 42], [77, 60], [72, 64]], 3, MADERA, 1.6, { brillo: 0.3 }, 2); L([[76, 12], [70, 40], [73, 64]], 1, "#e8e0d0", 1, { borde: 1 }); L([[66, 41], [94, 37]], 1.4, "#c8b088", 1, { borde: 0.8 }); R([[93, 35], [99, 36.4], [94, 39.4]], "#d5e2f5", 1); }
  if (a.arma === "laud") { F([[50, 42], [58, 38], [68, 42], [70, 50], [62, 57], [52, 53]], "#a8683a", 6, { brillo: 0.5 }); E(60, 48, 3, 3, "#2a1a18", 1.4); L([[66, 42], [86, 24]], 3.2, CUERO2, 1.4); L([[84, 22], [90, 26]], 3, MADERA, 1.4); L([[58, 50], [86, 24]], 1, "#f0e8d0", 1, { borde: 1 }); }
  const M: Punto[] = bas && a.arma !== "lanza" ? [[56, 37], [62, 45], [70, 47]] : [[56 + g * 0.6, 37], [62, 44], [mx, my]], [hx, hy] = M[2];
  if (tunica) { F([[50, 34], [59, 34], [68, 41], [73, 47], [66, 54], [57, 49], [50, 43]], c1, 5, { bulto: 1.5, grano: 3 }); L([[72, 43], [71, 49], [66, 53]], 1.8, ORO, 1, { borde: 0.8 }); }
  else L(M, ropa === "placas" ? 8 : 7.4, manga, 4, { bulto: 0.5, brillo: ropa === "placas" ? 1 : 0 }, 5.6);
  E(hx, hy, 3.8, 3.5, ropa === "placas" || ropa === "malla" ? CUERO : piel, 3, pielO); if (ropa === "gi") L([[hx - 4, hy - 3], [hx - 2, hy + 3]], 3, "#e8e0d0", 1.4); if (ropa === "cuero" || ropa === "malla") L([[61, 42], [66, 42]], 6, CUERO, 2);
  b.saca();
  if (ropa === "placas") { F([[50, 33], [57, 29], [64 + g, 33], [65 + g, 40], [58, 42], [51, 40]], tono(metal, 1.16), 5, { brillo: 1 }); L([[52, 40], [59, 41], [65 + g, 38]], 1.6, ORO, 1, { brillo: 1, borde: 0.8 }); F([[31 - g, 34], [37, 30], [42, 33], [41, 40], [35, 42], [30 - g, 39]], metal, 5, { brillo: 1 }); }
  else if (ropa === "cuero" || ropa === "malla") F([[51, 34], [57, 31], [63 + g, 34], [63 + g, 40], [55, 41]], ropa === "malla" ? tono(metal, 1.1) : CUERO, 4, { brillo: ropa === "malla" ? 0.9 : 0.2 });
  if (a.escudo) { const x = 22 - g; F([[x, 42], [x + 11, 39], [x + 22, 43], [x + 22, 57], [x + 12, 69], [x + 1, 58]], "#a9b4c9", 6, { brillo: 1 }); F([[x + 3, 45], [x + 11, 42], [x + 19, 46], [x + 19, 56], [x + 12, 65], [x + 4, 56]], c2, 5, { bulto: 0.6, brillo: 0.3 }); E(x + 11, 52, 4, 4.4, ORO, 3, { brillo: 1 }); }
  b.saca(); b.saca(); b.saca(); b.saca();
  return b;
}

export const LUZ_PERSONA: Luces = { amb: [0.46, 0.45, 0.58], sol: { d: [-0.45, -0.8, 0.65], c: [0.74, 0.7, 0.66] }, focos: [{ x: 150, y: 60, z: 36, r: 190, c: [0.55, 0.3, 0.14] }] };
/** Un solo cuadro de la persona (ver `poses`), como imagen. */
export function cuadroPersona(a: Aspecto, i: number): ImageData { return new ImageData(revela(dibuja(a, poses(a)[i]), LUZ_PERSONA) as Uint8ClampedArray<ArrayBuffer>, CW, CH); }
export const CUADROS_PERSONA = 14;
/** Dónde queda la cara en el cuadro 0, para recortar el retrato. */
export function cara(a: Aspecto): { x: number; y: number; lado: number } { const k = ESCALA[a.raza] ?? 1, x = PX + (48 - 44) * k, y = PY + (20 - 84) * k, lado = Math.round(30 * k); return { x: Math.round(x - lado / 2), y: Math.round(y - lado / 2), lado }; }
export type { Mascara };
