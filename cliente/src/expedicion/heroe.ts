// ============================================================
// HÉROE GUARDADO: lo que recuerda la expedición entre combates
// `unidadDe` lo convierte en una ficha de combate sumando atributos,
// nivel, talentos y equipo. Aquí se ve cómo se «compone» un personaje.
// ============================================================
import { crearUnidad } from "../combate/encuentros";
import { habilidad, HABILIDADES } from "../combate/habilidades";
import type { Atributo, Clase, Rango, Rasgo, Rasgos, Unidad } from "../combate/tipos";
import { objeto, type Ranura } from "./equipo";
import { linaje } from "./linajes";
import { talento, TALENTOS } from "./talentos";

export type ClaseHeroe = "guerrera" | "picaro" | "mago" | "clerigo";
export interface Heroe {
  id: string; clase: ClaseHeroe; nombre: string;
  nivel: number;
  atributos: Record<Atributo, number>;
  talentos: string[]; habilidades: string[];
  equipo: Partial<Record<Ranura, string>>;
  pg: number; frascos: number;
  linajes: string[];                     // en qué se ha ido convirtiendo
  usado: Record<string, number>;         // veces que ha usado cada habilidad en toda la expedición
  rangos: Record<string, Rango>;         // cómo ha evolucionado cada una
  // Solo en la campaña:
  propio?: Rasgos;                       // lo que dan su raza, su clase y su carácter
  afin?: Atributo;                       // atributo con el que pega, si no es FUE ni DES
  arma?: string;                         // cómo se llama lo que lleva en la mano
  hoja?: string;                         // su dibujo, si no es el de siempre
}
/** Usos que hacen falta para cada evolución de una habilidad. */
export const USOS_RANGO = [3, 7, 13];
export const NOMBRE_RANGO = ["común", "extra", "única", "suprema"];
export const rangoDe = (h: Heroe, id: string): number => h.rangos[id]?.n ?? 0;
export const listaParaEvolucionar = (h: Heroe, id: string): boolean => rangoDe(h, id) < USOS_RANGO.length && (h.usado[id] ?? 0) >= USOS_RANGO[rangoDe(h, id)];
export const ATRIBUTOS: { id: Atributo; nombre: string; da: string }[] = [
  { id: "fue", nombre: "Fuerza", da: "Romper guardias y golpes brutales" },
  { id: "des", nombre: "Destreza", da: "Críticos, sangrado y rapidez" },
  { id: "con", nombre: "Constitución", da: "Vida y aguante" },
  { id: "int", nombre: "Inteligencia", da: "Fuego, hielo y rayo" },
  { id: "sab", nombre: "Sabiduría", da: "Curar, luz y naturaleza" },
  { id: "car", nombre: "Carisma", da: "Mandar, animar y hechizar" },
];
const BASE: Record<ClaseHeroe, Record<Atributo, number>> = {
  guerrera: { fue: 16, des: 12, con: 14, int: 8, sab: 12, car: 13 },
  picaro: { fue: 8, des: 16, con: 14, int: 13, sab: 12, car: 12 },
  mago: { fue: 8, des: 14, con: 14, int: 16, sab: 12, car: 10 },
  clerigo: { fue: 14, des: 10, con: 14, int: 10, sab: 16, car: 13 },
};
const DADO: Record<ClaseHeroe, number> = { guerrera: 6, picaro: 5, mago: 4, clerigo: 5 }; // vida por nivel, sin contar CON
export const NOMBRE_CLASE: Record<ClaseHeroe, string> = { guerrera: "Guerrera", picaro: "Pícaro", mago: "Mago", clerigo: "Clérigo" };
export const NIVEL_MAX = 10;
export const mod = (n: number): number => Math.floor((n - 10) / 2);

export function crearHeroe(clase: ClaseHeroe, id: string, nombre = NOMBRE_CLASE[clase]): Heroe {
  const h: Heroe = { id, clase, nombre, nivel: 3, atributos: { ...BASE[clase] }, talentos: [], habilidades: [], equipo: {}, pg: 0, frascos: 0, linajes: [], usado: {}, rangos: {} };
  h.pg = vidaMax(h); h.frascos = frascosMax(h, 0);
  return h;
}

/** Suma de todos los rasgos: talentos + equipo + linajes. */
export function rasgosDe(h: Heroe): Rasgos {
  const r: Rasgos = {};
  const suma = (x?: Rasgos) => { for (const [k, v] of Object.entries(x ?? {}) as [Rasgo, number][]) r[k] = (r[k] ?? 0) + v; };
  for (const t of h.talentos) suma(talento(t)?.rasgos);
  for (const e of Object.values(h.equipo)) if (e) suma(objeto(e)?.rasgos);
  for (const x of h.linajes) suma(linaje(x)?.rasgos);
  suma(h.propio);
  return r;
}
export function vidaMax(h: Heroe): number {
  const base = { guerrera: 22, picaro: 18, mago: 14, clerigo: 18 }[h.clase]; // a nivel 3 y con CON 14 da la vida de siempre
  return Math.max(8, base + mod(h.atributos.con) * h.nivel + (h.nivel - 3) * DADO[h.clase] + (rasgosDe(h).pg ?? 0));
}
export const frascosMax = (h: Heroe, extra: number): number => 2 + extra + (rasgosDe(h).frascos ?? 0);

export function unidadDe(h: Heroe, x: number, y: number): Unidad {
  const u = crearUnidad(h.clase as Clase, h.id, x, y), r = rasgosDe(h), a = h.atributos;
  if (h.hoja) u.hoja = h.hoja;
  u.nombre = h.nombre; u.nivel = h.nivel; u.rasgos = r;
  u.aprendidos = [...h.habilidades]; u.rangos = structuredClone(h.rangos);
  u.aura = linaje(h.linajes[h.linajes.length - 1])?.color;
  u.mods = { fue: mod(a.fue), des: mod(a.des), con: mod(a.con), int: mod(a.int), sab: mod(a.sab), car: mod(a.car) };
  u.competencia = h.nivel >= 9 ? 4 : h.nivel >= 5 ? 3 : 2;
  u.golpes = h.clase === "guerrera" ? (h.nivel >= 5 ? 2 : 1) : h.clase === "clerigo" ? (h.nivel >= 7 ? 2 : 1) : 1;
  // Se pega con el mejor de FUE o DES, salvo que el arma use otro atributo.
  const arma = h.equipo.arma ? objeto(h.equipo.arma) : undefined;
  const mejor = Math.max(u.mods.fue, u.mods.des, arma?.afin ? u.mods[arma.afin] : -9, h.afin ? u.mods[h.afin] : -9);
  const duelo = h.clase === "guerrera" ? 2 : 0;
  u.ataques = u.ataques.map((x, i) => ({
    ...x, nombre: i === 0 && h.arma ? h.arma : x.nombre, bono: u.competencia + mejor, tipo: i === 0 && arma?.tipo ? arma.tipo : x.tipo,
    dano: [x.dano[0], x.dano[1], i === 2 ? 0 : mejor + duelo],
  }));
  // La armadura base cuenta con la DES de partida; si la subes, sube tu defensa (salvo con armadura pesada).
  const pesada = h.clase === "guerrera" || h.clase === "clerigo";
  u.ca += (pesada ? 0 : u.mods.des - mod(BASE[h.clase].des)) + (r.ca ?? 0);
  u.mov = Math.max(2, u.mov + (r.mov ?? 0));
  u.pgMax = vidaMax(h); u.pg = Math.min(u.pgMax, Math.max(1, h.pg));
  if (u.espacios.length) {
    const extra = Math.floor((h.nivel - 3) / 2);
    u.espacios = [4 + (r.espacios ?? 0), 2 + extra + (r.espacios ?? 0)];
  }
  if (u.usos.segundoAliento) u.usos.segundoAliento = 1;
  u.usos.pociones = h.frascos;
  for (const id of h.habilidades) u.usos[id] = (habilidad(id)?.usos ?? 1) + (r.usos ?? 0) + (h.rangos[id]?.usos ?? 0) + (h.nivel >= 8 ? 1 : 0);
  return u;
}

/** Qué cartas nuevas abre un atributo si lo subes a `n`. Se enseña al repartir puntos. */
export function abre(h: Heroe, a: Atributo, n: number): string[] {
  const nuevo = (p?: [Atributo, number]) => !!p && p[0] === a && p[1] > h.atributos[a] && p[1] <= n;
  return [...HABILIDADES.filter((x) => nuevo(x.pide)).map((x) => x.nombre), ...TALENTOS.filter((x) => nuevo(x.pide)).map((x) => x.nombre)];
}
