// ============================================================
// HABILIDADES: poderes que se APRENDEN en la expedición
// No dependen de la clase, sino de los atributos: si una guerrera
// llega a INT 14, puede lanzar rayos. Esa es la libertad del juego.
// `valor` estima el daño (o lo que ayuda) para aconsejar al jugador.
// ============================================================
import { dados } from "./azar";
import { cabe, distancia, separacion } from "./mapa";
import { atacar, curar, danar, enPie, gastarGuardia, poner, rasgo, salvar, tiene, vivos } from "./reglas";
import { cdHechizos, empujar, hechizoAtaque, type Poder, type Uso } from "./poderes";
import type { Ataque, Atributo, Casilla, Combate, TipoDano, Unidad } from "./tipos";

export interface Habilidad extends Poder {
  pide: [Atributo, number];              // atributo mínimo para aprenderla
  rareza: 1 | 2 | 3 | 4;                 // común, rara, épica, legendaria
  usos: number;                          // veces por combate
  icono: number;                         // número en la hoja de iconos
  prob?: (c: Combate, u: Unidad, o: Unidad) => number;
}

const MEDIA = (n: number, caras: number) => n * (caras + 1) / 2;
const cerca = (c: Combate, o: Unidad, r: number): Unidad[] => vivos(c, "enemigos").filter((e) => e.id === o.id || separacion(e, o) <= r);
const amigos = (c: Combate): Unidad[] => vivos(c, "heroes");
/** Dados extra por nivel: las habilidades crecen contigo. */
const plus = (u: Unidad): number => Math.floor(Math.max(0, u.nivel - 3) / 2);
const falla = (u: Unidad, o: Unidad, a: Atributo): number => Math.min(1, Math.max(0, (cdHechizos(u) - 1 - o.mods[a]) / 20));

/** Daño en área alrededor de un enemigo: el dado se tira una vez y cada uno se salva o no. */
function area(x: Uso, id: string, r: number, n: number, caras: number, tipo: TipoDano, atr: Atributo, nombre: string,
  luego?: (o: Unidad) => void): void {
  const { c, ev, u, objetivo: o } = x;
  ev.push({ t: "gesto", id: u.id, poder: id, objetivo: o!.id });
  const total = dados(c.azar, n, caras) + rasgo(u, "magia");
  for (const e of cerca(c, o!, r)) {
    const salva = salvar(c, ev, e, atr, cdHechizos(u), nombre);
    danar(c, ev, e, salva ? total / 2 : total, tipo, { origen: u });
    gastarGuardia(c, ev, e, 1);
    if (!salva && enPie(e)) luego?.(e);
  }
}
const valorArea = (r: number, n: number, caras: number, tipo: TipoDano) => (c: Combate, u: Unidad, o: Unidad): number =>
  cerca(c, o, r).reduce((t, e) => t + Math.min(e.pg, (MEDIA(n + plus(u), caras) * 0.75) * (e.resiste.includes(tipo) ? 0.5 : 1) * (e.vulnerable.includes(tipo) ? 2 : 1)), 0);

const con = (u: Unidad, cambio: Partial<Ataque>): Ataque => ({ ...u.ataques[0], ...cambio });
const base = { grupo: "poderes" as const, coste: "accion" as const, apunta: "enemigo" as const };

export const HABILIDADES: Habilidad[] = [
  // ---------- FUERZA ----------
  {
    ...base, id: "torbellino", nombre: "Torbellino", texto: "Giras y golpeas a todos los enemigos que tengas al lado.",
    pide: ["fue", 13], rareza: 1, usos: 2, icono: 20, alcance: 1,
    valor: (c, u, o) => vivos(c, "enemigos").filter((e) => separacion(u, e) <= 1 || e.id === o.id).length * (MEDIA(u.ataques[0].dano[0], u.ataques[0].dano[1]) + u.ataques[0].dano[2]) * 0.65,
    hacer: ({ c, ev, u }) => {
      ev.push({ t: "gesto", id: u.id, poder: "torbellino" });
      for (const e of vivos(c, "enemigos").filter((x) => separacion(u, x) <= 1)) atacar(c, ev, u, e, con(u, { nombre: "Torbellino", distancia: false }));
      u.turno.haAtacado = true;
    },
  },
  {
    ...base, id: "seismo", nombre: "Seísmo", texto: "Golpeas el suelo: 3d8 a tu objetivo y a los de alrededor, y los derribas.",
    pide: ["fue", 15], rareza: 2, usos: 1, icono: 21, alcance: 3, valor: valorArea(1, 3, 8, "contundente"),
    hacer: (x) => area(x, "seismo", 1, 3 + plus(x.u), 8, "contundente", "fue", "Seísmo", (o) => poner(x.c, x.ev, o, "derribado")),
  },
  {
    ...base, id: "ejecutar", nombre: "Ejecutar", texto: "Un golpe brutal. Si tiene menos de la mitad de vida, daño triple.",
    pide: ["fue", 17], rareza: 3, usos: 1, icono: 22, alcance: 1, ataque: (u) => con(u, { nombre: "Ejecutar", distancia: false, dano: [u.ataques[0].dano[0] + 1, 12, u.ataques[0].dano[2]] }),
    valor: (_c, u, o) => (o.pg < o.pgMax / 2 ? 3 : 1) * (MEDIA(u.ataques[0].dano[0] + 1, 12) + u.ataques[0].dano[2]) * 0.65,
    hacer: ({ c, ev, u, objetivo: o, ventaja }) => {
      ev.push({ t: "gesto", id: u.id, poder: "espada", objetivo: o!.id });
      const at = con(u, { nombre: "Ejecutar", distancia: false, dano: [u.ataques[0].dano[0] + 1, 12, u.ataques[0].dano[2]] });
      atacar(c, ev, u, o!, at, { ventaja, multiplica: o!.pg < o!.pgMax / 2 ? 3 : 1 });
    },
  },
  // ---------- DESTREZA ----------
  {
    ...base, id: "rafaga", nombre: "Ráfaga", texto: "Tres cuchilladas seguidas al mismo enemigo.",
    pide: ["des", 13], rareza: 1, usos: 2, icono: 16, alcance: 1, ataque: (u) => con(u, { nombre: "Ráfaga", distancia: false, dano: [1, 6, Math.max(1, u.mods.des)] }),
    valor: (_c, u) => 3 * (3.5 + u.mods.des) * 0.65,
    hacer: ({ c, ev, u, objetivo: o, ventaja }) => {
      for (let i = 0; i < 3 + (u.nivel >= 7 ? 1 : 0) && enPie(o!); i++) {
        ev.push({ t: "gesto", id: u.id, poder: "espadaCorta", objetivo: o!.id });
        atacar(c, ev, u, o!, con(u, { nombre: "Ráfaga", distancia: false, dano: [1, 6, Math.max(1, u.mods.des)] }), { ventaja });
      }
      u.turno.haAtacado = true;
    },
  },
  {
    ...base, id: "sombra", nombre: "Paso sombrío", texto: "Apareces a la espalda de un enemigo y lo apuñalas con ventaja.",
    pide: ["des", 15], rareza: 2, usos: 2, icono: 23, alcance: 8, ataque: (u) => con(u, { nombre: "Paso sombrío", distancia: false, sutil: true, dano: [2, 8, Math.max(1, u.mods.des)] }),
    valor: (_c, u) => (9 + u.mods.des + (u.clase === "picaro" ? 7 : 0)) * 0.88,
    hacer: ({ c, ev, u, objetivo: o }) => {
      let sitio: Casilla | undefined, max = -1;
      for (let y = 0; y < c.alto; y++) for (let x = 0; x < c.ancho; x++) {
        const p = { x, y };
        if (!cabe(c, u, p) || separacion({ ...u, x, y }, o!) !== 1) continue;
        const d = distancia(u, p); // cuanto más lejos de donde estabas, más «a la espalda»
        if (d > max) { max = d; sitio = p; }
      }
      ev.push({ t: "gesto", id: u.id, poder: "pasoBrumoso" });
      if (sitio) { u.x = sitio.x; u.y = sitio.y; ev.push({ t: "mover", id: u.id, ruta: [sitio], modo: "magia" }); }
      ev.push({ t: "gesto", id: u.id, poder: "espadaCorta", objetivo: o!.id });
      atacar(c, ev, u, o!, con(u, { nombre: "Paso sombrío", distancia: false, sutil: true, dano: [2 + plus(u), 8, Math.max(1, u.mods.des)] }), { ventaja: true });
    },
  },
  {
    ...base, id: "lluviaDagas", nombre: "Mil dagas", texto: "Una nube de cuchillas: 4d6 al objetivo y a los de alrededor. Sangran.",
    pide: ["des", 17], rareza: 3, usos: 1, icono: 24, alcance: 8, valor: (c, u, o) => valorArea(2, 4, 6, "perforante")(c, u, o) * 1.15,
    hacer: (x) => area(x, "lluviaDagas", 2, 4 + plus(x.u), 6, "perforante", "des", "Mil dagas", (o) => { o.sangre += 3; x.ev.push({ t: "sangre", id: o.id, valor: o.sangre }); }),
  },
  // ---------- CONSTITUCIÓN ----------
  {
    ...base, id: "pielPiedra", nombre: "Piel de piedra", texto: "Ganas un escudo de 12 de vida que absorbe golpes.",
    pide: ["con", 13], rareza: 1, usos: 2, icono: 13, coste: "adicional", apunta: "yo", alcance: 0,
    valor: (c, u) => (vivos(c, "enemigos").some((e) => separacion(u, e) <= 2) && u.pgTemp <= 0 ? 7 : 0),
    hacer: ({ ev, u }) => { u.pgTemp = Math.max(u.pgTemp, 8 + u.nivel + u.mods.con); ev.push({ t: "gesto", id: u.id, poder: "escudo" }, { t: "escudo", id: u.id, valor: u.pgTemp }); },
  },
  {
    ...base, id: "embestida", nombre: "Embestida", texto: "Corres hasta 7 casillas y chocas: 3d6 y lo lanzas hacia atrás.",
    pide: ["con", 14], rareza: 2, usos: 2, icono: 25, alcance: 7, valor: (_c, u, o) => (MEDIA(3 + plus(u), 6) + u.mods.con) * 0.8 + (o.tam === 1 ? 2 : 0),
    hacer: ({ c, ev, u, objetivo: o }) => {
      const sitios: Casilla[] = [];
      for (let y = 0; y < c.alto; y++) for (let x = 0; x < c.ancho; x++) if (cabe(c, u, { x, y }) && separacion({ ...u, x, y }, o!) === 1) sitios.push({ x, y });
      const s = sitios.sort((a, b) => distancia(u, a) - distancia(u, b))[0];
      if (s && distancia(u, s) > 0) { u.x = s.x; u.y = s.y; ev.push({ t: "mover", id: u.id, ruta: [s], modo: "carga" }); }
      ev.push({ t: "gesto", id: u.id, poder: "empujar", objetivo: o!.id });
      const n = dados(c.azar, 3 + plus(u), 6) + u.mods.con + rasgo(u, "dano");
      const salva = salvar(c, ev, o!, "fue", 8 + u.competencia + u.mods.con, "Embestida");
      danar(c, ev, o!, salva ? n / 2 : n, "contundente", { origen: u });
      gastarGuardia(c, ev, o!, 2);
      if (!salva && enPie(o!) && o!.tam === 1) { empujar(c, ev, u, o!, 3); poner(c, ev, o!, "derribado"); }
    },
  },
  {
    ...base, id: "pactoSangre", nombre: "Pacto de sangre", texto: "Pierdes 6 de vida y golpeas con 4d10. Si lo matas, la recuperas toda y más.",
    pide: ["con", 16], rareza: 3, usos: 2, icono: 26, alcance: 1, puede: (_c, u) => u.pg > 8,
    ataque: (u) => con(u, { nombre: "Pacto de sangre", distancia: false, dano: [4 + plus(u), 10, u.mods.con] }),
    valor: (_c, u) => (MEDIA(4 + plus(u), 10) + u.mods.con) * 0.65 - 3,
    hacer: ({ c, ev, u, objetivo: o, ventaja }) => {
      u.pg -= 6;
      ev.push({ t: "dano", id: u.id, cantidad: 6, tipo: "fuerza", critico: false, pg: u.pg }, { t: "gesto", id: u.id, poder: "espada", objetivo: o!.id });
      atacar(c, ev, u, o!, con(u, { nombre: "Pacto de sangre", distancia: false, dano: [4 + plus(u), 10, u.mods.con] }), { ventaja });
      if (o!.muerto && !c.fin) curar(c, ev, u, 15);
    },
  },
  // ---------- INTELIGENCIA ----------
  {
    ...base, id: "cadena", nombre: "Cadena de rayos", texto: "4d6 de rayo que salta a dos enemigos más.",
    pide: ["int", 13], rareza: 1, usos: 2, icono: 27, alcance: 14,
    valor: (c, u, o) => MEDIA(4 + plus(u), 6) * 0.75 * (1 + Math.min(2, cerca(c, o, 5).length - 1) * 0.7),
    hacer: ({ c, ev, u, objetivo: o }) => {
      ev.push({ t: "gesto", id: u.id, poder: "cadena", objetivo: o!.id });
      let de = u;
      let n = dados(c.azar, 4 + plus(u), 6) + rasgo(u, "magia");
      const lista = [o!, ...vivos(c, "enemigos").filter((e) => e.id !== o!.id && separacion(e, o!) <= 5).sort((a, b) => separacion(a, o!) - separacion(b, o!)).slice(0, 2)];
      for (const e of lista) {
        ev.push({ t: "rayo", de: de.id, a: e.id });
        danar(c, ev, e, salvar(c, ev, e, "des", cdHechizos(u), "Cadena de rayos") ? n / 2 : n, "rayo", { origen: u });
        gastarGuardia(c, ev, e, 1);
        de = e; n = Math.floor(n * 0.75);
        if (c.fin) return;
      }
    },
  },
  {
    ...base, id: "bolaFuego", nombre: "Bola de fuego", texto: "Explosión de 6d6 a dos casillas a la redonda. Arden.",
    pide: ["int", 15], rareza: 3, usos: 1, icono: 28, alcance: 14, valor: valorArea(2, 6, 6, "fuego"),
    hacer: (x) => area(x, "bolaFuego", 2, 6 + plus(x.u), 6, "fuego", "des", "Bola de fuego", (o) => poner(x.c, x.ev, o, "ardiendo")),
  },
  {
    ...base, id: "vortice", nombre: "Vórtice", texto: "Un remolino junta a los enemigos y los tritura: 4d6.",
    pide: ["int", 16], rareza: 3, usos: 1, icono: 29, alcance: 12, valor: (c, u, o) => valorArea(3, 4, 6, "fuerza")(c, u, o) + 3,
    hacer: (x) => {
      const { c, ev, u, objetivo: o } = x;
      ev.push({ t: "gesto", id: u.id, poder: "vortice", objetivo: o!.id });
      const n = dados(c.azar, 4 + plus(u), 6) + rasgo(u, "magia");
      for (const e of cerca(c, o!, 3)) {
        const salva = salvar(c, ev, e, "fue", cdHechizos(u), "Vórtice");
        if (!salva && e.id !== o!.id && e.tam === 1) {
          const ruta: Casilla[] = [];
          for (let i = 0; i < 2; i++) { const p = { x: e.x + Math.sign(o!.x - e.x), y: e.y + Math.sign(o!.y - e.y) }; if (!cabe(c, e, p)) break; e.x = p.x; e.y = p.y; ruta.push(p); }
          if (ruta.length) ev.push({ t: "mover", id: e.id, ruta, modo: "empujado" });
        }
        danar(c, ev, e, salva ? n / 2 : n, "fuerza", { origen: u });
        gastarGuardia(c, ev, e, 1);
      }
    },
  },
  {
    ...base, id: "prisionHielo", nombre: "Prisión de hielo", texto: "3d8 de frío. Si no se salva, pierde su próximo turno.",
    pide: ["int", 14], rareza: 2, usos: 2, icono: 30, alcance: 12, valor: (_c, u, o) => MEDIA(3 + plus(u), 8) * 0.75 * (o.vulnerable.includes("frío") ? 2 : 1) + falla(u, o, "con") * (o.tam > 1 ? 1 : 6),
    hacer: ({ c, ev, u, objetivo: o }) => {
      ev.push({ t: "gesto", id: u.id, poder: "escarcha", objetivo: o!.id });
      const n = dados(c.azar, 3 + plus(u), 8) + rasgo(u, "magia"), salva = salvar(c, ev, o!, "con", cdHechizos(u), "Prisión de hielo");
      danar(c, ev, o!, salva ? n / 2 : n, "frío", { origen: u });
      gastarGuardia(c, ev, o!, 1);
      if (!salva && enPie(o!)) { poner(c, ev, o!, "frenado", { de: o!.id, momento: "fin" }); if (o!.tam === 1) { o!.pierdeAccion = true; poner(c, ev, o!, "congelado", { de: o!.id, momento: "fin" }); } }
    },
  },
  // ---------- SABIDURÍA ----------
  {
    ...base, id: "marea", nombre: "Marea viva", texto: "Una ola tibia cura 2d8 a todo el grupo.",
    pide: ["sab", 13], rareza: 2, usos: 1, icono: 31, apunta: "yo", alcance: 0,
    valor: (c, u) => c.unidades.filter((x) => x.bando === "heroes" && !x.muerto).reduce((t, x) => t + (x.pg <= 0 ? 12 : Math.min(x.pgMax - x.pg, 9 + u.mods.sab)), 0) * 0.55 - 6,
    hacer: ({ c, ev, u }) => {
      ev.push({ t: "gesto", id: u.id, poder: "canalizar" });
      const n = dados(c.azar, 2 + plus(u), 8) + u.mods.sab;
      for (const x of c.unidades.filter((k) => k.bando === "heroes" && !k.muerto)) if (x.pg < x.pgMax) curar(c, ev, x, n, u);
    },
  },
  {
    ...base, id: "pilarLuz", nombre: "Pilar de luz", texto: "4d8 radiante al objetivo y a los de alrededor, y cura 5 a tus aliados cercanos a él.",
    pide: ["sab", 15], rareza: 3, usos: 1, icono: 17, alcance: 12, valor: valorArea(1, 4, 8, "radiante"),
    hacer: (x) => {
      const cercaDe = amigos(x.c).filter((a) => separacion(a, x.objetivo!) <= 3);
      area(x, "pilarLuz", 1, 4 + plus(x.u), 8, "radiante", "con", "Pilar de luz");
      for (const a of cercaDe) if (!x.c.fin && a.pg < a.pgMax) curar(x.c, x.ev, a, 5, x.u);
    },
  },
  {
    ...base, id: "raices", nombre: "Zarcillos", texto: "Brotan del suelo y atrapan a tu objetivo y a los de alrededor: 2d6 y no se mueven.",
    pide: ["sab", 13], rareza: 1, usos: 2, icono: 32, alcance: 12, valor: (c, u, o) => valorArea(1, 2, 6, "perforante")(c, u, o) + cerca(c, o, 1).length * 1.5,
    hacer: (x) => area(x, "raices", 1, 2 + plus(x.u), 6, "perforante", "fue", "Zarcillos", (o) => { poner(x.c, x.ev, o, "frenado", { de: o.id, momento: "fin" }); poner(x.c, x.ev, o, "derribado"); }),
  },
  // ---------- CARISMA ----------
  {
    ...base, id: "ordenar", nombre: "¡A por él!", texto: "El aliado que más pega ataca ahora mismo a tu objetivo, con ventaja.",
    pide: ["car", 13], rareza: 1, usos: 2, icono: 3, coste: "adicional", alcance: 12,
    valor: (c, u, o) => { const a = quien(c, u, o); return a ? (MEDIA(a.at.dano[0], a.at.dano[1]) + a.at.dano[2]) * 0.85 : 0; },
    puede: (c, u) => vivos(c, "enemigos").some((o) => quien(c, u, o)),
    hacer: ({ c, ev, u, objetivo: o }) => {
      const a = quien(c, u, o!);
      if (!a) return;
      ev.push({ t: "gesto", id: u.id, poder: "intimidar" }, { t: "gesto", id: a.u.id, poder: a.at.distancia ? "saeta" : "espada", objetivo: o!.id });
      atacar(c, ev, a.u, o!, a.at, { ventaja: true });
    },
  },
  {
    ...base, id: "gritoGuerra", nombre: "Grito de guerra", texto: "Todo el grupo tiene ventaja en su próximo ataque.",
    pide: ["car", 14], rareza: 2, usos: 1, icono: 33, coste: "adicional", apunta: "yo", alcance: 0,
    valor: (c) => amigos(c).filter((a) => !tiene(a, "ayudado")).length * 2.2,
    hacer: ({ c, ev, u }) => { ev.push({ t: "gesto", id: u.id, poder: "intimidar" }); for (const a of amigos(c)) poner(c, ev, a, "ayudado", { de: a.id, momento: "fin" }); },
  },
  {
    ...base, id: "canto", nombre: "Canto hechicero", texto: "Un enemigo pasa a luchar por ti en su próximo turno. No vale con jefes.",
    pide: ["car", 16], rareza: 3, usos: 1, icono: 34, alcance: 8,
    valor: (_c, u, o) => (o.tam > 1 || tiene(o, "encantado") ? 0 : falla(u, o, "sab") * (12 + o.ataques[0].dano[0] * o.ataques[0].dano[1])),
    hacer: ({ c, ev, u, objetivo: o }) => {
      ev.push({ t: "gesto", id: u.id, poder: "intimidar", objetivo: o!.id });
      if (o!.tam > 1) { ev.push({ t: "fallo", id: o!.id }); return; }
      if (salvar(c, ev, o!, "sab", cdHechizos(u), "Canto hechicero")) ev.push({ t: "fallo", id: o!.id });
      else poner(c, ev, o!, "encantado", { de: o!.id, momento: "fin" });
    },
  },
];

/** El aliado que más daño haría a `o` desde donde está. */
function quien(c: Combate, u: Unidad, o: Unidad): { u: Unidad; at: Ataque } | undefined {
  let mejor: { u: Unidad; at: Ataque } | undefined, max = 0;
  for (const a of amigos(c)) {
    if (a.id === u.id) continue;
    const lista = [...a.ataques, ...(a.clase === "mago" ? [hechizoAtaque("Descarga de fuego", a, [a.nivel >= 5 ? 2 : 1, 10, 0], "fuego", 24)] : [])];
    for (const at of lista) {
      const n = MEDIA(at.dano[0], at.dano[1]) + at.dano[2];
      if (separacion(a, o) <= at.alcance && n > max) { max = n; mejor = { u: a, at }; }
    }
  }
  return mejor;
}

export const habilidad = (id: string): Habilidad | undefined => HABILIDADES.find((h) => h.id === id);
