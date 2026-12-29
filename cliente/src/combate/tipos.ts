// ============================================================
// TIPOS DEL COMBATE
// Aquí solo se describen las FORMAS de los datos. No hay lógica.
// Todo el combate cabe en un objeto `Combate`, que es puro dato:
// se podrá enviar por red o guardar en la base de datos sin cambios.
// ============================================================
import type { Azar } from "./azar";

export interface Casilla { x: number; y: number }

export type Bando = "heroes" | "enemigos";
export type Clase = "guerrera" | "picaro" | "mago" | "clerigo" | "cascote" | "ascua" | "coloso"
  | "ahogado" | "medusa" | "cangrejo" | "farolero" | "reyCangrejo" | "leviatan"
  | "limo" | "trasgo" | "huargo" | "ronin" | "kitsune" | "oni" | "esqueleto" | "gargola" | "acolito"
  | "reyLimo" | "shogun" | "dragon";
export type Atributo = "fue" | "des" | "con" | "int" | "sab" | "car";
export type TipoDano =
  | "cortante" | "perforante" | "contundente" | "fuego" | "frío" | "fuerza" | "radiante" | "rayo" | "ácido";

export type NombreEstado =
  | "derribado"    // de cerca te atacan con ventaja; levantarte cuesta medio movimiento
  | "asustado"     // atacas con desventaja
  | "frenado"      // 2 casillas menos de movimiento
  | "marcado"      // desventaja si no atacas a quien te marcó
  | "iluminado"    // el próximo ataque contra ti tiene ventaja
  | "bendecido"    // +1d4 a ataques y salvaciones
  | "esquivando"   // te atacan con desventaja
  | "escondido"    // atacas con ventaja y no te pueden apuntar de lejos
  | "ayudado"      // ventaja en tu próximo ataque
  | "apuntando"    // ventaja en tu próximo ataque (Pícaro)
  | "destrabado"   // moverte no provoca ataques este turno
  | "escudo"       // +5 a la CA (hechizo Escudo)
  | "cegado"       // atacas con desventaja y te atacan con ventaja
  | "roto"         // guardia rota: el próximo golpe tiene ventaja y es crítico
  | "ardiendo"     // 1d6 de fuego al empezar cada uno de sus 2 próximos turnos
  | "congelado"    // pierde su próxima acción
  | "encantado"    // en su próximo turno pelea para el otro bando
  | "invisible";   // como escondido, y además te atacan con desventaja

/** Un estado dura hasta el inicio o el final de un turno de alguien. */
export interface EstadoActivo {
  nombre: NombreEstado;
  fuente?: string;                       // quién lo puso
  acaba?: { de: string; momento: "inicio" | "fin" };
}

/**
 * RASGOS: mejoras pasivas. Los dan los talentos, el equipo y los enemigos de élite.
 * Cada una es un número que se suma, así que añadir un objeto nuevo es escribir datos, no código.
 */
export type Rasgo =
  | "acierto" | "dano" | "magia" | "critico" | "danoCritico" | "ca" | "pg" | "mov" | "salva" | "resiste"
  | "robo" | "regenera" | "inicio" | "guardia" | "rompe" | "quema" | "hiela" | "sangra" | "rayo"
  | "espinas" | "contragolpe" | "mata" | "rematar" | "primero" | "ultimo" | "cura" | "solo" | "manada" | "gigante"
  | "herido" | "espacios" | "impetu" | "fortuna" | "ecos" | "suerte" | "frascos" | "usos"
  | "parada" | "devuelve";
export type Rasgos = Partial<Record<Rasgo, number>>;

/**
 * RANGO de una habilidad aprendida. Cada vez que evoluciona eliges UNA mejora:
 * más fuerte, más usos o que te cure. `n` cuenta las evoluciones (0 = común).
 */
export type Mejora = "fuerza" | "usos" | "hambre";
export type Rango = Record<Mejora | "n", number>;

export interface Ataque {
  nombre: string;
  bono: number;                          // lo que se suma al d20
  dano: [cuantos: number, caras: number, mas: number]; // [2, 6, 3] = 2d6+3
  tipo: TipoDano;
  alcance: number;                       // en casillas; 1 = cuerpo a cuerpo
  distancia?: boolean;                   // true si es un ataque a distancia
  conjuro?: boolean;                     // hechizo: suma «magia» en vez de «dano»
  sutil?: boolean;                       // vale para el ataque furtivo
}

/** Lo que te queda por gastar en tu turno. */
export interface Turno {
  movimiento: number;
  acciones: number;
  adicional: boolean;
  espacioUsado: boolean;                 // solo un espacio de hechizo por turno
  furtivoUsado: boolean;
  haAtacado: boolean;
  seHaMovido: boolean;
}

export interface Unidad {
  id: string;
  nombre: string;
  bando: Bando;
  clase: Clase;
  x: number; y: number;                  // casilla superior izquierda
  tam: number;                           // 1 = una casilla, 3 = 3x3
  pg: number; pgMax: number; pgTemp: number;
  ca: number;
  mov: number;
  mods: Record<Atributo, number>;
  competencia: number;
  salva: Atributo[];                     // salvaciones con competencia
  ataques: Ataque[];                     // el primero es el normal
  resiste: TipoDano[];
  vulnerable: TipoDano[];
  estados: EstadoActivo[];
  espacios: number[];                    // espacios de hechizo de nivel 1, 2...
  usos: Record<string, number>;          // segundo aliento, pociones...
  concentracion?: "bendicion" | "armaEspiritual";
  turno: Turno;
  reaccion: boolean;
  iniciativa: number;
  impetuEnRonda: number;                 // última ronda en la que dio ímpetu
  muerte: { exitos: number; fallos: number; estable: boolean };
  muerto: boolean;
  ultimaAccionUsada: boolean;
  pierdeAccion: boolean;                 // gastó su próxima acción en un golpe conjunto
  guardia: number; guardiaMax: number;   // golpes que aguanta su defensa antes de romperse (0 = no tiene)
  fase: number;                          // solo jefes: 1 o 2
  turnosJugados: number;
  nivel: number;
  golpes: number;                        // ataques de arma por acción
  rasgos: Rasgos;
  aprendidos: string[];                  // habilidades que ha elegido (ver habilidades.ts)
  sangre: number;                        // al llegar a SANGRE_MAX revienta
  ultimoUsado: boolean;                  // ya se salvó una vez de caer
  remato: boolean;                       // ya ganó una acción por matar este turno
  aura?: string;                         // color de los enemigos de élite y de los linajes
  rangos: Record<string, Rango>;         // cuánto ha evolucionado cada habilidad
  usado: Record<string, number>;         // veces que ha usado cada una en este combate
  hoja?: string;                         // su dibujo propio, si no usa el de su clase
  escala?: number;                       // las crías de limo se dibujan más pequeñas
}

export type TipoObjeto = "columna" | "brasero";
export interface ObjetoEscenario extends Casilla {
  id: string;
  tipo: TipoObjeto;
  usado: boolean;                        // brasero volcado o columna caída
}

/** Ataque grande de un jefe: se ve en rojo una ronda antes. */
export interface GolpeAnunciado {
  de: string;
  nombre: string;
  casillas: Casilla[];
  cd: number;
  dano: [number, number, number];
  tipo: TipoDano;
  derriba: boolean;
}

export interface Combate {
  azar: Azar;
  ancho: number; alto: number;
  unidades: Unidad[];
  objetos: ObjetoEscenario[];
  lava: Casilla[];
  orden: string[];                       // ids por iniciativa
  indice: number;                        // a quién le toca dentro de `orden`
  ronda: number;
  impetu: number;
  inspiracion: number;                   // tiradas falladas que el grupo puede repetir
  suma: number;                          // enemigos que han aparecido a mitad de combate
  repite: boolean;                       // la acción en curso puede gastar inspiración
  conjuntos: number;                     // golpes conjuntos hechos (se puede repetir si se llena el Ímpetu)
  danoAHeroes: number;                   // 0.6 en fácil, 1.25 en normal
  parar?: number;                        // el héroe atacado intenta parar; el número es lo que ayuda el dedo
  potencia?: { id: string; k: number };  // multiplica el daño y las curas de la habilidad en curso
  anuncio?: GolpeAnunciado;
  ultimaAccion: string[];                // héroes que acaban de caer y pueden actuar
  fin?: Bando;                           // quién ha ganado
}

// ---------- Lo que se puede pedir al motor ----------
export type Accion =
  | { t: "mover"; a: Casilla }
  | { t: "poder"; poder: string; objetivo?: string; casilla?: Casilla; heroico?: boolean; inspirado?: boolean; parar?: number }
  | { t: "ahora"; aliado: string; objetivo?: string; a?: Casilla }
  | { t: "conjunto"; aliado: string; objetivo: string }
  | { t: "fin" };

// ---------- Lo que el motor cuenta que ha pasado ----------
// La pantalla no decide nada: recibe esta lista y la va animando.
export type Evento =
  | { t: "ronda"; ronda: number }
  | { t: "turno"; id: string }
  | { t: "mover"; id: string; ruta: Casilla[]; modo?: "andar" | "empujado" | "magia" | "carga" }
  | { t: "tirada"; id: string; que: "ataque" | "salvación" | "muerte" | "prueba";
      dados: number[]; usado: number; mod: number; total: number; contra: number;
      exito: boolean; critico: boolean; pifia: boolean; nombre: string; decisiva?: boolean }
  | { t: "gesto"; id: string; poder: string; objetivo?: string; casillas?: Casilla[] }
  | { t: "dano"; id: string; cantidad: number; tipo: TipoDano; critico: boolean; pg: number }
  | { t: "fallo"; id: string }
  | { t: "cura"; id: string; cantidad: number; pg: number }
  | { t: "estado"; id: string; estado: NombreEstado; pone: boolean }
  | { t: "caer"; id: string }
  | { t: "levantar"; id: string }
  | { t: "morir"; id: string }
  | { t: "ultima"; id: string }
  | { t: "impetu"; valor: number }
  | { t: "guardia"; id: string; valor: number; rota?: boolean }
  | { t: "inspiracion"; quedan: number }
  | { t: "rayo"; de: string; a: string }
  | { t: "sangre"; id: string; valor: number; revienta?: boolean }
  | { t: "escudo"; id: string; valor: number }
  | { t: "aparece"; id: string }
  | { t: "aguanta"; id: string }
  | { t: "parada"; id: string; de: string; exito: boolean }
  | { t: "absorbe"; id: string; de: string; habilidad: string }
  | { t: "conjunto"; a: string; b: string; objetivo: string; nombre: string }
  | { t: "anuncio"; golpe: GolpeAnunciado }
  | { t: "anuncioFuera"; motivo: "interrumpido" | "lanzado" }
  | { t: "golpeAnunciado"; golpe: GolpeAnunciado }
  | { t: "fase"; id: string; fase: number; lava: Casilla[] }
  | { t: "objeto"; id: string; casillas: Casilla[] }
  | { t: "texto"; texto: string }
  | { t: "fin"; ganan: Bando };
