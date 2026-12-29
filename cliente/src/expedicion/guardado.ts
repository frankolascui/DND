// Guarda la expedición y el Bastión en el navegador. Si algo está roto, empieza de cero sin romper el juego.
import { guardar, leer } from "../combate/vista/ajustes";
import { faroNuevo, type Faro, type Partida } from "./partida";
export function leerFaro(): Faro { try { return { ...faroNuevo(), ...JSON.parse(leer("dnd-faro") ?? "{}") }; } catch { return faroNuevo(); } }
export const guardarFaro = (f: Faro): void => guardar("dnd-faro", JSON.stringify(f));
/** Lee una partida guardada y, si es de una versión anterior, la pone al día. */
export function abrirPartida(t: string | null | undefined): Partida | undefined {
  try {
    const p = JSON.parse(t || "null") as Partida | null;
    if (!p || p.fin || !p.heroes?.length) return undefined;
    if ((p.v as number) === 1) { // partidas de antes de que hubiera regiones: se siguen pudiendo jugar
      p.v = 2; p.region = ["costa", "fragua", "fondo"][p.zona];
      for (const h of p.heroes) Object.assign(h, { linajes: [], usado: {}, rangos: {} });
    }
    return p.v === 2 ? p : undefined;
  } catch { return undefined; }
}
export const leerPartida = (): Partida | undefined => abrirPartida(leer("dnd-expedicion"));
export const guardarPartida = (p?: Partida): void => guardar("dnd-expedicion", JSON.stringify(p ?? null));
