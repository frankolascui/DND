// ============================================================
// REGLAS: tirar, atacar, salvar, dañar, curar y poner estados
// Cada función cambia el combate y apunta lo ocurrido en `ev`.
// Basado en el SRD 5.2.1 (CC-BY-4.0), con el "Combate épico" propio.
// ============================================================
import { dado, dados } from "./azar";
import { cobertura, separacion } from "./mapa";
import type { Ataque, Atributo, Casilla, Combate, Evento, NombreEstado, Rasgo, TipoDano, Unidad } from "./tipos";

/** Todo héroe puede PARAR un golpe por ronda. Gasta su reacción, como en D&D. */
export const puedeParar = (o: Unidad): boolean => o.bando === "heroes" && o.reaccion && o.pg > 0 && !["derribado", "congelado", "cegado"].some((e) => tiene(o, e as NombreEstado));
export const bonoParar = (o: Unidad): number => Math.max(o.mods.fue, o.mods.des) + o.competencia + rasgo(o, "parada");
export const cdParar = (a: Unidad): number => 13 + Math.floor(a.nivel / 2) + (a.tam > 1 ? 2 : 0);
/** Probabilidad de parar con `ayuda` (de 0 a 5, según lo bien que toques). */
export const probParar = (a: Unidad, o: Unidad, ayuda = 0): number => Math.min(0.95, Math.max(0.05, (21 - cdParar(a) + bonoParar(o) + ayuda) / 20));
/** Si la parada falla, el golpe duele más: esa es la apuesta. */
export const FALLO_PARAR = 1.5;

/** Devuelve true si el golpe queda parado. */
function parar(c: Combate, ev: Evento[], a: Unidad, o: Unidad, ayuda: number): boolean {
  o.reaccion = false;
  const d = dado(c.azar, 20), mod = bonoParar(o) + Math.min(5, Math.max(0, Math.round(ayuda))), cd = cdParar(a);
  const exito = d === 20 || (d > 1 && d + mod >= cd);
  ev.push({ t: "tirada", id: o.id, que: "prueba", dados: [d], usado: d, mod, total: d + mod, contra: cd, exito, critico: d === 20, pifia: d === 1, nombre: "Parada", decisiva: true });
  ev.push({ t: "parada", id: o.id, de: a.id, exito });
  if (!exito) return false;
  ganarImpetu(c, ev, o);
  // El atacante queda descolocado: pierde guardia o, si no tiene, deja un hueco.
  if (a.guardiaMax) gastarGuardia(c, ev, a, d === 20 ? 4 : 2); else poner(c, ev, a, "iluminado", { de: a.id, momento: "fin" });
  if (rasgo(o, "devuelve") && enPie(a)) danar(c, ev, a, rasgo(o, "devuelve"), "fuerza", { origen: o });
  return true;
}

export const IMPETU_MAX = 6;
export const COSTE = { heroico: 2, ahora: 3, conjunto: 6 };

export const buscar = (c: Combate, id: string): Unidad => {
  const u = c.unidades.find((x) => x.id === id);
  if (!u) throw new Error(`No existe la unidad ${id}`);
  return u;
};
export const SANGRE_MAX = 6;
/** Cuánto tiene de un rasgo. Si no lo tiene, 0. */
export const rasgo = (u: Unidad, r: Rasgo): number => u.rasgos[r] ?? 0;
export const inmuneLava = (u: Unidad): boolean => u.tam > 1 || ["ascua", "medusa", "gargola"].includes(u.clase);
export const enPie = (u: Unidad): boolean => !u.muerto && u.pg > 0;
export const tiene = (u: Unidad, e: NombreEstado): boolean => u.estados.some((x) => x.nombre === e);
export const vivos = (c: Combate, bando: Unidad["bando"]): Unidad[] =>
  c.unidades.filter((u) => u.bando === bando && enPie(u));

export function poner(c: Combate, ev: Evento[], u: Unidad, nombre: NombreEstado,
  acaba?: { de: string; momento: "inicio" | "fin" }, fuente?: string): void {
  if (!enPie(u) || (nombre === "derribado" && u.tam > 1)) return; // a un jefe no se le tumba
  const habia = tiene(u, nombre);
  u.estados = u.estados.filter((x) => x.nombre !== nombre);
  u.estados.push({ nombre, acaba, fuente });
  if (!habia) ev.push({ t: "estado", id: u.id, estado: nombre, pone: true });
}
export function quitar(ev: Evento[], u: Unidad, nombre: NombreEstado): void {
  if (!tiene(u, nombre)) return;
  u.estados = u.estados.filter((x) => x.nombre !== nombre);
  ev.push({ t: "estado", id: u.id, estado: nombre, pone: false });
  if (nombre === "roto") { u.guardia = u.guardiaMax; ev.push({ t: "guardia", id: u.id, valor: u.guardia }); }
}

/**
 * GUARDIA. Cada ataque contra un enemigo le quita 1 punto, acierte o no (un crítico, 2).
 * Al llegar a 0 se rompe: el siguiente ataque tiene ventaja y, si acierta, es crítico.
 * Así fallar una tirada nunca es un turno perdido.
 */
export function gastarGuardia(c: Combate, ev: Evento[], o: Unidad, n: number): void {
  if (!o.guardiaMax || !enPie(o) || tiene(o, "roto")) return;
  if (n <= 0) return;
  o.guardia = Math.max(0, o.guardia - n);
  ev.push({ t: "guardia", id: o.id, valor: o.guardia, rota: o.guardia === 0 });
  if (o.guardia > 0) return;
  poner(c, ev, o, "roto", { de: o.id, momento: "fin" });
  interrumpir(c, ev, o);
}

/** Cada héroe puede dar como mucho 1 de Ímpetu por ronda. */
export function ganarImpetu(c: Combate, ev: Evento[], u: Unidad): void {
  if (u.bando !== "heroes" || u.impetuEnRonda === c.ronda || c.impetu >= IMPETU_MAX) return;
  u.impetuEnRonda = c.ronda;
  c.impetu++;
  ev.push({ t: "impetu", valor: c.impetu });
}
export function gastarImpetu(c: Combate, ev: Evento[], n: number): void {
  c.impetu -= n;
  ev.push({ t: "impetu", valor: c.impetu });
}

// ---------- Ventaja y desventaja ----------
export interface Balance { favor: string[]; contra: string[] }

/** Motivos por los que un ataque tiene ventaja o desventaja. */
export function balance(c: Combate, a: Unidad, o: Unidad, at: Ataque): Balance {
  const favor: string[] = [], contra: string[] = [];
  const lejos = separacion(a, o) > 1;
  if (tiene(a, "ayudado")) favor.push("te ayudan");
  if (tiene(a, "apuntando")) favor.push("apuntas");
  if (tiene(a, "escondido") || tiene(a, "invisible")) favor.push("no te ve");
  if (tiene(o, "iluminado")) favor.push("está iluminado");
  if (tiene(o, "roto")) favor.push("guardia rota");
  if (tiene(o, "congelado")) favor.push("está congelado");
  if (rasgo(a, "primero") && c.ronda === 1) favor.push("primera sangre");
  if (tiene(o, "cegado")) favor.push("está cegado");
  if (o.pg <= 0) favor.push("está caído");
  if (tiene(o, "derribado")) (lejos ? contra : favor).push("está derribado");
  if (tiene(a, "derribado")) contra.push("estás derribado");
  if (tiene(a, "asustado")) contra.push("estás asustado");
  if (tiene(a, "cegado")) contra.push("estás cegado");
  if (tiene(o, "esquivando")) contra.push("esquiva");
  if (tiene(o, "invisible")) contra.push("no le ves");
  const marca = a.estados.find((e) => e.nombre === "marcado");
  if (marca && marca.fuente !== o.id) contra.push("está marcado");
  // Disparar con un enemigo pegado es incómodo.
  if (at.distancia && c.unidades.some((u) => u.bando !== a.bando && enPie(u) && separacion(u, a) <= 1)) {
    contra.push("enemigo pegado");
  }
  return { favor, contra };
}

/** +1 ventaja, -1 desventaja, 0 normal. Si hay de las dos, se anulan. */
export const signo = (b: Balance): number => (b.favor.length ? 1 : 0) - (b.contra.length ? 1 : 0);

export function caContra(c: Combate, a: Unidad, o: Unidad): number {
  return o.ca + (tiene(o, "escudo") ? 5 : 0) + (cobertura(c, a, o) === "media" ? 2 : 0);
}

/** Probabilidad de acertar, de 0 a 1. La pantalla la enseña antes de atacar. */
export function probabilidad(c: Combate, a: Unidad, o: Unidad, at: Ataque): number {
  const falta = caContra(c, a, o) - at.bono - rasgo(a, "acierto");
  // Con Bendición se suma 1d4: hacemos la media de los cuatro resultados.
  const extra = tiene(a, "bendecido") ? [1, 2, 3, 4] : [0];
  const p = extra.reduce((s, e) => s + Math.min(19, Math.max(1 + Math.min(4, rasgo(a, "critico")), 21 - falta + e)) / 20, 0) / extra.length;
  const s = signo(balance(c, a, o, at));
  return s > 0 ? 1 - (1 - p) ** 2 : s < 0 ? p ** 2 : p;
}

/** Tira uno o dos d20 según haya ventaja o desventaja. */
export function tirarD20(c: Combate, s: number): { dados: number[]; usado: number } {
  const lista = s === 0 ? [dado(c.azar, 20)] : [dado(c.azar, 20), dado(c.azar, 20)];
  return { dados: lista, usado: s < 0 ? Math.min(...lista) : Math.max(...lista) };
}

// ---------- Daño, caídas y curas ----------
export interface OpcionesDano { critico?: boolean; origen?: Unidad }

export function danar(c: Combate, ev: Evento[], o: Unidad, cantidad: number, tipo: TipoDano, op: OpcionesDano = {}): number {
  if (o.muerto || c.fin) return 0;
  let n = Math.max(0, Math.floor(cantidad * (op.origen && c.potencia?.id === op.origen.id ? c.potencia.k : 1)));
  if (n > 0 && rasgo(o, "resiste")) n = Math.max(1, n - rasgo(o, "resiste"));
  if (o.bando === "heroes" && c.danoAHeroes !== 1 && n > 0) n = Math.max(1, Math.round(n * c.danoAHeroes));
  if (o.resiste.includes(tipo)) n = Math.floor(n / 2);
  if (o.vulnerable.includes(tipo)) n *= 2;

  if (o.pg <= 0) { // ya estaba en el suelo: el golpe cuenta como fallos de muerte
    ev.push({ t: "dano", id: o.id, cantidad: n, tipo, critico: !!op.critico, pg: 0 });
    fallosDeMuerte(c, ev, o, op.critico ? 2 : 1);
    return n;
  }
  const absorbe = Math.min(o.pgTemp, n);
  o.pgTemp -= absorbe;
  const antes = o.pg;
  o.pg = Math.max(0, o.pg - (n - absorbe));
  ev.push({ t: "dano", id: o.id, cantidad: n, tipo, critico: !!op.critico, pg: o.pg });

  if (o.pg <= 0 && rasgo(o, "ultimo") && !o.ultimoUsado) { // «Sangre terca»: la primera vez no cae
    o.ultimoUsado = true; o.pg = 1;
    ev.push({ t: "aguanta", id: o.id });
  }
  if (o.pg <= 0) {
    if (o.bando === "enemigos") { morir(c, ev, o); if (op.origen) alMatar(c, ev, op.origen); }
    else caer(c, ev, o);
  } else {
    if (o.concentracion && n > 0) {
      const cd = Math.max(10, Math.floor(n / 2));
      if (!salvar(c, ev, o, "con", cd, "Concentración")) romperConcentracion(c, ev, o);
    }
    // El jefe cambia de fase al bajar de la mitad de su vida.
    if (o.tam > 1 && o.fase === 1 && antes > o.pgMax / 2 && o.pg <= o.pgMax / 2) cambiarFase(c, ev, o);
  }
  return n;
}

/** Premios por rematar a un enemigo. */
function alMatar(c: Combate, ev: Evento[], a: Unidad): void {
  if (!enPie(a)) return;
  if (rasgo(a, "mata") && a.pg < a.pgMax) curar(c, ev, a, rasgo(a, "mata"));
  if (rasgo(a, "rematar") && !a.remato) { a.remato = true; a.turno.acciones++; ev.push({ t: "texto", texto: `${a.nombre} no para: ¡otra acción!` }); }
}

/** El sangrado se acumula. Al llenarse, revienta y quita un buen trozo de vida. */
export function sangrar(c: Combate, ev: Evento[], o: Unidad, n: number, de: Unidad): void {
  if (!enPie(o)) return;
  o.sangre += n;
  const revienta = o.sangre >= SANGRE_MAX;
  if (revienta) o.sangre = 0;
  ev.push({ t: "sangre", id: o.id, valor: o.sangre, revienta });
  if (revienta) danar(c, ev, o, o.tam > 1 ? 14 + de.nivel * 2 : 8 + de.nivel * 2, "cortante", { origen: de });
}

export function romperConcentracion(c: Combate, ev: Evento[], u: Unidad): void {
  if (u.concentracion === "bendicion") {
    for (const x of c.unidades) if (x.estados.some((e) => e.nombre === "bendecido" && e.fuente === u.id)) quitar(ev, x, "bendecido");
  }
  if (u.concentracion) ev.push({ t: "texto", texto: `${u.nombre} pierde la concentración.` });
  u.concentracion = undefined;
}

function caer(c: Combate, ev: Evento[], u: Unidad): void {
  romperConcentracion(c, ev, u);
  u.estados = [];
  u.muerte = { exitos: 0, fallos: 0, estable: false };
  ev.push({ t: "caer", id: u.id });
  // Un compañero en el suelo da rabia: Ímpetu para el grupo.
  if (c.impetu < IMPETU_MAX) { c.impetu++; ev.push({ t: "impetu", valor: c.impetu }); }
  if (!u.ultimaAccionUsada && vivos(c, "enemigos").length) {
    u.ultimaAccionUsada = true;
    c.ultimaAccion.push(u.id);
  }
}

function fallosDeMuerte(c: Combate, ev: Evento[], u: Unidad, n: number): void {
  u.muerte.estable = false;
  u.muerte.fallos += n;
  if (u.muerte.fallos >= 3) morir(c, ev, u);
}

export function tiradaDeMuerte(c: Combate, ev: Evento[], u: Unidad): void {
  if (u.muerte.estable) return;
  const n = dado(c.azar, 20);
  ev.push({ t: "tirada", id: u.id, que: "muerte", dados: [n], usado: n, mod: 0, total: n, contra: 10,
    exito: n >= 10, critico: n === 20, pifia: n === 1, nombre: "Salvación de muerte", decisiva: true });
  if (n === 20) { curar(c, ev, u, 1); return; }
  if (n >= 10) {
    u.muerte.exitos++;
    if (u.muerte.exitos >= 3) { u.muerte.estable = true; ev.push({ t: "texto", texto: `${u.nombre} se estabiliza.` }); }
  } else fallosDeMuerte(c, ev, u, n === 1 ? 2 : 1);
}

function morir(c: Combate, ev: Evento[], u: Unidad): void {
  u.muerto = true;
  u.pg = 0;
  u.estados = [];
  c.ultimaAccion = c.ultimaAccion.filter((id) => id !== u.id);
  if (c.anuncio?.de === u.id) { c.anuncio = undefined; ev.push({ t: "anuncioFuera", motivo: "interrumpido" }); }
  ev.push({ t: "morir", id: u.id });
  // Las ascuas revientan y queman a quien tengan pegado, sea de quien sea.
  if (u.clase === "ascua") {
    for (const v of c.unidades) {
      if (v.id === u.id || v.muerto || separacion(v, u) > 1) continue;
      const d = dado(c.azar, 6);
      if (!salvar(c, ev, v, "des", 12, "Estallido")) danar(c, ev, v, d, "fuego");
    }
  }
}

export function curar(c: Combate, ev: Evento[], u: Unidad, cuanto: number, de?: Unidad): void {
  if (u.muerto) return;
  const n = Math.max(1, Math.round((cuanto + (de ? rasgo(de, "cura") : 0)) * (c.potencia && (de ?? u).id === c.potencia.id ? c.potencia.k : 1)));
  const caido = u.pg <= 0;
  const sube = Math.min(n, u.pgMax - u.pg);
  u.pg += sube;
  ev.push({ t: "cura", id: u.id, cantidad: sube, pg: u.pg });
  if (caido && u.pg > 0) {
    u.muerte = { exitos: 0, fallos: 0, estable: false };
    c.ultimaAccion = c.ultimaAccion.filter((id) => id !== u.id);
    ev.push({ t: "levantar", id: u.id });
    poner(c, ev, u, "derribado");
  }
}

/** Segunda fase del jefe: se libera de estados y el suelo se abre. */
function cambiarFase(c: Combate, ev: Evento[], u: Unidad): void {
  u.fase = 2;
  quitar(ev, u, "roto");
  u.estados = [];
  u.mov += 1;
  const lava: Casilla[] = [];
  if (u.clase !== "coloso" && u.clase !== "dragon") { u.guardia = u.guardiaMax; ev.push({ t: "fase", id: u.id, fase: 2, lava }); return; } // el motor trae refuerzos
  for (let intentos = 0; lava.length < 7 && intentos < 200; intentos++) {
    const p = { x: dado(c.azar, c.ancho - 2), y: dado(c.azar, c.alto) - 1 };
    const libre = !c.unidades.some((v) => !v.muerto && v.x <= p.x && p.x < v.x + v.tam && v.y <= p.y && p.y < v.y + v.tam);
    if (libre && !c.objetos.some((o) => o.x === p.x && o.y === p.y) && !lava.some((l) => l.x === p.x && l.y === p.y)) lava.push(p);
  }
  c.lava.push(...lava);
  ev.push({ t: "fase", id: u.id, fase: 2, lava });
}

// ---------- Salvaciones ----------
export function salvar(c: Combate, ev: Evento[], u: Unidad, atr: Atributo, cd: number, nombre: string, contraJefe = false): boolean {
  if (u.pg <= 0) return false;
  const { dados: d, usado } = tirarD20(c, atr === "des" && tiene(u, "esquivando") ? 1 : 0);
  let mod = u.mods[atr] + (u.salva.includes(atr) ? u.competencia : 0) + rasgo(u, "salva");
  if (tiene(u, "bendecido")) mod += dado(c.azar, 4);
  const exito = usado + mod >= cd;
  ev.push({ t: "tirada", id: u.id, que: "salvación", dados: d, usado, mod, total: usado + mod, contra: cd,
    exito, critico: false, pifia: false, nombre });
  if (exito && contraJefe) ganarImpetu(c, ev, u);
  return exito;
}

// ---------- Ataque ----------
export interface OpcionesAtaque { heroico?: boolean; extra?: [number, number]; ventaja?: boolean; gratis?: boolean; multiplica?: number }
export interface ResultadoAtaque { acierto: boolean; critico: boolean; dano: number }

export function atacar(c: Combate, ev: Evento[], a: Unidad, o: Unidad, at: Ataque, op: OpcionesAtaque = {}): ResultadoAtaque {
  const b = balance(c, a, o, at);
  if (op.ventaja) b.favor.push("última acción");
  const s = signo(b);
  const roto = tiene(o, "roto");
  let tirada = tirarD20(c, s);
  const mod = at.bono + rasgo(a, "acierto") + (tiene(a, "bendecido") ? dado(c.azar, 4) : 0), desde20 = 20 - Math.min(4, rasgo(a, "critico"));
  let total = tirada.usado + mod, critico = tirada.usado >= desde20, pifia = tirada.usado === 1;
  let ca = caContra(c, a, o);
  let exito = critico || (!pifia && total >= ca);

  // Escudo del Mago: reacción que solo salta si convierte el golpe en fallo.
  if (exito && !critico && o.clase === "mago" && o.reaccion && o.espacios[0] > 0 && enPie(o) && !tiene(o, "escudo") && total < ca + 5) {
    o.reaccion = false; o.espacios[0]--;
    ev.push({ t: "gesto", id: o.id, poder: "escudo" });
    poner(c, ev, o, "escudo", { de: o.id, momento: "inicio" });
    ca += 5; exito = false;
  }
  // Los estados de un solo uso se gastan, acierte o no.
  for (const e of ["ayudado", "apuntando", "escondido", "invisible"] as const) quitar(ev, a, e);
  quitar(ev, o, "iluminado");

  const contar = () => ev.push({ t: "tirada", id: a.id, que: "ataque", dados: tirada.dados, usado: tirada.usado, mod, total, contra: ca,
    exito, critico, pifia, nombre: at.nombre, decisiva: op.ventaja });
  contar();
  // Inspiración heroica (SRD): se repite la tirada y vale el resultado nuevo.
  if (!exito && c.repite && c.inspiracion > 0 && a.bando === "heroes") {
    c.repite = false; c.inspiracion--;
    ev.push({ t: "inspiracion", quedan: c.inspiracion });
    tirada = tirarD20(c, s);
    total = tirada.usado + mod; critico = tirada.usado >= desde20; pifia = tirada.usado === 1;
    exito = critico || (!pifia && total >= ca);
    contar();
  }
  if (a.bando === "heroes" && o.bando === "enemigos") gastarGuardia(c, ev, o, (critico ? 2 : 1) + rasgo(a, "guardia"));
  if (!exito) {
    ev.push({ t: "fallo", id: o.id });
    // Contragolpe: quien falla de cerca se lleva una respuesta.
    if (rasgo(o, "contragolpe") && o.reaccion && enPie(o) && !at.distancia && separacion(a, o) <= 1 && o.bando !== a.bando) {
      o.reaccion = false;
      ev.push({ t: "gesto", id: o.id, poder: o.bando === "heroes" ? "espada" : "golpe", objetivo: a.id });
      danar(c, ev, a, dados(c.azar, o.ataques[0].dano[0], o.ataques[0].dano[1]) + rasgo(o, "contragolpe"), o.ataques[0].tipo, { origen: o });
    }
    return { acierto: false, critico: false, dano: 0 }; }

  let castigo = 1;
  if (c.parar !== undefined && a.bando === "enemigos" && puedeParar(o)) {
    if (parar(c, ev, a, o, c.parar)) return { acierto: false, critico: false, dano: 0 };
    castigo = FALLO_PARAR;
  }

  // Golpear de cerca a alguien inconsciente es crítico automático.
  const golpeCritico = critico || roto || (o.pg <= 0 && separacion(a, o) <= 1);
  const heroico = !!op.heroico && !golpeCritico && c.impetu >= COSTE.heroico;
  if (heroico) { gastarImpetu(c, ev, COSTE.heroico); ev.push({ t: "texto", texto: "¡Golpe heroico!" }); }
  const veces = golpeCritico || heroico ? 2 : 1;

  let dano = dados(c.azar, at.dano[0] * veces, at.dano[1]) + at.dano[2] + rasgo(a, at.conjuro ? "magia" : "dano");
  if (golpeCritico && rasgo(a, "danoCritico")) dano += dados(c.azar, rasgo(a, "danoCritico"), 8);
  if (roto) dano += rasgo(a, "rompe");
  if (o.tam > 1) dano += rasgo(a, "gigante");
  if (a.pg <= a.pgMax / 2) dano += rasgo(a, "herido");
  const junto = c.unidades.some((x) => x.id !== a.id && x.bando === a.bando && enPie(x) && separacion(x, a) <= 1);
  dano += rasgo(a, junto ? "manada" : "solo");
  if (op.extra) dano += dados(c.azar, op.extra[0] * veces, op.extra[1]);

  // Ataque furtivo: una vez por turno, con ventaja o con un aliado junto al objetivo.
  if (a.clase === "picaro" && at.sutil && !a.turno.furtivoUsado && s >= 0) {
    const flanco = c.unidades.some((u) => u.id !== a.id && u.bando === a.bando && enPie(u) && separacion(u, o) <= 1);
    if (s > 0 || flanco) {
      a.turno.furtivoUsado = true;
      dano += dados(c.azar, Math.ceil(a.nivel / 2) * veces, 6); // 2d6 a nivel 3, 3d6 a nivel 5...
      ev.push({ t: "texto", texto: "Ataque furtivo." });
    }
  }
  dano *= (op.multiplica ?? 1) * castigo;
  const hecho = danar(c, ev, o, dano, at.tipo, { critico: golpeCritico, origen: a });
  if (roto && enPie(o)) quitar(ev, o, "roto");
  if (golpeCritico) interrumpir(c, ev, o);
  // Centinela, "Conmigo": quien recibe un golpe de la Guerrera queda marcado.
  if (enPie(o)) {
    if (rasgo(a, "quema")) poner(c, ev, o, "ardiendo");
    if (rasgo(a, "hiela")) poner(c, ev, o, "frenado", { de: o.id, momento: "fin" });
    if (rasgo(a, "sangra")) sangrar(c, ev, o, rasgo(a, "sangra"), a);
  }
  if (rasgo(a, "robo") && a.pg < a.pgMax && enPie(a)) curar(c, ev, a, rasgo(a, "robo"));
  if (rasgo(a, "rayo") && !c.fin) { // la chispa salta a otro enemigo cercano
    const v = c.unidades.filter((x) => x.id !== o.id && x.bando === o.bando && enPie(x) && separacion(x, o) <= 3).sort((x, y) => separacion(x, o) - separacion(y, o))[0];
    if (v) { ev.push({ t: "rayo", de: o.id, a: v.id }); danar(c, ev, v, dado(c.azar, 6) + rasgo(a, "rayo"), "rayo", { origen: a }); }
  }
  if (rasgo(o, "espinas") && !at.distancia && separacion(a, o) <= 1 && enPie(a)) danar(c, ev, a, rasgo(o, "espinas"), "perforante", { origen: o });
  if (a.clase === "guerrera") poner(c, ev, o, "marcado", { de: a.id, momento: "inicio" }, a.id);
  return { acierto: true, critico: golpeCritico, dano: hecho };
}

/** Un crítico o un golpe conjunto hace que el jefe pierda su golpe anunciado. */
export function interrumpir(c: Combate, ev: Evento[], o: Unidad): void {
  if (c.anuncio?.de !== o.id) return;
  ev.push({ t: "texto", texto: `¡${c.anuncio.nombre} interrumpido!` });
  c.anuncio = undefined;
  ev.push({ t: "anuncioFuera", motivo: "interrumpido" });
}
