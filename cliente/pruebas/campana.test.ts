// ============================================================
// TESTS DE LA CAMPAÑA: que el mundo aguante lo que le echen
// ============================================================
import { describe, expect, it } from "vitest";
import { BICHOS, anota, aplica, busca, creaLugar, entra, hacer, lugar, prob, usaItem, verbos, vivas, type Ref, type Resultado } from "../src/campana/mundo";
import { combateDeCampana, trasCombate } from "../src/campana/combates";
import { CLASES, RAZAS } from "../src/campana/datos";
import { improvisa, improvisaLugar } from "../src/campana/improvisa";
import { Maestro, narracionParcial } from "../src/campana/maestro";
import { prepara } from "../src/campana/guardado";
import { leeJson, lugarNuevo, respuesta } from "../src/campana/validar";
import { FH, FW } from "../src/dibujo/escenarios";
import { vidaMax } from "../src/expedicion/heroe";
import { cartaMejora } from "../src/expedicion/partida";
import { azar } from "../src/dibujo/motor";
import { pelear } from "./bot";
import { mundoDePrueba } from "./mundo";

/** Lo que tiene que ser verdad siempre, pase lo que pase. */
function sano(m: ReturnType<typeof mundoDePrueba>): void {
  const l = lugar(m), H = m.ficha.heroe; expect(l).toBeTruthy(); expect(H.pg).toBeGreaterThanOrEqual(1); expect(H.pg).toBeLessThanOrEqual(vidaMax(H)); expect(m.oro).toBeGreaterThanOrEqual(0); expect(m.grupo.length).toBeLessThanOrEqual(3);
  for (const c of l.cosas) { expect(c.x).toBeGreaterThan(0); expect(c.x).toBeLessThan(FW); expect(c.y).toBeLessThanOrEqual(FH); } for (const p of l.gente) { expect(p.actitud).toBeGreaterThanOrEqual(-3); expect(p.actitud).toBeLessThanOrEqual(3); }
  const ids = [...l.cosas, ...l.gente, ...m.bolsa].map((x) => x.id); expect(new Set(ids).size).toBe(ids.length); expect(l.salidas.length).toBeGreaterThan(0);
}
describe("campaña", () => {
  it.each([1, 2, 3, 4, 5, 6])("aguanta 250 acciones al azar (partida %i)", (s) => {
    const g = azar(s * 991), al = <T,>(x: readonly T[]): T => x[Math.floor(g() * x.length)], m = mundoDePrueba(s * 77, CLASES[s % 12].id, RAZAS[s * 2 % 13].id); let peleas = 0;
    const sigue = (r: Resultado): void => {
      anota(m, r.entradas); for (const e of r.entradas) { expect(e.t).toBeTruthy(); expect(e.t).not.toMatch(/undefined|NaN|\[object/); } for (const a of r.avisos) expect(a.t).not.toMatch(/undefined|NaN/);
      if (r.combate) { peleas++; const c = combateDeCampana(m, r.combate.enemigos); expect(c.unidades.some((u) => u.bando === "enemigos")).toBe(true); pelear(c, "consejo"); sigue(trasCombate(m, c)); return; }
      const nuevo = r.ir ? lugar(m).salidas.find((x) => x.id === r.ir)! : undefined, a = nuevo?.a ?? (r.destino && !r.destino.startsWith("nuevo:") ? r.destino : undefined);
      if (a) entra(m, a); else if (nuevo || r.destino) { const l = creaLugar(m, lugarNuevo(improvisaLugar(m, nuevo?.nombre ?? r.destino!.slice(6))), m.aqui); if (nuevo) nuevo.a = l.id; entra(m, l.id); }
      if (r.maestro) habla(r.maestro);
    }, habla = (t: string): void => { const x = respuesta(improvisa(m, t)); expect(x.opciones.length).toBeGreaterThan(0); sigue(aplica(m, x)); const y = g() < 0.5 ? x.exito : x.fallo; if (x.tirada && y) sigue(aplica(m, y)); };
    for (let i = 0; i < 250; i++) {
      const l = lugar(m), refs: Ref[] = [...l.cosas.map((c) => ({ cosa: c.id })), ...vivas(l).map((p) => ({ persona: p.id })), ...l.salidas.map((x) => ({ salida: x.id }))], k = g();
      if (k < 0.1) habla(al(["Canto una canción", "Pregunto por la campana", "Ataco a todos", "Prendo fuego a la mesa", "Voy a la montaña", "¿Quién manda aquí?", "Duermo", "😀"]));
      else if (k < 0.16 && m.bolsa.length) sigue(usaItem(m, al(m.bolsa)));
      else { const r = al(refs), vs = verbos(m, r); expect(vs.length).toBeGreaterThan(0); const v = al(vs); if (v.per) { const p = prob(m, v); expect(p).toBeGreaterThan(0); expect(p).toBeLessThan(1); } sigue(hacer(m, r, v, g() < 0.6)); }
      m.pendientes = []; sano(m);
    }
    expect(Object.keys(m.lugares).length).toBeGreaterThan(2); const copia = JSON.parse(JSON.stringify(m)); prepara(copia); expect(copia).toEqual(JSON.parse(JSON.stringify(m))); expect(peleas).toBeGreaterThanOrEqual(0);
  });
  it("el fuego se propaga y acaba en ceniza", () => {
    const m = mundoDePrueba(5), l = lugar(m); l.cosas = l.cosas.slice(0, 0); const c = (id: string, x: number) => ({ id, tipo: "mesa" as const, nombre: id, mat: "madera" as const, desc: "", x, y: 220, est: {}, dentro: [], oro: 0 }); l.cosas.push(c("a", 200), c("b", 240)); l.gente = [];
    const q = verbos(m, { cosa: "a" }).find((v) => v.id === "quemar")!; expect(q).toBeTruthy(); hacer(m, { cosa: "a" }, q); expect(l.cosas[0].est.ardiendo).toBeGreaterThan(0);
    for (let i = 0; i < 12; i++) hacer(m, { cosa: "b" }, { id: "mirar", nombre: "", icono: "" }); expect(l.cosas.every((x) => x.est.quemado)).toBe(true);
  });
  it("la respuesta de la IA se limpia aunque venga rota o con trampas", () => {
    const x = respuesta(leeJson('Claro: ```json {"n":"Hola","ef":[{"t":"oro","n":99999},{"t":"vida","n":-900},{"t":"dar","nombre":"Espada dios","tipo":"arma","bono":{"dano":500}},{"t":"nuke"},{"t":"combate","enemigos":[{"tipo":"dragon","n":50}]}],"tirada":{"per":"volar","cd":90},"op":["a","b","c","d","e"],} ```'));
    expect(x.n).toBe("Hola"); const m = mundoDePrueba(3), oro = m.oro; aplica(m, x); expect(m.oro - oro).toBeLessThanOrEqual(60); expect(m.ficha.heroe.pg).toBeGreaterThanOrEqual(1);
    const i = m.bolsa.find((b) => b.nombre === "Espada dios"); expect(Object.values(i?.rasgos ?? {}).every((v) => (v as number) <= 10)).toBe(true); expect(x.opciones.length).toBeLessThanOrEqual(3); expect(() => leeJson("no hay json")).toThrow();
  });
  it("va enseñando la narración mientras llega", () => { expect(narracionParcial('{"n":"La puerta \\"cru')).toBe('La puerta "cru'); expect(narracionParcial("{")).toBe(""); });
  it("si la IA falla, sigue el improvisador", async () => {
    const M = new Maestro(), m = mundoDePrueba(9); M.cerebro = { nombre: "x", pide: async () => { throw { code: "rate_limited" }; } }; const r = await M.turno(m, "Miro el techo"); expect(r.n || r.habla.length).toBeTruthy(); expect(M.aviso).toContain("improvisador"); expect(M.conIA).toBe(true);
    M.cerebro = { nombre: "x", pide: async () => { throw { code: "not_granted" }; } }; await M.turno(m, "Miro el suelo"); expect(M.conIA).toBe(false);
  });
  it("todo lo que se inventa para pelear existe", () => { for (const k of CLASES) for (const p of k.poderes) expect(cartaMejora(p).nombre).toBeTruthy(); expect(busca([{ id: "1", nombre: "Doña Percebe" }], "percebe")?.id).toBe("1"); expect(Object.keys(BICHOS).length).toBe(24); });
});
