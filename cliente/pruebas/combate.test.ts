// ============================================================
// TESTS DEL COMBATE
// Un test es un programa que comprueba otro programa.
// Se lanzan con:  npm test
// ============================================================
import { describe, expect, it } from "vitest";
import { crearCombate, ENCUENTROS } from "../src/combate/encuentros";
import { decidirEnemigo, decidirHeroe } from "../src/combate/ia";
import { cobertura, destinos, separacion } from "../src/combate/mapa";
import { actor, aplicar, empezar } from "../src/combate/motor";
import { impedimento, objetivos, poder } from "../src/combate/poderes";
import { atacar, balance, curar, danar, IMPETU_MAX, probabilidad, tiene } from "../src/combate/reglas";
import type { Combate, Evento, Unidad } from "../src/combate/tipos";

const u = (c: Combate, id: string): Unidad => c.unidades.find((x) => x.id === id)!;
const pon = (c: Combate, id: string, x: number, y: number) => { u(c, id).x = x; u(c, id).y = y; };

/** Empieza un combate y le da el turno a quien digamos. */
function turnoDe(id: string, encuentro = "escaramuza"): Combate {
  const c = crearCombate(encuentro, 1);
  empezar(c);
  c.indice = c.orden.indexOf(id);
  const x = u(c, id);
  for (const q of c.unidades) q.pg = q.pgMax;
  c.ultimaAccion = []; c.impetu = 0; c.anuncio = undefined;
  x.turno = { movimiento: x.mov, acciones: 1, adicional: true, espacioUsado: false, furtivoUsado: false, haAtacado: false, seHaMovido: false };
  return c;
}

/** Los bots juegan un combate entero. */
function jugar(encuentro: string, semilla: number): { c: Combate; eventos: Evento[]; pasos: number } {
  const c = crearCombate(encuentro, semilla), eventos = empezar(c);
  let pasos = 0;
  while (!c.fin && pasos < 3000) {
    const x = actor(c);
    eventos.push(...aplicar(c, x.bando === "heroes" ? decidirHeroe(c, x) : decidirEnemigo(c, x)));
    pasos++;
  }
  return { c, eventos, pasos };
}

describe("partidas completas", () => {
  for (const e of ENCUENTROS) {
    it(`100 combates de «${e.nombre}» terminan sin errores`, () => {
      for (let s = 1; s <= 100; s++) {
        const { c } = jugar(e.id, s * 7919);
        expect(c.fin, `semilla ${s * 7919}`).toBeDefined();
        for (const x of c.unidades) { expect(x.pg).toBeGreaterThanOrEqual(0); expect(x.pg).toBeLessThanOrEqual(x.pgMax); }
        expect(c.impetu).toBeGreaterThanOrEqual(0);
        expect(c.impetu).toBeLessThanOrEqual(IMPETU_MAX);
      }
    }, 60_000);
  }
  it("la misma semilla da exactamente el mismo combate", () => {
    expect(jugar("coloso", 42).eventos).toEqual(jugar("coloso", 42).eventos);
    expect(jugar("coloso", 42).eventos).not.toEqual(jugar("coloso", 43).eventos);
  });
});

describe("acciones que no valen", () => {
  it("lanzan un error y no cambian nada", () => {
    const c = turnoDe("guerrera"), antes = structuredClone(c);
    expect(() => aplicar(c, { t: "mover", a: { x: 19, y: 7 } })).toThrow();
    expect(() => aplicar(c, { t: "poder", poder: "espada", objetivo: "e1" })).toThrow();       // está lejos
    expect(() => aplicar(c, { t: "poder", poder: "descarga", objetivo: "e1" })).toThrow();     // es del Mago
    expect(() => aplicar(c, { t: "conjunto", aliado: "mago", objetivo: "e1" })).toThrow();     // sin Ímpetu
    expect(() => aplicar(c, { t: "ahora", aliado: "mago", objetivo: "e1" })).toThrow();
    expect(c).toEqual(antes);
  });
  it("no se puede atacar dos veces con una sola acción", () => {
    const c = turnoDe("guerrera");
    pon(c, "e1", 5, 3);
    aplicar(c, { t: "poder", poder: "espada", objetivo: "e1" });
    expect(impedimento(c, u(c, "guerrera"), poder("espada"))).toBe("Ya has gastado tu acción");
  });
  it("solo un espacio de hechizo por turno", () => {
    const c = turnoDe("mago");
    aplicar(c, { t: "poder", poder: "proyectil", objetivo: "e1" });
    expect(u(c, "mago").espacios).toEqual([3, 2]);
    expect(impedimento(c, u(c, "mago"), poder("pasoBrumoso"))).toBe("Solo un espacio de hechizo por turno");
  });
});

describe("reglas", () => {
  it("la distancia en diagonal cuenta como 1, también con el jefe de 3x3", () => {
    const c = crearCombate("coloso", 1);
    pon(c, "guerrera", 12, 2);                      // el Coloso ocupa de (13,3) a (15,5)
    expect(separacion(u(c, "guerrera"), u(c, "e1"))).toBe(1);
  });
  it("una columna en medio tapa del todo", () => {
    const c = crearCombate("escaramuza", 1);
    pon(c, "mago", 5, 1); pon(c, "e1", 9, 1);       // columna en (7,1)
    expect(cobertura(c, u(c, "mago"), u(c, "e1"))).toBe("total");
    expect(objetivos(c, u(c, "mago"), poder("descarga")).ids).not.toContain("e1");
  });
  it("la probabilidad que se enseña coincide con lo que sale en los dados", () => {
    const c = crearCombate("escaramuza", 5);
    pon(c, "guerrera", 11, 2);
    const g = u(c, "guerrera"), e = u(c, "e1"), p = probabilidad(c, g, e, g.ataques[0]);
    let aciertos = 0;
    const n = 4000;
    for (let i = 0; i < n; i++) { e.pg = e.pgMax; e.estados = []; if (atacar(c, [], g, e, g.ataques[0]).acierto) aciertos++; }
    expect(aciertos / n).toBeCloseTo(p, 1);
  });
  it("disparar con un enemigo pegado da desventaja", () => {
    const c = crearCombate("escaramuza", 1);
    pon(c, "mago", 11, 3);
    const m = u(c, "mago");
    expect(balance(c, m, u(c, "e6"), poder("descarga").ataque!(m)).contra).toContain("enemigo pegado");
  });
  it("resistir divide el daño y ser débil lo dobla", () => {
    const c = crearCombate("coloso", 1), j = u(c, "e1");
    danar(c, [], j, 20, "fuego");
    expect(j.pg).toBe(j.pgMax - 10);
    danar(c, [], j, 10, "frío");
    expect(j.pg).toBe(j.pgMax - 30);
  });
  it("curar no pasa del máximo", () => {
    const c = crearCombate("escaramuza", 1), g = u(c, "guerrera");
    g.pg = 27; curar(c, [], g, 50);
    expect(g.pg).toBe(g.pgMax);
  });
  it("salir del alcance de un enemigo provoca un ataque de oportunidad, salvo si te destrabas", () => {
    const golpes = (destrabarse: boolean) => {
      const c = turnoDe("guerrera");
      pon(c, "e1", 5, 3);
      if (destrabarse) aplicar(c, { t: "poder", poder: "destrabarse" });
      return aplicar(c, { t: "mover", a: { x: 1, y: 3 } }).filter((e) => e.t === "gesto" && e.id === "e1").length;
    };
    expect(golpes(false)).toBe(1);
    expect(golpes(true)).toBe(0);
  });
  it("frenado quita movimiento de verdad", () => {
    const c = turnoDe("guerrera");
    const libre = destinos(c, u(c, "guerrera")).length;
    u(c, "guerrera").turno.movimiento -= 2;
    expect(destinos(c, u(c, "guerrera")).length).toBeLessThan(libre);
  });
});

describe("combate épico", () => {
  it("el golpe conjunto gasta todo el Ímpetu y se puede repetir al llenarlo otra vez", () => {
    const c = turnoDe("guerrera", "coloso");
    c.impetu = 6;
    pon(c, "guerrera", 12, 4); pon(c, "mago", 9, 4);
    const ev = aplicar(c, { t: "conjunto", aliado: "mago", objetivo: "e1" });
    expect(ev.some((e) => e.t === "conjunto" && e.nombre === "Acero ardiente")).toBe(true);
    expect(c.conjuntos).toBe(1);
    expect(() => aplicar(c, { t: "conjunto", aliado: "picaro", objetivo: "e1" })).toThrow();
    expect(u(c, "mago").pierdeAccion).toBe(true);
    c.impetu = 6; u(c, "guerrera").turno.acciones = 1;
    pon(c, "picaro", 9, 5);
    aplicar(c, { t: "conjunto", aliado: "picaro", objetivo: "e1" });
    expect(c.conjuntos).toBe(2);
  });
  it("a mitad de vida el jefe cambia de fase y aparecen brasas", () => {
    const c = crearCombate("coloso", 3), ev: Evento[] = [];
    danar(c, ev, u(c, "e1"), u(c, "e1").pgMax / 2 + 5, "cortante");
    expect(u(c, "e1").fase).toBe(2);
    expect(c.lava.length).toBeGreaterThan(0);
    expect(ev.some((e) => e.t === "fase")).toBe(true);
  });
  it("tras la última acción el héroe queda inconsciente aunque se beba una poción", () => {
    const c = turnoDe("guerrera");
    const g = u(c, "guerrera");
    danar(c, [], g, g.pg, "cortante");
    expect(actor(c).id).toBe("guerrera");
    aplicar(c, { t: "poder", poder: "pocion", objetivo: "guerrera" });
    expect(g.pg).toBe(0);
  });
});

describe("guardia e inspiración", () => {
  it("cada ataque gasta guardia aunque falle, y al romperse el siguiente acierto es crítico", () => {
    const c = turnoDe("guerrera"), e = u(c, "e1"), g = u(c, "guerrera"), ev: Evento[] = [];
    e.pg = e.pgMax = 500; e.ca = 99;               // imposible de acertar salvo con un 20
    while (!tiene(e, "roto")) atacar(c, ev, g, e, g.ataques[0]);
    expect(ev.some((x) => x.t === "guardia" && x.rota)).toBe(true);
    e.ca = -99;                                    // ahora casi imposible de fallar
    let r = atacar(c, ev, g, e, g.ataques[0]);
    while (!r.acierto) r = atacar(c, ev, g, e, g.ataques[0]);
    expect(r.critico).toBe(true);
    expect(tiene(e, "roto")).toBe(false);
    expect(e.guardia).toBe(e.guardiaMax);
  });
  it("repetir gasta una inspiración y la primera tirada es la misma que sin repetir", () => {
    const c = turnoDe("guerrera"), e = u(c, "e1"), g = u(c, "guerrera");
    pon(c, "e1", g.x + 1, g.y); e.ca = 40;
    const copia = structuredClone(c), acc = { t: "poder", poder: "espada", objetivo: "e1" } as const;
    const primera = (l: Evento[]) => l.find((x) => x.t === "tirada");
    const sin = aplicar(copia, acc), con = aplicar(c, { ...acc, inspirado: true });
    expect(primera(con)).toEqual(primera(sin));
    if (primera(sin)?.t === "tirada" && !(primera(sin) as { exito: boolean }).exito) {
      expect(c.inspiracion).toBe(2);
      expect(con.filter((x) => x.t === "tirada" && x.que === "ataque").length).toBeGreaterThanOrEqual(2);
    }
    expect(copia.inspiracion).toBe(3);
  });
});
