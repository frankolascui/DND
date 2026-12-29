// ============================================================
// PODERES: todo lo que se puede hacer con una acción
// Cada poder es un objeto con sus datos y una función `hacer`.
// Para añadir uno nuevo basta con escribir otro objeto en la lista:
// el menú, la IA y las comprobaciones lo usan sin tocar nada más.
// ============================================================
import { dado, dados } from "./azar";
import { cabe, circulo, cobertura, cono, dentro, distancia, linea, misma, ocupa, objetoEn, separacion, unidadEn } from "./mapa";
import {
  atacar, buscar, curar, danar, enPie, ganarImpetu, poner, quitar, rasgo, romperConcentracion, salvar, tiene, vivos,
} from "./reglas";
import { habilidad } from "./habilidades";
import { esenciaDe } from "./esencias";
import type { Ataque, Casilla, Combate, Evento, GolpeAnunciado, ObjetoEscenario, Unidad } from "./tipos";

export type Grupo = "atacar" | "poderes" | "objeto" | "hablar" | "otras";
export type Apunta = "enemigo" | "aliado" | "yo" | "casilla" | "cono" | "objeto";

export interface Uso {
  c: Combate; ev: Evento[]; u: Unidad;
  objetivo?: Unidad; casilla?: Casilla; objeto?: ObjetoEscenario;
  heroico: boolean;
  ventaja: boolean;                      // la última acción se hace con ventaja
}

export interface Poder {
  id: string;
  nombre: string;
  texto: string;                         // explicación corta para el menú
  grupo: Grupo;
  coste: "accion" | "adicional";
  apunta: Apunta;
  alcance: number;
  espacio?: 1 | 2;                       // nivel del espacio de hechizo que gasta
  uso?: string;                          // contador de `usos` que gasta
  ataque?: (u: Unidad) => Ataque;        // si tira para atacar (para enseñar el %)
  puede?: (c: Combate, u: Unidad) => boolean;
  vale?: (u: Unidad, o: Unidad) => boolean; // filtra a quién se puede apuntar
  hacer: (x: Uso) => void;
  valor?: (c: Combate, u: Unidad, o: Unidad) => number; // cuánto rinde, para aconsejar
}

const golpe = (id: string, nombre: string, texto: string, indice: number, coste: Poder["coste"] = "accion",
  puede?: Poder["puede"]): Poder => ({
  id, nombre, texto, grupo: "atacar", coste, apunta: "enemigo", alcance: 0, puede,
  ataque: (u) => u.ataques[indice],
  hacer: ({ c, ev, u, objetivo, heroico, ventaja }) => {
    ev.push({ t: "gesto", id: u.id, poder: id, objetivo: objetivo!.id });
    // A partir del nivel 5, quien pega con armas ataca dos veces.
    for (let i = 0; i < (coste === "accion" ? u.golpes : 1) && (i === 0 || enPie(objetivo!)) && enPie(u); i++) {
      if (i) ev.push({ t: "gesto", id: u.id, poder: id, objetivo: objetivo!.id });
      atacar(c, ev, u, objetivo!, u.ataques[indice], { heroico, ventaja });
    }
    u.turno.haAtacado = true;
  },
});

export const hechizoAtaque = (nombre: string, u: Unidad, dano: Ataque["dano"], tipo: Ataque["tipo"], alcance: number): Ataque =>
  ({ nombre, bono: u.competencia + Math.max(u.mods.int, u.mods.sab, u.mods.car), dano, tipo, alcance, distancia: true, conjuro: true });
/** Los trucos ganan un dado al nivel 5 y otro al 9. */
const truco = (u: Unidad): number => (u.nivel >= 9 ? 3 : u.nivel >= 5 ? 2 : 1);
export const cdHechizos = (u: Unidad): number => 8 + u.competencia + Math.max(u.mods.int, u.mods.sab, u.mods.car);

/** Mueve a alguien en línea recta hasta que algo lo frene. Devuelve contra qué chocó. */
export function empujar(c: Combate, ev: Evento[], desde: Unidad, o: Unidad, n: number): ObjetoEscenario | undefined {
  const dx = Math.sign(o.x - desde.x), dy = Math.sign(o.y - desde.y);
  const ruta: Casilla[] = [];
  let choque: ObjetoEscenario | undefined;
  for (let i = 0; i < n; i++) {
    const p = { x: o.x + dx, y: o.y + dy };
    choque = objetoEn(c, p);
    if (choque || !cabe(c, o, p)) break;
    o.x = p.x; o.y = p.y;
    ruta.push(p);
  }
  if (ruta.length) ev.push({ t: "mover", id: o.id, ruta, modo: "empujado" });
  return choque;
}

/** Casillas que alcanza un objeto del escenario al caer, según de dónde lo empujan. */
export function zonaObjeto(c: Combate, u: Casilla, o: ObjetoEscenario): Casilla[] {
  if (o.tipo === "brasero") return circulo(c, o, 1);
  const dx = Math.sign(o.x - u.x), dy = Math.sign(o.y - u.y);
  const zona: Casilla[] = [];
  for (let i = 1; i <= 4; i++) {
    for (const j of dx && dy ? [0] : [0, 1]) { // la columna aplasta dos casillas de ancho
      const p = { x: o.x + dx * i + (dy ? j : 0), y: o.y + dy * i + (dx ? j : 0) };
      if (dentro(c, p)) zona.push(p);
    }
  }
  return zona;
}

export function usarObjeto(c: Combate, ev: Evento[], u: Unidad, o: ObjetoEscenario): void {
  const casillas = zonaObjeto(c, u, o);
  o.usado = true;
  ev.push({ t: "objeto", id: o.id, casillas });
  for (const v of c.unidades) {
    if (v.muerto || v.id === u.id || !ocupa(v).some((p) => casillas.some((q) => misma(p, q)))) continue;
    const dano = dados(c.azar, o.tipo === "columna" ? 4 : 2, 6);
    const salva = salvar(c, ev, v, "des", 13, o.tipo === "columna" ? "Columna" : "Brasero");
    danar(c, ev, v, salva ? dano / 2 : dano, o.tipo === "columna" ? "contundente" : "fuego");
    if (!salva && o.tipo === "columna") poner(c, ev, v, "derribado");
  }
}

// ---------- Golpes anunciados del Coloso ----------
/** Fase 1: una franja de 5x5 delante de él, hacia donde haya más héroes. */
function martillazo(c: Combate, u: Unidad): GolpeAnunciado {
  let mejor: Casilla[] = [], max = -1;
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
    const zona: Casilla[] = [];
    for (let i = 0; i < 5; i++) for (let j = -1; j <= u.tam; j++) {
      const p = dx
        ? { x: dx < 0 ? u.x - 1 - i : u.x + u.tam + i, y: u.y + j }
        : { x: u.x + j, y: dy < 0 ? u.y - 1 - i : u.y + u.tam + i };
      if (dentro(c, p)) zona.push(p);
    }
    const n = vivos(c, "heroes").filter((h) => zona.some((p) => misma(p, h))).length;
    if (n > max) { max = n; mejor = zona; }
  }
  return { de: u.id, nombre: "Martillazo", casillas: mejor, cd: 14, dano: [5, 6, 0], tipo: "contundente", derriba: true };
}
/** Fase 2: caen brasas alrededor de cada héroe. Conviene separarse. */
function lluvia(c: Combate, u: Unidad): GolpeAnunciado {
  const casillas: Casilla[] = [];
  for (const h of vivos(c, "heroes")) for (const p of circulo(c, h, 1)) if (!casillas.some((q) => misma(p, q))) casillas.push(p);
  return { de: u.id, nombre: "Lluvia de brasas", casillas, cd: 14, dano: [4, 6, 0], tipo: "fuego", derriba: false };
}

/** Rey Cangrejo, fase 1: un barrido de pinza muy ancho por delante. */
function pinza(c: Combate, u: Unidad): GolpeAnunciado {
  const izq = vivos(c, "heroes").filter((h) => h.x < u.x + 1).length * 2 >= vivos(c, "heroes").length;
  const casillas: Casilla[] = [];
  for (let i = 0; i < 4; i++) for (let y = 0; y < c.alto; y++) { const p = { x: izq ? u.x - 1 - i : u.x + u.tam + i, y }; if (dentro(c, p)) casillas.push(p); }
  return { de: u.id, nombre: "Barrido", casillas, cd: 13, dano: [4, 6, 0], tipo: "contundente", derriba: true };
}
/** Rey Cangrejo, fase 2: cae sobre el grupo más apretado. */
function aplastar(c: Combate, u: Unidad): GolpeAnunciado {
  const hs = vivos(c, "heroes"), centro = [...hs].sort((a, b) => hs.filter((h) => separacion(h, b) <= 2).length - hs.filter((h) => separacion(h, a) <= 2).length)[0] ?? u;
  return { de: u.id, nombre: "Aplastar", casillas: circulo(c, centro, 2), cd: 14, dano: [6, 6, 0], tipo: "contundente", derriba: true };
}
/** Leviatán, fase 1: un rayo que cruza toda la sala. Hay que cambiar de fila. */
function rayoAbisal(c: Combate, u: Unidad): GolpeAnunciado {
  const hs = vivos(c, "heroes");
  let mejor = 1, max = -1;
  for (let y = 1; y < c.alto - 1; y++) { const n = hs.filter((h) => Math.abs(h.y - y) <= 1).length; if (n > max) { max = n; mejor = y; } }
  const casillas: Casilla[] = [];
  for (let x = 0; x < c.ancho; x++) for (let y = mejor - 1; y <= mejor + 1; y++) if (dentro(c, { x, y })) casillas.push({ x, y });
  return { de: u.id, nombre: "Rayo abisal", casillas, cd: 15, dano: [6, 6, 0], tipo: "rayo", derriba: false };
}
/** Leviatán, fase 2: la marea lo cubre todo menos tres refugios. */
function mareaNegra(c: Combate, u: Unidad): GolpeAnunciado {
  const seguras = new Set<string>();
  const hs = vivos(c, "heroes");
  for (let i = 0; i < 3; i++) {
    const h = hs[i % Math.max(1, hs.length)] ?? u;
    const cx = Math.min(c.ancho - 2, Math.max(1, h.x + dado(c.azar, 7) - 4)), cy = Math.min(c.alto - 2, Math.max(1, h.y + dado(c.azar, 5) - 3));
    for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) seguras.add(`${cx + x},${cy + y}`);
  }
  const casillas: Casilla[] = [];
  for (let y = 0; y < c.alto; y++) for (let x = 0; x < c.ancho; x++) if (!seguras.has(`${x},${y}`)) casillas.push({ x, y });
  return { de: u.id, nombre: "Marea negra", casillas, cd: 15, dano: [7, 6, 0], tipo: "frío", derriba: true };
}
/** Rey Limo, fase 1: salta y cae encima del grupo más apretado. */
const saltoReal = (c: Combate, u: Unidad): GolpeAnunciado => ({ ...aplastar(c, u), nombre: "Salto real", dano: [5, 6, 0], tipo: "contundente" });
/** Rey Limo, fase 2: escupe ácido sobre cada héroe. Hay que separarse. */
const lluviaAcida = (c: Combate, u: Unidad): GolpeAnunciado => ({ ...lluvia(c, u), nombre: "Lluvia ácida", tipo: "ácido" });
/** Shogun, fase 1: una cruz enorme centrada en un héroe. */
function lunaCreciente(c: Combate, u: Unidad): GolpeAnunciado {
  const hs = vivos(c, "heroes"), en = (h: Casilla, p: Casilla) => Math.abs(p.y - h.y) <= 1 || Math.abs(p.x - h.x) <= 1;
  const centro = [...hs].sort((a, b) => hs.filter((h) => en(b, h)).length - hs.filter((h) => en(a, h)).length)[0] ?? u;
  const casillas: Casilla[] = [];
  for (let y = 0; y < c.alto; y++) for (let x = 0; x < c.ancho; x++) if (en(centro, { x, y })) casillas.push({ x, y });
  return { de: u.id, nombre: "Corte de luna", casillas, cd: 14, dano: [5, 6, 2], tipo: "cortante", derriba: false };
}
/** Shogun, fase 2: franjas alternas por toda la sala. Siempre hay un hueco a dos pasos. */
function milCortes(c: Combate, u: Unidad): GolpeAnunciado {
  const hs = vivos(c, "heroes"), franja = (p: Casilla, k: number) => Math.floor((p.x + p.y + k) / 2) % 2 === 0;
  const k = [0, 1, 2, 3].sort((a, b) => hs.filter((h) => franja(h, b)).length - hs.filter((h) => franja(h, a)).length)[0], casillas: Casilla[] = [];
  for (let y = 0; y < c.alto; y++) for (let x = 0; x < c.ancho; x++) if (franja({ x, y }, k)) casillas.push({ x, y });
  return { de: u.id, nombre: "Mil cortes", casillas, cd: 15, dano: [6, 6, 2], tipo: "cortante", derriba: false };
}
/** Dragón, fase 1: un cono de fuego que se abre hacia donde haya más héroes. */
function aliento(c: Combate, u: Unidad): GolpeAnunciado {
  const izq = vivos(c, "heroes").filter((h) => h.x < u.x + 1).length * 2 >= vivos(c, "heroes").length, casillas: Casilla[] = [];
  for (let i = 0; i < 12; i++) for (let y = 0; y < c.alto; y++) { const p = { x: izq ? u.x - 1 - i : u.x + u.tam + i, y }; if (dentro(c, p) && Math.abs(y - (u.y + 1)) <= 1 + i * 0.4) casillas.push(p); }
  return { de: u.id, nombre: "Aliento negro", casillas, cd: 15, dano: [6, 6, 0], tipo: "fuego", derriba: false };
}
/** Dragón, fase 2: pasa volando y arrasa media sala. */
function vuelo(c: Combate, u: Unidad): GolpeAnunciado {
  const arriba = vivos(c, "heroes").filter((h) => h.y < c.alto / 2).length * 2 >= vivos(c, "heroes").length, casillas: Casilla[] = [];
  for (let y = 0; y < c.alto; y++) for (let x = 0; x < c.ancho; x++) if (arriba ? y < 5 : y > 2) casillas.push({ x, y });
  return { de: u.id, nombre: "Vuelo rasante", casillas, cd: 15, dano: [7, 6, 0], tipo: "fuego", derriba: true };
}
const GRANDES: Record<string, ((c: Combate, u: Unidad) => GolpeAnunciado)[]> = {
  coloso: [martillazo, lluvia], reyCangrejo: [pinza, aplastar], leviatan: [rayoAbisal, mareaNegra],
  reyLimo: [saltoReal, lluviaAcida], shogun: [lunaCreciente, milCortes], dragon: [aliento, vuelo],
};

const sinEnemigosCerca = (c: Combate, u: Unidad): boolean =>
  !vivos(c, u.bando === "heroes" ? "enemigos" : "heroes").some((e) => separacion(u, e) <= 1);

export const PODERES: Poder[] = [
  // ---------- Guerrera ----------
  golpe("espada", "Espada larga", "1d8+5. El enemigo golpeado queda marcado: ataca peor a tus compañeros.", 0),
  {
    id: "empujar", nombre: "Empujar", texto: "Lo apartas 2 casillas y cae al suelo (salva FUE). No vale con jefes.",
    grupo: "atacar", coste: "accion", apunta: "enemigo", alcance: 1,
    hacer: ({ c, ev, u, objetivo: o }) => {
      ev.push({ t: "gesto", id: u.id, poder: "empujar", objetivo: o!.id });
      u.turno.haAtacado = true;
      if (o!.tam > 1) { ev.push({ t: "texto", texto: "Es demasiado grande: no se mueve." }); return; }
      if (salvar(c, ev, o!, "fue", 8 + u.mods.fue + u.competencia, "Empujón")) return;
      const choque = empujar(c, ev, u, o!, 2);
      poner(c, ev, o!, "derribado");
      if (choque?.tipo === "brasero") usarObjeto(c, ev, u, choque);
    },
  },
  {
    id: "segundoAliento", nombre: "Segundo aliento", texto: "Recuperas 1d10+3 de vida.", grupo: "poderes",
    coste: "adicional", apunta: "yo", alcance: 0, uso: "segundoAliento", puede: (_c, u) => u.pg < u.pgMax,
    hacer: ({ c, ev, u }) => { ev.push({ t: "gesto", id: u.id, poder: "segundoAliento" }); curar(c, ev, u, dado(c.azar, 10) + u.nivel); },
  },
  {
    id: "oleada", nombre: "Oleada de acción", texto: "Ganas una acción más este turno. Una vez por combate.", grupo: "poderes",
    coste: "adicional", apunta: "yo", alcance: 0, uso: "oleada", puede: (_c, u) => u.turno.acciones === 0,
    // En D&D es gratis: por eso devolvemos la acción adicional.
    hacer: ({ ev, u }) => { ev.push({ t: "gesto", id: u.id, poder: "oleada" }); u.turno.acciones++; u.turno.adicional = true; },
  },

  // ---------- Pícaro ----------
  golpe("espadaCorta", "Espada corta", "1d6+3. +2d6 furtivo si tienes ventaja o un aliado junto al objetivo.", 0),
  golpe("daga", "Lanzar daga", "1d4+3 hasta 6 casillas. También vale para el furtivo.", 1),
  golpe("segundaDaga", "Segundo filo", "Otro golpe de 1d4 tras haber atacado.", 2, "adicional", (_c, u) => u.turno.haAtacado),
  {
    id: "apuntar", nombre: "Apuntar", texto: "Ventaja en tu próximo ataque. No puedes moverte este turno.", grupo: "poderes",
    coste: "adicional", apunta: "yo", alcance: 0, puede: (_c, u) => !u.turno.seHaMovido,
    hacer: ({ c, ev, u }) => { u.turno.movimiento = 0; poner(c, ev, u, "apuntando", { de: u.id, momento: "fin" }); },
  },
  {
    id: "esconderse", nombre: "Esconderse", texto: "Sigilo CD 13, sin enemigos pegados. Ventaja en tu próximo ataque.", grupo: "poderes",
    coste: "adicional", apunta: "yo", alcance: 0, puede: (c, u) => sinEnemigosCerca(c, u) && !tiene(u, "escondido"),
    hacer: ({ c, ev, u }) => {
      const d = dado(c.azar, 20), mod = u.mods.des + u.competencia * 2;
      ev.push({ t: "tirada", id: u.id, que: "prueba", dados: [d], usado: d, mod, total: d + mod, contra: 13,
        exito: d + mod >= 13, critico: false, pifia: false, nombre: "Sigilo" });
      if (d + mod >= 13) poner(c, ev, u, "escondido");
    },
  },
  {
    id: "retirada", nombre: "Destrabarse", texto: "Este turno puedes alejarte sin que te golpeen.", grupo: "poderes",
    coste: "adicional", apunta: "yo", alcance: 0, puede: (_c, u) => !tiene(u, "destrabado"),
    hacer: ({ c, ev, u }) => poner(c, ev, u, "destrabado", { de: u.id, momento: "fin" }),
  },
  {
    id: "esprintar", nombre: "Correr", texto: "+6 casillas este turno.", grupo: "poderes",
    coste: "adicional", apunta: "yo", alcance: 0,
    hacer: ({ ev, u }) => { u.turno.movimiento += u.mov; ev.push({ t: "texto", texto: `${u.nombre} echa a correr.` }); },
  },

  // ---------- Mago ----------
  {
    id: "descarga", nombre: "Descarga de fuego", texto: "1d10 de fuego a cualquier distancia. No gasta espacio.", grupo: "atacar",
    coste: "accion", apunta: "enemigo", alcance: 24, ataque: (u) => hechizoAtaque("Descarga de fuego", u, [truco(u), 10, 0], "fuego", 24),
    hacer: ({ c, ev, u, objetivo: o, heroico, ventaja }) => {
      ev.push({ t: "gesto", id: u.id, poder: "descarga", objetivo: o!.id });
      atacar(c, ev, u, o!, hechizoAtaque("Descarga de fuego", u, [truco(u), 10, 0], "fuego", 24), { heroico, ventaja });
    },
  },
  {
    id: "escarcha", nombre: "Rayo de escarcha", texto: "1d8 de frío y el enemigo se mueve 2 casillas menos. No gasta espacio.", grupo: "atacar",
    coste: "accion", apunta: "enemigo", alcance: 12, ataque: (u) => hechizoAtaque("Rayo de escarcha", u, [truco(u), 8, 0], "frío", 12),
    hacer: ({ c, ev, u, objetivo: o, heroico, ventaja }) => {
      ev.push({ t: "gesto", id: u.id, poder: "escarcha", objetivo: o!.id });
      const r = atacar(c, ev, u, o!, hechizoAtaque("Rayo de escarcha", u, [truco(u), 8, 0], "frío", 12), { heroico, ventaja });
      if (r.acierto) poner(c, ev, o!, "frenado", { de: u.id, momento: "inicio" });
    },
  },
  {
    id: "proyectil", nombre: "Proyectil mágico", texto: "3 dardos que nunca fallan: 3d4+3.", grupo: "poderes",
    coste: "accion", apunta: "enemigo", alcance: 24, espacio: 1,
    hacer: ({ c, ev, u, objetivo: o }) => {
      ev.push({ t: "gesto", id: u.id, poder: "proyectil", objetivo: o!.id });
      danar(c, ev, o!, dados(c.azar, 2 + truco(u), 4) + 2 + truco(u) + rasgo(u, "magia"), "fuerza", { origen: u });
    },
  },
  {
    id: "manosArdientes", nombre: "Manos ardientes", texto: "Cono de 3 casillas: 3d6 de fuego, mitad si salvan DES. No quema a tus aliados.", grupo: "poderes",
    coste: "accion", apunta: "cono", alcance: 1, espacio: 1,
    hacer: ({ c, ev, u, casilla }) => {
      const zona = cono(c, u, casilla!);
      ev.push({ t: "gesto", id: u.id, poder: "manosArdientes", casillas: zona });
      const dano = dados(c.azar, 2 + truco(u), 6) + rasgo(u, "magia");
      for (const o of vivos(c, "enemigos")) {
        if (!ocupa(o).some((p) => zona.some((q) => misma(p, q)))) continue;
        danar(c, ev, o, salvar(c, ev, o, "des", cdHechizos(u), "Manos ardientes") ? dano / 2 : dano, "fuego", { origen: u });
      }
    },
  },
  {
    id: "abrasador", nombre: "Rayo abrasador", texto: "3 rayos de 2d6 de fuego, cada uno con su tirada.", grupo: "poderes",
    coste: "accion", apunta: "enemigo", alcance: 24, espacio: 2, ataque: (u) => hechizoAtaque("Rayo abrasador", u, [2, 6, 0], "fuego", 24),
    hacer: ({ c, ev, u, objetivo: o, ventaja }) => {
      for (let i = 0; i < 3 && !o!.muerto; i++) {
        ev.push({ t: "gesto", id: u.id, poder: "abrasador", objetivo: o!.id });
        atacar(c, ev, u, o!, hechizoAtaque("Rayo abrasador", u, [2, 6, 0], "fuego", 24), { ventaja });
      }
    },
  },
  {
    id: "pasoBrumoso", nombre: "Paso brumoso", texto: "Te teletransportas hasta 6 casillas.", grupo: "poderes",
    coste: "adicional", apunta: "casilla", alcance: 6, espacio: 2,
    hacer: ({ ev, u, casilla }) => {
      ev.push({ t: "gesto", id: u.id, poder: "pasoBrumoso" });
      u.x = casilla!.x; u.y = casilla!.y;
      ev.push({ t: "mover", id: u.id, ruta: [{ ...casilla! }], modo: "magia" });
    },
  },

  // ---------- Clérigo ----------
  golpe("maza", "Maza", "1d6+2 contundente.", 0),
  {
    id: "llama", nombre: "Llama sagrada", texto: "1d8 radiante si falla DES. La cobertura no le ayuda.", grupo: "atacar",
    coste: "accion", apunta: "enemigo", alcance: 12,
    hacer: ({ c, ev, u, objetivo: o }) => {
      ev.push({ t: "gesto", id: u.id, poder: "llama", objetivo: o!.id });
      if (!salvar(c, ev, o!, "des", cdHechizos(u), "Llama sagrada")) danar(c, ev, o!, dados(c.azar, truco(u), 8) + rasgo(u, "magia"), "radiante", { origen: u });
      else ev.push({ t: "fallo", id: o!.id });
    },
  },
  {
    id: "saeta", nombre: "Saeta guía", texto: "4d6 radiante y el próximo ataque contra él tiene ventaja.", grupo: "poderes",
    coste: "accion", apunta: "enemigo", alcance: 24, espacio: 1, ataque: (u) => hechizoAtaque("Saeta guía", u, [4, 6, 0], "radiante", 24),
    hacer: ({ c, ev, u, objetivo: o, heroico, ventaja }) => {
      ev.push({ t: "gesto", id: u.id, poder: "saeta", objetivo: o!.id });
      const r = atacar(c, ev, u, o!, hechizoAtaque("Saeta guía", u, [4, 6, 0], "radiante", 24), { heroico, ventaja });
      if (r.acierto) poner(c, ev, o!, "iluminado", { de: u.id, momento: "fin" });
    },
  },
  {
    id: "curarHeridas", nombre: "Curar heridas", texto: "2d8+6 de vida a alguien que tengas al lado, o a ti.", grupo: "poderes",
    coste: "accion", apunta: "aliado", alcance: 1, espacio: 1,
    hacer: ({ c, ev, u, objetivo: o }) => {
      ev.push({ t: "gesto", id: u.id, poder: "curarHeridas", objetivo: o!.id });
      curar(c, ev, o!, dados(c.azar, 2, 8) + u.mods.sab + u.nivel, u); // el nivel, por Discípulo de la vida
    },
  },
  {
    id: "palabra", nombre: "Palabra de curación", texto: "2d4+6 de vida hasta 12 casillas. Es acción adicional.", grupo: "poderes",
    coste: "adicional", apunta: "aliado", alcance: 12, espacio: 1,
    hacer: ({ c, ev, u, objetivo: o }) => {
      ev.push({ t: "gesto", id: u.id, poder: "palabra", objetivo: o!.id });
      curar(c, ev, o!, dados(c.azar, 2, 4) + u.mods.sab + u.nivel, u);
    },
  },
  {
    id: "bendicion", nombre: "Bendición", texto: "Tú y hasta 2 aliados a 6 casillas sumáis 1d4 a ataques y salvaciones. Concentración.", grupo: "poderes",
    coste: "accion", apunta: "yo", alcance: 6, espacio: 1, puede: (_c, u) => u.concentracion !== "bendicion",
    hacer: ({ c, ev, u }) => {
      romperConcentracion(c, ev, u);
      u.concentracion = "bendicion";
      ev.push({ t: "gesto", id: u.id, poder: "bendicion" });
      // Primero los que pegan con tirada de ataque: la Guerrera y el Pícaro.
      const orden = ["guerrera", "picaro", "mago"];
      const otros = vivos(c, "heroes").filter((x) => x.id !== u.id && separacion(x, u) <= 6)
        .sort((x, y) => orden.indexOf(x.clase) - orden.indexOf(y.clase)).slice(0, 2);
      for (const x of [u, ...otros]) poner(c, ev, x, "bendecido", undefined, u.id);
    },
  },
  {
    id: "armaEspiritual", nombre: "Arma espiritual", texto: "Un martillo de luz golpea: 1d8+3. Los turnos siguientes no gasta espacio. Concentración.", grupo: "poderes",
    coste: "adicional", apunta: "enemigo", alcance: 12, espacio: 2, ataque: (u) => hechizoAtaque("Arma espiritual", u, [1, 8, 3], "fuerza", 12),
    hacer: ({ c, ev, u, objetivo: o }) => {
      if (u.concentracion !== "armaEspiritual") { romperConcentracion(c, ev, u); u.concentracion = "armaEspiritual"; }
      ev.push({ t: "gesto", id: u.id, poder: "armaEspiritual", objetivo: o!.id });
      // El arma está junto al enemigo, así que no molesta tener a otro pegado.
      atacar(c, ev, u, o!, { ...hechizoAtaque("Arma espiritual", u, [1, 8, 3], "fuerza", 12), distancia: false });
    },
  },
  {
    id: "canalizar", nombre: "Preservar la vida", texto: "Repartes 15 de vida entre los heridos a 6 casillas, hasta la mitad de su máximo.", grupo: "poderes",
    coste: "accion", apunta: "yo", alcance: 6, uso: "canalizar",
    puede: (c, u) => c.unidades.some((x) => x.bando === "heroes" && !x.muerto && separacion(x, u) <= 6 && x.pg < x.pgMax / 2),
    hacer: ({ c, ev, u }) => {
      ev.push({ t: "gesto", id: u.id, poder: "canalizar" });
      let quedan = 5 * u.nivel;
      const heridos = c.unidades.filter((x) => x.bando === "heroes" && !x.muerto && separacion(x, u) <= 6).sort((a, b) => a.pg - b.pg);
      for (const x of heridos) {
        const n = Math.min(quedan, Math.floor(x.pgMax / 2) - x.pg);
        if (n > 0) { quedan -= n; curar(c, ev, x, n); }
      }
    },
  },

  // ---------- Enemigos ----------
  golpe("golpe", "Golpe", "", 0),
  {
    id: "traicion", nombre: "Traición", texto: "", grupo: "atacar", coste: "accion", apunta: "enemigo", alcance: 0, ataque: (u) => u.ataques[0],
    hacer: ({ c, ev, u, objetivo: o }) => { ev.push({ t: "gesto", id: u.id, poder: "golpe", objetivo: o!.id }); atacar(c, ev, u, o!, u.ataques[0]); },
  },
  {
    id: "candil", nombre: "Candil", texto: "", grupo: "poderes", coste: "accion", apunta: "aliado", alcance: 8,
    hacer: ({ c, ev, u, objetivo: o }) => { ev.push({ t: "gesto", id: u.id, poder: "palabra", objetivo: o!.id }); curar(c, ev, o!, dados(c.azar, 2, 6) + u.nivel); },
  },
  {
    id: "velo", nombre: "Velo de zorro", texto: "", grupo: "poderes", coste: "adicional", apunta: "yo", alcance: 0, puede: (_c, u) => !tiene(u, "invisible"),
    hacer: ({ c, ev, u }) => { ev.push({ t: "gesto", id: u.id, poder: "pasoBrumoso" }); poner(c, ev, u, "invisible", { de: u.id, momento: "fin" }); },
  },
  {
    id: "anunciar", nombre: "Preparar golpe", texto: "", grupo: "poderes", coste: "accion", apunta: "yo", alcance: 0,
    puede: (c) => !c.anuncio,
    hacer: ({ c, ev, u }) => {
      c.anuncio = GRANDES[u.clase]?.[u.fase - 1]?.(c, u) ?? martillazo(c, u);
      ev.push({ t: "gesto", id: u.id, poder: "anunciar" }, { t: "anuncio", golpe: c.anuncio });
    },
  },

  // ---------- De todos ----------
  {
    id: "absorber", nombre: "Absorber", texto: "Devoras a una criatura débil (menos de un tercio de vida) y aprendes su poder. Prueba de CON, CD 10.", grupo: "otras",
    coste: "accion", apunta: "enemigo", alcance: 1, vale: absorbible, puede: (c, u) => vivos(c, "enemigos").some((o) => absorbible(u, o)),
    hacer: ({ c, ev, u, objetivo: o }) => {
      const mod = u.mods.con + u.competencia, d = dado(c.azar, 20), exito = d === 20 || (d > 1 && d + mod >= CD_ABSORBER), id = esenciaDe(o!.clase)!;
      ev.push({ t: "gesto", id: u.id, poder: "absorber", objetivo: o!.id });
      ev.push({ t: "tirada", id: u.id, que: "prueba", dados: [d], usado: d, mod, total: d + mod, contra: CD_ABSORBER, exito, critico: d === 20, pifia: d === 1, nombre: "Absorber", decisiva: true });
      if (!exito) { ev.push({ t: "fallo", id: o!.id }); return; }
      ev.push({ t: "absorbe", id: u.id, de: o!.id, habilidad: id });
      o!.ultimoUsado = true; o!.pgTemp = 0; o!.resiste = []; // ya no puede salvarse ni dividirse
      danar(c, ev, o!, 9999, "fuerza", { origen: u });
      u.aprendidos.push(id); u.usos[id] = habilidad(id)!.usos;
      curar(c, ev, u, 5 + u.nivel);
    },
  },
  {
    id: "pocion", nombre: "Poción de curación", texto: "2d4+2 de vida para ti o alguien pegado a ti.", grupo: "objeto",
    coste: "accion", apunta: "aliado", alcance: 1, uso: "pociones",
    hacer: ({ c, ev, u, objetivo: o }) => {
      ev.push({ t: "gesto", id: u.id, poder: "pocion", objetivo: o!.id });
      curar(c, ev, o!, dados(c.azar, 2, 4) + 2 + u.nivel, u);
    },
  },
  {
    id: "escenario", nombre: "Tirar un brasero o columna", texto: "Brasero: 2d6 de fuego alrededor. Columna: 4d6 en línea. Mitad si salvan DES.", grupo: "objeto",
    coste: "accion", apunta: "objeto", alcance: 1,
    hacer: ({ c, ev, u, objeto }) => {
      ev.push({ t: "gesto", id: u.id, poder: "empujar", casillas: [{ x: objeto!.x, y: objeto!.y }] });
      usarObjeto(c, ev, u, objeto!);
    },
  },
  {
    id: "intimidar", nombre: "Intimidar", texto: "CAR contra CD 12, o 15 con un jefe. Un turno asustado: ataca con desventaja.", grupo: "hablar",
    coste: "accion", apunta: "enemigo", alcance: 6,
    hacer: ({ c, ev, u, objetivo: o }) => {
      const mod = u.mods.car + (u.clase === "guerrera" ? u.competencia : 0), cd = o!.tam > 1 ? 15 : 12;
      const d = dado(c.azar, 20);
      ev.push({ t: "gesto", id: u.id, poder: "intimidar", objetivo: o!.id });
      ev.push({ t: "tirada", id: u.id, que: "prueba", dados: [d], usado: d, mod, total: d + mod, contra: cd,
        exito: d + mod >= cd, critico: false, pifia: false, nombre: "Intimidación" });
      if (d + mod >= cd) poner(c, ev, o!, "asustado", { de: o!.id, momento: "fin" });
    },
  },
  {
    id: "correr", nombre: "Correr", texto: "Doblas tu movimiento este turno.", grupo: "otras", coste: "accion", apunta: "yo", alcance: 0,
    hacer: ({ ev, u }) => { u.turno.movimiento += u.mov; ev.push({ t: "texto", texto: `${u.nombre} echa a correr.` }); },
  },
  {
    id: "destrabarse", nombre: "Destrabarse", texto: "Este turno puedes alejarte sin que te golpeen.", grupo: "otras", coste: "accion", apunta: "yo", alcance: 0,
    hacer: ({ c, ev, u }) => poner(c, ev, u, "destrabado", { de: u.id, momento: "fin" }),
  },
  {
    id: "esquivar", nombre: "Esquivar", texto: "Hasta tu próximo turno te atacan con desventaja y salvas DES con ventaja.", grupo: "otras", coste: "accion", apunta: "yo", alcance: 0,
    hacer: ({ c, ev, u }) => poner(c, ev, u, "esquivando", { de: u.id, momento: "inicio" }),
  },
  {
    id: "ayudar", nombre: "Ayudar", texto: "Un aliado pegado a ti ataca con ventaja, o ayudas a levantarse a un caído (Medicina CD 10). Da Ímpetu.", grupo: "otras",
    coste: "accion", apunta: "aliado", alcance: 1,
    hacer: ({ c, ev, u, objetivo: o }) => {
      ev.push({ t: "gesto", id: u.id, poder: "ayudar", objetivo: o!.id });
      if (o!.pg <= 0) {
        const mod = u.mods.sab + (u.clase === "clerigo" ? u.competencia : 0), d = dado(c.azar, 20);
        ev.push({ t: "tirada", id: u.id, que: "prueba", dados: [d], usado: d, mod, total: d + mod, contra: 10,
          exito: d + mod >= 10, critico: false, pifia: false, nombre: "Medicina" });
        if (d + mod >= 10) { o!.muerte.estable = true; ev.push({ t: "texto", texto: `${o!.nombre} está estable.` }); }
      } else poner(c, ev, o!, "ayudado", { de: o!.id, momento: "fin" });
    },
  },
];

/** Qué poderes tiene cada clase. El orden es el del menú. */
export const POR_CLASE: Record<string, string[]> = {
  guerrera: ["espada", "empujar", "segundoAliento", "oleada"],
  picaro: ["espadaCorta", "daga", "segundaDaga", "apuntar", "esconderse", "retirada", "esprintar"],
  mago: ["descarga", "escarcha", "proyectil", "manosArdientes", "abrasador", "pasoBrumoso"],
  clerigo: ["maza", "llama", "saeta", "curarHeridas", "palabra", "bendicion", "armaEspiritual", "canalizar"],
};
const COMUNES = ["absorber", "pocion", "escenario", "intimidar", "correr", "destrabarse", "esquivar", "ayudar"];

/** A quién se puede absorber: criaturas pequeñas, malheridas y que aún no conoces. */
export const PARTE_ABSORBER = 0.34, ESENCIAS_MAX = 4, CD_ABSORBER = 10;
export function absorbible(u: Unidad, o: Unidad): boolean {
  const id = esenciaDe(o.clase);
  return u.bando === "heroes" && !!id && o.tam === 1 && o.pg <= o.pgMax * PARTE_ABSORBER && !u.aprendidos.includes(id) && u.aprendidos.filter((x) => x.startsWith("e-")).length < ESENCIAS_MAX;
}
/** Cada evolución de «fuerza» suma un 40 % al daño y a las curas. */
export const potencia = (u: Unidad, id: string): number => 1 + 0.4 * (u.rangos[id]?.fuerza ?? 0);

export const poder = (id: string): Poder => {
  const p = PODERES.find((x) => x.id === id) ?? habilidad(id);
  if (!p) throw new Error(`No existe el poder ${id}`);
  return p;
};
export const poderesDe = (u: Unidad): Poder[] => [...(POR_CLASE[u.clase] ?? []), ...u.aprendidos, ...COMUNES].map(poder);

/** El arma espiritual ya invocada golpea sin gastar otro espacio. */
export const gastaEspacio = (u: Unidad, p: Poder): boolean =>
  !!p.espacio && !(p.id === "armaEspiritual" && u.concentracion === "armaEspiritual");

/** Lo mismo que `impedimento`, pero sin mirar si hay alguien a tiro. */
export function sinRecursos(c: Combate, u: Unidad, p: Poder): string | undefined {
  if (p.coste === "accion" && u.turno.acciones < 1) return "Ya has gastado tu acción";
  if (p.coste === "adicional" && !u.turno.adicional) return "Ya has gastado tu acción adicional";
  if (gastaEspacio(u, p)) {
    if (u.turno.espacioUsado) return "Solo un espacio de hechizo por turno";
    if (!(u.espacios[p.espacio! - 1] > 0)) return `No te quedan espacios de nivel ${p.espacio}`;
  }
  if (p.uso && !(u.usos[p.uso] > 0)) return "No te quedan usos";
  if (u.aprendidos.includes(p.id) && !(u.usos[p.id] > 0)) return "No te quedan usos";
  if (p.puede && !p.puede(c, u)) return "Ahora no se puede";
  return undefined;
}

/** Si no se puede usar, devuelve el motivo. Si se puede, undefined. */
export function impedimento(c: Combate, u: Unidad, p: Poder): string | undefined {
  const no = sinRecursos(c, u, p);
  if (no) return no;
  const o = objetivos(c, u, p);
  if (p.apunta !== "yo" && !o.ids.length && !o.casillas.length) return "No hay nadie a tu alcance";
  return undefined;
}

/** A quién o a dónde se puede apuntar con un poder. */
export function objetivos(c: Combate, u: Unidad, p: Poder): { ids: string[]; casillas: Casilla[] } {
  const alcance = p.alcance || p.ataque?.(u).alcance || 0;
  const cerca = (o: Unidad) => separacion(u, o) <= alcance;
  switch (p.apunta) {
    case "enemigo":
      return { casillas: [], ids: vivos(c, u.bando === "heroes" || p.id === "traicion" ? "enemigos" : "heroes").filter((o) => o.id !== u.id)
        .filter((o) => (p.vale?.(u, o) ?? true) && cerca(o) && (alcance <= 2 || cobertura(c, u, o) !== "total")).map((o) => o.id) };
    case "aliado":
      return { casillas: [], ids: c.unidades.filter((o) => {
        if (o.bando !== u.bando || o.muerto || !cerca(o)) return false;
        if (p.id === "ayudar") return o.id !== u.id && (o.pg > 0 || !o.muerte.estable);
        return o.pg < o.pgMax;
      }).map((o) => o.id) };
    case "objeto":
      return { ids: [], casillas: c.objetos.filter((o) => !o.usado && distancia(u, o) <= 1).map((o) => ({ x: o.x, y: o.y })) };
    case "casilla": {
      const lista: Casilla[] = [];
      for (let y = 0; y < c.alto; y++) for (let x = 0; x < c.ancho; x++) {
        const q = { x, y };
        if (distancia(u, q) > 0 && distancia(u, q) <= alcance && cabe(c, u, q) && !unidadEn(c, q)
          && !linea(u, q).some((l) => objetoEn(c, l)?.tipo === "columna")) lista.push(q);
      }
      return { ids: [], casillas: lista };
    }
    case "cono":
      return { ids: [], casillas: circulo(c, u, 1).filter((q) => !misma(q, u)
        && cono(c, u, q).some((z) => { const o = unidadEn(c, z); return !!o && o.bando !== u.bando && enPie(o); })) };
    default:
      return { ids: [u.id], casillas: [] };
  }
}

export function usarPoder(c: Combate, ev: Evento[], u: Unidad, p: Poder, idObjetivo?: string, casilla?: Casilla,
  heroico = false, ventaja = false): void {
  if (p.coste === "accion") u.turno.acciones--; else u.turno.adicional = false;
  if (gastaEspacio(u, p)) { u.espacios[p.espacio! - 1]--; u.turno.espacioUsado = true; }
  if (p.uso) u.usos[p.uso]--;
  const aprendida = u.aprendidos.includes(p.id);
  if (aprendida) { u.usos[p.id]--; u.usado[p.id] = (u.usado[p.id] ?? 0) + 1; c.potencia = { id: u.id, k: potencia(u, p.id) }; }
  const objetivo = idObjetivo ? buscar(c, idObjetivo) : undefined;
  const objeto = p.apunta === "objeto" && casilla ? objetoEn(c, casilla) : undefined;
  const antes = ev.length;
  p.hacer({ c, ev, u, objetivo, casilla, objeto, heroico, ventaja });
  c.potencia = undefined;
  if (aprendida && u.rangos[p.id]?.hambre && enPie(u) && u.pg < u.pgMax && !c.fin) curar(c, ev, u, u.rangos[p.id].hambre * 6);
  // Hacer daño llena el Ímpetu del grupo.
  if (ev.slice(antes).some((e) => e.t === "dano" && buscar(c, e.id).bando === "enemigos")) ganarImpetu(c, ev, u);
  // Atacar o lanzar algo a alguien te descubre.
  if (p.apunta === "enemigo" || p.apunta === "cono") { quitar(ev, u, "escondido"); quitar(ev, u, "invisible"); }
}
