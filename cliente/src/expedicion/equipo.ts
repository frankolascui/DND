// ============================================================
// EQUIPO: un arma, una armadura y un amuleto por héroe
// Cualquiera puede llevar cualquier cosa. `afin` cambia el atributo
// con el que pegas: así una maga puede golpear con su INT.
// ============================================================
import type { Atributo, Rasgos, TipoDano } from "../combate/tipos";
import type { Rareza } from "./talentos";

export type Ranura = "arma" | "armadura" | "amuleto";
export interface Objeto {
  id: string; nombre: string; ranura: Ranura; rareza: Rareza; texto: string; rasgos: Rasgos;
  afin?: Atributo; tipo?: TipoDano;
}
const o = (ranura: Ranura) => (id: string, nombre: string, rareza: Rareza, texto: string, rasgos: Rasgos, extra: Partial<Objeto> = {}): Objeto =>
  ({ id, nombre, ranura, rareza, texto, rasgos, ...extra });
const arma = o("arma"), armadura = o("armadura"), amuleto = o("amuleto");

export const EQUIPO: Objeto[] = [
  arma("garfio", "Garfio de estibador", 1, "+2 de daño con armas.", { dano: 2 }),
  arma("varaSalada", "Vara salada", 1, "+2 de daño con magia.", { magia: 2 }),
  arma("fisga", "Fisga", 1, "+1 a acertar y +1 de daño.", { acierto: 1, dano: 1 }),
  arma("remo", "Remo herrado", 1, "Rompe 1 punto más de guardia.", { guardia: 1 }),
  arma("cuchilloEspinas", "Cuchillo de espinas", 2, "Hace sangrar.", { sangra: 1, dano: 1 }),
  arma("anclaRota", "Media ancla", 2, "+5 de daño, -1 de movimiento.", { dano: 5, mov: -1 }),
  arma("candil", "Candil de aceite", 2, "Tus ataques prenden fuego.", { quema: 1, magia: 1 }),
  arma("arponFrio", "Arpón de escarcha", 2, "Tus ataques frenan. Daño de frío.", { hiela: 1, dano: 2 }, { tipo: "frío" }),
  arma("hojaCuerda", "Hoja del erudito", 2, "Pegas con tu INT. +2 de daño.", { dano: 2, magia: 1 }, { afin: "int" }),
  arma("florete", "Florete de gala", 2, "Pegas con tu CAR. +1 a acertar.", { acierto: 1, dano: 1 }, { afin: "car" }),
  arma("cayado", "Cayado de sal", 2, "Pegas con tu SAB. Curas 3 más.", { cura: 3, dano: 1 }, { afin: "sab" }),
  arma("martilloPerla", "Martillo de perla", 3, "Rompe 2 más de guardia y +8 al romperla.", { guardia: 2, rompe: 8, dano: 2 }),
  arma("colmillo", "Colmillo de morena", 3, "Sangrado fuerte y crítico con 19.", { sangra: 2, critico: 1 }),
  arma("cetroRayo", "Cetro de tormenta", 3, "+3 de magia. El rayo salta a otro enemigo.", { magia: 3, rayo: 2 }),
  arma("brasaEterna", "Brasa que no se apaga", 3, "Quema y +5 de daño. Daño de fuego.", { quema: 1, dano: 5, magia: 5 }, { tipo: "fuego" }),
  arma("segadora", "Segadora de mareas", 4, "+6 de daño y otra acción cuando matas.", { dano: 6, magia: 6, rematar: 1 }),
  arma("lagrima", "Lágrima del fondo", 4, "+8 de magia, +2 a acertar, +1 uso de habilidades.", { magia: 8, acierto: 2, usos: 1 }),

  armadura("chaleco", "Chaleco de corcho", 1, "+7 de vida.", { pg: 7 }),
  armadura("cotaRed", "Cota de red", 1, "+1 a la defensa.", { ca: 1 }),
  armadura("botas", "Botas de marea baja", 1, "+2 de movimiento.", { mov: 2 }),
  armadura("capote", "Capote encerado", 1, "Empiezas con un escudo de 6.", { inicio: 6 }),
  armadura("caparazon", "Caparazón", 2, "+2 a la defensa.", { ca: 2 }),
  armadura("erizada", "Coraza de erizo", 2, "Devuelve 4 de daño de cerca.", { espinas: 4, pg: 5 }),
  armadura("tunicaBruma", "Túnica de bruma", 2, "+2 de magia y +1 a la defensa.", { magia: 2, ca: 1 }),
  armadura("piel", "Piel de foca", 2, "+2 a salvaciones y +6 de vida.", { salva: 2, pg: 6 }),
  armadura("buzo", "Escafandra", 3, "Recibes 3 menos de cada golpe. -1 de movimiento.", { resiste: 3, pg: 10, mov: -1 }),
  armadura("coralVivo", "Coral vivo", 3, "Recuperas 3 de vida cada turno.", { regenera: 3, pg: 8 }),
  armadura("mantoSombra", "Manto sin luz", 3, "Ventaja la primera ronda y +2 a la defensa.", { primero: 1, ca: 2 }),
  armadura("escamas", "Escamas del fondo", 4, "+3 a la defensa, +18 de vida, +2 a salvaciones.", { ca: 3, pg: 18, salva: 2 }),

  amuleto("moneda", "Moneda doblada", 1, "+30 % de ecos.", { ecos: 30 }),
  amuleto("cascabel", "Cascabel", 1, "+1 repetición de tirada.", { fortuna: 1 }),
  amuleto("frascoCristal", "Frasco de cristal", 1, "+1 frasco.", { frascos: 1 }),
  amuleto("nudo", "Nudo marinero", 1, "+1 a salvaciones y +4 de vida.", { salva: 1, pg: 4 }),
  amuleto("perlaRoja", "Perla roja", 2, "Recuperas 2 de vida por golpe.", { robo: 2 }),
  amuleto("diente", "Diente de tiburón", 2, "Crítico con 19 y +1d8.", { critico: 1, danoCritico: 1 }),
  amuleto("silbato", "Silbato de contramaestre", 2, "2 de Ímpetu inicial.", { impetu: 2 }),
  amuleto("caracola", "Caracola", 2, "+1 uso de tus habilidades.", { usos: 1 }),
  amuleto("brujula", "Brújula rota", 2, "Cartas mejores al subir de nivel.", { suerte: 1, fortuna: 1 }),
  amuleto("corazonSal", "Corazón de sal", 3, "Una vez por combate no caes.", { ultimo: 1, pg: 5 }),
  amuleto("ojoAhogado", "Ojo de cristal", 3, "+2 a acertar y +7 contra jefes.", { acierto: 2, gigante: 7 }),
  amuleto("reloj", "Reloj parado", 3, "Contragolpe y +1 a la defensa.", { contragolpe: 3, ca: 1 }),
  amuleto("estrella", "Estrella del norte", 4, "+3 a acertar, 3 de Ímpetu y +2 repeticiones.", { acierto: 3, impetu: 3, fortuna: 2 }),
];
/** Objetos que se inventan en la campaña. */
const INVENTADOS = new Map<string, Objeto>();
export const inventarObjeto = (o: Objeto): void => { INVENTADOS.set(o.id, o); };
export const objeto = (id: string): Objeto | undefined => EQUIPO.find((x) => x.id === id) ?? INVENTADOS.get(id);
export const PRECIO: Record<Rareza, number> = { 1: 40, 2: 75, 3: 130, 4: 220 };
