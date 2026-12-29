// ============================================================
// ESENCIAS: lo que aprendes al ABSORBER una criatura
// Cada criatura del juego guarda una habilidad. No piden atributos:
// usan el mejor que tengas, así que valen para cualquier héroe.
// ============================================================
import { dados } from "./azar";
import { separacion } from "./mapa";
import { atacar, curar, enPie, gastarGuardia, poner, sangrar, vivos } from "./reglas";
import { empujar } from "./poderes";
import { amigos, area, base, con, golpearA, junto, MEDIA, plus, valorArea, type Habilidad } from "./ayudas";
import type { Ataque, Combate, Evento, TipoDano, Unidad } from "./tipos";

const mejor = (u: Unidad): number => Math.max(...Object.values(u.mods));
const cd = (u: Unidad): number => 8 + u.competencia + mejor(u);
/** Un golpe que usa tu mejor atributo, sea el que sea. */
const zarpa = (u: Unidad, nombre: string, n: number, caras: number, tipo: TipoDano): Ataque =>
  con(u, { nombre, bono: u.competencia + mejor(u), distancia: false, conjuro: false, sutil: false, tipo, dano: [n + plus(u), caras, mejor(u)] });
const valorGolpe = (n: number, caras: number, k = 0.68) => (_c: Combate, u: Unidad, o: Unidad): number => Math.min(o.pg + 4, (MEDIA(n + plus(u), caras) + mejor(u)) * k);
const escudo = (ev: Evento[], u: Unidad, n: number): void => { u.pgTemp = Math.max(u.pgTemp, n); ev.push({ t: "escudo", id: u.id, valor: u.pgTemp }); };
const amenaza = (c: Combate, u: Unidad): boolean => vivos(c, "enemigos").some((e) => separacion(u, e) <= 3);
/** Salta al lado del enemigo antes de golpear. */
function saltar(c: Combate, ev: Evento[], u: Unidad, o: Unidad, lejos = false): void {
  if (separacion(u, o) <= 1 && !lejos) return;
  const s = junto(c, u, o, lejos);
  if (s) { u.x = s.x; u.y = s.y; ev.push({ t: "mover", id: u.id, ruta: [s], modo: lejos ? "magia" : "carga" }); }
}

export const ESENCIAS: Habilidad[] = [
  // ---------- Bosque ----------
  {
    ...base, id: "e-limo", nombre: "Cuerpo de limo", breve: "Escudo y te cura", texto: "Tu cuerpo se vuelve gelatina: escudo de 10 y recuperas 6 de vida.", rareza: 1, usos: 2, icono: 41, coste: "adicional", apunta: "yo", alcance: 0,
    valor: (c, u) => (amenaza(c, u) && u.pgTemp <= 0 ? 6 + (u.pg < u.pgMax * 0.7 ? 4 : 0) : 0),
    hacer: ({ c, ev, u }) => { ev.push({ t: "gesto", id: u.id, poder: "limo" }); escudo(ev, u, 7 + u.nivel); if (u.pg < u.pgMax) curar(c, ev, u, 4 + u.nivel); },
  },
  {
    ...base, id: "e-trasgo", nombre: "Bomba de trasgo", breve: "Explota en grupo", texto: "Una bomba casera: 3d6 de fuego al objetivo y a los de alrededor.", rareza: 1, usos: 2, icono: 42, alcance: 9, valor: valorArea(1, 3, 6, "fuego"),
    hacer: (x) => area(x, "bomba", 1, 3 + plus(x.u), 6, "fuego", "des", "Bomba", undefined, cd(x.u)),
  },
  {
    ...base, id: "e-huargo", nombre: "Salto feroz", breve: "Saltas y muerdes", texto: "Saltas hasta 7 casillas y muerdes: 2d10, y sangra mucho.", rareza: 2, usos: 2, icono: 43, alcance: 7,
    ataque: (u) => zarpa(u, "Salto feroz", 2, 10, "perforante"), valor: (c, u, o) => valorGolpe(2, 10)(c, u, o) + 3,
    hacer: ({ c, ev, u, objetivo: o, ventaja }) => {
      saltar(c, ev, u, o!); ev.push({ t: "gesto", id: u.id, poder: "mordisco", objetivo: o!.id });
      if (atacar(c, ev, u, o!, zarpa(u, "Salto feroz", 2, 10, "perforante"), { ventaja }).acierto && enPie(o!)) sangrar(c, ev, o!, 4, u);
    },
  },
  // ---------- Costa ----------
  {
    ...base, id: "e-ahogado", nombre: "Abrazo helado", breve: "Daña y te cura", texto: "2d10 de frío, y recuperas la mitad del daño que hagas.", rareza: 1, usos: 2, icono: 44, alcance: 1,
    ataque: (u) => zarpa(u, "Abrazo helado", 2, 10, "frío"), valor: (c, u, o) => valorGolpe(2, 10)(c, u, o) + (u.pg < u.pgMax * 0.6 ? 5 : 1),
    hacer: ({ c, ev, u, objetivo: o, ventaja }) => {
      ev.push({ t: "gesto", id: u.id, poder: "maza", objetivo: o!.id });
      const r = atacar(c, ev, u, o!, zarpa(u, "Abrazo helado", 2, 10, "frío"), { ventaja });
      if (r.dano > 0 && u.pg < u.pgMax) curar(c, ev, u, r.dano / 2);
    },
  },
  {
    ...base, id: "e-medusa", nombre: "Descarga viva", breve: "Rayo que aturde", texto: "3d8 de rayo a distancia. Si no se salva, se mueve mucho menos y ataca peor.", rareza: 2, usos: 2, icono: 45, alcance: 10,
    valor: (_c, u, o) => MEDIA(3 + plus(u), 8) * 0.75 * (o.resiste.includes("rayo") ? 0.5 : 1) * (o.vulnerable.includes("rayo") ? 2 : 1) + 2,
    hacer: (x) => { const { c, ev, u, objetivo: o } = x; ev.push({ t: "gesto", id: u.id, poder: "cadena", objetivo: o!.id }, { t: "rayo", de: u.id, a: o!.id }); golpearA(x, [o!], 3 + plus(u), 8, "rayo", "con", "Descarga viva", (e) => { poner(c, ev, e, "frenado", { de: e.id, momento: "fin" }); poner(c, ev, e, "asustado", { de: e.id, momento: "fin" }); }, cd(u)); },
  },
  {
    ...base, id: "e-cangrejo", nombre: "Caparazón", breve: "Escudo y esquivas", texto: "Escudo de 14, y hasta tu próximo turno te atacan con desventaja.", rareza: 1, usos: 1, icono: 46, coste: "adicional", apunta: "yo", alcance: 0,
    valor: (c, u) => (amenaza(c, u) && u.pgTemp <= 0 ? 8 : 0),
    hacer: ({ c, ev, u }) => { ev.push({ t: "gesto", id: u.id, poder: "escudo" }); escudo(ev, u, 11 + u.nivel); poner(c, ev, u, "esquivando", { de: u.id, momento: "inicio" }); },
  },
  {
    ...base, id: "e-farolero", nombre: "Luz fría", breve: "Cura a todos y señala", texto: "Cura 1d8 a tus aliados, y el próximo ataque contra cada enemigo cercano tiene ventaja.", rareza: 2, usos: 1, icono: 47, apunta: "yo", alcance: 0,
    valor: (c, u) => amigos(c).reduce((t, a) => t + Math.min(a.pgMax - a.pg, 4.5 + mejor(u)), 0) * 0.5 + vivos(c, "enemigos").filter((e) => separacion(e, u) <= 6).length * 1.5 - 4,
    hacer: ({ c, ev, u }) => {
      ev.push({ t: "gesto", id: u.id, poder: "canalizar" }); const n = dados(c.azar, 1 + plus(u), 8) + mejor(u);
      for (const a of amigos(c)) if (a.pg < a.pgMax) curar(c, ev, a, n, u);
      for (const e of vivos(c, "enemigos")) if (separacion(e, u) <= 6) poner(c, ev, e, "iluminado", { de: u.id, momento: "inicio" });
    },
  },
  // ---------- Tierra de la Luna Roja ----------
  {
    ...base, id: "e-ronin", nombre: "Desenvaine", breve: "Dos cortes certeros", texto: "Cruzas al enemigo como un rayo y lo cortas dos veces con ventaja: 1d10 cada una.", rareza: 2, usos: 2, icono: 48, alcance: 6,
    ataque: (u) => zarpa(u, "Desenvaine", 1, 10, "cortante"), valor: (c, u, o) => valorGolpe(1, 10, 0.85)(c, u, o) * 1.9,
    hacer: ({ c, ev, u, objetivo: o }) => {
      saltar(c, ev, u, o!, true);
      for (let i = 0; i < 2 && enPie(o!); i++) { ev.push({ t: "gesto", id: u.id, poder: "espadaCorta", objetivo: o!.id }); atacar(c, ev, u, o!, zarpa(u, "Desenvaine", 1, 10, "cortante"), { ventaja: true }); }
    },
  },
  {
    ...base, id: "e-kitsune", nombre: "Fuego de zorro", breve: "Tres llamas azules", texto: "Tres llamas buscan a tres enemigos distintos: 2d8 de fuego. Arden.", rareza: 2, usos: 2, icono: 49, alcance: 12,
    valor: (c, u, o) => MEDIA(2 + plus(u), 8) * 0.75 * Math.min(3, vivos(c, "enemigos").filter((e) => separacion(e, o) <= 8).length) * (o.resiste.includes("fuego") ? 0.6 : 1),
    hacer: (x) => {
      const { c, ev, u, objetivo: o } = x, lista = [o!, ...vivos(c, "enemigos").filter((e) => e.id !== o!.id && separacion(e, o!) <= 8).sort((a, b) => separacion(a, o!) - separacion(b, o!)).slice(0, 2)];
      for (const e of lista) ev.push({ t: "gesto", id: u.id, poder: "descarga", objetivo: e.id });
      golpearA(x, lista, 2 + plus(u), 8, "fuego", "des", "Fuego de zorro", (e) => poner(c, ev, e, "ardiendo"), cd(u));
    },
  },
  {
    ...base, id: "e-oni", nombre: "Maza de oni", breve: "Golpe que lanza lejos", texto: "Un mazazo de 4d8 que rompe 3 de guardia y lanza al enemigo por los aires.", rareza: 3, usos: 1, icono: 50, alcance: 1,
    ataque: (u) => zarpa(u, "Maza de oni", 4, 8, "contundente"), valor: (c, u, o) => valorGolpe(4, 8)(c, u, o) + 3,
    hacer: ({ c, ev, u, objetivo: o, ventaja }) => {
      ev.push({ t: "gesto", id: u.id, poder: "maza", objetivo: o!.id });
      const r = atacar(c, ev, u, o!, zarpa(u, "Maza de oni", 4, 8, "contundente"), { ventaja });
      gastarGuardia(c, ev, o!, 3);
      if (r.acierto && enPie(o!) && o!.tam === 1) { empujar(c, ev, u, o!, 4); poner(c, ev, o!, "derribado"); }
    },
  },
  // ---------- Fragua ----------
  {
    ...base, id: "e-cascote", nombre: "Puño de roca", breve: "Rompe la guardia", texto: "2d12 y rompe 4 de guardia de golpe.", rareza: 1, usos: 2, icono: 51, alcance: 1,
    ataque: (u) => zarpa(u, "Puño de roca", 2, 12, "contundente"), valor: (c, u, o) => valorGolpe(2, 12)(c, u, o) + (o.guardiaMax ? 3 : 0),
    hacer: ({ c, ev, u, objetivo: o, ventaja }) => { ev.push({ t: "gesto", id: u.id, poder: "maza", objetivo: o!.id }); atacar(c, ev, u, o!, zarpa(u, "Puño de roca", 2, 12, "contundente"), { ventaja }); gastarGuardia(c, ev, o!, 3); },
  },
  {
    ...base, id: "e-ascua", nombre: "Estallido", breve: "Ardes a tu alrededor", texto: "Explotas en llamas: 3d8 de fuego a todos los que tengas a 2 casillas. Arden.", rareza: 2, usos: 1, icono: 52, alcance: 2,
    valor: (c, u, o) => vivos(c, "enemigos").filter((e) => separacion(u, e) <= 2 || e.id === o.id).reduce((t, e) => t + MEDIA(3 + plus(u), 8) * 0.75 * (e.resiste.includes("fuego") ? 0.4 : 1), 0),
    hacer: (x) => { const { c, ev, u } = x; ev.push({ t: "gesto", id: u.id, poder: "estallido" }); golpearA(x, vivos(c, "enemigos").filter((e) => separacion(u, e) <= 2), 3 + plus(u), 8, "fuego", "des", "Estallido", (e) => poner(c, ev, e, "ardiendo"), cd(u)); },
  },
  // ---------- Ciudadela ----------
  {
    ...base, id: "e-esqueleto", nombre: "Muro de huesos", breve: "Escudo para todos", texto: "Un escudo de 9 para cada héroe del grupo.", rareza: 2, usos: 1, icono: 53, coste: "adicional", apunta: "yo", alcance: 0,
    valor: (c) => amigos(c).filter((a) => a.pgTemp <= 0).length * 2.6,
    hacer: ({ c, ev, u }) => { ev.push({ t: "gesto", id: u.id, poder: "canalizar" }); for (const a of amigos(c)) escudo(ev, a, 6 + u.nivel); },
  },
  {
    ...base, id: "e-gargola", nombre: "Caída de piedra", breve: "Caes sobre un grupo", texto: "Alzas el vuelo y caes: 3d8 a tu objetivo y a los de alrededor, y ganas un escudo de 8.", rareza: 3, usos: 1, icono: 54, alcance: 9,
    valor: (c, u, o) => valorArea(1, 3, 8, "contundente")(c, u, o) + 4,
    hacer: (x) => { const { c, ev, u, objetivo: o } = x; saltar(c, ev, u, o!); area(x, "seismo", 1, 3 + plus(u), 8, "contundente", "des", "Caída de piedra", (e) => poner(c, ev, e, "derribado"), cd(u)); if (enPie(u)) escudo(ev, u, 5 + u.nivel); },
  },
  {
    ...base, id: "e-acolito", nombre: "Mano negra", breve: "Drena a distancia", texto: "4d6 a distancia. Lo que quitas cura al aliado más herido.", rareza: 3, usos: 2, icono: 55, alcance: 10,
    valor: (c, u, o) => Math.min(o.pg + 4, MEDIA(4 + plus(u), 6) * 0.75) + (amigos(c).some((a) => a.pg < a.pgMax * 0.6) ? 6 : 1),
    hacer: (x) => {
      const { c, ev, u, objetivo: o } = x, antes = o!.pg; ev.push({ t: "gesto", id: u.id, poder: "proyectil", objetivo: o!.id });
      golpearA(x, [o!], 4 + plus(u), 6, "fuerza", "con", "Mano negra", undefined, cd(u));
      const a = amigos(c).sort((p, q) => p.pg / p.pgMax - q.pg / q.pgMax)[0];
      if (a && a.pg < a.pgMax && !c.fin) curar(c, ev, a, (antes - Math.max(0, o!.pg)) / 2);
    },
  },
  // ---------- Jefes: solo se consiguen venciéndolos ----------
  {
    ...base, id: "e-reyLimo", nombre: "Devorarlo todo", breve: "Los engulle y te cura", texto: "Una ola de limo engulle a todos en una zona grande: 5d8 de ácido. Te cura 4 por cada uno.", rareza: 4, usos: 1, icono: 56, alcance: 9, valor: valorArea(2, 5, 8, "ácido"),
    hacer: (x) => { const n = vivos(x.c, "enemigos").filter((e) => separacion(e, x.objetivo!) <= 2).length; area(x, "olaLimo", 2, 5 + plus(x.u), 8, "ácido", "con", "Devorarlo todo", (e) => poner(x.c, x.ev, e, "frenado", { de: e.id, momento: "fin" }), cd(x.u)); if (enPie(x.u) && x.u.pg < x.u.pgMax) curar(x.c, x.ev, x.u, n * 4); },
  },
  {
    ...base, id: "e-reyCangrejo", nombre: "Pinza colosal", breve: "Un golpe descomunal", texto: "8d8 a un solo enemigo.", rareza: 4, usos: 1, icono: 57, alcance: 2,
    ataque: (u) => zarpa(u, "Pinza colosal", 8, 8, "cortante"), valor: valorGolpe(8, 8, 0.7),
    hacer: ({ c, ev, u, objetivo: o, ventaja }) => { ev.push({ t: "gesto", id: u.id, poder: "maza", objetivo: o!.id }); atacar(c, ev, u, o!, zarpa(u, "Pinza colosal", 8, 8, "cortante"), { ventaja }); },
  },
  {
    ...base, id: "e-shogun", nombre: "Mil cortes", breve: "Cortas a todos", texto: "Desapareces y cortas a todos los enemigos a 7 casillas: 5d6 a cada uno.", rareza: 4, usos: 1, icono: 58, alcance: 7,
    valor: (c, u) => vivos(c, "enemigos").filter((e) => separacion(e, u) <= 7).reduce((t, e) => t + Math.min(e.pg, MEDIA(5 + plus(u), 6) * 0.8), 0),
    hacer: (x) => { const l = vivos(x.c, "enemigos").filter((e) => separacion(e, x.u) <= 7); x.ev.push({ t: "gesto", id: x.u.id, poder: "milCortes" }); golpearA(x, l, 5 + plus(x.u), 6, "cortante", "des", "Mil cortes", (e) => sangrar(x.c, x.ev, e, 3, x.u), cd(x.u)); },
  },
  {
    ...base, id: "e-coloso", nombre: "Terremoto", breve: "Tiembla media sala", texto: "4d10 en una zona enorme y todos al suelo.", rareza: 4, usos: 1, icono: 59, alcance: 8, valor: valorArea(3, 4, 10, "contundente"),
    hacer: (x) => area(x, "seismo", 3, 4 + plus(x.u), 10, "contundente", "fue", "Terremoto", (e) => poner(x.c, x.ev, e, "derribado"), cd(x.u)),
  },
  {
    ...base, id: "e-dragon", nombre: "Aliento negro", breve: "Fuego de dragón", texto: "7d8 de fuego de dragón en una zona grande. Todo arde.", rareza: 4, usos: 1, icono: 60, alcance: 12, valor: valorArea(2, 7, 8, "fuego"),
    hacer: (x) => area(x, "bolaFuego", 2, 7 + plus(x.u), 8, "fuego", "des", "Aliento negro", (e) => poner(x.c, x.ev, e, "ardiendo"), cd(x.u)),
  },
  {
    ...base, id: "e-leviatan", nombre: "Marea negra", breve: "Congela una zona", texto: "6d8 de frío en una zona grande, y los deja clavados.", rareza: 4, usos: 1, icono: 61, alcance: 12, valor: valorArea(3, 6, 8, "frío"),
    hacer: (x) => area(x, "vortice", 3, 6 + plus(x.u), 8, "frío", "con", "Marea negra", (e) => poner(x.c, x.ev, e, "frenado", { de: e.id, momento: "fin" }), cd(x.u)),
  },
];

/** Qué habilidad guarda cada criatura. */
export const esenciaDe = (clase: string): string | undefined => ESENCIAS.find((e) => e.id === `e-${clase}`)?.id;
