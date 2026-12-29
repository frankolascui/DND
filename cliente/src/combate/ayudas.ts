// ============================================================
// AYUDAS: trozos que comparten las habilidades y las esencias
// ============================================================
import { dados } from "./azar";
import { cabe, distancia, separacion } from "./mapa";
import { danar, enPie, gastarGuardia, rasgo, salvar, vivos } from "./reglas";
import { cdHechizos, type Poder, type Uso } from "./poderes";
import type { Ataque, Atributo, Casilla, Combate, TipoDano, Unidad } from "./tipos";

export interface Habilidad extends Poder {
  pide?: [Atributo, number];             // atributo mínimo para aprenderla (las esencias no piden nada)
  rareza: 1 | 2 | 3 | 4;                 // común, rara, épica, legendaria
  usos: number;                          // veces por combate
  icono: number;                         // número en la hoja de iconos
  breve?: string;                        // lo mismo que `texto`, en cuatro palabras
}

export const MEDIA = (n: number, caras: number): number => n * (caras + 1) / 2;
export const cerca = (c: Combate, o: Unidad, r: number): Unidad[] => vivos(c, "enemigos").filter((e) => e.id === o.id || separacion(e, o) <= r);
export const amigos = (c: Combate): Unidad[] => vivos(c, "heroes");
/** Dados extra por nivel: las habilidades crecen contigo. */
export const plus = (u: Unidad): number => Math.floor(Math.max(0, u.nivel - 3) / 2);
export const falla = (u: Unidad, o: Unidad, a: Atributo): number => Math.min(1, Math.max(0, (cdHechizos(u) - 1 - o.mods[a]) / 20));

/** Daño en área alrededor de un enemigo: el dado se tira una vez y cada uno se salva o no. */
export function area(x: Uso, id: string, r: number, n: number, caras: number, tipo: TipoDano, atr: Atributo, nombre: string,
  luego?: (o: Unidad) => void, cd = cdHechizos(x.u)): void {
  const { c, ev, u, objetivo: o } = x;
  ev.push({ t: "gesto", id: u.id, poder: id, objetivo: o!.id });
  golpearA(x, cerca(c, o!, r), n, caras, tipo, atr, nombre, luego, cd);
}
/** Lo mismo, pero a una lista de enemigos ya elegida. */
export function golpearA({ c, ev, u }: Uso, lista: Unidad[], n: number, caras: number, tipo: TipoDano, atr: Atributo, nombre: string,
  luego: ((o: Unidad) => void) | undefined, cd: number): void {
  const total = dados(c.azar, n, caras) + rasgo(u, "magia");
  for (const e of lista) {
    const salva = salvar(c, ev, e, atr, cd, nombre);
    danar(c, ev, e, salva ? total / 2 : total, tipo, { origen: u });
    gastarGuardia(c, ev, e, 1);
    if (!salva && enPie(e)) luego?.(e);
  }
}
const contra = (e: Unidad, tipo: TipoDano): number => (e.resiste.includes(tipo) ? 0.5 : 1) * (e.vulnerable.includes(tipo) ? 2 : 1);
export const valorArea = (r: number, n: number, caras: number, tipo: TipoDano) => (c: Combate, u: Unidad, o: Unidad): number =>
  cerca(c, o, r).reduce((t, e) => t + Math.min(e.pg, MEDIA(n + plus(u), caras) * 0.75 * contra(e, tipo)), 0);

/** La casilla libre pegada a `o` que más cerca (o más lejos) queda de donde estás. */
export function junto(c: Combate, u: Unidad, o: Unidad, lejos = false): Casilla | undefined {
  let sitio: Casilla | undefined, mejor = Infinity;
  for (let y = 0; y < c.alto; y++) for (let x = 0; x < c.ancho; x++) {
    const p = { x, y };
    if (!cabe(c, u, p) || separacion({ ...u, x, y }, o) !== 1) continue;
    const d = distancia(u, p) * (lejos ? -1 : 1);
    if (d < mejor) { mejor = d; sitio = p; }
  }
  return sitio;
}

export const con = (u: Unidad, cambio: Partial<Ataque>): Ataque => ({ ...u.ataques[0], ...cambio });
export const base = { grupo: "poderes" as const, coste: "accion" as const, apunta: "enemigo" as const };
