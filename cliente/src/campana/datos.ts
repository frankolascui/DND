// ============================================================
// DATOS DEL CREADOR: razas, clases, orígenes, carácter y pericias
// Añadir una raza o una clase es añadir una línea aquí.
// ============================================================
import type { Atributo, Rasgos } from "../combate/tipos";
import type { Arma, Aspecto, Cabeza, Pelo, Rasgo3, Ropa } from "../dibujo/persona";
import type { ClaseHeroe } from "../expedicion/heroe";
import type { Item, PericiaId } from "./tipos";

export const PERICIAS: { id: PericiaId; nombre: string; atr: Atributo; para: string }[] = [
  { id: "atletismo", nombre: "Atletismo", atr: "fue", para: "Trepar, empujar, forzar" }, { id: "acrobacias", nombre: "Acrobacias", atr: "des", para: "Equilibrio y piruetas" },
  { id: "manos", nombre: "Juego de manos", atr: "des", para: "Robar, abrir cerraduras" }, { id: "sigilo", nombre: "Sigilo", atr: "des", para: "Que no te vean" },
  { id: "arcanos", nombre: "Arcanos", atr: "int", para: "Magia y lo imposible" }, { id: "historia", nombre: "Historia", atr: "int", para: "Reinos, guerras y leyendas" },
  { id: "investigacion", nombre: "Investigación", atr: "int", para: "Atar cabos, registrar" }, { id: "naturaleza", nombre: "Naturaleza", atr: "int", para: "Plantas, bestias, tiempo" },
  { id: "religion", nombre: "Religión", atr: "int", para: "Dioses y rituales" }, { id: "animales", nombre: "Trato con animales", atr: "sab", para: "Calmar y montar" },
  { id: "perspicacia", nombre: "Perspicacia", atr: "sab", para: "Saber si te mienten" }, { id: "medicina", nombre: "Medicina", atr: "sab", para: "Curar, reconocer venenos" },
  { id: "percepcion", nombre: "Percepción", atr: "sab", para: "Ver lo que otros no ven" }, { id: "supervivencia", nombre: "Supervivencia", atr: "sab", para: "Rastrear, orientarse" },
  { id: "engano", nombre: "Engaño", atr: "car", para: "Mentir y disfrazarte" }, { id: "intimidacion", nombre: "Intimidación", atr: "car", para: "Dar miedo" },
  { id: "interpretacion", nombre: "Interpretación", atr: "car", para: "Cantar, actuar" }, { id: "persuasion", nombre: "Persuasión", atr: "car", para: "Convencer" },
];
export const pericia = (id: PericiaId) => PERICIAS.find((p) => p.id === id)!;

type Suma = Partial<Record<Atributo, number>>;
export interface Raza { id: Rasgo3; nombre: string; texto: string; sabe: string; atributos: Suma; rasgos: Rasgos; da: string; pericia: PericiaId; pieles: string[]; pelos: string[]; ojos: string[] }
const PIEL = ["#f4d2b4", "#e3ab80", "#c98a5e", "#9a6242", "#6e4430", "#4a2e24"], PELO = ["#201820", "#5a3a28", "#8a4a28", "#c03a28", "#e0b458", "#e8e4d8", "#8a8a98", "#3a5aa8", "#7a3a9a", "#3a8a5a", "#e87aa8"], OJOS = ["#3b7fd1", "#4a9a4a", "#7a4a28", "#c89a30", "#8a5ac8", "#c03a3a", "#a8c8d8"];
const r = (id: Rasgo3, nombre: string, texto: string, sabe: string, atributos: Suma, da: string, rasgos: Rasgos, pericia: PericiaId, pieles = PIEL, pelos = PELO, ojos = OJOS): Raza => ({ id, nombre, texto, sabe, atributos, da, rasgos, pericia, pieles, pelos, ojos });
export const RAZAS: Raza[] = [
  r("humano", "Humano", "Vidas cortas, ambiciones largas.", "Se adapta a todo y cae bien en cualquier sitio", { car: 1, con: 1, sab: 1 }, "+1 repetición de tirada en combate", { fortuna: 1 }, "persuasion"),
  r("elfo", "Elfo", "Siglos de memoria y muy poca paciencia.", "Ve en la oscuridad y la magia no le duerme", { des: 2, int: 1 }, "+1 a acertar", { acierto: 1 }, "percepcion", ["#f8e4d0", "#e8c8a8", "#c89a78", "#8a6a8a", "#5a5a8a", "#3a3850"]),
  r("enano", "Enano", "Nació bajo tierra y no piensa agacharse.", "Lee la piedra y aguanta los venenos", { con: 2, fue: 1 }, "+8 de vida", { pg: 8 }, "historia"),
  r("mediano", "Mediano", "Pequeño, sigiloso y con una suerte ridícula.", "Pasa desapercibido y no conoce el miedo", { des: 2, car: 1 }, "+1 frasco y +1 repetición", { frascos: 1, fortuna: 1 }, "sigilo"),
  r("gnomo", "Gnomo", "Una idea brillante cada minuto; una buena cada diez.", "Entiende las máquinas y habla con bichos pequeños", { int: 2, des: 1 }, "+2 de daño con magia", { magia: 2 }, "investigacion"),
  r("orco", "Orco", "Lo que otros llaman furia, tu gente lo llama lunes.", "No se rinde: cuando va a caer, aprieta", { fue: 2, con: 1 }, "+4 de daño con menos de media vida", { herido: 4 }, "intimidacion", ["#7a9a58", "#5a7a48", "#8a9a7a", "#6a8a8a", "#8a7a5a", "#4a5a48"]),
  r("goliat", "Goliat", "Bajó de la montaña. La montaña se quedó más pequeña.", "Carga con lo que nadie puede", { fue: 2, con: 1 }, "Recibes 1 menos de cada golpe", { resiste: 1 }, "atletismo", ["#a8a0a8", "#8a8a98", "#b8a898", "#6a7080", "#c8b8b0"]),
  r("tiefling", "Tiefling", "Alguien de tu familia firmó algo que no debía.", "El fuego le respeta y nota las mentiras infernales", { car: 2, int: 1 }, "Tus ataques prenden fuego", { quema: 1 }, "engano", ["#b84a4a", "#8a3a6a", "#6a4a9a", "#4a5a9a", "#d87a5a", "#4a3a4a"], PELO, ["#ffd040", "#ff5a4a", "#f0f0ff", "#9aff6a"]),
  r("draconido", "Dracónido", "Escamas, honor y muy mal aliento.", "Escupe el elemento de su sangre", { fue: 2, car: 1 }, "+1 a la defensa y +1 de daño", { ca: 1, dano: 1, magia: 1 }, "historia", ["#4a7a9a", "#a83a30", "#3a7a4a", "#c8963a", "#e0e4ec", "#4a4450", "#7a4a9a"], PELO, ["#ffd040", "#ff7a3a", "#7af0d0"]),
  r("zorro", "Zorruno", "Sonríe, promete y ya está en otra parte.", "Cambia de cara unos minutos y huele la magia", { car: 1, des: 2 }, "+2 para parar golpes", { parada: 2 }, "engano", ["#e8a060", "#f0e4d0", "#8a8a98", "#4a4450", "#c86a4a"], ["#d87830", "#f0e8d8", "#7a7a88", "#2a2430", "#b84a30"]),
  r("felino", "Felino", "Siempre cae de pie. Siempre.", "Trepa por donde sea y ve de noche", { des: 2, sab: 1 }, "+1 de movimiento y ventaja la primera ronda", { mov: 1, primero: 1 }, "acrobacias", ["#c8a888", "#e8d4b8", "#8a7a70", "#4a4450", "#d89850"], ["#6a5a50", "#e0a050", "#2a2430", "#e8e0d8", "#8a8a98"], ["#9af060", "#ffd040", "#7ad0f0"]),
  r("limo", "Limo", "Un día decidiste tener forma de persona. Casi te sale.", "Cabe por rendijas y prueba las cosas absorbiéndolas", { con: 2, sab: 1 }, "Recuperas 2 de vida por turno", { regenera: 2 }, "medicina", ["#5ac8ff", "#6adf8a", "#e87ac8", "#ffc85a", "#a88aff", "#ff7a6a"], PELO, ["#ffd76a", "#ffffff", "#2a2a48"]),
  r("automata", "Autómata", "Te construyeron para algo. Nadie recuerda para qué.", "No come ni duerme, y recuerda cada dato exacto", { int: 2, con: 1 }, "+2 a la defensa", { ca: 2 }, "investigacion", ["#b0884a", "#8a93a8", "#a86a4a", "#5a6a7a", "#e0dcd0"], PELO, ["#7ff0ff", "#ffb040", "#ff5a5a", "#9aff8a"]),
];
export const raza = (id: string): Raza => RAZAS.find((x) => x.id === id) ?? RAZAS[0];

export interface ClaseC { id: string; nombre: string; texto: string; chasis: ClaseHeroe; atr: Atributo; atributos: Record<Atributo, number>; rasgos: Rasgos; da: string; poderes: string[]; pericias: PericiaId[]; afin?: Atributo; ropa: Ropa; arma: Arma; escudo?: boolean; cabeza?: Cabeza; capa: boolean; armaNombre: string; c1: string; c2: string }
const A = (fue: number, des: number, con: number, int: number, sab: number, car: number) => ({ fue, des, con, int, sab, car });
export const CLASES: ClaseC[] = [
  { id: "guerrero", nombre: "Guerrero", texto: "Domina cualquier arma. Aguanta delante de todos.", chasis: "guerrera", atr: "fue", atributos: A(15, 13, 14, 8, 12, 10), rasgos: { guardia: 1 }, da: "Rompes las guardias antes", poderes: ["torbellino", "embestida", "ordenar", "seismo"], pericias: ["atletismo", "intimidacion", "percepcion"], ropa: "placas", arma: "espada", escudo: true, capa: true, armaNombre: "Espada larga", c1: "#5a6a8a", c2: "#8a2a34" },
  { id: "barbaro", nombre: "Bárbaro", texto: "Furia, músculo y ninguna duda.", chasis: "guerrera", atr: "fue", atributos: A(15, 13, 14, 8, 12, 10), rasgos: { herido: 3, pg: 6, ca: -1 }, da: "Cuanto más te hieren, más pegas", poderes: ["gritoGuerra", "torbellino", "seismo", "pactoSangre"], pericias: ["atletismo", "supervivencia", "intimidacion"], ropa: "pieles", arma: "mandoble", capa: false, armaNombre: "Mandoble", c1: "#7a5a3a", c2: "#a83a2a" },
  { id: "paladin", nombre: "Paladín", texto: "Un juramento que pesa más que la armadura.", chasis: "guerrera", atr: "fue", atributos: A(15, 10, 13, 8, 12, 14), rasgos: { salva: 1, cura: 2 }, da: "+1 a salvaciones y curas mejor", poderes: ["pilarLuz", "ordenar", "embestida", "pielPiedra"], pericias: ["religion", "persuasion", "medicina"], ropa: "placas", arma: "espada", escudo: true, capa: true, armaNombre: "Espada jurada", c1: "#d8c890", c2: "#e8e4d8" },
  { id: "picaro", nombre: "Pícaro", texto: "Un golpe donde duele y ya no está.", chasis: "picaro", atr: "des", atributos: A(8, 15, 13, 12, 13, 13), rasgos: { sangra: 1 }, da: "Tus ataques hacen sangrar", poderes: ["rafaga", "sombra", "lluviaDagas", "pactoSangre"], pericias: ["sigilo", "manos", "engano"], ropa: "cuero", arma: "dagas", cabeza: "capucha", capa: true, armaNombre: "Dagas", c1: "#3a3a4a", c2: "#4a3a5a" },
  { id: "monje", nombre: "Monje", texto: "Su cuerpo es el arma y el silencio, la armadura.", chasis: "picaro", atr: "des", atributos: A(10, 15, 13, 8, 15, 10), rasgos: { mov: 1, parada: 2 }, da: "Paras mejor y te mueves más", poderes: ["rafaga", "embestida", "pielPiedra", "torbellino"], pericias: ["acrobacias", "perspicacia", "religion"], ropa: "gi", arma: "nada", cabeza: "cinta", capa: false, armaNombre: "Puños", c1: "#e8dcc0", c2: "#b03a2a" },
  { id: "explorador", nombre: "Explorador", texto: "Conoce el camino, la presa y la salida.", chasis: "picaro", atr: "des", atributos: A(10, 15, 13, 10, 15, 8), rasgos: { acierto: 1 }, da: "+1 a acertar", poderes: ["lluviaDagas", "raices", "rafaga", "sombra"], pericias: ["supervivencia", "naturaleza", "animales"], ropa: "cuero", arma: "arco", capa: true, armaNombre: "Hoja corta", c1: "#3f6a45", c2: "#2f4a3a" },
  { id: "mago", nombre: "Mago", texto: "Lo estudió todo. Incluido lo prohibido.", chasis: "mago", atr: "int", atributos: A(8, 13, 14, 15, 13, 10), rasgos: { espacios: 1 }, da: "+1 hechizo de cada nivel", poderes: ["bolaFuego", "cadena", "prisionHielo", "vortice"], pericias: ["arcanos", "historia", "investigacion"], ropa: "tunica", arma: "baston", cabeza: "sombrero", capa: true, armaNombre: "Bastón", c1: "#3a4fa8", c2: "#7a4ac0" },
  { id: "hechicero", nombre: "Hechicero", texto: "Nadie le enseñó magia. Le sale sola.", chasis: "mago", atr: "car", atributos: A(8, 13, 14, 12, 10, 15), rasgos: { magia: 2 }, da: "+2 de daño con magia", poderes: ["cadena", "bolaFuego", "marea", "pactoSangre"], pericias: ["arcanos", "persuasion", "intimidacion"], ropa: "noble", arma: "vara", capa: true, armaNombre: "Vara", c1: "#8a2a3a", c2: "#d87a30" },
  { id: "brujo", nombre: "Brujo", texto: "Hizo un trato. Aún no sabe si salió ganando.", chasis: "mago", atr: "car", atributos: A(8, 13, 14, 12, 10, 15), rasgos: { robo: 1, magia: 1 }, da: "Tus ataques te devuelven vida", poderes: ["pactoSangre", "vortice", "sombra", "prisionHielo"], pericias: ["arcanos", "engano", "religion"], ropa: "tunica", arma: "libro", cabeza: "capucha", capa: true, armaNombre: "Grimorio", c1: "#2a2438", c2: "#5a2a6a" },
  { id: "clerigo", nombre: "Clérigo", texto: "Cura con una mano y castiga con la otra.", chasis: "clerigo", atr: "sab", atributos: A(13, 10, 14, 8, 15, 12), rasgos: { cura: 3 }, da: "Curas 3 más", poderes: ["pilarLuz", "marea", "pielPiedra", "ordenar"], pericias: ["religion", "medicina", "perspicacia"], afin: "sab", ropa: "malla", arma: "maza", escudo: true, capa: true, armaNombre: "Maza", c1: "#e9dfc4", c2: "#2d6f7d" },
  { id: "druida", nombre: "Druida", texto: "El bosque le habla. A veces, a gritos.", chasis: "clerigo", atr: "sab", atributos: A(10, 13, 14, 12, 15, 8), rasgos: { regenera: 1, magia: 1 }, da: "Recuperas 1 de vida por turno", poderes: ["raices", "marea", "pielPiedra", "cadena"], pericias: ["naturaleza", "animales", "medicina"], afin: "sab", ropa: "pieles", arma: "baston", cabeza: "diadema", capa: true, armaNombre: "Cayado", c1: "#4a6a3a", c2: "#58a060" },
  { id: "bardo", nombre: "Bardo", texto: "Encantador, insoportable y casi siempre útil.", chasis: "clerigo", atr: "car", atributos: A(8, 14, 13, 12, 10, 15), rasgos: { impetu: 1, acierto: 1 }, da: "El grupo empieza con Ímpetu", poderes: ["canto", "ordenar", "vortice", "gritoGuerra"], pericias: ["interpretacion", "persuasion", "engano"], afin: "car", ropa: "noble", arma: "laud", cabeza: "sombrero", capa: false, armaNombre: "Estoque", c1: "#2a6a5a", c2: "#d8b050" },
];
export const clase = (id: string): ClaseC => CLASES.find((x) => x.id === id) ?? CLASES[0];

const it = (nombre: string, tipo: Item["tipo"], desc: string, valor: number, extra: Partial<Item> = {}): Omit<Item, "id"> => ({ nombre, tipo, desc, valor, ...extra });
export interface Origen { id: string; nombre: string; texto: string; pericias: [PericiaId, PericiaId]; oro: number; item: Omit<Item, "id"> }
export const ORIGENES: Origen[] = [
  { id: "soldado", nombre: "Soldado", texto: "Sobreviviste a una guerra que nadie ganó.", pericias: ["atletismo", "intimidacion"], oro: 20, item: it("Medalla abollada", "amuleto", "Paró una flecha. Podría parar otra.", 15, { ranura: "amuleto", rareza: 1, rasgos: { salva: 1, pg: 4 } }) },
  { id: "calle", nombre: "Niño de la calle", texto: "Aprendiste a correr antes que a leer.", pericias: ["manos", "sigilo"], oro: 8, item: it("Juego de ganzúas", "herramienta", "Doce ganchos y mucha práctica.", 12) },
  { id: "noble", nombre: "Noble caído", texto: "Aún conservas el apellido. Solo eso.", pericias: ["historia", "persuasion"], oro: 60, item: it("Anillo con sello", "tesoro", "Abre puertas. O las cierra, según a quién se lo enseñes.", 40) },
  { id: "erudito", nombre: "Erudito", texto: "Encontraste en un libro algo que no debías.", pericias: ["arcanos", "investigacion"], oro: 18, item: it("Cuaderno de notas", "libro", "La mitad está en clave. La otra mitad da miedo.", 10, { texto: "«Si lees esto, ya es tarde para dejar de buscar.»" }) },
  { id: "acolito", nombre: "Acólito", texto: "Creciste en un templo. Tu dios dejó de contestar.", pericias: ["religion", "perspicacia"], oro: 15, item: it("Vial de agua bendita", "pocion", "Brilla un poco cuando algo va mal.", 20, { cura: 12 }) },
  { id: "artesano", nombre: "Artesano", texto: "Tus manos arreglan lo que otros rompen.", pericias: ["investigacion", "persuasion"], oro: 25, item: it("Herramientas de oficio", "herramienta", "Con esto y un rato, casi todo tiene arreglo.", 15) },
  { id: "marinero", nombre: "Marinero", texto: "Tu barco se hundió. Tú, no.", pericias: ["atletismo", "percepcion"], oro: 14, item: it("Cuerda con garfio", "herramienta", "Quince metros. Ha salvado vidas y arruinado fiestas.", 8) },
  { id: "cazador", nombre: "Cazador", texto: "Llevas años siguiendo el mismo rastro.", pericias: ["supervivencia", "sigilo"], oro: 12, item: it("Trampa de hierro", "herramienta", "Muerde a quien la pisa.", 10) },
  { id: "artista", nombre: "Artista ambulante", texto: "Has actuado para reyes y para gallinas.", pericias: ["interpretacion", "acrobacias"], oro: 16, item: it("Caja de disfraces", "herramienta", "Barbas, pelucas y un bigote con historia.", 14) },
  { id: "forastero", nombre: "Forastero", texto: "Tu tierra no sale en los mapas de aquí.", pericias: ["naturaleza", "supervivencia"], oro: 10, item: it("Amuleto de tu tierra", "amuleto", "Está tibio cuando sopla el viento de casa.", 18, { ranura: "amuleto", rareza: 1, rasgos: { mov: 1, pg: 3 } }) },
  { id: "profugo", nombre: "Prófugo", texto: "Hay un cartel con tu cara. No te favorece.", pericias: ["engano", "sigilo"], oro: 30, item: it("Llave sin cerradura", "llave", "La llevabas encima cuando huiste. No sabes qué abre.", 5) },
  { id: "curandero", nombre: "Curandero", texto: "Salvaste a muchos. No a quien más querías.", pericias: ["medicina", "naturaleza"], oro: 14, item: it("Botiquín", "pocion", "Vendas, agujas e hilo.", 20, { cura: 18 }) },
];
export const origen = (id: string): Origen => ORIGENES.find((x) => x.id === id) ?? ORIGENES[0];
export const VIRTUDES: [string, PericiaId][] = [["Valiente", "intimidacion"], ["Curioso", "investigacion"], ["Compasivo", "medicina"], ["Honrado", "persuasion"], ["Ingenioso", "engano"], ["Tranquilo", "perspicacia"], ["Leal", "persuasion"], ["Observador", "percepcion"], ["Terco", "atletismo"], ["Soñador", "arcanos"], ["Gracioso", "interpretacion"], ["Paciente", "sigilo"]];
export const DEFECTOS = ["Avaricioso", "Impulsivo", "Mentiroso", "Vengativo", "Cobarde", "Arrogante", "Desconfiado", "Bocazas", "Glotón", "Olvidadizo", "Enamoradizo", "Supersticioso"];
export const TONOS: { id: string; nombre: string; texto: string }[] = [
  { id: "oscura", nombre: "Fantasía oscura", texto: "Reinos rotos, pactos y monstruos con motivos" }, { id: "epica", nombre: "Aventura épica", texto: "Grandes viajes, grandes enemigos" },
  { id: "misterio", nombre: "Misterio", texto: "Pistas, secretos y nadie dice la verdad" }, { id: "terror", nombre: "Terror", texto: "Algo te sigue. Y tiene paciencia" },
  { id: "humor", nombre: "Disparate", texto: "Todo puede hablar. Casi todo se queja" }, { id: "samurai", nombre: "Leyenda oriental", texto: "Espíritus, honor y espadas" },
];
/** Con qué poder del combate se parece más algo escrito a mano. */
export const PISTAS_PODER: [RegExp, string][] = [
  [/fueg|llam|quem|ard|explo|lava|sol\b|dragón/i, "bolaFuego"], [/rayo|trueno|torment|eléctr|chisp/i, "cadena"], [/hiel|nieve|fr[ií]o|congel|escarch/i, "prisionHielo"], [/sangr|vampir|sacrific/i, "pactoSangre"],
  [/sombra|oscur|teletra|invisi|desapare|noche/i, "sombra"], [/gravedad|agujero|viento|remolin|atra[ei]|telequin|imán/i, "vortice"], [/cur|san[ao]|agua|mar\b|lluvia buena|vida/i, "marea"], [/luz|sagrad|divin|ángel|estrella/i, "pilarLuz"],
  [/planta|ra[ií]z|bosque|árbol|enred|telaraña|atrap/i, "raices"], [/cant|músic|encant|hipno|mente|controla|sueñ|ilusi/i, "canto"], [/grit|rug|mied|terror/i, "gritoGuerra"], [/orden|lider|tiempo|reloj|prisa/i, "ordenar"],
  [/tierra|terrem|roca|salto|aplast/i, "seismo"], [/piel|escud|armadura|duro|protec/i, "pielPiedra"], [/carga|embest|toro|empuj/i, "embestida"], [/daga|cuchill|flecha|agujas|proyect|dispar/i, "lluviaDagas"], [/rápid|veloz|ráfaga|garras|puñ/i, "rafaga"], [/gir|torbell|baile|danza/i, "torbellino"], [/muert|ejecut|verdug|decapit/i, "ejecutar"],
];
export const poderParecido = (t: string): string => PISTAS_PODER.find(([p]) => p.test(t))?.[1] ?? "bolaFuego";
export const PELOS: Pelo[] = ["calvo", "corto", "largo", "coleta", "trenza", "mono", "cresta", "rizado", "salvaje", "flequillo"];
export const ROPAS: Ropa[] = ["placas", "malla", "cuero", "tunica", "pieles", "gi", "campesino", "noble", "harapos"];
export const CABEZAS: Cabeza[] = ["nada", "capucha", "sombrero", "corona", "casco", "diadema", "cinta"];
export const ARMAS: Arma[] = ["nada", "espada", "mandoble", "hacha", "maza", "dagas", "baston", "vara", "arco", "lanza", "katana", "laud", "libro"];
export const TELAS = ["#5a6a8a", "#3a4fa8", "#2d6f7d", "#3f6a45", "#7a8a3a", "#c8963a", "#b05a2a", "#8a2a34", "#a83a5a", "#5a2a6a", "#2a2438", "#4a4450", "#8a7a5a", "#e8dcc0"];
/** Aspecto de partida para una raza y una clase. */
export function aspectoBase(ra: Raza, k: ClaseC, g: () => number): Aspecto {
  const al = <T,>(x: readonly T[]): T => x[Math.floor(g() * x.length)];
  return { raza: ra.id, cuerpo: al(["fino", "medio", "ancho"] as const), piel: al(ra.pieles), ojos: al(ra.ojos), pelo: al(PELOS), tinte: al(ra.pelos), barba: g() > 0.7 ? al(["bigote", "corta", "larga", "trenzada"] as const) : "no", ropa: k.ropa, c1: k.c1, c2: k.c2, cabeza: k.cabeza ?? "nada", capa: k.capa, arma: k.arma, escudo: !!k.escudo, marca: g() > 0.8 ? al(["cicatriz", "tatuaje", "pintura"] as const) : "nada" };
}
const NOMBRES: Record<string, string[]> = {
  elfo: ["Ilvarë", "Saethir", "Lúnedel", "Faelis", "Naeris", "Orinthal"], enano: ["Brokka", "Durnhild", "Tormund", "Hildra", "Garrim", "Barra"], orco: ["Grusha", "Morgat", "Urzoga", "Kharn", "Drogha"], goliat: ["Kavaki", "Thotham", "Nalla", "Orilo"], tiefling: ["Malvira", "Ceniza", "Damaia", "Zariel", "Augurio"], draconido: ["Rhogar", "Sora-Kesh", "Balasar", "Nala"], zorro: ["Kohaku", "Inari", "Ren", "Suzume", "Yuna"], felino: ["Humo", "Siete Garras", "Bruma", "Mishka", "Canela"], limo: ["Gota", "Rimu", "Charco", "Perla", "Glup"], automata: ["Unidad Siete", "Cobre", "Tic", "Remache", "Alba-9"], gnomo: ["Pimientón", "Nix", "Fibblo", "Orla", "Zuk"], mediano: ["Rosalva", "Pip", "Merino", "Lila", "Cade"],
  humano: ["Aldara", "Bruno", "Celia", "Damián", "Elvira", "Fadrique", "Greta", "Hugo", "Inés", "Jacinto", "Leonor", "Mateo", "Nora", "Oswin", "Petra", "Roque", "Sancha", "Teo", "Úrsula", "Vera"],
};
export const nombreAlAzar = (id: string, g: () => number): string => { const l = NOMBRES[id] ?? NOMBRES.humano; return l[Math.floor(g() * l.length)]; };
