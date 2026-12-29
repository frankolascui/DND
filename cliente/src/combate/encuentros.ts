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
    nombre: "Rompequillas", clase: "reyCangrejo", guardia: 6, tam: 3, pg: 150, ca: 14, mov: 4, mods: mods(5, -1, 5, -3, 1, -2), salva: ["fue", "con"],
    ataques: [at("Pinzazo", 6, [2, 6, 4], "cortante", 2)], vulnerable: ["rayo"], competencia: 3,
  },
  leviatan: {
    nombre: "Leviatán", clase: "leviatan", guardia: 8, tam: 3, pg: 190, ca: 16, mov: 4, mods: mods(5, 1, 5, 0, 3, 2), salva: ["con", "sab"],
    ataques: [at("Mordisco", 8, [2, 10, 5], "perforante", 2)], resiste: ["frío"], vulnerable: ["fuego"], competencia: 4,
  },
};

export function crearUnidad(clase: Clase, id: string, x: number, y: number, numero?: number): Unidad {
  const f = FICHAS[clase];
  const heroe = ["guerrera", "picaro", "mago", "clerigo"].includes(clase);
  return {
    tam: 1, pgTemp: 0, competencia: 2, resiste: [], vulnerable: [], estados: [], reaccion: true, iniciativa: 0, impetuEnRonda: 0,
    guardia: 0, guardiaMax: f.guardia ?? 0, nivel: 3, golpes: 1, rasgos: {}, aprendidos: [], sangre: 0, ultimoUsado: false, remato: false, muerto: false, ultimaAccionUsada: false, pierdeAccion: false, fase: 1, turnosJugados: 0,
    ...f,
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
