// Tests de las CARTAS: lo que el juego te ofrece tiene que poder hacerse siempre.
import { describe, expect, it } from "vitest";
import { cartasDe, turnoGastado } from "../src/combate/cartas";
import { crearCombate, ENCUENTROS, type Dificultad } from "../src/combate/encuentros";
import { decidirEnemigo } from "../src/combate/ia";
import { actor, aplicar, empezar } from "../src/combate/motor";
import { enPie } from "../src/combate/reglas";

/** Juega un combate entero tocando siempre la primera carta (la de la estrella). */
function jugar(encuentro: string, semilla: number, dif: Dificultad) {
  const c = crearCombate(encuentro, semilla, dif);
  empezar(c);
  for (let n = 0; !c.fin && n < 2000; n++) {
    const u = actor(c);
    if (u.bando === "enemigos") { aplicar(c, decidirEnemigo(c, u)); continue; }
    const cartas = cartasDe(c, u);
    expect(cartas.length).toBeLessThanOrEqual(u.aprendidos.length ? 6 : 4); // con algo absorbido caben dos más
    if (!cartas.length || turnoGastado(c, u)) { aplicar(c, { t: "fin" }); continue; }
    const pasos = cartas[0].blancos[0].pasos;
    // «aplicar» lanza un error si la acción es ilegal, y entonces el test falla.
    for (const [i, a] of pasos.entries()) { if (c.fin || actor(c) !== u || (i > 0 && !enPie(u))) break; aplicar(c, a); }
  }
  return c;
}

describe.each(ENCUENTROS.map((e) => e.id))("cartas en «%s»", (id) => {
  it("seguir el consejo gana casi siempre en fácil", () => {
    let ganadas = 0;
    for (let s = 1; s <= 15; s++) if (jugar(id, s * 101, "facil").fin === "heroes") ganadas++;
    expect(ganadas).toBeGreaterThanOrEqual(14);
  }, 60000);
});

describe("dificultad", () => {
  it("en fácil los enemigos tienen menos vida que en normal", () => {
    const vida = (d: Dificultad) => crearCombate("coloso", 1, d).unidades.filter((u) => u.bando === "enemigos").reduce((t, u) => t + u.pgMax, 0);
    expect(vida("facil")).toBeLessThan(vida("normal"));
  });
});
