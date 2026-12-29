// ============================================================
// PANTALLA: el juego se diseña a 360 (de pie) o 640 (tumbado) de
// ancho, pero se dibuja con todos los puntos reales del móvil.
// Así los dibujos siguen siendo pixel art y la letra se ve nítida.
// ============================================================
import type Phaser from "phaser";

/** Cuántos puntos reales mide cada punto del diseño. */
export let escala = 1;

/** Da al lienzo su tamaño real. Hay que llamarla antes de colocar las cámaras. */
export function ajustarPantalla(s: Phaser.Scene, ancho: number, alto: number): void {
  escala = Math.min(5, Math.max(1, Math.min(innerWidth / ancho, innerHeight / alto) * (window.devicePixelRatio || 1)));
  s.scale.getParentBounds(); s.scale.displaySize.setParent(s.scale.parentSize); // al girar el móvil, primero la medida nueva
  s.scale.setGameSize(Math.round(ancho * escala), Math.round(alto * escala));
  s.game.canvas.style.imageRendering = "auto";
}
/** Una cámara quieta que enseña el diseño entero. */
export function camaraFija(cam: Phaser.Cameras.Scene2D.Camera, ancho: number, alto: number): void {
  cam.setSize(Math.round(ancho * escala), Math.round(alto * escala)).setOrigin(0).setZoom(escala).setScroll(0, 0);
  temblorJusto(cam);
}
const listas = new WeakSet<object>();
/** Phaser multiplica el temblor por el zoom y por el tamaño: lo dejamos igual en todas las pantallas. */
export function temblorJusto(cam: Phaser.Cameras.Scene2D.Camera): void {
  if (listas.has(cam)) return;
  listas.add(cam);
  const original = cam.shake.bind(cam);
  cam.shake = (ms, fuerza, ...resto) => original(ms, (typeof fuerza === "number" ? fuerza : 0.05) / escala, ...resto);
}
