// ============================================================
// CARTAS: el turno en versión sencilla
// En vez de enseñar todas las reglas, calculamos qué tiene sentido
// hacer AHORA y lo ofrecemos como 4 cartas. Cada carta trae ya
// resuelto el movimiento: eliges a quién y el héroe se acerca solo.
// Aquí no se dibuja nada, así que se puede probar con tests.
// ============================================================
import { cono, destinos, distancia, misma, ocupa, separacion, type Paso } from "./mapa";
import { objetivos, poder, poderesDe, sinRecursos, zonaObjeto, cdHechizos, type Poder } from "./poderes";
import { peligro } from "./ia";
import { enUltimaAccion, NOMBRE_CONJUNTO, parejaDe, parejas } from "./motor";
import { enPie, IMPETU_MAX, probabilidad, tiene, vivos } from "./reglas";
import type { Accion, Casilla, Combate, Unidad } from "./tipos";

/** Una forma concreta de usar la carta: contra quién y desde dónde. */
export interface Blanco {
  id?: string;                 // a quién
  prob?: number;               // probabilidad de acertar, de 0 a 1
  nota: number;                // cuánto le conviene al jugador
  pasos: Accion[];             // lo que hay que pedirle al motor, en orden
  casillas?: Casilla[];        // zona que toca, para pintarla
}
export interface Carta {
  id: string; nombre: string; texto: string; icono: number;
  gratis: boolean;             // no gasta la acción del turno
  urgente?: boolean;           // se pinta en rojo o dorado
  libre?: Poder;               // hay que tocar una casilla del suelo
  blancos: Blanco[];
}

const ICONO: Record<string, number> = {
  atacar: 0, apartarse: 4, avanzar: 13, juntos: 7, levantar: 12, curarHeridas: 12, palabra: 12, segundoAliento: 12, canalizar: 12,
  oleada: 6, segundaDaga: 16, proyectil: 9, abrasador: 10, manosArdientes: 11, saeta: 17, llama: 17, bendicion: 17, armaEspiritual: 14,
  escenario: 15, pocion: 2, descarga: 8, intimidar: 3, esquivar: 13, ayudar: 12, correr: 4, esprintar: 4, destrabarse: 4, retirada: 4, empujar: 7, daga: 16,
};
const icono = (id: string): number => ICONO[id] ?? 1;

/** El ataque normal de cada uno. Si hay varios, se elige solo el que más daño haga. */
const BASICOS: Record<string, string[]> = {
  guerrera: ["espada"], picaro: ["espadaCorta", "daga"], mago: ["descarga", "escarcha"], clerigo: ["maza", "llama"],
};

/** En la última acción el héroe está a 0: fingimos que tiene una acción. */
export function activo(c: Combate, u: Unidad): Unidad {
  return enUltimaAccion(c) ? { ...u, pg: 1, turno: { ...u.turno, movimiento: 0, acciones: 1, adicional: false, espacioUsado: false } } : u;
}

/** Daño que hará de media. Sirve para comparar ataques entre sí. */
export function valor(c: Combate, a: Unidad, o: Unidad, p: Poder): { prob?: number; dano: number } {
  if (p.id === "proyectil") return { prob: 1, dano: 10.5 };
  if (p.id === "llama") {
    const prob = Math.min(1, Math.max(0, (cdHechizos(a) - 1 - o.mods.des) / 20));
    return { prob, dano: prob * 4.5 };
  }
  const at = p.ataque?.(a);
  if (!at) return { dano: 0 };
  const prob = probabilidad(c, a, o, at);
  const dadosDano = at.dano[0] * (at.dano[1] + 1) / 2 * (tiene(o, "roto") ? 2 : 1); // con la guardia rota, crítico
  let dano = prob * (dadosDano + at.dano[2]) * (p.id === "abrasador" ? 3 : 1);
  if (o.resiste.includes(at.tipo)) dano /= 2;
  if (o.vulnerable.includes(at.tipo)) dano *= 2;
  return { prob, dano };
}

/** Lo malo de ponerse en `p`: zona roja, brasas, golpes al alejarse o cansancio. */
function molestia(c: Combate, u: Unidad, p: Paso, tirador: boolean): number {
  let n = p.coste * 0.15;
  if (peligro(c, u, p)) n += 12;
  const alli = { ...u, x: p.x, y: p.y };
  for (const e of vivos(c, "enemigos")) {
    const at = e.ataques[0], cerca = separacion(alli, e) <= (at.distancia ? 1 : at.alcance);
    if (!at.distancia && p.coste > 0 && e.reaccion && separacion(u, e) <= at.alcance && !cerca && !tiene(u, "destrabado")) n += 5;
    if (tirador && separacion(alli, e) <= 1) n += 4;
  }
  return n;
}

/** Para cada objetivo posible, la mejor casilla desde la que usar el poder. */
export function planes(c: Combate, u: Unidad, p: Poder): Blanco[] {
  if (sinRecursos(c, u, p)) return [];
  const sitios: Paso[] = [{ x: u.x, y: u.y, coste: 0 }, ...(u.turno.movimiento > 0 ? destinos(c, u) : [])];
  const tirador = (p.alcance || p.ataque?.(u).alcance || 0) > 2 && p.apunta === "enemigo";
  const mejores = new Map<string, { b: Blanco; n: number }>();
  for (const s of sitios) {
    const alli = s.coste ? { ...u, x: s.x, y: s.y } : u;
    const mal = molestia(c, u, s, tirador);
    for (const id of objetivos(c, alli, p).ids) {
      const o = c.unidades.find((x) => x.id === id)!;
      const v = p.apunta === "enemigo" ? valor(c, alli, o, p) : { dano: 0 } as { prob?: number; dano: number };
      const n = v.dano - mal, viejo = mejores.get(id);
      if (viejo && viejo.n >= n) continue;
      const pasos: Accion[] = [{ t: "poder", poder: p.id, objetivo: id }];
      if (s.coste) pasos.unshift({ t: "mover", a: { x: s.x, y: s.y } });
      // Rematar a alguien siempre gusta; y al jefe hay que ir bajándolo.
      const remata = p.apunta === "enemigo" && v.dano >= o.pg * 0.8 ? 4 : 0;
      mejores.set(id, { n, b: { id, prob: v.prob, pasos, nota: n + remata + (1 - o.pg / o.pgMax) * 2 + (o.tam > 1 ? 1 : 0) } });
    }
  }
  return [...mejores.values()].map((m) => m.b).sort((a, b) => b.nota - a.nota);
}

function atacar(c: Combate, u: Unidad): Blanco[] {
  const porId = new Map<string, Blanco>();
  for (const id of BASICOS[u.clase] ?? []) for (const b of planes(c, u, poder(id))) {
    const v = porId.get(b.id!);
    if (!v || b.nota > v.nota) porId.set(b.id!, b);
  }
  return [...porId.values()].sort((a, b) => b.nota - a.nota);
}

/** Salir de la zona roja gastando lo mínimo. */
function apartarse(c: Combate, u: Unidad): Blanco | undefined {
  if (!peligro(c, u, u) || u.turno.movimiento < 1) return undefined;
  const s = destinos(c, u).filter((p) => !peligro(c, u, p)).sort((a, b) => molestia(c, u, a, false) - molestia(c, u, b, false))[0];
  return s && { nota: 50, pasos: [{ t: "mover", a: { x: s.x, y: s.y } }] };
}

/** No llega a nadie: se acerca lo que puede y se cubre. */
function avanzar(c: Combate, u: Unidad): Blanco {
  const malos = vivos(c, "enemigos");
  const lejos = (p: Casilla) => Math.min(...malos.map((m) => separacion({ ...u, x: p.x, y: p.y }, m)));
  const s = (u.turno.movimiento > 0 ? destinos(c, u) : []).filter((p) => !peligro(c, u, p)).sort((a, b) => lejos(a) - lejos(b) || a.coste - b.coste)[0];
  const pasos: Accion[] = [{ t: "poder", poder: "esquivar" }];
  if (s && lejos(s) < lejos(u)) pasos.unshift({ t: "mover", a: { x: s.x, y: s.y } });
  return { nota: 1, pasos };
}

/** Fogonazo: busca solo la casilla y la dirección que más enemigos queman. */
function abanico(c: Combate, u: Unidad): Blanco | undefined {
  const p = poder("manosArdientes");
  if (sinRecursos(c, u, p)) return undefined;
  let mejor: Blanco | undefined;
  for (const s of [{ x: u.x, y: u.y, coste: 0 } as Paso, ...destinos(c, u)]) {
    const alli = { ...u, x: s.x, y: s.y }, mal = molestia(c, u, s, false);
    for (const q of objetivos(c, alli, p).casillas) {
      const zona = cono(c, alli, q);
      const tocados = vivos(c, "enemigos").filter((e) => ocupa(e).some((z) => zona.some((k) => misma(z, k))));
      const nota = tocados.reduce((t, e) => t + (e.resiste.includes("fuego") ? 3.5 : 7), 0) - mal;
      if (!tocados.length || (mejor && mejor.nota >= nota)) continue;
      const pasos: Accion[] = [{ t: "poder", poder: p.id, casilla: { x: q.x, y: q.y } }];
      if (s.coste) pasos.unshift({ t: "mover", a: { x: s.x, y: s.y } });
      mejor = { nota, pasos, casillas: zona };
    }
  }
  return mejor;
}

/** Tirar una columna o un brasero, si pilla a enemigos y a ningún héroe. */
function escenario(c: Combate, u: Unidad): { b: Blanco; tipo: string } | undefined {
  const p = poder("escenario");
  if (sinRecursos(c, u, p)) return undefined;
  let mejor: { b: Blanco; tipo: string } | undefined;
  const sitios: Paso[] = [{ x: u.x, y: u.y, coste: 0 }, ...destinos(c, u)];
  for (const o of c.objetos) for (const s of sitios) {
    if (o.usado || distancia(s, o) > 1) continue;
    const zona = zonaObjeto(c, s, o);
    const dentro = (x: Unidad) => ocupa(x).some((z) => zona.some((k) => misma(z, k)));
    if (c.unidades.some((x) => x.bando === "heroes" && !x.muerto && x.id !== u.id && dentro(x))) continue;
    const fuego = o.tipo === "brasero";
    const nota = vivos(c, "enemigos").filter(dentro).reduce((t, e) => t + (fuego ? (e.resiste.includes("fuego") ? 2.5 : 5) : 10.5), 0) - molestia(c, u, s, false);
    if (nota < 5 || (mejor && mejor.b.nota >= nota)) continue;
    const pasos: Accion[] = [{ t: "poder", poder: "escenario", casilla: { x: o.x, y: o.y } }];
    if (s.coste) pasos.unshift({ t: "mover", a: { x: s.x, y: s.y } });
    mejor = { tipo: o.tipo, b: { nota, pasos, casillas: zona } };
  }
  return mejor;
}

function juntos(c: Combate, u: Unidad): Blanco[] {
  if (c.impetu < IMPETU_MAX || u.turno.acciones < 1 || enUltimaAccion(c)) return [];
  return vivos(c, "enemigos").flatMap((o) => {
    const b = parejas(c, u, o)[0];
    return b ? [{ id: o.id, nota: 20 + (o.tam > 1 ? 10 : 0) + o.pg * 0.1, pasos: [{ t: "conjunto", aliado: b.id, objetivo: o.id } as Accion] }] : [];
  }).sort((a, b) => b.nota - a.nota);
}

/** Las cartas que se enseñan ahora mismo. La primera es el consejo. */
export function cartasDe(c: Combate, quien: Unidad): Carta[] {
  const u = activo(c, quien), ultima = enUltimaAccion(c), r: (Carta & { nota: number })[] = [];
  const pon = (id: string, nombre: string, texto: string, blancos: Blanco[], nota: number, extra: Partial<Carta> = {}) => {
    if (blancos.length) r.push({ id, nombre, texto, icono: icono(id), gratis: false, blancos, nota, ...extra });
  };
  const amigos = c.unidades.filter((x) => x.bando === "heroes" && !x.muerto);
  const de = (id: string) => planes(c, u, poder(id));
  const nota = (b: Blanco[]) => b[0]?.nota ?? 0;

  const sal = apartarse(c, u);
  if (sal) pon("apartarse", "¡Fuera!", "Sales de la zona roja", [sal], 60, { gratis: true, urgente: true });

  const js = juntos(c, u);
  if (js.length) {
    const socio = c.unidades.find((x) => x.id === (js[0].pasos[0] as { aliado: string }).aliado)!;
    pon("juntos", "¡Juntos!", NOMBRE_CONJUNTO[parejaDe(u, socio)] ?? "Golpe conjunto", js, 50, { urgente: true });
  }

  // Curar: primero a los caídos. El Clérigo lo hace de lejos; los demás, con su poción.
  if (!ultima) {
    const caidos = amigos.filter((a) => a.pg <= 0).map((a) => a.id), heridos = amigos.filter((a) => a.pg > 0 && a.pg < a.pgMax * 0.6).map((a) => a.id);
    const cura = u.clase === "clerigo" ? (["palabra", "curarHeridas", "pocion"].find((id) => de(id).length) ?? "pocion") : "pocion";
    const bs = de(cura).map((b) => { const a = amigos.find((x) => x.id === b.id)!; return { ...b, nota: 30 * (1 - a.pg / a.pgMax) }; }).sort((x, y) => y.nota - x.nota);
    const gratis = poder(cura).coste === "adicional";
    const suelo = bs.filter((b) => caidos.includes(b.id!)), tocados = bs.filter((b) => heridos.includes(b.id!));
    pon("levantar", "Revivir", "Un compañero vuelve a la pelea", suelo, 45, { gratis, urgente: true });
    if (!suelo.length && (u.clase === "clerigo" || tocados.some((b) => b.id === u.id && u.pg < u.pgMax * 0.5)))
      pon("curar", "Curar", u.clase === "clerigo" ? "Recupera vida a distancia" : "Bebes tu poción", u.clase === "clerigo" ? tocados : tocados.filter((b) => b.id === u.id), gratis ? nota(tocados) : 9 * (nota(tocados) / 30), { gratis, icono: u.clase === "clerigo" ? 12 : 2 });
  }

  const at = atacar(c, u);
  pon("atacar", "Atacar", { guerrera: "Tajo con la espada", picaro: "Puñalada o daga lanzada", mago: "Fuego o hielo, lo mejor", clerigo: "Maza o luz sagrada" }[u.clase as "mago"], at, nota(at));

  if (u.clase === "guerrera") {
    if (!ultima && u.pg < u.pgMax * 0.7 && !sinRecursos(c, u, poder("segundoAliento"))) pon("segundoAliento", "Aliento", "Recuperas vida", [{ nota: 9, pasos: [{ t: "poder", poder: "segundoAliento" }] }], 12, { gratis: true });
    if (u.turno.haAtacado && !sinRecursos(c, u, poder("oleada")) && vivos(c, "enemigos").some((e) => separacion(u, e) <= 1 + u.turno.movimiento)) pon("oleada", "Repetir", "Un ataque más este turno", [{ nota: 9, pasos: [{ t: "poder", poder: "oleada" }] }], 14, { gratis: true });
  }
  if (u.clase === "picaro") { const b = de("segundaDaga"); pon("segundaDaga", "2 filos", "Otra puñalada rápida", b, 10, { gratis: true }); }
  if (u.clase === "mago") {
    const ab = de("abrasador"), pr = de("proyectil"), f = abanico(c, u);
    const jefe = vivos(c, "enemigos").some((e) => e.tam > 1);
    pon("abrasador", "3 rayos", "Tres disparos de fuego", ab, nota(ab) * (jefe ? 1 : 0.5));
    pon("proyectil", "Dardos", "Nunca fallan", pr, nota(pr) * (jefe ? 0.9 : 0.6));
    if (f) pon("manosArdientes", "Llamas", "Quema a varios a la vez", [f], f.nota * 0.8);
  }
  if (u.clase === "clerigo") {
    const s = de("saeta"), m = de("armaEspiritual");
    pon("armaEspiritual", "Martillo", "Golpea solo, sin gastar turno", m, nota(m) + 6, { gratis: true });
    pon("saeta", "Rayo", "Mucho daño, y ayuda al grupo", s, nota(s) * 0.8);
  }
  const e = escenario(c, u);
  if (e) pon("escenario", e.tipo === "columna" ? "Columna" : "Brasero", e.tipo === "columna" ? "La tiras encima de ellos" : "Vuelcas el fuego sobre ellos", [e.b], e.b.nota);

  if (!at.length && u.turno.acciones > 0 && !ultima) pon("avanzar", "Avanzar", "Te acercas y te cubres", [avanzar(c, u)], 1);

  r.sort((x, y) => y.nota - x.nota);
  // Cuatro como mucho, y «Atacar» siempre está.
  const cuatro = r.slice(0, 4), a = r.find((x) => x.id === "atacar");
  if (a && !cuatro.includes(a)) cuatro[3] = a;
  return cuatro.map(({ nota: _n, ...k }) => k);
}

/** Todo lo demás, para quien quiera más control. */
export function masCartas(c: Combate, quien: Unidad): (Carta & { no?: string })[] {
  const u = activo(c, quien);
  return poderesDe(u).filter((p) => p.id !== "oleada" || u.turno.haAtacado).map((p) => {
    const base = { id: p.id, nombre: p.nombre, texto: p.texto, icono: icono(p.id), gratis: p.coste === "adicional" };
    let no = sinRecursos(c, u, p), blancos: Blanco[] = [], libre: Poder | undefined;
    if (!no) {
      if (p.apunta === "yo") blancos = [{ nota: 1, pasos: [{ t: "poder", poder: p.id }] }];
      else if (p.apunta === "cono") { const f = abanico(c, u); if (f) blancos = [f]; }
      else if (p.apunta === "objeto") { const e = escenario(c, u); if (e) blancos = [e.b]; }
      else if (p.apunta === "casilla") libre = p;
      else blancos = planes(c, u, p);
      if (!blancos.length && !libre) no = "Ahora no llegas a nadie";
    }
    return { ...base, blancos, libre, no };
  });
}

/** ¿Queda algo que merezca la pena? Si no, el turno se acaba solo. */
export function turnoGastado(c: Combate, u: Unidad): boolean {
  return !enUltimaAccion(c) && enPie(u) && u.turno.acciones < 1 && !cartasDe(c, u).length;
}
