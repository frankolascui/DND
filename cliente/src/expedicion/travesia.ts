// ============================================================
// TRAVESÍA: el mapa de caminos
// Tres zonas. Cada zona es una lista de FILAS con 1-3 paradas, y cada
// parada sabe a cuáles de la fila siguiente se puede ir.
// ============================================================
import { dado, siguiente, type Azar } from "../combate/azar";
import type { Clase } from "../combate/tipos";
import { SUCESOS } from "./sucesos";

export type TipoParada = "combate" | "elite" | "hoguera" | "cofre" | "santuario" | "tienda" | "suceso" | "jefe";
export interface Parada { tipo: TipoParada; a: number[]; suceso?: string; semilla: number }
export type Zona = Parada[][];

export const ZONAS: { nombre: string; lema: string; sala: string; jefe: Clase; bichos: Clase[] }[] = [
  { nombre: "Costa Hundida", lema: "Aquí todavía llega la luz", sala: "sala-costa", jefe: "reyCangrejo", bichos: ["ahogado", "ahogado", "cangrejo", "medusa"] },
  { nombre: "Fragua Anegada", lema: "El agua hierve donde pisa", sala: "sala", jefe: "coloso", bichos: ["cascote", "cascote", "ascua", "ahogado", "farolero"] },
  { nombre: "El Fondo", lema: "Nadie ha vuelto para contarlo", sala: "sala-abismo", jefe: "leviatan", bichos: ["ahogado", "medusa", "farolero", "cangrejo", "medusa"] },
];
export const NOMBRE_PARADA: Record<TipoParada, [string, string]> = {
  combate: ["Combate", "Experiencia y ecos"], elite: ["Élite", "Difícil. Da un objeto a elegir"], hoguera: ["Hoguera", "Curarse, llenar frascos y repartir de nuevo"],
  cofre: ["Tesoro", "Un objeto a elegir entre tres"], santuario: ["Santuario", "Una carta gratis, o un pacto"], tienda: ["Mercader", "Gasta tus ecos"],
  suceso: ["¿?", "Decide tú. Puede salir bien o mal"], jefe: ["JEFE", "No hay vuelta atrás"],
};

export function crearZona(a: Azar): Zona {
  const al = <T,>(xs: T[]): T => xs[dado(a, xs.length) - 1];
  const usados = new Set<string>();
  const parada = (tipo: TipoParada): Parada => {
    const p: Parada = { tipo, a: [], semilla: dado(a, 1e9) };
    if (tipo === "suceso") { const libres = SUCESOS.filter((s) => !usados.has(s.id)); p.suceso = al(libres.length ? libres : SUCESOS).id; usados.add(p.suceso); }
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
