// ============================================================
// PUNTO DE ENTRADA
// Aquí solo configuramos Phaser y le decimos qué escena arrancar.
// ============================================================
import Phaser from "phaser";
import { EscenaMenu } from "./scenes/EscenaMenu";
import { EscenaExpedicion } from "./scenes/EscenaExpedicion";
import { EscenaCombate } from "./scenes/EscenaCombate";
import { EscenaCreacion } from "./scenes/EscenaCreacion";
import { EscenaJuego } from "./scenes/EscenaJuego";

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,          // usa WebGL si se puede, si no Canvas
  width: 640,
  height: 360,                // cada escena puede cambiarlo (ver setGameSize)
  parent: "juego",
  // Agranda el juego hasta llenar la ventana sin deformarlo.
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  pixelArt: true,             // no difumina los píxeles al escalar
  backgroundColor: "#0c0910",
  physics: {
    default: "arcade",        // física sencilla: cajas que chocan
    arcade: { debug: false },
  },
  // La primera de la lista es la que arranca.
  scene: [EscenaMenu, EscenaExpedicion, EscenaCombate, EscenaCreacion, EscenaJuego],
};

const juego = new Phaser.Game(config);
// En desarrollo se puede mirar el juego desde la consola: escribe `juego`.
if (import.meta.env.DEV) Object.assign(window, { juego });
