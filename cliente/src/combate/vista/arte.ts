// ============================================================
// ARTE DEL COMBATE
// Carga las imágenes de src/arte/ (las dibujan los programas en
// Python de la carpeta /arte) y las corta en cuadros.
// ============================================================
import Phaser from "phaser";

// Vite convierte cada archivo de la carpeta en una dirección web.
const URLS = import.meta.glob("../../arte/*.png", { eager: true, query: "?url", import: "default" }) as Record<string, string>;
const XML = import.meta.glob("../../arte/*.xml", { eager: true, query: "?raw", import: "default" }) as Record<string, string>;

/** Ancho y alto de un cuadro de cada hoja. Las que no están, son una sola imagen. */
const CUADROS: Record<string, [number, number]> = {
  guerrera: [150, 112], picaro: [150, 112], mago: [150, 112], clerigo: [150, 112],
  coloso: [290, 232], coloso2: [290, 232], cascote: [96, 84], ascua: [72, 78],
  ahogado: [104, 104], medusa: [72, 84], cangrejo: [132, 88], farolero: [132, 124],
  reyCangrejo: [290, 232], reyCangrejo2: [290, 232], leviatan: [290, 232], leviatan2: [290, 232], paradas: [30, 30],
  limo: [104, 96], trasgo: [120, 104], huargo: [148, 96], ronin: [140, 116], kitsune: [128, 120], oni: [176, 140], esqueleto: [136, 112], gargola: [156, 136], acolito: [128, 122],
  reyLimo: [290, 232], reyLimo2: [290, 232], shogun: [290, 232], shogun2: [290, 232], dragon: [290, 232], dragon2: [290, 232],
  brasero: [56, 64], columna: [64, 132], lava: [32, 24], tajo: [112, 112], estrella: [96, 96], explosion: [112, 112],
  p_fuego: [44, 24], p_hielo: [44, 24], p_dardo: [44, 24], p_saeta: [44, 24], rayoLuz: [56, 150], circulo: [112, 72], onda: [160, 84],
  particulas: [9, 9], dado: [44, 44], dadoGrande: [76, 76], boton: [192, 128], retratos: [26, 26], iconos: [20, 20], gema: [15, 17], estados: [9, 9],
};
/** Las letras y su tamaño normal: texto corrido, texto fuerte (nombres y botones) y títulos. */
const FUENTES: Record<string, number> = { letra: 13, fuerte: 13, gotica: 14 };
export type Fuente = "letra" | "fuerte" | "gotica";
/** Tamaños de letra: 1 normal, 2 destacado, 3 título, 4 y 5 enormes. */
export const talla = (k: number): number => [1, 1, 1.5, 2.1, 2.9, 4.4][k] ?? k;

function imagen(url: string): Promise<HTMLImageElement> {
  return new Promise((si, no) => {
    const i = new Image();
    i.onload = () => si(i);
    i.onerror = () => no(new Error("No se pudo cargar una imagen del juego"));
    i.src = url;
  });
}

export async function cargarArte(s: Phaser.Scene): Promise<void> {
  if (s.textures.exists("sala")) return; // ya está: se comparte entre escenas
  await Promise.all(Object.entries(URLS).map(async ([ruta, url]) => {
    const clave = ruta.split("/").pop()!.replace(".png", "");
    const img = await imagen(url);
    const c = CUADROS[clave];
    if (c) s.textures.addSpriteSheet(clave, img, { frameWidth: c[0], frameHeight: c[1] });
    else s.textures.addImage(clave, img);
  }));
  // Las letras y los marcos se dibujan en grande y se encogen con suavidad.
  for (const k of [...Object.keys(FUENTES), "panel", "boton"]) s.textures.get(k).setFilter(Phaser.Textures.FilterMode.LINEAR);
  for (const f of Object.keys(FUENTES)) {
    const xml = new DOMParser().parseFromString(XML[`../../arte/${f}.xml`], "text/xml");
    const marco = s.textures.getFrame(f);
    // Los tipos de Phaser no incluyen esta función, aunque es pública.
    const leer = (Phaser.GameObjects.BitmapText as unknown as {
      ParseXMLBitmapFont(x: Document, m: Phaser.Textures.Frame): unknown;
    }).ParseXMLBitmapFont;
    s.cache.bitmapFont.add(f, { data: leer(xml, marco), texture: f, frame: null });
  }
  const anim = (key: string, hoja: string, frames: number[], frameRate: number, repeat = 0) =>
    s.anims.create({ key, frames: frames.map((frame) => ({ key: hoja, frame })), frameRate, repeat });
  for (const h of ["guerrera", "picaro", "mago", "clerigo"]) {
    anim(`${h}-quieto`, h, [0, 1, 2, 3], 5, -1); anim(`${h}-andar`, h, [4, 5, 6, 7], 10, -1);
  }
  for (const e of ["cascote", "ascua", "ahogado", "medusa", "cangrejo", "farolero", "limo", "trasgo", "huargo", "ronin", "kitsune", "oni", "esqueleto", "gargola", "acolito"]) { anim(`${e}-quieto`, e, [0, 1, 2, 3], 5, -1); anim(`${e}-andar`, e, [4, 5, 6, 7], 10, -1); }
  for (const j of ["coloso", "coloso2", "reyCangrejo", "reyCangrejo2", "leviatan", "leviatan2", "reyLimo", "reyLimo2", "shogun", "shogun2", "dragon", "dragon2"]) { anim(`${j}-quieto`, j, [0, 1, 2, 3], 4, -1); anim(`${j}-andar`, j, [4, 0, 5, 0], 5, -1); }
  anim("fuego", "brasero", [0, 1, 2, 3], 8, -1);
  anim("lava", "lava", [0, 1, 2, 1], 4, -1);
  anim("tajo", "tajo", [0, 1, 2, 3, 4], 22); anim("estrella", "estrella", [0, 1, 2, 3], 18);
  anim("explosion", "explosion", [0, 1, 2, 3, 4, 5], 14); anim("rayoLuz", "rayoLuz", [0, 1, 2, 2, 3, 4], 14);
  anim("onda", "onda", [0, 1, 2, 3], 14); anim("circulo", "circulo", [0, 1, 2, 3], 10, -1);
  for (const p of ["fuego", "hielo", "dardo", "saeta"]) anim(`p_${p}`, `p_${p}`, [0, 1, 2], 16, -1);
}

/** Texto con una de nuestras fuentes. El tamaño se cambia con setScale(talla(n)). */
export function texto(s: Phaser.Scene, x: number, y: number, t: string, color = 0xf7efd8, fuente: Fuente = "letra"): Phaser.GameObjects.BitmapText {
  return s.add.bitmapText(x, y, fuente, t, FUENTES[fuente]).setTint(color);
}
/** Pone el texto a su talla, o a la mayor que quepa en ese ancho. */
export function cabe(t: Phaser.GameObjects.BitmapText, ancho: number, k = 1): Phaser.GameObjects.BitmapText {
  t.setScale(talla(k));
  return t.width > ancho ? t.setScale(talla(k) * ancho / t.width) : t;
}
const PUNTOS = 4;                        // los marcos están dibujados a 4 veces su tamaño (ver arte/marcos.py)
/** Un marco que se estira sin deformar las esquinas: "panel" o "boton". */
export function marco(s: Phaser.Scene, x: number, y: number, w: number, h: number, hoja: "panel" | "boton" = "panel", cuadro = 0): Phaser.GameObjects.NineSlice {
  const e = (hoja === "panel" ? 12 : 8) * PUNTOS;
  return s.add.nineslice(x, y, hoja, cuadro, w * PUNTOS, h * PUNTOS, e, e, e, e).setOrigin(0).setScale(1 / PUNTOS);
}

export const RETRATO: Record<string, number> = { guerrera: 0, picaro: 1, mago: 2, clerigo: 3, cascote: 4, ascua: 5, coloso: 6, ahogado: 7, medusa: 8, cangrejo: 9, farolero: 10, reyCangrejo: 11, leviatan: 12,
  limo: 13, trasgo: 14, huargo: 15, ronin: 16, kitsune: 17, oni: 18, esqueleto: 19, gargola: 20, acolito: 21, reyLimo: 22, shogun: 23, dragon: 24 };
/** La cara de alguien: un cuadro de la hoja de retratos o, si es un personaje creado, su propia imagen. */
export type Cara = number | string;
export const caraDe = (u: { clase: string; hoja?: string }): Cara => (u.hoja ? `${u.hoja}-cara` : RETRATO[u.clase]);
export const ponCara = (s: Phaser.Scene, x: number, y: number, c: Cara): Phaser.GameObjects.Image => (typeof c === "number" ? s.add.image(x, y, "retratos", c) : s.add.image(x, y, c));
export const ESTADOS = ["derribado", "asustado", "frenado", "marcado", "iluminado", "bendecido", "esquivando", "escondido",
  "ayudado", "apuntando", "destrabado", "escudo", "cegado", "invisible", "ardiendo", "congelado", "encantado"];
