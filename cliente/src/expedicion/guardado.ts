// Guarda la expedición y el Faro en el navegador. Si algo está roto, empieza de cero sin romper el juego.
import { guardar, leer } from "../combate/vista/ajustes";
import { faroNuevo, type Faro, type Partida } from "./partida";
export function leerFaro(): Faro { try { return { ...faroNuevo(), ...JSON.parse(leer("dnd-faro") ?? "{}") }; } catch { return faroNuevo(); } }
export const guardarFaro = (f: Faro): void => guardar("dnd-faro", JSON.stringify(f));
export function leerPartida(): Partida | undefined {
  try { const p = JSON.parse(leer("dnd-expedicion") ?? "null") as Partida | null; return p && p.v === 1 && !p.fin && p.heroes?.length ? p : undefined; } catch { return undefined; }
}
export const guardarPartida = (p?: Partida): void => guardar("dnd-expedicion", JSON.stringify(p ?? null));
