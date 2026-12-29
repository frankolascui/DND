// ============================================================
// MENÚ DE INICIO: elegir a qué jugar
// ============================================================
import Phaser from "phaser";
import { ENCUENTROS } from "../combate/encuentros";
import { cargarArte, texto } from "../combate/vista/arte";
import { Boton, ventana } from "../combate/vista/Hud";
import { activarSonido } from "../combate/vista/sonido";

const CREDITOS = "This work includes material from the System Reference Document 5.2.1 (\"SRD 5.2.1\") by Wizards of the Coast LLC, "
  + "available at https://www.dndbeyond.com/srd. The SRD 5.2.1 is licensed under the Creative Commons Attribution 4.0 International License, "
  + "available at https://creativecommons.org/licenses/by/4.0/legalcode.\n\nLetras: Jersey 10, Jacquard 12 y Tiny5 (licencia OFL). Dibujos, sonidos y código propios.";

export class EscenaMenu extends Phaser.Scene {
  constructor() { super("EscenaMenu"); }

  async create(): Promise<void> {
    this.scale.setGameSize(640, 360);
    let cerrada = false;
    this.events.once("shutdown", () => { cerrada = true; });
    await cargarArte(this);
    if (cerrada) return;
    document.getElementById("cargando")?.remove();

    const capa = this.add.layer();
    capa.add(this.add.image(0, 0, "sala").setOrigin(0).setTint(0xa8a0c0));
    const pon = (clase: string, x: number, y: number, espejo = false) => {
      capa.add(this.add.ellipse(x, y, 40, 11, 0x08060c, 0.55));
      capa.add(this.add.sprite(x, y, clase, 0).setOrigin((espejo ? 150 - 62 : 62) / 150, 102 / 112).setFlipX(espejo).play({ key: `${clase}-quieto`, startFrame: x % 4 }));
    };
    pon("mago", 62, 236); pon("clerigo", 120, 218); pon("guerrera", 156, 268); pon("picaro", 88, 290);
    capa.add(this.add.sprite(540, 332, "coloso", 0).setOrigin(144 / 290, 221 / 232).play("coloso-quieto"));
    for (const [x, y] of [[226, 330], [424, 330]]) {
      capa.add(this.add.image(x, y - 20, "luz").setTint(0xb85a1e).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.6).setScale(1.5));
      capa.add(this.add.sprite(x, y, "brasero").setOrigin(0.5, 57 / 64).play("fuego"));
    }
    capa.add(this.add.particles(0, 0, "particulas", { frame: [0, 0, 1], tint: [0xffaa46, 0xff6e28], x: { min: 0, max: 640 }, y: { min: 200, max: 350 }, speedY: { min: -30, max: -10 }, lifespan: 4000, alpha: { start: 1, end: 0 }, frequency: 110 }));
    capa.add(texto(this, 323, 41, "DND", 0x7a2a1c).setOrigin(0.5).setScale(5));
    capa.add(texto(this, 320, 38, "DND", 0xffd76a).setOrigin(0.5).setScale(5));
    capa.add(texto(this, 320, 76, "Arena de combate", 0xf7efd8).setOrigin(0.5));

    const info = texto(this, 320, 288, "", 0xf7efd8).setOrigin(0.5, 0).setMaxWidth(170).setCenterAlign();
    capa.add(info);
    const opciones = [
      ...ENCUENTROS.map((e) => ({ nombre: e.nombre, texto: e.texto, al: () => this.scene.start("EscenaCombate", { encuentro: e.id }) })),
      { nombre: "Explorar el mapa", texto: "El prototipo anterior: crea un personaje y recorre el mundo.", al: () => this.scene.start("EscenaCreacion") },
    ];
    opciones.forEach((o, i) => new Boton(this, capa, 240, 132 + i * 36, 160, 30, o.nombre, () => { activarSonido(); o.al(); }, undefined, 10, () => info.setText(o.texto)));
    new Boton(this, capa, 240, 240, 160, 24, "Créditos", () => ventana(this, capa, "Créditos", CREDITOS, [{ nombre: () => "Cerrar", al: () => undefined }], 480), undefined, 10);
    // Atajo de teclado: 1, 2 y 3 eligen directamente.
    this.input.keyboard?.on("keydown", (e: KeyboardEvent) => opciones[Number(e.key) - 1]?.al());
  }
}
