// ============================================================
// AZAR CON SEMILLA
// Math.random() no se puede repetir. Aquí usamos una fórmula que,
// a partir de un número inicial (la SEMILLA), da siempre la misma
// serie de números "al azar". Misma semilla = mismo combate.
// Sirve para probar el juego y para reproducir un fallo exacto.
// ============================================================

/** Guarda por dónde va la serie. Es un objeto para poder modificarlo. */
export interface Azar { semilla: number }

/** Número entre 0 (incluido) y 1 (sin incluir). Algoritmo "mulberry32". */
export function siguiente(a: Azar): number {
  a.semilla = (a.semilla + 0x6d2b79f5) | 0;
  let t = a.semilla;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** Un dado de `caras` caras: de 1 a `caras`. */
export function dado(a: Azar, caras: number): number {
  return Math.floor(siguiente(a) * caras) + 1;
}

/** Suma de varios dados iguales: dados(a, 2, 6) es 2d6. */
export function dados(a: Azar, cuantos: number, caras: number): number {
  let total = 0;
  for (let i = 0; i < cuantos; i++) total += dado(a, caras);
  return total;
}
