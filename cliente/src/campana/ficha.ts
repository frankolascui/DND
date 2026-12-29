// ============================================================
// FICHA: convierte lo elegido en el creador en un héroe con números
// ============================================================
import type { Atributo, Rasgo, Rasgos } from "../combate/tipos";
import { inventar } from "../combate/habilidades";
import { crearHeroe, frascosMax, mod, vidaMax, type Heroe } from "../expedicion/heroe";
import type { Aspecto } from "../dibujo/persona";
import { aspectoBase, clase, origen, pericia, raza, VIRTUDES, type Raza } from "./datos";
import type { Companero, Don, Ficha, Mundo, PericiaId } from "./tipos";

export interface Eleccion {
  nombre: string; raza: string; inventada?: Raza; clase: string; origen: string; virtud: string; defecto: string; historia: string;
  atributos: Record<Atributo, number>; poder: string; pericias: PericiaId[]; don?: Don; aspecto: Aspecto;
}
const junta = (...xs: (Rasgos | undefined)[]): Rasgos => { const r: Rasgos = {}; for (const x of xs) for (const [k, v] of Object.entries(x ?? {}) as [Rasgo, number][]) r[k] = (r[k] ?? 0) + v; return r; };

/** Los números de un héroe a partir de su raza y su clase. */
export function heroeDe(id: string, nombre: string, ra: Raza, kId: string, atributos: Record<Atributo, number>, poderes: string[]): Heroe {
  const k = clase(kId), h = crearHeroe(k.chasis, id, nombre);
  h.atributos = { ...atributos }; for (const [a, n] of Object.entries(ra.atributos) as [Atributo, number][]) h.atributos[a] = Math.min(20, h.atributos[a] + n);
  h.propio = junta(ra.rasgos, k.rasgos); h.afin = k.afin; h.arma = k.armaNombre; h.habilidades = poderes; h.hoja = `campana-${id}`;
  h.pg = vidaMax(h); h.frascos = frascosMax(h, 0);
  return h;
}
export function crearFicha(e: Eleccion): Ficha {
  const ra = e.inventada ?? raza(e.raza), virtud = VIRTUDES.find((v) => v[0] === e.virtud);
  const todas = [...new Set([...e.pericias, ...origen(e.origen).pericias, ra.pericia, ...(virtud ? [virtud[1]] : [])])];
  const h = heroeDe("yo", e.nombre, ra, e.clase, e.atributos, [e.poder]);
  if (e.don) { inventar("don", e.don.de, e.don.nombre, e.don.texto); h.habilidades.push("don"); }
  return { nombre: e.nombre, raza: ra.id, razaNombre: ra.nombre, clase: e.clase, origen: e.origen, virtud: e.virtud, defecto: e.defecto, historia: e.historia, pericias: todas, pericia2: e.pericias.slice(0, 1), don: e.don, aspecto: e.aspecto, heroe: h };
}
/** Al cargar una partida hay que volver a apuntar los poderes inventados. */
export function recordarInventos(m: Mundo): void { if (m.ficha.don) inventar("don", m.ficha.don.de, m.ficha.don.nombre, m.ficha.don.texto); for (const p of m.poderes ?? []) inventar(p.id, p.de, p.nombre, p.texto); }

export const nivelDe = (h: Heroe): number => h.nivel - 2;      // por dentro el combate empieza a nivel 3
export const competencia = (h: Heroe): number => (h.nivel >= 9 ? 4 : h.nivel >= 6 ? 3 : 2);
/** Lo que suma alguien del grupo a una pericia. */
export function bonoDe(m: Mundo, id: PericiaId): number {
  const f = m.ficha, a = mod(f.heroe.atributos[pericia(id).atr]), c = competencia(f.heroe);
  const animo = m.animo && m.animo.hasta > m.minutos ? m.animo.bono : 0;
  return a + (f.pericia2.includes(id) ? c * 2 : f.pericias.includes(id) ? c : 0) + animo;
}
/** El compañero que mejor puede echar una mano en esto (da ventaja si es muy bueno). */
export function ayudante(m: Mundo, id: PericiaId): Companero | undefined {
  return m.grupo.find((g) => clase(g.clase).pericias.includes(id) && mod(g.heroe.atributos[pericia(id).atr]) >= 2);
}
export function crearCompanero(id: string, nombre: string, desc: string, razaId: string, claseId: string, nivel: number, g: () => number, aspecto?: Aspecto): Companero {
  const ra = raza(razaId), k = clase(claseId), h = heroeDe(id, nombre, ra, k.id, k.atributos, [k.poderes[Math.floor(g() * k.poderes.length)]]);
  h.nivel = nivel; h.atributos[k.atr] += Math.floor((nivel - 3) * 1.4); h.pg = vidaMax(h);
  return { id, nombre, desc, clase: k.id, aspecto: aspecto ?? aspectoBase(ra, k, g), heroe: h, lealtad: 1 };
}
export { mod };
