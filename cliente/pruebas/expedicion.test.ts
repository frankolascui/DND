import { describe, expect, it } from "vitest";
import { habilidad } from "../src/combate/habilidades";
import { EQUIPO } from "../src/expedicion/equipo";
import { TALENTOS, talento } from "../src/expedicion/talentos";
import { crearZona } from "../src/expedicion/travesia";
import * as P from "../src/expedicion/partida";
import { gestionar, jugar } from "./bot";

const clases = ["guerrera", "picaro", "mago", "clerigo"] as const;
const nueva = (semilla: number, f = P.faroNuevo(), dif: "facil" | "normal" = "facil", mal: string[] = [], quien: readonly (typeof clases)[number][] = clases) => P.nuevaPartida(f, semilla, [...quien], dif, 0, mal, ["A", "B", "C", "D"]);

describe("el mapa", () => {
  it("siempre se puede llegar al jefe y no hay paradas sin entrada", () => {
    for (let s = 1; s <= 300; s++) {
      const m = crearZona({ semilla: s });
      expect(m[m.length - 1].map((x) => x.tipo)).toEqual(["jefe"]);
      for (let f = 0; f < m.length - 1; f++) {
        for (const x of m[f]) { expect(x.a.length).toBeGreaterThan(0); for (const j of x.a) expect(m[f + 1][j]).toBeDefined(); }
        m[f + 1].forEach((_, j) => expect(m[f].some((x) => x.a.includes(j))).toBe(true));
      }
    }
  });
});

describe("las cartas", () => {
  it("nunca ofrecen algo repetido o que el héroe no pueda aprender", () => {
    for (let s = 1; s <= 60; s++) {
      const f = P.faroNuevo(), p = nueva(s, f);
      for (const h of p.heroes) for (let n = 0; n < 6; n++) {
        p.pendientes = [{ t: "carta", heroe: h.id }];
        const ids = P.prepararCartas(p, f, h);
        expect(new Set(ids).size).toBe(ids.length);
        for (const id of ids) {
          const pide = habilidad(id)?.pide ?? talento(id)?.pide;
          if (pide) expect(h.atributos[pide[0]], `${id} para ${h.clase}`).toBeGreaterThanOrEqual(pide[1]);
          for (const t of talento(id)?.tras ?? []) expect(h.talentos).toContain(t);
        }
        if (ids.length) P.elegirCarta(p, f, h, ids[n % ids.length]);
      }
    }
  });
  it("no hay dos cosas con el mismo id y toda fusión se puede conseguir", () => {
    for (const lista of [TALENTOS, EQUIPO]) expect(new Set(lista.map((x) => x.id)).size).toBe(lista.length);
    for (const t of TALENTOS) for (const k of t.tras ?? []) expect(talento(k), k).toBeDefined();
  });
});

describe("la expedición", () => {
  it("rehacer un héroe le devuelve todos sus puntos", () => {
    const f = P.faroNuevo(), p = nueva(5, f), h = p.heroes[0], antes = { ...h.atributos };
    h.nivel = 6; p.pendientes = [{ t: "subir", heroe: h.id, puntos: 2 }]; gestionar(p, f, "consejo");
    p.ecos = 100;
    expect(P.olvidar(p, h)).toBe(true);
    expect(h.atributos).toEqual(antes); expect(h.talentos.length + h.habilidades.length).toBe(0); expect(p.pendientes.length).toBeGreaterThan(0);
  });
  it("al caer se pierden los ecos y a la segunda se acaba", () => {
    const f = P.faroNuevo(), p = nueva(9, f); p.pendientes = []; P.avanzar(p, P.caminos(p)[0]); p.ecos = 70;
    expect(P.perder(p, f)).toBe("refugio"); expect(p.ecos).toBe(0); expect(p.perdidos?.ecos).toBe(70);
    P.avanzar(p, P.caminos(p)[0]); expect(P.perder(p, f)).toBe("fin"); expect(p.fin).toBeTruthy();
  });
  // Partidas enteras con decisiones al azar: ninguna regla puede fallar ni dejar la partida colgada.
  it.each([1, 2, 3, 4, 5, 6])("se juega entera sin errores (%i)", async (s) => {
    const f = P.faroNuevo(), raro = ([["mago", "mago", "mago", "mago"], ["guerrera", "guerrera", "picaro", "picaro"], clases] as const)[s % 3];
    const p = jugar(nueva(s * 77, f, s % 2 ? "facil" : "normal", s > 3 ? ["marea", "enjambre", "sed"] : [], raro), f, s % 2 ? "consejo" : "azar");
    expect(p.fin).toBeTruthy(); expect(f.perlas).toBeGreaterThanOrEqual(0);
  }, 30000);
  it("guardar y cargar no cambia nada", () => {
    const f = P.faroNuevo(), p = nueva(31, f); gestionar(p, f, "consejo"); P.avanzar(p, P.caminos(p)[0]);
    const q = JSON.parse(JSON.stringify(p)) as P.Partida;
    expect(q).toEqual(p); expect(JSON.stringify(P.combateDe(q))).toBe(JSON.stringify(P.combateDe(p)));
  });
});
