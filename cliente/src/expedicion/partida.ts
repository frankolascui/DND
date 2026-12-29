// ============================================================
// PARTIDA: el estado completo de una expedición y sus reglas
// Es puro dato (se guarda tal cual en el navegador) y funciones que
// lo cambian. La pantalla solo llama a estas funciones.
// ============================================================
import { dado, siguiente, type Azar } from "../combate/azar";
import { crearUnidad, montarCombate, OBJETOS, SALIDA, type Dificultad } from "../combate/encuentros";
import { habilidad, HABILIDADES } from "../combate/habilidades";
import { objetoEn, unidadEn } from "../combate/mapa";
import type { Atributo, Clase, Combate, Mejora, Rasgos, Unidad } from "../combate/tipos";
import { EQUIPO, objeto, PRECIO, type Objeto } from "./equipo";
import { ATRIBUTOS, crearHeroe, frascosMax, listaParaEvolucionar, NIVEL_MAX, rasgosDe, unidadDe, vidaMax, type ClaseHeroe, type Heroe } from "./heroe";
import type { Opcion, Premio } from "./sucesos";
import { talento, TALENTOS, type Rareza } from "./talentos";
import { linaje, LINAJES } from "./linajes";
import { crearZona, region, REGIONES, TRAMOS, type Parada, type Region, type Zona } from "./travesia";
import { esenciaDe } from "../combate/esencias";

// ---------- Lo que dura para siempre: el Faro ----------
export interface Faro {
  perlas: number; mejoras: Record<string, number>; vistos: string[];
  atajo: number;                         // hasta qué zona puedes empezar
  lejos: number; victorias: number; expediciones: number;
  perdidos?: { zona: number; fila: number; ecos: number; region?: string };
  vencidos: string[];                    // jefes que ya has derrotado alguna vez
}
export const faroNuevo = (): Faro => ({ perlas: 0, mejoras: {}, vistos: [], atajo: 0, lejos: 0, victorias: 0, expediciones: 0, vencidos: [] });
export const MEJORAS: { id: string; nombre: string; texto: string; precios: number[] }[] = [
  { id: "frasco", nombre: "Cinturón", texto: "+1 frasco para cada héroe.", precios: [15, 40] },
  { id: "bolsa", nombre: "Bolsa llena", texto: "Empiezas con 40 ecos más.", precios: [10, 20, 35] },
  { id: "baraja", nombre: "Mano ágil", texto: "+1 cambio de cartas por viaje.", precios: [12, 25, 45] },
  { id: "herencia", nombre: "Baúl heredado", texto: "Empiezas eligiendo un objeto.", precios: [25] },
  { id: "ojo", nombre: "Tercer ojo", texto: "Eliges entre 4 cartas, no 3.", precios: [50] },
  { id: "maestro", nombre: "Maestros", texto: "Empiezas a nivel 4.", precios: [60] },
  { id: "brasa", nombre: "Segunda brasa", texto: "+1 oportunidad si caéis.", precios: [80] },
];
export const tieneMejora = (f: Faro, id: string): number => f.mejoras[id] ?? 0;
export function comprarMejora(f: Faro, id: string): boolean {
  const precio = MEJORAS.find((x) => x.id === id)?.precios[tieneMejora(f, id)];
  if (precio === undefined || f.perlas < precio) return false;
  f.perlas -= precio; f.mejoras[id] = tieneMejora(f, id) + 1;
  return true;
}
export const MALDICIONES: { id: string; nombre: string; texto: string }[] = [
  { id: "marea", nombre: "Sangre espesa", texto: "Enemigos: +25 % de vida" },
  { id: "colmillos", nombre: "Colmillos", texto: "Enemigos: +25 % de daño" },
  { id: "enjambre", nombre: "Enjambre", texto: "+1 enemigo por combate" },
  { id: "sinluz", nombre: "Sin luz", texto: "No puedes repetir tiradas" },
  { id: "sed", nombre: "Sed", texto: "Un frasco menos por héroe" },
];

// ---------- La expedición en curso ----------
export type Pendiente =
  | { t: "subir"; heroe: string; puntos: number; cartas?: string[]; hecho?: boolean }
  | { t: "carta"; heroe?: string; pacto?: boolean; cartas?: string[] }
  | { t: "objeto"; opciones: string[] }
  | { t: "evolucion"; heroe: string; id: string }        // una habilidad sube de rango
  | { t: "linaje"; heroe: string; opciones: string[] }   // el héroe entero cambia
  | { t: "esencia"; id: string }                         // la de un jefe: decides quién la absorbe
  | { t: "region" };                                     // a dónde vais ahora
export interface Partida {
  v: 2; azar: Azar; dificultad: Dificultad; maldiciones: string[];
  zona: number; region: string; mapa: Zona; fila: number; col: number;
  hecha: boolean;                        // la parada actual ya está resuelta
  heroes: Heroe[]; ecos: number; px: number; peligro: number;
  vidas: number; cambios: number;        // cambios de cartas que quedan
  refugio: { fila: number; col: number };
  perdidos?: { fila: number; ecos: number };
  bolsa: string[]; pendientes: Pendiente[];
  tienda?: { id: string; precio: number; vendido?: boolean }[];
  combates: number; jefes: number;
  fin?: "victoria" | "derrota"; perlas: number;
}

export function nuevaPartida(f: Faro, semilla: number, clases: ClaseHeroe[], dificultad: Dificultad, donde: number | string = 0, maldiciones: string[] = [], nombres: string[] = []): Partida {
  const azar = { semilla }, sitio = typeof donde === "string" ? region(donde) : REGIONES.filter((r) => r.tramo === donde)[dado(azar, 2) - 1], zona = sitio.tramo;
  const p: Partida = {
    v: 2, azar, dificultad, maldiciones, zona, region: sitio.id, mapa: crearZona(azar, sitio.mar), fila: -1, col: 0, hecha: true,
    heroes: clases.map((k, i) => crearHeroe(k, `h${i + 1}`, nombres[i])),
    ecos: 20 + 40 * tieneMejora(f, "bolsa") + zona * 60, px: 0, peligro: 0, vidas: (dificultad === "facil" ? 2 : 1) + tieneMejora(f, "brasa"), cambios: 2 + tieneMejora(f, "baraja"),
    refugio: { fila: -1, col: 0 }, bolsa: [], pendientes: [], combates: 0, jefes: 0, perlas: 0,
  };
  f.expediciones++;
  for (let i = 0; i < zona * 2 + tieneMejora(f, "maestro"); i++) subirNivel(p);
  if (tieneMejora(f, "herencia")) darObjeto(p, 2);
  for (let i = 0; i < zona; i++) { darObjeto(p, 2); darObjeto(p, 2); }
  descansarDelTodo(p, f);
  if (f.perdidos && (f.perdidos.region ?? region("costa").id) === sitio.id) p.perdidos = { fila: f.perdidos.fila, ecos: f.perdidos.ecos };
  return p;
}
export const regionDe = (p: Partida): Region => region(p.region);
/** Regiones a las que se puede ir ahora. */
export const destinosRegion = (p: Partida): Region[] => REGIONES.filter((r) => r.tramo === p.zona);
export function elegirRegion(p: Partida, id: string): void {
  if (p.pendientes[0]?.t !== "region" || !destinosRegion(p).some((r) => r.id === id)) throw new Error("No puedes ir ahí");
  p.pendientes.shift(); p.region = id; p.mapa = crearZona(p.azar, region(id).mar); p.fila = -1; p.col = 0;
}
export const heroe = (p: Partida, id: string): Heroe => p.heroes.find((h) => h.id === id)!;
export const rasgoGrupo = (p: Partida, r: keyof Rasgos): number => p.heroes.reduce((t, h) => t + (rasgosDe(h)[r] ?? 0), 0);
export const paradaActual = (p: Partida): Parada | undefined => p.mapa[p.fila]?.[p.col];
/** A dónde se puede ir ahora. */
export function caminos(p: Partida): number[] {
  if (!p.hecha || p.fin || p.pendientes.length) return [];
  return p.fila < 0 ? p.mapa[0].map((_, i) => i) : paradaActual(p)?.a ?? [];
}
export function avanzar(p: Partida, col: number): Parada {
  if (!caminos(p).includes(col)) throw new Error("Ese camino no existe");
  p.fila++; p.col = col; p.hecha = false; p.tienda = undefined;
  const x = paradaActual(p)!;
  if (x.tipo === "hoguera") p.refugio = { fila: p.fila, col };
  if (x.tipo === "tienda") p.tienda = [...elegirObjetos(p, 3, 1), ...elegirObjetos(p, 1, 3)].map((o) => ({ id: o.id, precio: PRECIO[o.rareza] }));
  return x;
}

// ---------- Subir de nivel ----------
export const PX_NIVEL = 2;
export function ganarPx(p: Partida, n: number): number {
  p.px += n;
  let subidas = 0;
  while (p.px >= PX_NIVEL && p.heroes[0].nivel < NIVEL_MAX) { p.px -= PX_NIVEL; subirNivel(p); subidas++; }
  return subidas;
}
function subirNivel(p: Partida): void {
  for (const h of p.heroes) {
    const antes = vidaMax(h);
    h.nivel++; h.pg += vidaMax(h) - antes;
    p.pendientes.push({ t: "subir", heroe: h.id, puntos: 2 });
  }
  if (NIVEL_LINAJE.includes(p.heroes[0].nivel)) for (const h of p.heroes) p.pendientes.push({ t: "linaje", heroe: h.id, opciones: opcionesLinaje(p, h) });
}

// ---------- Evolucionar: linajes y habilidades ----------
export const NIVEL_LINAJE = [5, 8];
/** Tres opciones: primero lo que te has ganado (tu forma final y lo que has absorbido) y el resto al azar. */
export function opcionesLinaje(p: Partida, h: Heroe): string[] {
  const tuyos = LINAJES.filter((x) => x.de && h.linajes.includes(x.de) && !h.linajes.includes(x.id));
  const libres = LINAJES.filter((x) => !x.de && !h.linajes.includes(x.id));
  const absorbidos = libres.filter((x) => x.bichos.some((b) => h.habilidades.includes(`e-${b}`)));
  const r = [...tuyos, ...absorbidos].slice(0, 3);
  while (r.length < 3) { const q = libres.filter((x) => !r.includes(x)); r.push(q[dado(p.azar, q.length) - 1]); }
  return r.map((x) => x.id);
}
export function elegirLinaje(p: Partida, f: Faro, id: string): void {
  const x = p.pendientes[0];
  if (x?.t !== "linaje" || !x.opciones.includes(id)) throw new Error("Ese linaje no está");
  const h = heroe(p, x.heroe), antes = vidaMax(h);
  h.linajes.push(id); h.pg += Math.max(0, vidaMax(h) - antes);
  ver(f, id); p.pendientes.shift();
}
export function linajeRecomendado(h: Heroe, ids: string[]): string {
  const magica = h.clase === "mago";
  const nota = (id: string): number => { const x = linaje(id)!, r = x.rasgos; return (x.de ? 20 : 0) + (magica ? (r.magia ?? 0) * 2 : (r.dano ?? 0) * 1.6 + (r.manada ?? 0)) + (r.pg ?? 0) * 0.35 + (r.resiste ?? 0) * 2 + (r.ca ?? 0) * 2.5 + (r.ultimo ?? 0) * 5 + (r.critico ?? 0) * 3; };
  return [...ids].sort((a, b) => nota(b) - nota(a))[0];
}
export const EVOLUCIONES: { id: Mejora; nombre: string; texto: string; icono: number }[] = [
  { id: "fuerza", nombre: "Más fuerte", texto: "+40 % de daño y de curación.", icono: 0 },
  { id: "usos", nombre: "Más veces", texto: "+1 uso en cada combate.", icono: 6 },
  { id: "hambre", nombre: "Con hambre", texto: "Cada vez que la usas recuperas 6 de vida.", icono: 26 },
];
/** A lo que no hace daño ni cura no le sirve ser «más fuerte». */
const SIN_FUERZA = ["canto", "gritoGuerra", "ordenar", "pielPiedra", "e-cangrejo", "e-esqueleto"];
export const evolucionesDe = (id: string): typeof EVOLUCIONES => EVOLUCIONES.filter((m) => m.id !== "fuerza" || !SIN_FUERZA.includes(id));
export function evolucionar(p: Partida, m: Mejora): void {
  const x = p.pendientes[0];
  if (x?.t !== "evolucion" || !evolucionesDe(x.id).some((e) => e.id === m)) throw new Error("No hay nada que evolucionar");
  const r = (heroe(p, x.heroe).rangos[x.id] ??= { n: 0, fuerza: 0, usos: 0, hambre: 0 });
  r.n++; r[m]++; p.pendientes.shift();
}
/** La esencia de un jefe es para un solo héroe. */
export function darEsencia(p: Partida, f: Faro, h: Heroe): void {
  const x = p.pendientes[0];
  if (x?.t !== "esencia") throw new Error("No hay esencia");
  if (!h.habilidades.includes(x.id)) h.habilidades.push(x.id);
  ver(f, x.id); p.pendientes.shift();
}
export function subirAtributo(p: Partida, a: Atributo): void {
  const x = p.pendientes[0];
  if (x?.t !== "subir" || x.puntos < 1) throw new Error("No hay puntos");
  const h = heroe(p, x.heroe), antes = vidaMax(h);
  if (h.atributos[a] >= 20) throw new Error("Ya está al máximo");
  h.atributos[a]++; x.puntos--;
  h.pg += vidaMax(h) - antes;
}
/** A qué atributo le conviene subir, si no quiere pensarlo. */
export function atributoRecomendado(h: Heroe): Atributo {
  const plan: Record<ClaseHeroe, Atributo[]> = { guerrera: ["fue", "con", "car"], picaro: ["des", "con", "int"], mago: ["int", "con", "des"], clerigo: ["sab", "con", "fue"] };
  const [a, b, c] = plan[h.clase];
  return h.atributos[a] < 18 ? a : h.atributos[b] < 16 ? b : h.atributos[a] < 20 ? a : h.atributos[c] < 20 ? c : "con";
}

// ---------- Cartas ----------
export interface CartaMejora { id: string; nombre: string; texto: string; rareza: Rareza; icono: number; pide?: [Atributo, number]; tipo: "habilidad" | "talento"; tras?: [string, string] }
export function cartaMejora(id: string): CartaMejora {
  const h = habilidad(id);
  if (h) return { id, nombre: h.nombre, texto: `${h.texto} ${h.usos === 1 ? "1 vez" : `${h.usos} veces`} por combate.`, rareza: h.rareza, icono: h.icono, pide: h.pide, tipo: "habilidad" };
  const t = talento(id)!;
  return { id, nombre: t.nombre, texto: t.texto, rareza: t.rareza, icono: t.icono, pide: t.pide, tras: t.tras, tipo: "talento" };
}
const cumple = (h: Heroe, x: { pide?: [Atributo, number]; tras?: [string, string] }): boolean =>
  (!x.pide || h.atributos[x.pide[0]] >= x.pide[1]) && (!x.tras || x.tras.every((k) => h.talentos.includes(k)));

/** Reparte cartas distintas. Los atributos altos y la zona traen más cartas raras. */
export function repartirCartas(p: Partida, h: Heroe, n: number, pacto = false): string[] {
  const tengo = new Set([...h.talentos, ...h.habilidades]);
  const esPacto = (id: string) => ["cristal", "lastre", "fiebre"].includes(id);
  const mazo = [...HABILIDADES, ...TALENTOS].filter((x) => !tengo.has(x.id) && cumple(h, x) && (pacto || !esPacto(x.id)));
  const suerte = p.zona + rasgoGrupo(p, "suerte");
  const peso = (x: { id: string; rareza: Rareza; pide?: [Atributo, number]; tras?: unknown }) =>
    (x.tras ? 40 : [0, 10, 7 + suerte * 2, 3 + suerte * 2, 1 + suerte][x.rareza]) * (x.pide ? 1.6 : 0.8) * (habilidad(x.id) ? (h.habilidades.length < 2 ? 2.2 : 1) : 1);
  const r: string[] = [];
  if (pacto) { const xs = mazo.filter((x) => esPacto(x.id)); if (xs.length) r.push(xs[dado(p.azar, xs.length) - 1].id); }
  while (r.length < n) {
    const quedan = mazo.filter((x) => !r.includes(x.id) && !esPacto(x.id));
    if (!quedan.length) break;
    let t = siguiente(p.azar) * quedan.reduce((s, x) => s + peso(x), 0);
    r.push((quedan.find((x) => (t -= peso(x)) <= 0) ?? quedan[0]).id);
  }
  return r;
}
/** Prepara las cartas de lo que toca ahora. Se guardan, así que recargar la página no las cambia. */
export function prepararCartas(p: Partida, f: Faro, h: Heroe): string[] {
  const x = p.pendientes[0];
  if (x?.t !== "subir" && x?.t !== "carta") return [];
  return x.cartas ??= repartirCartas(p, h, 3 + tieneMejora(f, "ojo"), x.t === "carta" && x.pacto);
}
export function cambiarCartas(p: Partida, f: Faro, h: Heroe): boolean {
  const x = p.pendientes[0];
  if (p.cambios < 1 || (x?.t !== "subir" && x?.t !== "carta")) return false;
  p.cambios--; x.cartas = repartirCartas(p, h, 3 + tieneMejora(f, "ojo"), x.t === "carta" && x.pacto);
  return true;
}
export function elegirCarta(p: Partida, f: Faro, h: Heroe, id: string): void {
  const x = p.pendientes[0];
  if ((x?.t !== "subir" && x?.t !== "carta") || !x.cartas?.includes(id)) throw new Error("Esa carta no está en la mesa");
  const antes = vidaMax(h), fr = frascosMax(h, extraFrascos(p, f));
  (habilidad(id) ? h.habilidades : h.talentos).push(id);
  h.pg = Math.max(1, h.pg + vidaMax(h) - antes);
  h.frascos += Math.max(0, frascosMax(h, extraFrascos(p, f)) - fr);
  ver(f, id);
  p.pendientes.shift();
}
/** No quieres ninguna: te llevas unos ecos. */
export function pasarCarta(p: Partida): void { p.pendientes.shift(); p.ecos += 20; }
export function cartaRecomendada(h: Heroe, ids: string[]): string {
  const magica = h.clase === "mago";
  const nota = (id: string): number => {
    const c = cartaMejora(id), r = talento(id)?.rasgos ?? {}, principal = atributoDe(h);
    return c.rareza * 3 + (c.tipo === "habilidad" ? (h.habilidades.length < 4 ? 5 : -2) : 0) + (c.pide?.[0] === principal ? 3 : 0)
      - (r.dano && !r.magia && magica ? 6 : 0) - (r.magia && !r.dano && !magica ? 5 : 0) + (r.pg ? 1 : 0) - (["rebuscar", "corazonada", "cantimplora"].includes(id) ? 2 : 0) - (r.sangra || r.guardia ? (magica ? 3 : 0) : 0);
  };
  return [...ids].sort((a, b) => nota(b) - nota(a))[0];
}
const atributoDe = (h: Heroe): Atributo => ATRIBUTOS.map((a) => a.id).sort((a, b) => h.atributos[b] - h.atributos[a])[0];
export const ver = (f: Faro, id: string): void => { if (!f.vistos.includes(id)) f.vistos.push(id); };

/** En la hoguera: devuelve todos los puntos y cartas para montar otro personaje. */
export const PRECIO_OLVIDAR = 40;
export function olvidar(p: Partida, h: Heroe): boolean {
  if (p.ecos < PRECIO_OLVIDAR || h.nivel <= 3) return false;
  p.ecos -= PRECIO_OLVIDAR;
  h.atributos = crearHeroe(h.clase, h.id).atributos;
  h.talentos = []; h.habilidades = h.habilidades.filter((x) => x.startsWith("e-")); // lo absorbido ya es parte de ti
  h.pg = Math.min(h.pg, vidaMax(h));
  for (let i = 3; i < h.nivel; i++) p.pendientes.push({ t: "subir", heroe: h.id, puntos: 2 });
  return true;
}

// ---------- Objetos ----------
export function elegirObjetos(p: Partida, n: number, min: Rareza): Objeto[] {
  const tengo = new Set([...p.bolsa, ...p.heroes.flatMap((h) => Object.values(h.equipo))]);
  const suerte = p.zona + rasgoGrupo(p, "suerte") * 0.5;
  const peso = (o: Objeto) => (o.rareza < min ? 0.0001 : [0, 10, 7 + suerte * 3, 3 + suerte * 3, 0.6 + suerte * 1.5][o.rareza]);
  const r: Objeto[] = [];
  while (r.length < n) {
    const xs = EQUIPO.filter((o) => !tengo.has(o.id) && !r.includes(o));
    if (!xs.length) break;
    let t = siguiente(p.azar) * xs.reduce((s, x) => s + peso(x), 0);
    r.push(xs.find((x) => (t -= peso(x)) <= 0) ?? xs[0]);
  }
  return r;
}
export function darObjeto(p: Partida, min: Rareza): void { p.pendientes.push({ t: "objeto", opciones: elegirObjetos(p, 3, min).map((o) => o.id) }); }
export function equipar(p: Partida, f: Faro, h: Heroe, id: string): void {
  const o = objeto(id)!, antes = vidaMax(h), fr = frascosMax(h, extraFrascos(p, f));
  p.bolsa = p.bolsa.filter((x) => x !== id);
  const viejo = h.equipo[o.ranura];
  if (viejo) p.bolsa.push(viejo);
  h.equipo[o.ranura] = id;
  h.pg = Math.min(vidaMax(h), Math.max(1, h.pg + Math.max(0, vidaMax(h) - antes)));
  h.frascos = Math.min(frascosMax(h, extraFrascos(p, f)), h.frascos + Math.max(0, frascosMax(h, extraFrascos(p, f)) - fr));
  ver(f, id);
}
/** Coge uno de los tres. Sin héroe, va a la bolsa. */
export function cogerObjeto(p: Partida, f: Faro, id: string, h?: Heroe): void {
  const x = p.pendientes[0];
  if (x?.t !== "objeto" || !x.opciones.includes(id)) throw new Error("Ese objeto no está");
  p.pendientes.shift();
  if (h) equipar(p, f, h, id); else { p.bolsa.push(id); ver(f, id); }
}
export const precioVenta = (id: string): number => Math.round(PRECIO[objeto(id)!.rareza] * 0.4);
export function vender(p: Partida, id: string): void {
  if (!p.bolsa.includes(id)) return;
  p.bolsa = p.bolsa.filter((x) => x !== id); p.ecos += precioVenta(id);
}
/** Para quién es mejor: lo usan el botón «recomendado» y los bots. */
export function heroeRecomendado(p: Partida, id: string): Heroe {
  const o = objeto(id)!;
  const nota = (h: Heroe): number => {
    const viejo = h.equipo[o.ranura], r = o.rasgos, magica = h.clase === "mago";
    let n = viejo ? (o.rareza - objeto(viejo)!.rareza) * 3 : 6;
    if (o.ranura === "arma") n += magica ? (r.magia ?? 0) * 2 - (r.dano && !r.magia ? 8 : 0) : (r.dano ?? 0) + (r.guardia ?? 0) + (r.sangra ?? 0) - (r.magia && !r.dano ? 8 : 0);
    if (o.afin) n += h.atributos[o.afin] >= Math.max(h.atributos.fue, h.atributos.des) ? 4 : -9;
    if (o.ranura === "armadura") n += h.clase === "guerrera" ? 2 : h.clase === "clerigo" ? 1 : 0;
    return n;
  };
  return [...p.heroes].sort((a, b) => nota(b) - nota(a))[0];
}

// ---------- Hoguera, frascos y tienda ----------
export const extraFrascos = (p: Partida, f: Faro): number => tieneMejora(f, "frasco") - (p.maldiciones.includes("sed") ? 1 : 0);
export function descansarDelTodo(p: Partida, f: Faro): void { for (const h of p.heroes) { h.pg = vidaMax(h); h.frascos = frascosMax(h, extraFrascos(p, f)); } }
/** Descansar cura del todo, pero el mar se entera: sube el peligro. */
export function descansar(p: Partida, f: Faro): void { descansarDelTodo(p, f); p.peligro++; }
export function beberFrasco(h: Heroe): boolean {
  if (h.frascos < 1 || h.pg >= vidaMax(h)) return false;
  h.frascos--; h.pg = Math.min(vidaMax(h), h.pg + Math.round(vidaMax(h) * 0.45));
  return true;
}
export const PRECIO_CURA = 30, PRECIO_CARTA = 90;
export function comprar(p: Partida, f: Faro, que: "cura" | "carta" | number): boolean {
  const x = typeof que === "number" ? p.tienda?.[que] : undefined;
  const precio = x ? x.precio : que === "cura" ? PRECIO_CURA : PRECIO_CARTA;
  if (p.ecos < precio || x?.vendido) return false;
  p.ecos -= precio;
  if (x) { x.vendido = true; p.pendientes.push({ t: "objeto", opciones: [x.id] }); }
  else if (que === "cura") for (const h of p.heroes) { h.pg = Math.min(vidaMax(h), h.pg + Math.round(vidaMax(h) * 0.5)); h.frascos = Math.min(frascosMax(h, extraFrascos(p, f)), h.frascos + 1); }
  else p.pendientes.push({ t: "carta" });
  return true;
}

// ---------- Sucesos ----------
export const mejorEn = (p: Partida, a: Atributo): Heroe => [...p.heroes].sort((x, y) => y.atributos[a] - x.atributos[a])[0];
/** Probabilidad de que salga bien una prueba. */
export function probPrueba(p: Partida, [a, cd]: [Atributo, number]): number {
  const h = mejorEn(p, a);
  return Math.min(0.95, Math.max(0.05, (21 - (cd + p.zona) + Math.floor((h.atributos[a] - 10) / 2) + 2) / 20));
}
export interface Tirada { heroe: string; atributo: Atributo; d20: number; bono: number; cd: number; exito: boolean }
export function resolver(p: Partida, f: Faro, o: Opcion): { texto: string; premio: Premio; tirada?: Tirada } {
  if (o.cuesta) { if (p.ecos < o.cuesta) throw new Error("No tienes ecos"); p.ecos -= o.cuesta; }
  let tirada: Tirada | undefined;
  if (o.prueba) {
    const [atributo, cd] = o.prueba, h = mejorEn(p, atributo), d20 = dado(p.azar, 20), bono = Math.floor((h.atributos[atributo] - 10) / 2) + 2;
    tirada = { heroe: h.id, atributo, d20, bono, cd: cd + p.zona, exito: d20 === 20 || (d20 > 1 && d20 + bono >= cd + p.zona) };
  }
  const [texto, premio] = !tirada || tirada.exito ? o.bien : o.mal ?? ["No pasa nada.", {}];
  cobrar(p, f, premio);
  p.hecha = true;
  return { texto, premio, tirada };
}
export function cobrar(p: Partida, f: Faro, x: Premio): void {
  if (x.ecos) p.ecos = Math.max(0, p.ecos + (x.ecos > 0 ? conBono(p, x.ecos) : x.ecos));
  if (x.vida) for (const h of p.heroes) h.pg = Math.min(vidaMax(h), Math.max(1, h.pg + Math.round(vidaMax(h) * x.vida)));
  if (x.frascos) for (const h of p.heroes) h.frascos = Math.min(frascosMax(h, extraFrascos(p, f)) + 1, h.frascos + x.frascos);
  if (x.peligro) p.peligro += x.peligro;
  if (x.objeto) darObjeto(p, x.objeto);
  if (x.pacto) p.pendientes.push({ t: "carta", pacto: true });
  if (x.carta) p.pendientes.push({ t: "carta" });
  if (x.px) ganarPx(p, x.px);
}
const conBono = (p: Partida, n: number): number => Math.round(n * (1 + rasgoGrupo(p, "ecos") / 100));

// ---------- Combates ----------
export interface Mejorado { nombre: string; color: string; rasgos: Rasgos; ca?: number; guardia?: number; mov?: number }
export const ELITES: Mejorado[] = [
  { nombre: "espinoso", color: "#b98cff", rasgos: { espinas: 3 } },
  { nombre: "sediento", color: "#ff5a6e", rasgos: { robo: 5 } },
  { nombre: "helado", color: "#8fe6ff", rasgos: { hiela: 1, dano: 1 } },
  { nombre: "ardiente", color: "#ff9a3c", rasgos: { quema: 1 } },
  { nombre: "blindado", color: "#c9d4e0", rasgos: { resiste: 2 }, guardia: 3, ca: 1 },
  { nombre: "veloz", color: "#9dff8c", rasgos: { acierto: 2 }, mov: 3 },
  { nombre: "inmortal", color: "#ffe27a", rasgos: { ultimo: 1, regenera: 4 } },
];
/** Los números de la dificultad, todos juntos para poder ajustarlos midiendo con pruebas/travesias.ts. */
export const RETO: Record<Dificultad, { vida: number; dano: number }> = { facil: { vida: 1.6, dano: 1.75 }, normal: { vida: 1.85, dano: 2 } };
export const CRECE = { vida: 0.9, vidaJefe: 1.25, dano: 6 };
export function nivelEnemigo(p: Partida): number { return 3 + p.zona * 2 + (p.fila >= 3 ? 1 : 0); }
function reforzar(p: Partida, u: Unidad): void {
  const n = nivelEnemigo(p) - 3, jefe = u.tam > 1;
  const vida = RETO[p.dificultad].vida * (1 + n * (jefe ? CRECE.vidaJefe : CRECE.vida)) * (1 + p.peligro * 0.05) * (p.maldiciones.includes("marea") ? 1.25 : 1);
  u.pg = u.pgMax = Math.round(u.pgMax * vida); u.nivel = 3 + n;
  u.ca += Math.floor(n / 3);
  u.ataques = u.ataques.map((a) => ({ ...a, bono: a.bono + Math.floor(n / 2), dano: [a.dano[0], a.dano[1], a.dano[2] + Math.round(n * CRECE.dano)] }));
}
/** Monta el combate de la parada actual. Misma parada = mismo combate, aunque recargues. */
export function combateDe(p: Partida): Combate {
  const x = paradaActual(p)!, z = regionDe(p), a: Azar = { semilla: x.semilla + p.vidas };
  const al = <T,>(xs: T[]): T => xs[dado(a, xs.length) - 1];
  const objetos = OBJETOS.filter(() => dado(a, 4) > 1).map((o) => ({ ...o, y: o.x === 18 ? o.y : Math.min(7, Math.max(0, o.y + dado(a, 3) - 2)), x: o.x + (o.x < 18 ? dado(a, 3) - 2 : 0) }));
  const c = montarCombate(x.semilla ^ (p.vidas * 977), p.heroes.map((h, i) => unidadDe(h, SALIDA[i].x, SALIDA[i].y)), objetos,
    RETO[p.dificultad].dano * (p.maldiciones.includes("colmillos") ? 1.25 : 1), p.maldiciones.includes("sinluz") ? 0 : 2 + rasgoGrupo(p, "fortuna"));
  const poner = (clase: Clase, elite?: Mejorado) => {
    const n = c.unidades.filter((u) => u.clase === clase).length;
    const u = crearUnidad(clase, `e${c.unidades.length}`, 0, 0, n ? n + 1 : undefined);
    reforzar(p, u);
    if (elite) {
      u.pg = u.pgMax = Math.round(u.pgMax * 2.2); u.nombre = `${u.nombre} ${elite.nombre}`; u.aura = elite.color; u.rasgos = { ...u.rasgos, ...elite.rasgos };
      u.ca += elite.ca ?? 0; u.guardiaMax += 1 + (elite.guardia ?? 0); u.mov += elite.mov ?? 0;
    }
    if (u.tam > 1) { u.x = 13; u.y = 3; c.unidades.push(u); return; }
    for (let i = 0; i < 200; i++) {
      u.x = (u.ataques[0].distancia ? 14 : 9) + dado(a, 4); u.y = dado(a, c.alto) - 1;
      if (!unidadEn(c, u) && !objetoEn(c, u)) break;
    }
    c.unidades.push(u);
  };
  const extra = p.maldiciones.includes("enjambre") ? 1 : 0;
  // El jefe se coloca primero para que nadie aparezca debajo.
  if (x.tipo === "jefe") { c.objetos = c.objetos.filter((o) => o.x < 12 || o.x > 16); poner(z.jefe); }
  if (x.tipo === "elite") poner(al(z.bichos), al(ELITES));
  if (x.tipo === "elite" && p.zona === 2) poner(al(z.bichos), al(ELITES));
  const n = extra + (x.tipo === "jefe" ? 2 : x.tipo === "elite" ? 2 : p.fila === 0 && p.zona === 0 ? 3 : 4 + (p.fila >= 4 ? 1 : 0));
  for (let i = 0; i < n; i++) poner(al(z.bichos));
  return c;
}

export interface Botin { ecos: number; subidas: number; recuperado: number; jefe: boolean; victoria?: boolean; absorbidas: { heroe: string; id: string }[] }
/** Ganar: reparte ecos, experiencia y objetos, y guarda cómo ha quedado cada héroe. */
export function ganar(p: Partida, f: Faro, c: Combate): Botin {
  const x = paradaActual(p)!;
  const absorbidas = apuntar(p, f, c);
  const base = { combate: 22, elite: 40, jefe: 80 }[x.tipo as "combate"] ?? 20;
  const ecos = conBono(p, base + p.zona * 8 + dado(p.azar, 8));
  p.ecos += ecos; p.combates++; p.hecha = true;
  let recuperado = 0;
  if (p.perdidos && p.fila >= p.perdidos.fila) { recuperado = p.perdidos.ecos; p.ecos += recuperado; p.perdidos = undefined; f.perdidos = undefined; }
  if (x.tipo === "elite") darObjeto(p, 2);
  const subidas = ganarPx(p, x.tipo === "combate" ? 1 : 2);
  let victoria = false;
  if (x.tipo === "jefe") {
    p.jefes++; p.perlas += 12 + p.zona * 6;
    darObjeto(p, 3);
    const jefe = regionDe(p).jefe;
    if (!f.vencidos.includes(jefe)) f.vencidos.push(jefe);
    f.atajo = Math.max(f.atajo, Math.min(2, p.zona + 1));
    if (p.zona === TRAMOS - 1) { victoria = true; p.fin = "victoria"; f.victorias++; p.pendientes = []; terminar(p, f); }
    else { p.pendientes.push({ t: "esencia", id: esenciaDe(jefe)! }, { t: "region" }); p.zona++; p.fila = -1; p.col = 0; p.refugio = { fila: -1, col: 0 }; descansarDelTodo(p, f); }
  }
  f.lejos = Math.max(f.lejos, lejos(p));
  return { ecos, subidas, recuperado, jefe: x.tipo === "jefe", victoria, absorbidas };
}
function apuntar(p: Partida, f: Faro, c: Combate): { heroe: string; id: string }[] {
  const nuevas: { heroe: string; id: string }[] = [];
  for (const h of p.heroes) {
    const u = c.unidades.find((k) => k.id === h.id)!;
    for (const id of u.aprendidos) if (!h.habilidades.includes(id)) { h.habilidades.push(id); ver(f, id); nuevas.push({ heroe: h.id, id }); }
    // Lo que más usas es lo que evoluciona. Como mucho cuenta 2 usos por combate.
    for (const [id, n] of Object.entries(u.usado)) {
      h.usado[id] = (h.usado[id] ?? 0) + Math.min(2, n);
      if (listaParaEvolucionar(h, id)) p.pendientes.push({ t: "evolucion", heroe: h.id, id });
    }
    h.frascos = u.usos.pociones ?? 0;
    // Quien ha caído vuelve malherido, con un cuarto de su vida.
    h.pg = u.pg > 0 && !u.muerto ? Math.min(vidaMax(h), Math.max(u.pg, Math.round(vidaMax(h) * 0.25))) : Math.round(vidaMax(h) * 0.25);
  }
  return nuevas;
}
/** Perder: si queda una oportunidad, vuelves a la última hoguera y tus ecos se quedan donde caíste. */
export function perder(p: Partida, f: Faro): "refugio" | "fin" {
  p.vidas--;
  if (p.vidas > 0) { p.perdidos = { fila: p.fila, ecos: p.ecos }; p.ecos = 0; volver(p, f); return "refugio"; }
  p.fin = "derrota";
  f.perdidos = p.ecos + (p.perdidos?.ecos ?? 0) > 0 ? { zona: p.zona, region: p.region, fila: p.fila, ecos: p.ecos + (p.perdidos?.ecos ?? 0) } : undefined;
  terminar(p, f);
  return "fin";
}
function volver(p: Partida, f: Faro): void { p.fila = p.refugio.fila; p.col = p.refugio.col; p.hecha = true; descansarDelTodo(p, f); }
export const lejos = (p: Partida): number => p.zona * 7 + p.fila + 1;
function terminar(p: Partida, f: Faro): void {
  p.perlas = Math.round((p.perlas + p.combates * 2 + (p.fin === "victoria" ? 30 : 0)) * (1 + p.maldiciones.length * 0.25));
  f.perlas += p.perlas;
}
