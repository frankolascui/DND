// ============================================================
// ENCUENTROS: quién pelea, dónde y con qué números
// Aquí los héroes son de nivel 3. Los enemigos son de prueba:
// están inventados para la arena y no salen en la historia.
// ============================================================
import { conFichas, turnoVacio } from "./motor";
import type { Ataque, Clase, Combate, ObjetoEscenario, Unidad } from "./tipos";

type Ficha = Pick<Unidad, "nombre" | "clase" | "ca" | "mov" | "mods" | "salva" | "ataques"> & Partial<Unidad> & { pg: number };

const at = (nombre: string, bono: number, dano: Ataque["dano"], tipo: Ataque["tipo"], alcance = 1, extra: Partial<Ataque> = {}): Ataque =>
  ({ nombre, bono, dano, tipo, alcance, ...extra });
const mods = (fue: number, des: number, con: number, int: number, sab: number, car: number) => ({ fue, des, con, int, sab, car });

export const FICHAS: Record<Clase, Ficha> = {
  guerrera: {
    nombre: "Guerrera", clase: "guerrera", pg: 28, ca: 16, mov: 6, mods: mods(3, 1, 2, -1, 1, 1), salva: ["fue", "con"],
    ataques: [at("Espada larga", 5, [1, 8, 5], "cortante")], usos: { segundoAliento: 2, oleada: 1, pociones: 1 },
  },
  picaro: {
    nombre: "Pícaro", clase: "picaro", pg: 24, ca: 15, mov: 6, mods: mods(-1, 3, 2, 1, 1, 1), salva: ["des", "int"],
    ataques: [
      at("Espada corta", 5, [1, 6, 3], "perforante", 1, { sutil: true }),
      at("Daga lanzada", 5, [1, 4, 3], "perforante", 6, { sutil: true, distancia: true }),
      at("Segundo filo", 5, [1, 4, 0], "perforante", 1, { sutil: true }),
    ],
    usos: { pociones: 1 },
  },
  mago: {
    nombre: "Mago", clase: "mago", pg: 20, ca: 15, mov: 6, mods: mods(-1, 2, 2, 3, 1, 0), salva: ["int", "sab"],
    ataques: [at("Bastón", 1, [1, 6, -1], "contundente")], espacios: [4, 2], usos: { pociones: 1 },
  },
  clerigo: {
    nombre: "Clérigo", clase: "clerigo", pg: 24, ca: 16, mov: 6, mods: mods(2, 0, 2, 0, 3, 1), salva: ["sab", "car"],
    ataques: [at("Maza", 4, [1, 6, 2], "contundente")], espacios: [4, 2], usos: { canalizar: 1, pociones: 1 },
  },
  cascote: {
    nombre: "Cascote", clase: "cascote", guardia: 3, pg: 18, ca: 13, mov: 5, mods: mods(2, 0, 2, -4, 0, -3), salva: [],
    ataques: [at("Pedrada", 4, [1, 8, 2], "contundente")],
  },
  ascua: {
    nombre: "Ascua", clase: "ascua", pg: 10, ca: 12, mov: 5, mods: mods(-2, 2, 0, -3, 0, -2), salva: [],
    ataques: [at("Chispazo", 4, [1, 6, 1], "fuego", 8, { distancia: true })], resiste: ["fuego"], vulnerable: ["frío"],
  },
  coloso: {
    nombre: "Coloso de brasas", clase: "coloso", guardia: 6, tam: 3, pg: 150, ca: 15, mov: 4, mods: mods(5, -1, 4, -2, 1, 0), salva: ["con"],
    ataques: [at("Puñetazo", 7, [2, 8, 5], "contundente", 2)], resiste: ["fuego"], vulnerable: ["frío"], competencia: 3,
  },
  // ---------- Solo en la expedición ----------
  ahogado: {
    nombre: "Ahogado", clase: "ahogado", guardia: 2, pg: 22, ca: 12, mov: 5, mods: mods(2, 0, 2, -3, 0, -2), salva: [],
    ataques: [at("Zarpazo", 4, [1, 8, 2], "cortante")], vulnerable: ["rayo"],
  },
  medusa: {
    nombre: "Medusa", clase: "medusa", pg: 12, ca: 12, mov: 5, mods: mods(-2, 2, 0, -3, 1, -1), salva: [],
    ataques: [at("Descarga", 4, [1, 6, 2], "rayo", 8, { distancia: true })], resiste: ["rayo", "frío"], vulnerable: ["cortante"],
  },
  cangrejo: {
    nombre: "Cangrejo", clase: "cangrejo", guardia: 5, pg: 24, ca: 15, mov: 4, mods: mods(3, -1, 3, -4, 0, -4), salva: ["fue"],
    ataques: [at("Pinza", 5, [1, 10, 3], "contundente")], vulnerable: ["contundente"],
  },
  farolero: {
    nombre: "Farolero", clase: "farolero", guardia: 2, pg: 22, ca: 13, mov: 5, mods: mods(0, 1, 1, 2, 2, 2), salva: ["sab"],
    ataques: [at("Luz fría", 5, [1, 8, 2], "frío", 9, { distancia: true })], resiste: ["frío"], vulnerable: ["fuego"],
  },
  reyCangrejo: {
    nombre: "Rompequillas", clase: "reyCangrejo", guardia: 6, tam: 3, pg: 158, ca: 14, mov: 4, mods: mods(5, -1, 5, -3, 1, -2), salva: ["fue", "con"],
    ataques: [at("Pinzazo", 6, [2, 6, 4], "cortante", 2)], vulnerable: ["rayo"], competencia: 3,
  },
  leviatan: {
    nombre: "Leviatán", clase: "leviatan", guardia: 8, tam: 3, pg: 190, ca: 16, mov: 4, mods: mods(5, 1, 5, 0, 3, 2), salva: ["con", "sab"],
    ataques: [at("Mordisco", 8, [2, 10, 5], "perforante", 2)], resiste: ["frío"], vulnerable: ["fuego"], competencia: 4,
  },
  // ---------- Bosque ----------
  limo: {
    nombre: "Limo", clase: "limo", pg: 17, ca: 10, mov: 4, mods: mods(1, -1, 3, -4, 0, -3), salva: ["con"],
    ataques: [at("Chapuzón", 4, [1, 8, 1], "ácido")], resiste: ["perforante"], vulnerable: ["frío"],
  },
  trasgo: {
    nombre: "Trasgo", clase: "trasgo", pg: 13, ca: 13, mov: 6, mods: mods(-1, 3, 0, 0, 0, -1), salva: ["des"],
    ataques: [at("Flecha torcida", 4, [1, 6, 2], "perforante", 8, { distancia: true })], vulnerable: ["fuego"],
  },
  huargo: {
    nombre: "Huargo", clase: "huargo", guardia: 2, pg: 22, ca: 13, mov: 8, mods: mods(3, 2, 2, -3, 1, -2), salva: ["des"],
    ataques: [at("Dentellada", 5, [1, 8, 2], "perforante")], rasgos: { manada: 2 },
  },
  reyLimo: {
    nombre: "Rey Limo", clase: "reyLimo", guardia: 6, tam: 3, pg: 126, ca: 12, mov: 4, mods: mods(4, -1, 6, -2, 1, 2), salva: ["fue", "con"],
    ataques: [at("Golpetazo", 6, [2, 6, 4], "ácido", 2)], resiste: ["perforante"], vulnerable: ["frío"], competencia: 3,
  },
  // ---------- Tierra de la Luna Roja ----------
  ronin: {
    nombre: "Ronin", clase: "ronin", guardia: 4, pg: 22, ca: 14, mov: 6, mods: mods(2, 3, 2, 0, 1, 1), salva: ["des"],
    ataques: [at("Katana", 5, [1, 10, 2], "cortante")], rasgos: { contragolpe: 1 },
  },
  kitsune: {
    nombre: "Kitsune", clase: "kitsune", pg: 15, ca: 13, mov: 6, mods: mods(-1, 3, 1, 2, 2, 3), salva: ["sab"],
    ataques: [at("Fuego fatuo", 5, [1, 8, 1], "fuego", 9, { distancia: true })], resiste: ["fuego"], vulnerable: ["radiante"],
  },
  oni: {
    nombre: "Oni", clase: "oni", guardia: 4, pg: 30, ca: 13, mov: 5, mods: mods(4, 0, 3, -1, 0, 1), salva: ["fue"],
    ataques: [at("Kanabo", 5, [1, 12, 3], "contundente")], vulnerable: ["radiante"],
  },
  shogun: {
    nombre: "Shogun Oni", clase: "shogun", guardia: 7, tam: 3, pg: 152, ca: 15, mov: 5, mods: mods(5, 2, 4, 1, 2, 4), salva: ["fue", "sab"],
    ataques: [at("Nodachi", 7, [2, 8, 5], "cortante", 2)], vulnerable: ["radiante"], competencia: 3,
  },
  // ---------- Ciudadela del Dragón ----------
  esqueleto: {
    nombre: "Esqueleto", clase: "esqueleto", guardia: 3, pg: 19, ca: 14, mov: 5, mods: mods(2, 1, 2, -2, 0, -2), salva: [],
    ataques: [at("Espada vieja", 4, [1, 8, 2], "cortante")], rasgos: { ultimo: 1 }, resiste: ["perforante"], vulnerable: ["contundente", "radiante"],
  },
  gargola: {
    nombre: "Gárgola", clase: "gargola", guardia: 4, pg: 25, ca: 15, mov: 7, mods: mods(3, 1, 3, -2, 0, -2), salva: ["con"],
    ataques: [at("Garras", 5, [1, 10, 2], "cortante")], resiste: ["cortante"], vulnerable: ["contundente"],
  },
  acolito: {
    nombre: "Acólito", clase: "acolito", guardia: 1, pg: 19, ca: 13, mov: 5, mods: mods(0, 1, 1, 3, 2, 2), salva: ["int"],
    ataques: [at("Llama negra", 5, [1, 8, 2], "fuerza", 9, { distancia: true })], vulnerable: ["radiante"],
  },
  dragon: {
    nombre: "Dragón de Ébano", clase: "dragon", guardia: 8, tam: 3, pg: 188, ca: 16, mov: 5, mods: mods(6, 1, 5, 2, 3, 4), salva: ["con", "des"],
    ataques: [at("Mordisco", 8, [2, 10, 5], "perforante", 2)], resiste: ["fuego"], vulnerable: ["frío"], competencia: 4,
  },
};

export function crearUnidad(clase: Clase, id: string, x: number, y: number, numero?: number): Unidad {
  const f = FICHAS[clase];
  const heroe = ["guerrera", "picaro", "mago", "clerigo"].includes(clase);
  return {
    tam: 1, pgTemp: 0, competencia: 2, estados: [], reaccion: true, iniciativa: 0, impetuEnRonda: 0,
    guardia: 0, guardiaMax: f.guardia ?? 0, nivel: 3, golpes: 1, aprendidos: [], rangos: {}, usado: {}, sangre: 0, ultimoUsado: false, remato: false, muerto: false, ultimaAccionUsada: false, pierdeAccion: false, fase: 1, turnosJugados: 0,
    ...f, rasgos: { ...(f.rasgos ?? {}) }, resiste: [...(f.resiste ?? [])], vulnerable: [...(f.vulnerable ?? [])],
    id, x, y, pgMax: f.pg, bando: heroe ? "heroes" : "enemigos",
    nombre: numero ? `${f.nombre} ${numero}` : f.nombre,
    // Copias: si no, dos unidades compartirían la misma lista.
    espacios: [...(f.espacios ?? [])], usos: { ...(f.usos ?? {}) }, turno: turnoVacio(), muerte: { exitos: 0, fallos: 0, estable: false },
  };
}

conFichas(crearUnidad); // el motor las necesita para los refuerzos de los jefes

export interface Encuentro {
  id: string; nombre: string; texto: string;
  enemigos: [Clase, number, number][];
  objetos: Omit<ObjetoEscenario, "usado">[];
  vida?: number;                         // multiplica la vida de los enemigos
}

export const ANCHO = 20, ALTO = 8;

export const OBJETOS: Encuentro["objetos"] = [
  { id: "columna1", tipo: "columna", x: 7, y: 1 },
  { id: "columna2", tipo: "columna", x: 7, y: 6 },
  { id: "brasero1", tipo: "brasero", x: 10, y: 2 },
  { id: "brasero2", tipo: "brasero", x: 10, y: 5 },
  { id: "brasero3", tipo: "brasero", x: 18, y: 0 },
];

export const ENCUENTROS: Encuentro[] = [
  {
    id: "entrenamiento", nombre: "Entrenamiento", texto: "Tres cascotes. Empieza aquí.",
    enemigos: [["cascote", 9, 2], ["cascote", 9, 4], ["cascote", 11, 5]], objetos: OBJETOS,
  },
  {
    id: "escaramuza", nombre: "Escaramuza", texto: "Cuatro cascotes y dos ascuas. Para aprender a moverte y atacar.",
    enemigos: [["cascote", 12, 2], ["cascote", 12, 5], ["cascote", 14, 3], ["cascote", 14, 5], ["ascua", 16, 1], ["ascua", 16, 6]], objetos: OBJETOS,
  },
  {
    id: "coloso", nombre: "El Coloso", texto: "Un jefe con golpes anunciados y dos fases. Aquí hace falta jugar en equipo.",
    enemigos: [["coloso", 13, 3], ["cascote", 11, 1], ["cascote", 11, 7], ["ascua", 17, 1], ["ascua", 17, 6]], objetos: OBJETOS,
  },
];

export type Dificultad = "facil" | "normal";
/** En fácil los enemigos aguantan menos y pegan más flojo; en normal, al revés. Las reglas son las mismas. */
export const AJUSTE: Record<Dificultad, { vida: number; dano: number }> = { facil: { vida: 0.75, dano: 0.6 }, normal: { vida: 1.2, dano: 1.25 } };

export function crearCombate(id: string, semilla: number, dificultad: Dificultad = "normal"): Combate {
  const e = ENCUENTROS.find((x) => x.id === id);
  if (!e) throw new Error(`No existe el encuentro ${id}`);
  const cuenta: Partial<Record<Clase, number>> = {};
  const enemigos = e.enemigos.map(([clase, x, y], i) => {
    const varios = e.enemigos.filter((q) => q[0] === clase).length > 1;
    cuenta[clase] = (cuenta[clase] ?? 0) + 1;
    return crearUnidad(clase, `e${i + 1}`, x, y, varios ? cuenta[clase] : undefined);
  });
  for (const x of enemigos) x.pg = x.pgMax = Math.round(x.pgMax * AJUSTE[dificultad].vida * (e.vida ?? 1));
  const heroes = (["guerrera", "picaro", "mago", "clerigo"] as Clase[]).map((k, i) => crearUnidad(k, k, SALIDA[i].x, SALIDA[i].y));
  return montarCombate(semilla, [...heroes, ...enemigos], e.objetos, AJUSTE[dificultad].dano);
}

/** Dónde empieza cada héroe. */
export const SALIDA = [{ x: 4, y: 3 }, { x: 4, y: 5 }, { x: 2, y: 4 }, { x: 2, y: 2 }];

/** Un combate con quien tú quieras: lo usan la arena y la expedición. */
export function montarCombate(semilla: number, unidades: Unidad[], objetos: Encuentro["objetos"], danoAHeroes: number, inspiracion = 3): Combate {
  return {
    azar: { semilla }, ancho: ANCHO, alto: ALTO, unidades,
    objetos: objetos.map((o) => ({ ...o, usado: false })),
    lava: [], orden: [], indice: 0, ronda: 0, impetu: 0, inspiracion, suma: 0, repite: false, conjuntos: 0, danoAHeroes, ultimaAccion: [],
  };
}
