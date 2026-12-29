// Un jugador de mentira que recorre expediciones enteras. Lo usan las pruebas y travesias.ts
import { cartasDe, sigueValiendo, turnoGastado } from "../src/combate/cartas";
import { conParada, decidirEnemigo } from "../src/combate/ia";
import { actor, aplicar, empezar } from "../src/combate/motor";
import { enPie } from "../src/combate/reglas";
import type { Combate } from "../src/combate/tipos";
import { suceso } from "../src/expedicion/sucesos";
import * as P from "../src/expedicion/partida";
import { vidaMax } from "../src/expedicion/heroe";

/** Rondas que dura cada tipo de combate, para vigilar que no se hagan largos. */
export const rondas: Record<string, number[]> = {};
const PARAR = process.env.PARAR !== "no";
export function pelear(c: Combate, modo: string): void {
  empezar(c);
  let n = 0;
  while (!c.fin && n++ < 3000) {
    const u = actor(c);
    if (u.bando === "enemigos") { const a = decidirEnemigo(c, u); aplicar(c, PARAR && (modo !== "azar" || Math.random() < 0.5) ? conParada(c, a, modo === "azar" ? 0 : 2) : a); continue; }
    const cs = cartasDe(c, u);
    if (!cs.length || turnoGastado(c, u)) { aplicar(c, { t: "fin" }); continue; }
    const k = modo === "azar" ? cs[Math.floor(Math.random() * cs.length)] : cs[0];
    const b = modo === "azar" ? k.blancos[Math.floor(Math.random() * k.blancos.length)] : k.blancos[0];
    for (const a of b.pasos) {
      if (!sigueValiendo(c, a) || actor(c) !== u || (b.pasos.length > 1 && a !== b.pasos[0] && !enPie(u))) break;
      try { aplicar(c, a); } catch (x) { throw new Error(`${k.id} ${JSON.stringify(b.pasos)}: ${(x as Error).message}`); }
    }
    if (!c.fin && actor(c) === u && turnoGastado(c, u)) aplicar(c, { t: "fin" });
  }
  if (!c.fin) throw new Error("Combate sin fin");
}
/** Para medir una región concreta: REGION=bosque,luna,ciudadela */
const REGION = (process.env.REGION ?? "").split(",");
/** Resuelve subidas, cartas y objetos con lo recomendado (o al azar). */
export function gestionar(p: P.Partida, f: P.Faro, modo: string): void {
  const r = <T,>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)];
  while (p.pendientes.length) {
    const x = p.pendientes[0];
    if (x.t === "objeto") { const id = modo === "azar" ? r(x.opciones) : [...x.opciones].sort((a, b) => P.precioVenta(b) - P.precioVenta(a))[0]; P.cogerObjeto(p, f, id, P.heroeRecomendado(p, id)); continue; }
    if (x.t === "region") { P.elegirRegion(p, REGION[p.zona] || r(P.destinosRegion(p)).id); continue; }
    if (x.t === "esencia") { P.darEsencia(p, f, r(p.heroes)); continue; }
    if (x.t === "evolucion") { const e = P.evolucionesDe(x.id); P.evolucionar(p, (modo === "azar" ? r(e) : e[0]).id); continue; }
    if (x.t === "linaje") { P.elegirLinaje(p, f, modo === "azar" ? r(x.opciones) : P.linajeRecomendado(P.heroe(p, x.heroe), x.opciones)); continue; }
    const h = x.t === "subir" ? P.heroe(p, x.heroe) : p.heroes[Math.floor(Math.random() * p.heroes.length)];
    if (x.t === "subir") while (x.puntos > 0) { let a = P.atributoRecomendado(h); if (modo === "azar") do a = r(["fue", "des", "con", "int", "sab", "car"] as const); while (h.atributos[a] >= 20); P.subirAtributo(p, a); }
    const cs = P.prepararCartas(p, f, h);
    if (!cs.length) { P.pasarCarta(p); continue; }
    P.elegirCarta(p, f, h, modo === "azar" ? r(cs) : P.cartaRecomendada(h, cs));
  }
}
export function jugar(p: P.Partida, f: P.Faro, modo: string, caidas: Record<string, number> = {}): P.Partida {
  for (let n = 0; !p.fin && n < 200; n++) {
    gestionar(p, f, modo);
    const cs = P.caminos(p);
    const sana = p.heroes.reduce((t, h) => t + h.pg / vidaMax(h), 0) / 4;
    const gusto = (i: number) => ({ hoguera: sana < 0.7 ? 9 : 2, cofre: 8, santuario: 7, elite: sana > 0.8 ? 6 : 1, combate: 5, suceso: 5, tienda: p.ecos > 80 ? 7 : 3, jefe: 0 })[p.mapa[p.fila + 1][i].tipo];
    const x = P.avanzar(p, modo === "azar" ? cs[Math.floor(Math.random() * cs.length)] : [...cs].sort((a, b) => gusto(b) - gusto(a))[0]);
    if (x.tipo === "hoguera") { P.descansar(p, f); p.hecha = true; }
    else if (x.tipo === "cofre") { P.darObjeto(p, 1); p.hecha = true; }
    else if (x.tipo === "santuario") { p.pendientes.push({ t: "carta" }); p.hecha = true; }
    else if (x.tipo === "suceso") { const o = suceso(x.suceso!).opciones.filter((k) => (k.cuesta ?? 0) <= p.ecos); P.resolver(p, f, modo === "azar" ? o[Math.floor(Math.random() * o.length)] : o[0]); }
    else if (x.tipo === "tienda") { for (let i = 3; i >= 0; i--) P.comprar(p, f, i); if (sana < 0.7) P.comprar(p, f, "cura"); p.hecha = true; }
    else {
      for (const h of p.heroes) while (h.pg < vidaMax(h) * 0.5 && P.beberFrasco(h));
      const c = P.combateDe(p), k = `z${p.zona + 1} ${x.tipo}`; pelear(c, modo); (rondas[k] ??= []).push(c.ronda);
      if (c.fin === "heroes") P.ganar(p, f, c); else { caidas[k] = (caidas[k] ?? 0) + 1; P.perder(p, f); }
    }
  }
  return p;
}
