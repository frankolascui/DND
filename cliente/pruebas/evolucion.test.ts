// Tests de lo que hace distinto a este juego: parar, absorber, partirse, evolucionar, linajes y regiones.
import { describe, expect, it } from "vitest";
import { crearUnidad } from "../src/combate/encuentros";
import { ESENCIAS } from "../src/combate/esencias";
import { cartasDe } from "../src/combate/cartas";
import { aplicar, empezar } from "../src/combate/motor";
import type { Combate, Evento, Unidad } from "../src/combate/tipos";
import { abrirPartida } from "../src/expedicion/guardado";
import { LINAJES } from "../src/expedicion/linajes";
import * as P from "../src/expedicion/partida";
import { REGIONES } from "../src/expedicion/travesia";

const nueva = (semilla: number, donde: string | number = "bosque", f = P.faroNuevo()) => { const p = P.nuevaPartida(f, semilla, ["guerrera", "picaro", "mago", "clerigo"], "facil", donde); p.pendientes = []; return p; };
/** Un combate de la expedición con la guerrera pegada a un solo enemigo, y el turno de quien se pida. */
function duelo(semilla: number, clase: Unidad["clase"], turno: "heroe" | "enemigo"): { c: Combate; h: Unidad; e: Unidad } {
  const p = nueva(semilla); P.avanzar(p, P.caminos(p)[0]);
  const c = P.combateDe(p), h = c.unidades[0], e = crearUnidad(clase, "malo", h.x + 1, h.y);
  c.unidades = [...c.unidades.filter((u) => u.bando === "heroes"), e]; empezar(c);
  const u = turno === "heroe" ? h : e; c.indice = c.orden.indexOf(u.id); u.turno.acciones = 1;
  return { c, h, e };
}

describe("parar un golpe", () => {
  it("si sale, no hace daño; si falla, duele más; y solo una vez por ronda", () => {
    let paradas = 0, falladas = 0;
    for (let s = 1; s <= 120; s++) {
      const { c, h, e } = duelo(s, "ronin", "enemigo"), antes = h.pg, ev = aplicar(c, { t: "poder", poder: "golpe", objetivo: h.id, parar: 2 });
      const i = ev.findIndex((x) => x.t === "tirada" && x.nombre === "Parada"), p = ev.find((x): x is Extract<Evento, { t: "parada" }> => x.t === "parada");
      if (!p) { expect(ev.some((x) => x.t === "dano" && x.id === h.id)).toBe(false); continue; }
      // La escena enseña el golpe en alto entre estas dos tiradas: tienen que ir seguidas.
      expect(ev[i - 1]).toMatchObject({ t: "tirada", que: "ataque", exito: true });
      if (p.exito) { paradas++; expect(h.pg).toBe(antes); } else { falladas++; expect(h.pg + h.pgTemp).toBeLessThan(antes); }
      e.turno.acciones = 1; c.indice = c.orden.indexOf(e.id);
      if (h.pg > 0 && !c.fin) expect(aplicar(c, { t: "poder", poder: "golpe", objetivo: h.id, parar: 5 }).some((x) => x.t === "parada")).toBe(false);
    }
    expect(paradas).toBeGreaterThan(20); expect(falladas).toBeGreaterThan(5);
  });
});

describe("absorber", () => {
  it("cada criatura tiene su esencia y no hay ids repetidos", () => {
    for (const r of REGIONES) for (const b of [...r.bichos, r.jefe]) expect(ESENCIAS.some((x) => x.id === `e-${b}`), b).toBe(true);
    expect(new Set(ESENCIAS.map((x) => x.id)).size).toBe(ESENCIAS.length);
  });
  it("solo se ofrece con el enemigo débil, y al salir el héroe aprende su poder para siempre", () => {
    let aprende = 0;
    for (let s = 1; s <= 40; s++) {
      const { c, h, e } = duelo(s, "huargo", "heroe");
      expect(cartasDe(c, h).some((k) => k.id === "absorber")).toBe(false);
      e.pg = 2; h.turno.acciones = 1;
      expect(cartasDe(c, h).some((k) => k.id === "absorber")).toBe(true);
      const ev = aplicar(c, { t: "poder", poder: "absorber", objetivo: e.id });
      if (!ev.some((x) => x.t === "absorbe")) continue;
      aprende++; expect(e.pg).toBe(0); expect(h.aprendidos).toContain("e-huargo");
    }
    expect(aprende).toBeGreaterThan(10);
  });
});

describe("evolucionar", () => {
  it("una habilidad muy usada pide evolución, y elegir la sube de rango", () => {
    const f = P.faroNuevo(), p = nueva(3), h = p.heroes[2]; h.habilidades = ["bolaFuego"]; h.usado = { bolaFuego: 3 };
    p.pendientes = [{ t: "evolucion", heroe: h.id, id: "bolaFuego" }]; P.evolucionar(p, "usos");
    expect(h.rangos.bolaFuego).toEqual({ n: 1, fuerza: 0, usos: 1, hambre: 0 }); expect(p.pendientes).toEqual([]); void f;
  });
  it("a nivel 5 eliges linaje, y a nivel 8 el tuyo ofrece su forma final", () => {
    const f = P.faroNuevo(), p = nueva(4), h = p.heroes[0];
    h.habilidades = ["e-huargo"]; const o = P.opcionesLinaje(p, h);
    expect(o).toContain("lupino"); expect(new Set(o).size).toBe(3);
    p.pendientes = [{ t: "linaje", heroe: h.id, opciones: o }]; P.elegirLinaje(p, f, "lupino");
    expect(P.opcionesLinaje(p, h)[0]).toBe("lupino2"); expect(f.vistos).toContain("lupino");
    for (const x of LINAJES.filter((l) => !l.de)) expect(LINAJES.filter((l) => l.de === x.id).length, x.id).toBe(1);
  });
});

describe("las regiones", () => {
  it("hay dos por tramo y se puede empezar en cualquiera", () => {
    for (const t of [0, 1, 2]) expect(REGIONES.filter((r) => r.tramo === t).length).toBe(2);
    for (const r of REGIONES) { const p = nueva(8, r.id); expect(P.regionDe(p).id).toBe(r.id); P.avanzar(p, P.caminos(p)[0]); expect(P.combateDe(p).unidades.length).toBeGreaterThan(4); }
  });
  it("al vencer a un jefe eliges la siguiente, y no se puede saltar de tramo", () => {
    const p = nueva(6); p.zona = 1; p.pendientes = [{ t: "region" }];
    expect(() => P.elegirRegion(p, "ciudadela")).toThrow(); P.elegirRegion(p, "luna");
    expect(p.region).toBe("luna"); expect(P.caminos(p).length).toBeGreaterThan(0);
  });
  it("una partida guardada antes de las regiones se puede seguir jugando", () => {
    const p = nueva(7, "fragua") as unknown as Record<string, unknown> & { heroes: Record<string, unknown>[] };
    p.v = 1; delete p.region; for (const h of p.heroes) { delete h.linajes; delete h.usado; delete h.rangos; }
    const q = abrirPartida(JSON.stringify(p))!;
    expect(q.region).toBe("fragua"); P.avanzar(q, P.caminos(q)[0]); expect(() => P.combateDe(q)).not.toThrow();
  });
});
