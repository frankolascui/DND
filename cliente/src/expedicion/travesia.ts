// ============================================================
// TRAVESÍA: el mapa de caminos
// Tres tramos, y en cada uno eliges región. El mapa de una región es una lista de FILAS con 1-3 paradas, y cada
// parada sabe a cuáles de la fila siguiente se puede ir.
// ============================================================
import { dado, siguiente, type Azar } from "../combate/azar";
import type { Clase } from "../combate/tipos";
import { SUCESOS } from "./sucesos";

export type TipoParada = "combate" | "elite" | "hoguera" | "cofre" | "santuario" | "tienda" | "suceso" | "jefe";
export interface Parada { tipo: TipoParada; a: number[]; suceso?: string; semilla: number }
export type Zona = Parada[][];

export interface Region {
  id: string; nombre: string; lema: string;
  tramo: 0 | 1 | 2;                      // cuándo se puede visitar: primero, segundo o último
  sala: string; fondo: string;           // imágenes del combate y del mapa de caminos
  jefe: Clase; bichos: Clase[];
  mar?: boolean;                         // sucesos de agua o de tierra
}
/** El mundo: dos regiones por tramo. Tú decides a cuál vas. */
export const REGIONES: Region[] = [
  { id: "bosque", nombre: "Espesura Viva", lema: "Aquí todo lo blando muerde", tramo: 0, sala: "sala-bosque", fondo: "fondo-bosque", jefe: "reyLimo", bichos: ["limo", "limo", "trasgo", "huargo", "huargo"] },
  { id: "costa", nombre: "Costa Hundida", lema: "Aquí todavía llega la luz", tramo: 0, sala: "sala-costa", fondo: "travesia", jefe: "reyCangrejo", bichos: ["ahogado", "ahogado", "cangrejo", "medusa"], mar: true },
  { id: "luna", nombre: "Tierra de la Luna Roja", lema: "Los sin señor aún montan guardia", tramo: 1, sala: "sala-luna", fondo: "fondo-luna", jefe: "shogun", bichos: ["ronin", "ronin", "kitsune", "oni"] },
  { id: "fragua", nombre: "Fragua Anegada", lema: "El agua hierve donde pisa", tramo: 1, sala: "sala", fondo: "travesia", jefe: "coloso", bichos: ["cascote", "cascote", "ascua", "ahogado", "farolero"], mar: true },
  { id: "ciudadela", nombre: "Ciudadela del Dragón", lema: "El trono nunca está vacío", tramo: 2, sala: "sala-ciudadela", fondo: "fondo-ciudadela", jefe: "dragon", bichos: ["esqueleto", "esqueleto", "gargola", "acolito"] },
  { id: "fondo", nombre: "El Fondo", lema: "Nadie ha vuelto para contarlo", tramo: 2, sala: "sala-abismo", fondo: "travesia", jefe: "leviatan", bichos: ["ahogado", "medusa", "farolero", "cangrejo", "medusa"], mar: true },
];
export const TRAMOS = 3;
export const region = (id: string): Region => REGIONES.find((r) => r.id === id) ?? REGIONES[0];
export const NOMBRE_PARADA: Record<TipoParada, [string, string]> = {
  combate: ["Combate", "Experiencia y ecos"], elite: ["Élite", "Difícil. Da un objeto a elegir"], hoguera: ["Hoguera", "Curarse, llenar frascos y repartir de nuevo"],
  cofre: ["Tesoro", "Un objeto a elegir entre tres"], santuario: ["Santuario", "Una carta gratis, o un pacto"], tienda: ["Mercader", "Gasta tus ecos"],
  suceso: ["¿?", "Decide tú. Puede salir bien o mal"], jefe: ["JEFE", "No hay vuelta atrás"],
};

export function crearZona(a: Azar, mar = false): Zona {
  const al = <T,>(xs: T[]): T => xs[dado(a, xs.length) - 1];
  const usados = new Set<string>();
  const parada = (tipo: TipoParada): Parada => {
    const p: Parada = { tipo, a: [], semilla: dado(a, 1e9) };
    if (tipo === "suceso") { const libres = SUCESOS.filter((s) => !usados.has(s.id) && (s.mar === undefined || s.mar === mar)); p.suceso = al(libres).id; usados.add(p.suceso); }
    return p;
  };
  const mezcla = (xs: TipoParada[]): TipoParada[] => xs.map((x) => [siguiente(a), x] as const).sort((p, q) => p[0] - q[0]).map((p) => p[1]);
  const filas: TipoParada[][] = [
    ["combate", "combate"],
    mezcla(["suceso", "combate", al<TipoParada>(["cofre", "suceso"])]),
    mezcla(["elite", "combate", al<TipoParada>(["santuario", "suceso"])]),
    mezcla(["tienda", "hoguera", "suceso"]),
    mezcla(["elite", "combate", "combate"]),
    mezcla(["hoguera", al<TipoParada>(["santuario", "cofre"])]),
    ["jefe"],
  ];
  const z = filas.map((f) => f.map(parada));
  // Cada parada lleva a las que tiene «delante»: siempre hay camino y casi siempre hay que elegir.
  for (let f = 0; f < z.length - 1; f++) {
    const n = z[f].length, m = z[f + 1].length;
    z[f].forEach((p, i) => {
      const x = n === 1 ? 0.5 : i / (n - 1);
      p.a = z[f + 1].map((_, j) => j).filter((j) => Math.abs((m === 1 ? 0.5 : j / (m - 1)) - x) <= 0.5);
    });
  }
  return z;
}
