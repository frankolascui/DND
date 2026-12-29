// ============================================================
// CASILLAS: distancias, línea de visión y caminos
// ============================================================
import type { Casilla, Combate, Unidad } from "./tipos";

export const clave = (c: Casilla): string => `${c.x},${c.y}`;
export const misma = (a: Casilla, b: Casilla): boolean => a.x === b.x && a.y === b.y;
export const dentro = (c: Combate, p: Casilla): boolean =>
  p.x >= 0 && p.y >= 0 && p.x < c.ancho && p.y < c.alto;

/** Todas las casillas que ocupa una criatura (el jefe ocupa 3x3). */
export function ocupa(u: Unidad, en: Casilla = u): Casilla[] {
  const lista: Casilla[] = [];
  for (let y = 0; y < u.tam; y++) for (let x = 0; x < u.tam; x++) lista.push({ x: en.x + x, y: en.y + y });
  return lista;
}

/** Distancia en D&D: las diagonales cuentan 1, así que manda el eje mayor. */
export const distancia = (a: Casilla, b: Casilla): number => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

/** Distancia entre dos criaturas, contando sus casillas más cercanas. */
export function separacion(a: Unidad, b: Unidad, enA: Casilla = a): number {
  let min = Infinity;
  for (const p of ocupa(a, enA)) for (const q of ocupa(b)) min = Math.min(min, distancia(p, q));
  return min;
}

/** Quien está en pie ocupa sitio. Los muertos no; los caídos se pueden pisar al pasar. */
export function unidadEn(c: Combate, p: Casilla): Unidad | undefined {
  return c.unidades.find((u) => !u.muerto && ocupa(u).some((o) => misma(o, p)));
}
export const objetoEn = (c: Combate, p: Casilla) => c.objetos.find((o) => !o.usado && misma(o, p));

/** Casillas en línea recta entre dos puntos, sin contar los extremos. */
export function linea(a: Casilla, b: Casilla): Casilla[] {
  const n = distancia(a, b);
  const lista: Casilla[] = [];
  for (let i = 1; i < n; i++) {
    lista.push({ x: Math.round(a.x + ((b.x - a.x) * i) / n), y: Math.round(a.y + ((b.y - a.y) * i) / n) });
  }
  return lista;
}

/** "ninguna" se ve bien, "media" da +2 a la CA, "total" no se puede apuntar. */
export type Cobertura = "ninguna" | "media" | "total";

export function cobertura(c: Combate, a: Unidad, b: Unidad, desde: Casilla = a): Cobertura {
  let mejor: Cobertura = "total";
  // Basta con que UNA casilla de cada uno se vea limpia.
  for (const p of ocupa(a, desde)) for (const q of ocupa(b)) {
    const cosas = linea(p, q).map((l) => objetoEn(c, l)?.tipo);
    if (cosas.includes("columna")) continue;
    if (!cosas.includes("brasero")) return "ninguna";
    mejor = "media";
  }
  return mejor;
}

/** ¿Cabe `u` con su esquina en `p`? (para ACABAR ahí el movimiento) */
export function cabe(c: Combate, u: Unidad, p: Casilla): boolean {
  return ocupa(u, p).every((q) => {
    const otro = unidadEn(c, q);
    return dentro(c, q) && !objetoEn(c, q) && (!otro || otro.id === u.id);
  });
}

/** ¿Puede pasar por `p`? Los aliados y los caídos dejan pasar. */
function pasa(c: Combate, u: Unidad, p: Casilla): boolean {
  return ocupa(u, p).every((q) => {
    const otro = unidadEn(c, q);
    return dentro(c, q) && !objetoEn(c, q) && (!otro || otro.id === u.id || otro.bando === u.bando || otro.pg <= 0);
  });
}

export interface Paso extends Casilla { coste: number; desde?: string }

/**
 * Casillas alcanzables gastando como mucho `max` puntos de movimiento.
 * Es una búsqueda en anchura (BFS): empieza en tu casilla y se va
 * extendiendo como una mancha de agua, apuntando de dónde viene cada una.
 */
export function alcanzables(c: Combate, u: Unidad, max: number): Map<string, Paso> {
  const vistas = new Map<string, Paso>([[clave(u), { x: u.x, y: u.y, coste: 0 }]]);
  const cola: Paso[] = [{ x: u.x, y: u.y, coste: 0 }];
  // Primero en recto y luego en diagonal: así los caminos salen más naturales.
  const vecinos = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  while (cola.length) {
    const p = cola.shift()!;
    if (p.coste >= max) continue;
    for (const [dx, dy] of vecinos) {
      const q: Paso = { x: p.x + dx, y: p.y + dy, coste: p.coste + 1, desde: clave(p) };
      if (vistas.has(clave(q)) || !pasa(c, u, q)) continue;
      vistas.set(clave(q), q);
      cola.push(q);
    }
  }
  return vistas;
}

/** Destinos válidos: alcanzables donde además se puede uno quedar. */
export function destinos(c: Combate, u: Unidad, max = u.turno.movimiento): Paso[] {
  return [...alcanzables(c, u, max).values()].filter((p) => p.coste > 0 && cabe(c, u, p));
}

/** Reconstruye el camino siguiendo las flechas `desde` hacia atrás. */
export function camino(c: Combate, u: Unidad, hasta: Casilla, max = u.turno.movimiento): Casilla[] {
  const pasos = alcanzables(c, u, max);
  const ruta: Casilla[] = [];
  let p = pasos.get(clave(hasta));
  while (p && p.desde) { ruta.unshift({ x: p.x, y: p.y }); p = pasos.get(p.desde); }
  return ruta;
}

export function circulo(c: Combate, centro: Casilla, radio: number): Casilla[] {
  const lista: Casilla[] = [];
  for (let y = -radio; y <= radio; y++) for (let x = -radio; x <= radio; x++) {
    const p = { x: centro.x + x, y: centro.y + y };
    if (dentro(c, p) && (radio < 2 || Math.abs(x) + Math.abs(y) < radio * 2)) lista.push(p);
  }
  return lista;
}

/** Cono de 3 casillas que sale de `u` hacia `p` (1, 3 y 3 casillas de ancho). */
export function cono(c: Combate, u: Casilla, p: Casilla, largo = 3): Casilla[] {
  const dx = Math.sign(p.x - u.x), dy = Math.sign(p.y - u.y);
  const lista: Casilla[] = [];
  if (!dx && !dy) return lista;
  for (let i = 1; i <= largo; i++) {
    const ancho = i === 1 ? 0 : 1;
    for (let j = -ancho; j <= ancho; j++) {
      const q = dx && dy
        ? { x: u.x + dx * i + (j < 0 ? -dx : 0), y: u.y + dy * i + (j > 0 ? -dy : 0) }
        : { x: u.x + dx * i + (dy ? j : 0), y: u.y + dy * i + (dx ? j : 0) };
      if (dentro(c, q) && !lista.some((l) => misma(l, q))) lista.push(q);
    }
  }
  return lista;
}
