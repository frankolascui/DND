// ============================================================
// TIPOS DE LA CAMPAÑA
// Todo el mundo cabe en un objeto `Mundo`, que es puro dato: se
// guarda tal cual y se le puede contar a la IA resumido.
// ============================================================
import type { Atributo, Clase, Rasgos } from "../combate/tipos";
import type { Material, TipoCosa } from "../dibujo/cosas";
import type { Fondo } from "../dibujo/escenarios";
import type { Aspecto } from "../dibujo/persona";
import type { Heroe, } from "../expedicion/heroe";
import type { Ranura } from "../expedicion/equipo";

export type PericiaId = "atletismo" | "acrobacias" | "manos" | "sigilo" | "arcanos" | "historia" | "investigacion" | "naturaleza" | "religion"
  | "animales" | "perspicacia" | "medicina" | "percepcion" | "supervivencia" | "engano" | "intimidacion" | "interpretacion" | "persuasion";

/** Algo que se puede llevar en la bolsa. */
export interface Item {
  id: string; nombre: string; desc: string;
  tipo: "arma" | "armadura" | "amuleto" | "comida" | "pocion" | "llave" | "libro" | "herramienta" | "tesoro" | "raro";
  valor: number;                         // monedas de oro
  cura?: number;
  ranura?: Ranura; rasgos?: Rasgos; rareza?: 1 | 2 | 3 | 4;
  texto?: string;                        // lo que pone, si se puede leer
}

/** El personaje del jugador. */
export interface Ficha {
  nombre: string; raza: string; razaNombre: string; clase: string; origen: string;
  virtud: string; defecto: string; historia: string;
  pericias: PericiaId[]; pericia2: PericiaId[];     // las de `pericia2` cuentan doble
  don?: Don; aspecto: Aspecto; heroe: Heroe;
}
/** Un poder único que el jugador describe con sus palabras. */
export interface Don { nombre: string; texto: string; de: string }

export interface Companero { id: string; nombre: string; desc: string; clase: string; aspecto: Aspecto; heroe: Heroe; lealtad: number }

export interface Estado { roto?: boolean; abierto?: boolean; quemado?: boolean; ardiendo?: number; apagado?: boolean; helado?: boolean; mojado?: boolean; cerrado?: number; registrado?: boolean; trampa?: number }
export interface Cosa {
  id: string; tipo: TipoCosa; nombre: string; mat: Material; color?: string;
  desc: string; secreto?: string;        // el secreto solo se ve al registrar
  x: number; y: number; est: Estado; dentro: Item[]; oro: number;
  texto?: string;                        // lo que pone, si se lee
  a?: string;                            // id del lugar al que lleva
}
export type Cuerpo = { p: Aspecto } | { b: Clase };  // persona dibujada con la ficha, o una criatura del combate
export interface Persona {
  id: string; nombre: string; rol: string; desc: string; quiere?: string; secreto?: string;
  cuerpo: Cuerpo; actitud: number;       // de -3 (te odia) a 3 (te adora)
  x: number; y: number; fuera?: boolean; muerto?: boolean; vende?: Item[]; recuerda: string[];
}
export interface Salida { id: string; nombre: string; a?: string; pista?: string }
export interface Lugar {
  id: string; nombre: string; desc: string; fondo: Fondo; semilla: number;
  mx: number; my: number;                // dónde está en el mapa del mundo
  cosas: Cosa[]; gente: Persona[]; salidas: Salida[]; peligro: number; // 0 tranquilo, 3 mortal
}
export interface Mision { id: string; nombre: string; desc: string; hecha?: "bien" | "mal" }
/** Una línea del diario: lo que se ha leído en pantalla. */
export interface Entrada { q: "narra" | "habla" | "tu" | "dado" | "info"; t: string; de?: string }

export interface Mundo {
  v: 1; semilla: number; cuenta: number; nombre: string; premisa: string; tono: string;
  ficha: Ficha; grupo: Companero[];
  lugares: Record<string, Lugar>; aqui: string; antes?: string;
  bolsa: Item[]; oro: number; px: number;
  hechos: string[]; misiones: Mision[]; diario: Entrada[]; ultimo: string[]; // `ultimo`: lo que acaba de pasar, para contárselo a la IA
  opciones: string[]; minutos: number;   // minutos desde el primer amanecer
  guardado?: number; puesto?: Item[];    // `puesto`: lo que lleva equipado el grupo
  inspiracion: number; animo?: { nombre: string; bono: number; hasta: number };
  poderes?: (Don & { id: string })[];     // los que se han inventado durante la partida
  pendientes: ("subir" | "linaje")[]; combates: number; fin?: boolean;
}

// ---------- Lo que propone el director de juego (IA o improvisador), ya revisado ----------
export type Efecto =
  | { t: "dar"; item: Item } | { t: "quitar"; nombre: string } | { t: "oro"; n: number } | { t: "vida"; n: number } | { t: "px"; n: number }
  | { t: "cosa"; ref: string; est: Estado; desc?: string } | { t: "nueva"; cosa: Omit<Cosa, "x" | "y" | "id"> } | { t: "borra"; ref: string }
  | { t: "persona"; persona: Omit<Persona, "x" | "y" | "id"> } | { t: "vase"; ref: string } | { t: "muere"; ref: string } | { t: "actitud"; ref: string; n: number }
  | { t: "une"; ref: string } | { t: "combate"; enemigos: { clase: Clase; n: number; nombre?: string }[]; porque: string }
  | { t: "salida"; nombre: string; pista: string } | { t: "mision"; nombre: string; desc: string } | { t: "cumple"; ref: string; bien: boolean }
  | { t: "tiempo"; min: number } | { t: "clima"; clima: Fondo["clima"] } | { t: "ir"; nombre: string } | { t: "animo"; nombre: string; bono: number } | { t: "poder"; don: Don } | { t: "inspira" };
export interface Rama { n: string; habla: { quien: string; dice: string }[]; ef: Efecto[] }
export interface Respuesta extends Rama {
  tirada?: { per: PericiaId; cd: number; por: string }; exito?: Rama; fallo?: Rama;
  opciones: string[]; recuerda: string[];
}
export type LugarNuevo = Omit<Lugar, "id" | "mx" | "my" | "semilla"> & { n: string; opciones: string[] };
export interface Arranque { nombre: string; premisa: string; tono: string; lugar: LugarNuevo; mision?: { nombre: string; desc: string }; companero?: { nombre: string; desc: string; clase: string; raza: string } }
export type { Atributo };
