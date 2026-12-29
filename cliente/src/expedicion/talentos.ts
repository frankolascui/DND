// ============================================================
// TALENTOS: mejoras pasivas que se eligen en cartas al subir de nivel
// Cualquier héroe puede coger cualquiera si llega al atributo que pide.
// Los de `tras` son FUSIONES: solo salen si ya tienes los otros dos.
// ============================================================
import type { Atributo, Rasgos } from "../combate/tipos";

export type Rareza = 1 | 2 | 3 | 4;      // común, raro, épico, legendario
export interface Talento {
  id: string; nombre: string; texto: string; rareza: Rareza; icono: number;
  pide?: [Atributo, number];
  tras?: [string, string];
  rasgos: Rasgos;
}
const t = (id: string, nombre: string, rareza: Rareza, icono: number, texto: string, rasgos: Rasgos, pide?: Talento["pide"], tras?: Talento["tras"]): Talento =>
  ({ id, nombre, rareza, icono, texto, rasgos, pide, tras });

export const TALENTOS: Talento[] = [
  // ---------- Sin requisitos: siempre sirven ----------
  t("aguante", "Aguante", 1, 12, "+8 de vida máxima.", { pg: 8 }),
  t("pulso", "Pulso firme", 1, 0, "+1 a acertar.", { acierto: 1 }),
  t("filo", "Filo cuidado", 1, 0, "+2 de daño con armas.", { dano: 2 }),
  t("chispaInterior", "Chispa interior", 1, 8, "+2 de daño con magia.", { magia: 2 }),
  t("pasoLigero", "Paso ligero", 1, 4, "+2 casillas de movimiento.", { mov: 2 }),
  t("cantimplora", "Cantimplora", 1, 2, "+1 frasco.", { frascos: 1 }),
  t("rebuscar", "Rebuscar", 1, 35, "+25 % de ecos para el grupo.", { ecos: 25 }),
  t("corazonada", "Corazonada", 1, 5, "+1 repetición de tirada por combate.", { fortuna: 1 }),
  // ---------- FUERZA ----------
  t("demoledor", "Demoledor", 1, 7, "Tus golpes rompen 1 punto más de guardia.", { guardia: 1 }, ["fue", 13]),
  t("brazo", "Brazo de ancla", 2, 0, "+4 de daño con armas.", { dano: 4 }, ["fue", 15]),
  t("cazagigantes", "Cazagigantes", 2, 22, "+6 de daño contra jefes.", { gigante: 6 }, ["fue", 14]),
  t("quebrar", "Quebrar", 2, 7, "+8 de daño cuando rompes una guardia.", { rompe: 8 }, ["fue", 14]),
  t("imparable", "Imparable", 3, 6, "Si matas a alguien, ganas otra acción. Una vez por turno.", { rematar: 1 }, ["fue", 17]),
  // ---------- DESTREZA ----------
  t("filoSangrante", "Filo sangrante", 2, 26, "Tus ataques hacen sangrar. Al llenarse, revienta.", { sangra: 2 }, ["des", 14]),
  t("ojoAgudo", "Ojo agudo", 2, 5, "Haces crítico también con un 19.", { critico: 1 }, ["des", 13]),
  t("primeraSangre", "Primera sangre", 2, 23, "Ventaja en todos tus ataques de la primera ronda.", { primero: 1 }, ["des", 14]),
  t("esquiva", "Baile de sombras", 2, 13, "+2 a la defensa.", { ca: 2 }, ["des", 15]),
  t("asesino", "Punto débil", 3, 5, "Tus críticos hacen 2d8 más.", { danoCritico: 2 }, ["des", 16]),
  t("solitario", "Lobo solitario", 2, 23, "+5 de daño si no tienes aliados al lado.", { solo: 5 }, ["des", 13]),
  // ---------- CONSTITUCIÓN ----------
  t("corteza", "Corteza de sal", 1, 13, "Empiezas cada combate con un escudo de 8.", { inicio: 8 }, ["con", 13]),
  t("espinas", "Espinas", 2, 32, "Quien te pega de cerca recibe 4 de daño.", { espinas: 4 }, ["con", 14]),
  t("curtido", "Curtido", 2, 13, "Recibes 2 menos de daño de cada golpe.", { resiste: 2 }, ["con", 15]),
  t("regenerar", "Carne terca", 2, 12, "Recuperas 3 de vida cada turno.", { regenera: 3 }, ["con", 15]),
  t("titan", "Titán", 3, 12, "+22 de vida máxima.", { pg: 22 }, ["con", 16]),
  t("ultimoAliento", "Aún no", 3, 26, "Una vez por combate, en vez de caer te quedas a 1 de vida.", { ultimo: 1 }, ["con", 17]),
  // ---------- INTELIGENCIA ----------
  t("ascuaViva", "Mecha corta", 2, 11, "Tus ataques prenden fuego.", { quema: 1 }, ["int", 14]),
  t("escarcha", "Aliento helado", 2, 30, "Tus ataques frenan al enemigo.", { hiela: 1, magia: 1 }, ["int", 13]),
  t("chispa", "Arco voltaico", 2, 27, "Tus ataques saltan a otro enemigo cercano: 1d6+2.", { rayo: 2 }, ["int", 15]),
  t("erudito", "Erudito", 2, 9, "+1 hechizo de cada nivel y +1 uso de tus habilidades.", { espacios: 1, usos: 1 }, ["int", 15]),
  t("archimago", "Mente abisal", 3, 8, "+6 de daño con magia.", { magia: 6 }, ["int", 17]),
  // ---------- SABIDURÍA ----------
  t("manosTibias", "Manos tibias", 1, 12, "Curas 4 más.", { cura: 4 }, ["sab", 13]),
  t("voluntad", "Voluntad", 1, 17, "+2 a todas las salvaciones.", { salva: 2 }, ["sab", 13]),
  t("vampiro", "Sed de marea", 3, 26, "Recuperas 3 de vida con cada ataque que aciertas.", { robo: 3 }, ["sab", 15]),
  t("cosecha", "Cosecha", 2, 12, "Recuperas 8 de vida al matar.", { mata: 8 }, ["sab", 14]),
  t("vidente", "Vidente", 2, 5, "+1 a acertar y +1 repetición de tirada.", { acierto: 1, fortuna: 1 }, ["sab", 15]),
  // ---------- CARISMA ----------
  t("manada", "En manada", 1, 7, "+3 de daño si tienes un aliado al lado.", { manada: 3 }, ["car", 13]),
  t("arenga", "Arenga", 2, 33, "El grupo empieza cada combate con 2 de Ímpetu.", { impetu: 2 }, ["car", 14]),
  t("labia", "Buena estrella", 2, 35, "+40 % de ecos y salen cartas mejores.", { ecos: 40, suerte: 1 }, ["car", 15]),
  t("contragolpe", "Orgullo", 3, 16, "Cuando un enemigo te falla de cerca, le devuelves el golpe.", { contragolpe: 3 }, ["car", 15]),
  t("leyenda", "Leyenda viva", 3, 33, "+2 a acertar, +2 a salvaciones y 2 de Ímpetu inicial.", { acierto: 2, salva: 2, impetu: 2 }, ["car", 17]),
  // ---------- PARAR GOLPES ----------
  t("muneca", "Muñeca firme", 1, 63, "+3 para parar golpes.", { parada: 3 }),
  t("espejo", "Filo espejo", 2, 63, "Al parar, el enemigo recibe 10 de daño.", { devuelve: 10 }, ["des", 14]),
  t("bastion", "Bastión", 2, 63, "+2 para parar y +1 a la defensa.", { parada: 2, ca: 1 }, ["fue", 14]),
  // ---------- PACTOS: mucho poder con un precio ----------
  t("cristal", "Pacto de cristal", 3, 34, "+7 de daño con todo, pero -10 de vida máxima.", { dano: 7, magia: 7, pg: -10 }),
  t("lastre", "Pacto del ancla", 3, 34, "+4 a la defensa, pero -2 de movimiento.", { ca: 4, mov: -2 }),
  t("fiebre", "Pacto de fiebre", 3, 34, "+9 de daño por debajo de media vida, -1 a la defensa.", { herido: 9, ca: -1 }),
  // ---------- FUSIONES ----------
  t("vapor", "Vapor", 4, 28, "Fuego y hielo a la vez: +5 de daño con todo y -1 de guardia extra.", { dano: 5, magia: 5, guardia: 1 }, undefined, ["ascuaViva", "escarcha"]),
  t("tormenta", "Tormenta viva", 4, 27, "El arco salta con 8 más de daño.", { rayo: 8 }, undefined, ["chispa", "escarcha"]),
  t("desangrador", "Marea roja", 4, 26, "Sangran el doble y recuperas 4 por golpe.", { sangra: 2, robo: 4 }, undefined, ["filoSangrante", "vampiro"]),
  t("verdugo", "Sentencia", 4, 22, "Crítico con 17 o más, y +2d8 en los críticos.", { critico: 2, danoCritico: 2 }, undefined, ["ojoAgudo", "asesino"]),
  t("erizo", "Coral negro", 4, 32, "+8 de espinas y recibes 3 menos de cada golpe.", { espinas: 8, resiste: 3 }, undefined, ["espinas", "curtido"]),
  t("duelista", "Duelista perfecto", 4, 63, "+4 para parar, devuelves 14 más y +1 a acertar.", { parada: 4, devuelve: 14, acierto: 1 }, undefined, ["muneca", "espejo"]),
  t("colosal", "Rompemareas", 4, 7, "+2 de guardia rota por golpe y +15 al romperla.", { guardia: 2, rompe: 15 }, undefined, ["demoledor", "quebrar"]),
  t("eterno", "No me iré", 4, 12, "Te regeneras 5 más y tienes +25 de vida.", { regenera: 5, pg: 25 }, undefined, ["regenerar", "ultimoAliento"]),
  t("capitan", "Voz de la tormenta", 4, 33, "3 más de Ímpetu inicial, +3 de daño y +1 de movimiento.", { impetu: 3, dano: 3, magia: 3, mov: 1 }, undefined, ["arenga", "manada"]),
];
export const talento = (id: string): Talento | undefined => TALENTOS.find((x) => x.id === id);
