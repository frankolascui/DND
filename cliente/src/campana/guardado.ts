// ============================================================
// GUARDADO: en este navegador y, si se puede, en tu cuenta
// Dentro del artifact hay una base de datos privada para cada
// persona. Así sigues la partida en otro móvil u ordenador.
// ============================================================
import { guardar, leer } from "../combate/vista/ajustes";
import { recordarInventos } from "./ficha";
import { registra } from "./mundo";
import type { Mundo } from "./tipos";

interface Doc { get(): Promise<{ exists: boolean; metadata?: { fromCache?: boolean }; data(): Record<string, unknown> | undefined }>; set(x: Record<string, unknown>): Promise<unknown> }
interface Base { doc(ruta: string): Doc }
const CLAVE = "dnd-campana";
let nube: Doc | undefined, espera: ReturnType<typeof setTimeout> | undefined, sucio: string | undefined;

function abre(t: string | null | undefined): Mundo | undefined {
  try { const m = JSON.parse(t || "null") as Mundo | null; if (m?.v !== 1 || !m.lugares?.[m.aqui]) return undefined; prepara(m); return m; } catch { return undefined; }
}
/** Vuelve a apuntar en el combate todo lo que se inventó en esta partida. */
export function prepara(m: Mundo): void { recordarInventos(m); for (const i of m.bolsa) registra(i); for (const i of m.puesto ?? []) registra(i); }
export const leerCampana = (): Mundo | undefined => abre(leer(CLAVE));
export function guardarCampana(m?: Mundo): void {
  if (m) m.guardado = Date.now(); const t = JSON.stringify(m ?? null); guardar(CLAVE, t);
  if (!nube) return; sucio = t; clearTimeout(espera); espera = setTimeout(() => void sube(), 4000);
}
async function sube(): Promise<void> { const t = sucio; if (!nube || !t) return; sucio = undefined; try { await nube.set({ partida: t, cuando: Date.now() }); } catch { sucio ??= t; } }
/** Conecta con la cuenta. Devuelve la partida de la nube si es más nueva que la de aquí. */
export async function conectaNube(): Promise<Mundo | undefined> {
  try {
    if (!window.claude) return undefined;
    const [db, user] = (await Promise.all([window.claude.use("db"), window.claude.use("user")])) as [Base | null, { id(): Promise<string | null> } | null]; if (!db || !user) return undefined;
    const id = await user.id(); if (!id) return undefined;
    const doc = db.doc(`data/users/${id}/campana`), s = await doc.get(); if (!s.exists && s.metadata?.fromCache) return undefined; // sin respuesta segura no se pisa nada
    nube = doc;
    const m = s.exists ? abre(s.data()?.partida as string) : undefined, aqui = leerCampana();
    if (m && (m.guardado ?? 0) > (aqui?.guardado ?? 0)) { guardar(CLAVE, JSON.stringify(m)); return m; }
    if (aqui) guardarCampana(aqui);
  } catch { /* sin nube se juega igual */ }
  return undefined;
}
