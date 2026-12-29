// ============================================================
// LINAJES: en qué se convierte un héroe al evolucionar
// A nivel 5 eliges linaje. A nivel 8, o llevas el tuyo a su forma
// final, o mezclas con otro. Absorber criaturas te abre las suyas.
// ============================================================
import type { Rasgos } from "../combate/tipos";

export interface Linaje {
  id: string; nombre: string; texto: string; icono: number; color: string;
  rasgos: Rasgos;
  de?: string;                           // forma final de otro linaje
  bichos: string[];                      // absorber a uno de estos lo pone a tu alcance
}
const l = (id: string, nombre: string, icono: number, color: string, texto: string, rasgos: Rasgos, bichos: string[], de?: string): Linaje => ({ id, nombre, icono, color, texto, rasgos, bichos, de });

export const LINAJES: Linaje[] = [
  l("limo", "Sangre de limo", 41, "#5ac8ff", "Tu cuerpo se amolda: recibes 2 menos de cada golpe y recuperas 2 de vida por turno.", { resiste: 2, regenera: 2 }, ["limo", "medusa", "reyLimo"]),
  l("lupino", "Sangre de lobo", 43, "#c8d4e8", "+2 de movimiento y +4 de daño si tienes un aliado al lado.", { mov: 2, manada: 4 }, ["huargo"]),
  l("oni", "Sangre de oni", 50, "#ff5a4a", "Te salen cuernos: +4 de daño con armas y +10 de vida.", { dano: 4, pg: 10 }, ["oni", "cascote", "shogun", "coloso"]),
  l("zorro", "Sangre de zorro", 49, "#ff9ad8", "+4 de daño con magia y +1 uso de tus habilidades.", { magia: 4, usos: 1 }, ["kitsune", "acolito", "farolero"]),
  l("piedra", "Sangre de piedra", 54, "#a8b0c0", "Tu piel se endurece: +2 a la defensa y devuelves 3 de daño de cerca.", { ca: 2, espinas: 3 }, ["gargola", "cangrejo", "reyCangrejo"]),
  l("hueso", "Sangre fría", 53, "#e8e4c8", "Una vez por combate no caes: te quedas a 1. Además, +8 de vida.", { ultimo: 1, pg: 8 }, ["esqueleto", "ahogado"]),
  l("sombra", "Sangre de sombra", 48, "#8a6af0", "Haces crítico también con un 19 y paras mejor (+2).", { critico: 1, parada: 2 }, ["ronin", "trasgo"]),
  l("dragon", "Sangre de dragón", 60, "#ffa83a", "Tus ataques prenden fuego y hacen 2 más de daño.", { quema: 1, dano: 2, magia: 2 }, ["dragon", "ascua", "leviatan"]),
  // ---------- Formas finales ----------
  l("limo2", "Limo primigenio", 56, "#5af0ff", "3 menos de cada golpe, +4 de vida por turno y +15 de vida.", { resiste: 3, regenera: 4, pg: 15 }, [], "limo"),
  l("lupino2", "Señor de la manada", 43, "#ffffff", "+2 de movimiento, +6 de daño con aliados al lado y robas 3 de vida.", { mov: 2, manada: 6, robo: 3 }, [], "lupino"),
  l("oni2", "Rey oni", 58, "#ff2a2a", "+7 de daño, +20 de vida y rompes 1 punto más de guardia.", { dano: 7, pg: 20, guardia: 1 }, [], "oni"),
  l("zorro2", "Zorro de nueve colas", 49, "#ffc8f0", "+7 de magia, +1 uso de habilidades y +1 hechizo de cada nivel.", { magia: 7, usos: 1, espacios: 1 }, [], "zorro"),
  l("piedra2", "Coloso viviente", 59, "#d8e0f0", "+3 a la defensa, devuelves 6 de daño y +12 de vida.", { ca: 3, espinas: 6, pg: 12 }, [], "piedra"),
  l("hueso2", "Sin muerte", 53, "#fff8a8", "+25 de vida, +3 por turno y +2 a las salvaciones.", { pg: 25, regenera: 3, salva: 2 }, [], "hueso"),
  l("sombra2", "Filo de medianoche", 48, "#b48aff", "Crítico con 2 puntos menos, +2d8 en críticos y +3 para parar.", { critico: 2, danoCritico: 2, parada: 3 }, [], "sombra"),
  l("dragon2", "Dragón encarnado", 60, "#ff7a1a", "+6 de daño con todo, +15 de vida y +1 a la defensa.", { dano: 6, magia: 6, pg: 15, ca: 1 }, [], "dragon"),
];
export const linaje = (id: string): Linaje | undefined => LINAJES.find((x) => x.id === id);
