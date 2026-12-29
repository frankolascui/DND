// ============================================================
// COMBATES DE LA CAMPAÑA
// Convierte «os atacan dos trasgos» en un combate táctico con los
// números ajustados a cuántos sois y a vuestro nivel.
// ============================================================
import { crearUnidad, montarCombate, SALIDA } from "../combate/encuentros";
import { objetoEn, unidadEn } from "../combate/mapa";
import { CRECE } from "../expedicion/partida";
import { rasgosDe, unidadDe, vidaMax, type Heroe } from "../expedicion/heroe";
import type { Combate, Unidad } from "../combate/tipos";
import { SUELO } from "../dibujo/escenarios";
import { nivelDe } from "./ficha";
import { apunta, d, ganarPx, lugar, type Resultado } from "./mundo";
import type { Mundo } from "./tipos";

export const equipoDe = (m: Mundo): Heroe[] => [m.ficha.heroe, ...m.grupo.map((g) => g.heroe)];
/** Vida y daño de los enemigos según cuántos héroes hay. Ajustado con pruebas/campana.ts. */
export const RETO_GRUPO: Record<number, { vida: number; dano: number }> = { 1: { vida: 0.8, dano: 0.75 }, 2: { vida: 1.05, dano: 1.05 }, 3: { vida: 1.2, dano: 1.3 }, 4: { vida: 1.35, dano: 1.5 } };
export function combateDeCampana(m: Mundo, enemigos: NonNullable<Resultado["combate"]>["enemigos"]): Combate {
  const l = lugar(m), hs = equipoDe(m), n0 = m.ficha.heroe.nivel - 3 + Math.max(0, l.peligro - 2), k0 = Math.max(0.95, 1.25 - n0 * 0.05), b0 = RETO_GRUPO[hs.length], reto = { vida: b0.vida * k0, dano: b0.dano * k0 };
  const objetos = l.cosas.filter((c) => !c.est.roto && c.y > SUELO + 30 && (["columna", "estatua"].includes(c.tipo) || ["hoguera", "caldero"].includes(c.tipo))).slice(0, 5).map((c, i) => ({ id: `o${i}`, tipo: (["hoguera", "caldero"].includes(c.tipo) ? "brasero" : "columna") as "brasero", x: Math.max(6, Math.min(18, Math.round(c.x / 32))), y: Math.max(0, Math.min(7, Math.round((c.y - SUELO) / 24) - 1)) }));
  const c = montarCombate(d(m, 1e9), hs.map((h, i) => { const s = SALIDA[hs.length < 3 ? i * 2 : i]; return unidadDe(h, s.x, s.y); }), objetos, reto.dano, 2 + hs.reduce((s, h) => s + (rasgosDe(h).fortuna ?? 0), 0) + m.inspiracion);
  const tope = hs.length + 2; let puestos = 0;
  for (const e of enemigos) for (let i = 0; i < e.n && puestos < tope; i++, puestos++) {
    const u = crearUnidad(e.clase, e.persona ? `n-${e.persona}` : `e${c.unidades.length}`, 0, 0), jefe = u.tam > 1, p = l.gente.find((x) => x.id === e.persona);
    if (e.nombre) u.nombre = e.n > 1 ? `${e.nombre} ${i + 1}` : e.nombre; if (p && "p" in p.cuerpo) u.hoja = `campana-${p.id}`;
    u.pg = u.pgMax = Math.max(4, Math.round(u.pgMax * reto.vida * (jefe ? 0.75 * [0, 0.45, 0.7, 0.85, 1][hs.length] : 1) * (1 + n0 * (jefe ? CRECE.vidaJefe : CRECE.vida)))); u.nivel = 3 + n0; u.ca += Math.floor(n0 / 3);
    u.ataques = u.ataques.map((a) => ({ ...a, bono: a.bono + Math.floor(n0 / 2), dano: [a.dano[0], a.dano[1], a.dano[2] + Math.round(n0 * CRECE.dano)] }));
    if (jefe) { u.x = 13; u.y = 3; c.objetos = c.objetos.filter((o) => o.x < 12 || o.x > 16); } else for (let k = 0; k < 200; k++) { u.x = (u.ataques[0].distancia ? 14 : 10) + d(m, 4); u.y = d(m, c.alto) - 1; if (!unidadEn(c, u) && !objetoEn(c, u)) break; }
    c.unidades.push(u);
  }
  return c;
}
/** Apunta en el mundo cómo ha acabado la pelea. */
export function trasCombate(m: Mundo, c: Combate): Resultado {
  const r: Resultado = { entradas: [], avisos: [] }, gano = c.fin === "heroes", l = lugar(m), malos = c.unidades.filter((u: Unidad) => u.bando === "enemigos");
  m.minutos += 15; m.combates++; m.inspiracion = 0;
  for (const h of equipoDe(m)) { const u = c.unidades.find((k) => k.id === h.id)!; h.frascos = u.usos.pociones ?? 0; for (const id of u.aprendidos) if (!h.habilidades.includes(id)) h.habilidades.push(id); for (const [id, n] of Object.entries(u.usado)) h.usado[id] = (h.usado[id] ?? 0) + n; h.pg = Math.max(gano ? u.pg : 0, Math.round(vidaMax(h) * (gano ? 0.25 : 0.35))); }
  const nombres = [...new Set(malos.map((u) => u.nombre))].join(", ");
  if (gano) {
    for (const u of malos) { const p = l.gente.find((x) => `n-${x.id}` === u.id); if (p) p.muerto = true; }
    const oro = 4 + d(m, 8) * malos.length; m.oro += oro; r.avisos.push({ t: `+${oro} de oro`, c: "oro" }); ganarPx(m, r, 25 + malos.reduce((s, u) => s + (u.tam > 1 ? 90 : 14), 0) + nivelDe(m.ficha.heroe) * 5);
    l.peligro = Math.max(0, l.peligro - 1); r.entradas.push({ q: "info", t: `Victoria contra ${nombres}.` }); apunta(m, `Gana el combate contra ${nombres}`); m.hechos.push(`Venció a ${nombres} en ${l.nombre}`);
  } else {
    const pierde = Math.round(m.oro * 0.4); m.oro -= pierde; m.minutos += 420; r.entradas.push({ q: "info", t: `Caes ante ${nombres}. Horas después abres los ojos.` }); if (pierde) r.avisos.push({ t: `-${pierde} de oro`, c: "mal" }); m.hechos.push(`Cayó ante ${nombres} en ${l.nombre} y sobrevivió`);
    r.maestro = `Ha perdido el combate contra ${nombres} y despierta horas después, malherido y sin parte de su oro. Cuenta por qué sigue vivo y qué ha cambiado: que tenga un precio y abra una historia nueva.`;
  }
  return r;
}
