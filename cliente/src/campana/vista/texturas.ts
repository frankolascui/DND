// Convierte los dibujos de src/dibujo/ en texturas de Phaser y las guarda para no repetirlas.
import type Phaser from "phaser";
import { imagenCosa, medidaCosa } from "../../dibujo/cosas";
import { FH, FW, pintaFondo, type Fondo } from "../../dibujo/escenarios";
import { semillaDe } from "../../dibujo/motor";
import { CH, cara, cuadroPersona, CUADROS_PERSONA, CW, type Aspecto } from "../../dibujo/persona";
import type { Cosa } from "../tipos";

const hechas = new Map<string, string>();                       // hoja → aspecto con el que se dibujó
const enTiempoLibre = (): Promise<void> => new Promise((si) => setTimeout(si, 0));
/** Hoja de un personaje, con los mismos 14 cuadros que las de /arte. Al principio solo dibuja los de estar quieto. */
export function ponPersona(s: Phaser.Scene, hoja: string, a: Aspecto): string {
  const firma = JSON.stringify(a); if (hechas.get(hoja) === firma && s.textures.exists(hoja)) return hoja;
  for (const k of ["quieto", "andar"]) s.anims.remove(`${hoja}-${k}`);
  for (const k of [hoja, `${hoja}-cara`]) if (s.textures.exists(k)) s.textures.remove(k);
  const t = s.textures.createCanvas(hoja, CW * CUADROS_PERSONA, CH)!;
  for (let i = 0; i < CUADROS_PERSONA; i++) t.add(i, 0, i * CW, 0, CW, CH);
  const uno = cuadroPersona(a, 0); for (let i = 0; i < CUADROS_PERSONA; i++) t.context.putImageData(uno, i * CW, 0); t.refresh();
  const c = cara(a), f = s.textures.createCanvas(`${hoja}-cara`, 26, 26)!; f.context.fillStyle = "#2a2036"; f.context.fillRect(0, 0, 26, 26);
  const tmp = document.createElement("canvas"); tmp.width = CW; tmp.height = CH; tmp.getContext("2d")!.putImageData(uno, 0, 0); f.context.drawImage(tmp, -(c.x + Math.round((c.lado - 26) / 2)), -(c.y + Math.round((c.lado - 26) / 2))); f.refresh();
  s.anims.create({ key: `${hoja}-quieto`, frames: [0, 1, 2, 3].map((frame) => ({ key: hoja, frame })), frameRate: 5, repeat: -1 });
  s.anims.create({ key: `${hoja}-andar`, frames: [4, 5, 6, 7].map((frame) => ({ key: hoja, frame })), frameRate: 10, repeat: -1 });
  hechas.set(hoja, firma); return hoja;
}
const enteras = new Map<string, string>();
/** Dibuja el resto de cuadros poco a poco, sin parar el juego. */
export async function completa(s: Phaser.Scene, hoja: string, a: Aspecto): Promise<void> {
  const firma = JSON.stringify(a); if (enteras.get(hoja) === firma) return; ponPersona(s, hoja, a); enteras.set(hoja, firma);
  for (const i of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]) {
    if (hechas.get(hoja) !== firma || !s.textures.exists(hoja)) return;
    const t = s.textures.get(hoja) as Phaser.Textures.CanvasTexture; t.context.putImageData(cuadroPersona(a, i), i * CW, 0); t.refresh(); await enTiempoLibre();
  }
}
export function ponCosa(s: Phaser.Scene, c: Cosa): string {
  const e = c.est, k = `cosa-${c.tipo}-${c.mat}-${semillaDe(c.id) % 97}-${c.color ?? ""}-${[e.roto, e.abierto, e.quemado, e.apagado, e.helado].map((x) => (x ? 1 : 0)).join("")}`;
  if (!s.textures.exists(k)) { const d = imagenCosa(c.tipo, c.mat, semillaDe(c.id) % 97, e, c.color), [w, h] = medidaCosa(c.tipo), t = s.textures.createCanvas(k, w, h)!; t.context.putImageData(d, 0, 0); t.refresh(); }
  return k;
}
export function ponFondo(s: Phaser.Scene, f: Fondo, semilla: number): string {
  const k = `fondo-${semilla}-${f.sitio}-${f.hora}-${f.clima}-${f.tinte ?? ""}`;
  if (!s.textures.exists(k)) {
    const viejos = s.textures.getTextureKeys().filter((x) => /^fondo--?\d/.test(x)); if (viejos.length > 3) s.textures.remove(viejos[0]);
    const t = s.textures.createCanvas(k, FW, FH)!; t.context.putImageData(new ImageData(pintaFondo(f, semilla) as Uint8ClampedArray<ArrayBuffer>, FW, FH), 0, 0); t.refresh();
  }
  return k;
}
