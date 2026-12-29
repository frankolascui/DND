// ============================================================
// MOTOR DE TURNOS
// Solo hay dos puertas de entrada:
//   actor(c)        -> a quién le toca decidir
//   aplicar(c, acc) -> hace la acción y devuelve lo que ha pasado
// Si la acción no es legal, lanza un error y NO cambia nada. Esto es
// lo que evitará trampas cuando el motor corra en el servidor.
// ============================================================
import { dado, dados } from "./azar";
import { alcanzables, cabe, camino, cobertura, destinos, misma, ocupa, separacion } from "./mapa";
import {
  atacar, buscar, COSTE, curar, danar, inmuneLava, rasgo, enPie, gastarImpetu, IMPETU_MAX, interrumpir, poner, quitar, ganarImpetu, salvar, tiene, tiradaDeMuerte, vivos,
} from "./reglas";
import { impedimento, objetivos, poder, poderesDe, usarPoder } from "./poderes";
import type { Accion, Casilla, Clase, Combate, Evento, Turno, Unidad } from "./tipos";

/** A quién le toca. Un héroe que acaba de caer se cuela para su última acción. */
export const actor = (c: Combate): Unidad => buscar(c, c.ultimaAccion[0] ?? c.orden[c.indice]);
export const enUltimaAccion = (c: Combate): boolean => c.ultimaAccion.length > 0;

export const turnoVacio = (): Turno => ({
  movimiento: 0, acciones: 0, adicional: false, espacioUsado: false, furtivoUsado: false, haAtacado: false, seHaMovido: false,
});

/** Tira iniciativa y empieza el primer turno. */
export function empezar(c: Combate): Evento[] {
  c.impetu = Math.min(IMPETU_MAX, Math.max(0, ...c.unidades.map((u) => u.rasgos.impetu ?? 0)));
  for (const u of c.unidades) u.iniciativa = dado(c.azar, 20) + u.mods.des;
  c.orden = [...c.unidades].sort((a, b) => b.iniciativa - a.iniciativa || b.mods.des - a.mods.des || a.id.localeCompare(b.id)).map((u) => u.id);
  c.indice = 0; c.ronda = 1;
  const ev: Evento[] = [{ t: "ronda", ronda: 1 }];
  if (c.impetu) ev.push({ t: "impetu", valor: c.impetu });
  for (const u of c.unidades) if (rasgo(u, "inicio")) { u.pgTemp = rasgo(u, "inicio"); ev.push({ t: "escudo", id: u.id, valor: u.pgTemp }); }
  empezarTurno(c, ev);
  return ev;
}

function caducar(c: Combate, ev: Evento[], de: string, momento: "inicio" | "fin"): void {
  for (const u of c.unidades) {
    for (const e of [...u.estados]) if (e.acaba?.de === de && e.acaba.momento === momento) quitar(ev, u, e.nombre);
  }
}

const enLava = (c: Combate, u: Unidad): boolean => ocupa(u).some((p) => c.lava.some((l) => misma(l, p)));

function empezarTurno(c: Combate, ev: Evento[]): void {
  const u = buscar(c, c.orden[c.indice]);
  caducar(c, ev, u.id, "inicio");
  u.turno = turnoVacio();
  u.reaccion = true;
  if (u.muerto) return pasar(c, ev);
  ev.push({ t: "turno", id: u.id });

  if (u.pg <= 0) {
    tiradaDeMuerte(c, ev, u);
    comprobarFin(c, ev);
    if (c.fin) return;
    if (!enPie(u)) return pasar(c, ev);
  }
  if (c.anuncio?.de === u.id) lanzarAnuncio(c, ev);
  if (enLava(c, u) && !inmuneLava(u)) danar(c, ev, u, dado(c.azar, 6), "fuego");
  if (tiene(u, "ardiendo") && enPie(u)) { danar(c, ev, u, dado(c.azar, 6) + 1, "fuego"); if (enPie(u) && dado(c.azar, 2) === 1) quitar(ev, u, "ardiendo"); }
  if (rasgo(u, "regenera") && enPie(u) && u.pg < u.pgMax) curar(c, ev, u, rasgo(u, "regenera"));
  comprobarFin(c, ev);
  if (c.fin) return;
  if (!enPie(u)) return pasar(c, ev);

  u.turnosJugados++;
  let mov = u.mov - (tiene(u, "frenado") ? 2 : 0);
  if (tiene(u, "derribado")) { mov -= Math.floor(u.mov / 2); quitar(ev, u, "derribado"); } // levantarse cuesta
  u.turno.movimiento = Math.max(0, mov);
  u.turno.acciones = u.pierdeAccion ? 0 : u.tam > 1 ? 1 + u.fase : 1; // el jefe: 2 acciones, y 3 en la fase 2
  u.turno.adicional = true;
  u.pierdeAccion = false;
  u.remato = false;
}

function pasar(c: Combate, ev: Evento[]): void {
  caducar(c, ev, c.orden[c.indice], "fin");
  c.indice++;
  if (c.indice >= c.orden.length) { c.indice = 0; c.ronda++; ev.push({ t: "ronda", ronda: c.ronda }); }
  empezarTurno(c, ev);
}

/** Un limo que muere se parte en dos crías. Las crías ya no se dividen. */
function partirse(c: Combate, ev: Evento[]): void {
  if (c.unidades.some((x) => x.tam > 1 && x.muerto)) return;
  for (const m of c.unidades.filter((x) => x.clase === "limo" && x.muerto && !x.ultimoUsado)) {
    m.ultimoUsado = true;
    for (let i = 0; i < 2; i++) {
      const u = nacer("limo", `s${++c.suma}`, m.x, m.y);
      Object.assign(u, { nombre: "Limito", ultimoUsado: true, escala: 0.62, nivel: m.nivel, ca: m.ca, ataques: m.ataques.map((a) => ({ ...a, dano: [a.dano[0], 4, Math.floor(a.dano[2] / 2)] })) });
      u.pg = u.pgMax = Math.max(4, Math.round(m.pgMax * 0.3)); u.guardiaMax = u.guardia = 0;
      let sitio: Casilla | undefined, d = 99;
      for (let y = 0; y < c.alto; y++) for (let x = 0; x < c.ancho; x++) { const k = Math.max(Math.abs(x - m.x), Math.abs(y - m.y)); if (k < d && cabe(c, u, { x, y })) { d = k; sitio = { x, y }; } }
      if (!sitio) return;
      u.x = sitio.x; u.y = sitio.y;
      c.unidades.push(u); c.orden.push(u.id);
      ev.push({ t: "aparece", id: u.id });
    }
  }
}

export function comprobarFin(c: Combate, ev: Evento[]): void {
  if (c.fin) return;
  partirse(c, ev);
  const jefe = c.unidades.find((u) => u.tam > 1);
  if ((jefe && jefe.muerto) || !vivos(c, "enemigos").length) c.fin = "heroes";
  else if (!vivos(c, "heroes").length && !c.ultimaAccion.length) c.fin = "enemigos";
  if (c.fin) { c.anuncio = undefined; ev.push({ t: "fin", ganan: c.fin }); }
}

function lanzarAnuncio(c: Combate, ev: Evento[]): void {
  const g = c.anuncio!;
  c.anuncio = undefined;
  ev.push({ t: "anuncioFuera", motivo: "lanzado" }, { t: "golpeAnunciado", golpe: g });
  for (const o of c.unidades) {
    if (o.muerto || o.id === g.de || !ocupa(o).some((p) => g.casillas.some((q) => misma(p, q)))) continue;
    const dano = dados(c.azar, g.dano[0], g.dano[1]) + g.dano[2];
    const salva = salvar(c, ev, o, "des", g.cd, g.nombre, true);
    danar(c, ev, o, salva ? dano / 2 : dano, g.tipo);
    if (!salva && g.derriba) poner(c, ev, o, "derribado");
  }
}

// ---------- Moverse ----------
function mover(c: Combate, ev: Evento[], u: Unidad, ruta: Casilla[]): void {
  let tramo: Casilla[] = [];
  const cortar = () => { if (tramo.length) ev.push({ t: "mover", id: u.id, ruta: tramo }); tramo = []; };
  for (const p of ruta) {
    // Quien deja de tenerte al alcance puede golpearte (ataque de oportunidad).
    if (!tiene(u, "destrabado") && !tiene(u, "escondido") && !tiene(u, "invisible")) {
      for (const e of c.unidades) {
        if (e.bando === u.bando || !enPie(e) || !e.reaccion) continue;
        const at = e.ataques[0];
        if (tiene(e, "encantado") || tiene(e, "congelado")) continue;
        if (at.distancia || separacion(u, e) > at.alcance || separacion(u, e, p) <= at.alcance) continue;
        cortar();
        e.reaccion = false;
        ev.push({ t: "texto", texto: `${e.nombre} aprovecha y golpea.` }, { t: "gesto", id: e.id, poder: "golpe", objetivo: u.id });
        atacar(c, ev, e, u, at);
        if (!enPie(u)) return;
      }
    }
    u.x = p.x; u.y = p.y;
    tramo.push(p);
    if (enLava(c, u) && !inmuneLava(u)) {
      cortar();
      danar(c, ev, u, dado(c.azar, 6), "fuego");
      if (!enPie(u)) return;
    }
  }
  cortar();
}

// ---------- Golpe conjunto ----------
export const NOMBRE_CONJUNTO: Record<string, string> = {
  "guerrera+picaro": "Yunque y puñal", "guerrera+mago": "Acero ardiente", "clerigo+guerrera": "Muro de luz",
  "mago+picaro": "Humo y chispa", "clerigo+picaro": "Última palabra", "clerigo+mago": "Amanecer",
};
export const parejaDe = (a: Unidad, b: Unidad): string => [a.clase, b.clase].sort().join("+");

/** Aliados que pueden sumarse: en pie, viendo al objetivo y a 8 casillas o menos. */
export function parejas(c: Combate, u: Unidad, o?: Unidad): Unidad[] {
  const sirve = (x: Unidad, e: Unidad) => separacion(x, e) <= 8 && cobertura(c, x, e) !== "total";
  return vivos(c, "heroes").filter((x) => x.id !== u.id && !x.pierdeAccion
    && vivos(c, "enemigos").some((e) => (!o || o.id === e.id) && sirve(u, e) && sirve(x, e)));
}

function conjunto(c: Combate, ev: Evento[], a: Unidad, b: Unidad, o: Unidad): void {
  const pareja = parejaDe(a, b);
  const nombre = NOMBRE_CONJUNTO[pareja] ?? "Al unísono";
  gastarImpetu(c, ev, COSTE.conjunto);
  c.conjuntos++;
  a.turno.acciones--; b.pierdeAccion = true;
  ev.push({ t: "conjunto", a: a.id, b: b.id, objetivo: o.id, nombre });

  const bono = Math.max(a.ataques[0].bono, a.competencia + a.mods.int, a.competencia + a.mods.sab);
  const d = [dado(c.azar, 20), dado(c.azar, 20)], usado = Math.max(...d);
  const exito = usado === 20 || (usado > 1 && usado + bono >= o.ca);
  ev.push({ t: "tirada", id: a.id, que: "ataque", dados: d, usado, mod: bono, total: usado + bono, contra: o.ca,
    exito, critico: usado === 20, pifia: false, nombre, decisiva: true });
  const n = dados(c.azar, usado === 20 ? 8 : 4, 6) + a.mods[mejor(a)] + b.mods[mejor(b)];
  const sitio = { x: o.x, y: o.y, tam: o.tam };
  danar(c, ev, o, exito ? n : n / 2, "fuerza", { critico: usado === 20, origen: a });
  interrumpir(c, ev, o);
  if (!exito) return;

  const otros = vivos(c, "enemigos").filter((e) => e.id !== o.id);
  const aqui = { ...o, ...sitio } as Unidad;
  if (pareja === "guerrera+picaro") { poner(c, ev, o, "derribado"); o.reaccion = false; }
  if (pareja === "guerrera+mago") for (const e of otros) if (separacion(e, aqui) <= 2) danar(c, ev, e, n / 2, "fuego");
  if (pareja === "clerigo+guerrera") for (const h of vivos(c, "heroes")) if (separacion(h, a) <= 2 || separacion(h, b) <= 2) {
    h.pgTemp = Math.max(h.pgTemp, 8);
    ev.push({ t: "texto", texto: `${h.nombre} gana 8 PG temporales.` });
  }
  if (pareja === "mago+picaro") for (const h of [a, b]) poner(c, ev, h, "invisible", { de: h.id, momento: "fin" });
  if (pareja === "clerigo+picaro" && o.tam === 1 && enPie(o) && o.pg < o.pgMax / 4) danar(c, ev, o, o.pg, "radiante");
  if (pareja === "clerigo+mago") for (const e of [o, ...otros]) if (separacion(e, aqui) <= 3) {
    if (e.id !== o.id) danar(c, ev, e, n / 2, "radiante");
    poner(c, ev, e, "cegado", { de: e.id, momento: "fin" });
  }
}
const mejor = (u: Unidad): "fue" | "des" | "int" | "sab" =>
  (["fue", "des", "int", "sab"] as const).reduce((m, k) => (u.mods[k] > u.mods[m] ? k : m), "fue" as "fue" | "des" | "int" | "sab");

// ---------- ¡Ahora! ----------
export function ataqueRapido(u: Unidad): string {
  return { guerrera: "espada", picaro: "espadaCorta", mago: "descarga", clerigo: "maza" }[u.clase as "guerrera"] ?? "espada";
}
/** Objetivos del ataque de ¡Ahora!: con su ataque normal, y el Pícaro también con la daga. */
export function objetivosAhora(c: Combate, x: Unidad): { id: string; poder: string }[] {
  const lista = [ataqueRapido(x), ...(x.clase === "picaro" ? ["daga"] : x.clase === "clerigo" ? ["llama"] : [])];
  const r: { id: string; poder: string }[] = [];
  for (const p of lista) for (const id of objetivos(c, x, poder(p)).ids) if (!r.some((q) => q.id === id)) r.push({ id, poder: p });
  return r;
}

// ---------- Puerta de entrada ----------
export function aplicar(c: Combate, acc: Accion): Evento[] {
  if (c.fin) throw new Error("El combate ha terminado");
  const ev: Evento[] = [];
  const u = actor(c);
  const ultima = enUltimaAccion(c);

  // Última acción: está a 0 PG, así que le prestamos una acción y 1 PG mientras actúa.
  if (ultima) {
    if (acc.t !== "poder" && acc.t !== "fin") throw new Error("En la última acción solo puedes usar un poder");
    if (acc.t === "poder") {
      u.turno = { ...turnoVacio(), acciones: 1 };
      u.pg = 1;
      try { usarLegal(c, ev, u, acc, true); } catch (e) { u.pg = 0; throw e; }
      u.pg = 0; // pase lo que pase queda inconsciente: no vale beberse una poción para librarse
      u.estados = [];
    }
    u.turno = turnoVacio();
    c.ultimaAccion = c.ultimaAccion.filter((id) => id !== u.id);
    comprobarFin(c, ev);
    seguirSiHaCaido(c, ev);
    return ev;
  }

  switch (acc.t) {
    case "mover": {
      if (!destinos(c, u).some((p) => misma(p, acc.a))) throw new Error("No llegas a esa casilla");
      const coste = alcanzables(c, u, u.turno.movimiento).get(`${acc.a.x},${acc.a.y}`)!.coste;
      const ruta = camino(c, u, acc.a);
      u.turno.movimiento -= coste;
      u.turno.seHaMovido = true;
      mover(c, ev, u, ruta);
      break;
    }
    case "poder":
      usarLegal(c, ev, u, acc, false);
      break;
    case "ahora": {
      const x = buscar(c, acc.aliado);
      if (u.bando !== "heroes" || c.impetu < COSTE.ahora || x.id === u.id || x.bando !== "heroes" || !enPie(x)) throw new Error("No puedes usar ¡Ahora!");
      const antes = x.turno;
      if (acc.objetivo) {
        const o = objetivosAhora(c, x).find((q) => q.id === acc.objetivo);
        if (!o) throw new Error("Tu aliado no llega a ese objetivo");
        gastarImpetu(c, ev, COSTE.ahora);
        ev.push({ t: "texto", texto: `¡Ahora, ${x.nombre}!` });
        x.turno = { ...turnoVacio(), acciones: 1 };
        usarPoder(c, ev, x, poder(o.poder), o.id);
      } else if (acc.a) {
        if (!destinos(c, x, x.mov).some((p) => misma(p, acc.a!))) throw new Error("Tu aliado no llega a esa casilla");
        gastarImpetu(c, ev, COSTE.ahora);
        ev.push({ t: "texto", texto: `¡Ahora, ${x.nombre}!` });
        mover(c, ev, x, camino(c, x, acc.a, x.mov));
      } else throw new Error("Falta decir qué hace tu aliado");
      x.turno = antes;
      break;
    }
    case "conjunto": {
      const b = buscar(c, acc.aliado), o = buscar(c, acc.objetivo);
      if (u.bando !== "heroes" || c.impetu < IMPETU_MAX || u.turno.acciones < 1
        || !enPie(o) || o.bando !== "enemigos" || !parejas(c, u, o).includes(b)) throw new Error("No podéis hacer el golpe conjunto");
      conjunto(c, ev, u, b, o);
      break;
    }
    case "fin":
      if (enPie(u)) u.turno = turnoVacio();
      pasar(c, ev);
      break;
  }
  comprobarFin(c, ev);
  if (acc.t !== "fin") seguirSiHaCaido(c, ev);
  return ev;
}

/**
 * Si quien tenía el turno ha caído (lava, ataque de oportunidad...), le toca
 * al siguiente. Pero antes hay que esperar a las últimas acciones pendientes.
 */
function seguirSiHaCaido(c: Combate, ev: Evento[]): void {
  if (!c.fin && !c.ultimaAccion.length && !enPie(buscar(c, c.orden[c.indice]))) pasar(c, ev);
}

/** Algunos jefes piden ayuda al cambiar de fase. */
function refuerzos(c: Combate, ev: Evento[]): void {
  for (const j of c.unidades.filter((x) => x.tam > 1 && x.fase === 2 && enPie(x) && !x.ultimoUsado)) {
    j.ultimoUsado = true;
    const clase = ({ reyCangrejo: "cangrejo", leviatan: "medusa", reyLimo: "limo", shogun: "kitsune", dragon: "esqueleto" } as Partial<Record<Clase, Clase>>)[j.clase];
    for (let i = 0; clase && i < 2; i++) {
      const u = nacer(clase, `s${++c.suma}`, 0, 0, undefined);
      u.pg = u.pgMax = Math.max(6, Math.round(u.pgMax * 0.6)); u.nivel = j.nivel;
      const sitios: Casilla[] = [];
      for (let y = 0; y < c.alto; y++) for (let x = 8; x < c.ancho; x++) if (cabe(c, u, { x, y })) sitios.push({ x, y });
      const p = sitios[dado(c.azar, sitios.length) - 1];
      if (!p) return;
      u.x = p.x; u.y = p.y;
      c.unidades.push(u); c.orden.push(u.id);
      ev.push({ t: "aparece", id: u.id });
    }
  }
}
/** Lo rellena encuentros.ts: así el motor no depende de las fichas (y no hay importación circular). */
let nacer: (clase: Clase, id: string, x: number, y: number, n?: number) => Unidad = () => { throw new Error("Faltan las fichas"); };
export const conFichas = (f: typeof nacer): void => { nacer = f; };

function usarLegal(c: Combate, ev: Evento[], u: Unidad, acc: Extract<Accion, { t: "poder" }>, ventaja: boolean): void {
  const p = poder(acc.poder);
  if (u.bando === "heroes" && !poderesDe(u).includes(p)) throw new Error(`${u.nombre} no sabe hacer eso`);
  const no = impedimento(c, u, p);
  if (no) throw new Error(no);
  const o = objetivos(c, u, p);
  if (p.apunta === "enemigo" || p.apunta === "aliado") {
    if (!acc.objetivo || !o.ids.includes(acc.objetivo)) throw new Error("Ese objetivo no vale");
  } else if (p.apunta !== "yo") {
    if (!acc.casilla || !o.casillas.some((q) => misma(q, acc.casilla!))) throw new Error("Esa casilla no vale");
  }
  c.repite = !!acc.inspirado; c.parar = u.bando === "enemigos" ? acc.parar : undefined;
  usarPoder(c, ev, u, p, acc.objetivo, acc.casilla, acc.heroico, ventaja);
  c.repite = false; c.parar = undefined;
  refuerzos(c, ev);
  if (p.id === "ayudar") ganarImpetu(c, ev, u);
}
