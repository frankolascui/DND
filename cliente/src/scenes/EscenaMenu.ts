// ============================================================
// MENÚ DE INICIO: elegir a qué jugar
// ============================================================
import Phaser from "phaser";
import { ENCUENTROS, type Dificultad } from "../combate/encuentros";
import { cargarArte, texto } from "../combate/vista/arte";
import { Boton, planoDe, ventana } from "../combate/vista/Hud";
import { activarSonido } from "../combate/vista/sonido";
import { guardar, leer } from "../combate/vista/ajustes";

const CREDITOS = "This work includes material from the System Reference Document 5.2.1 (\"SRD 5.2.1\") by Wizards of the Coast LLC, "
  + "available at https://www.dndbeyond.com/srd. The SRD 5.2.1 is licensed under the Creative Commons Attribution 4.0 International License, "
  + "available at https://creativecommons.org/licenses/by/4.0/legalcode.\n\nLetras: Jersey 10, Jacquard 12 y Tiny5 (licencia OFL). Dibujos, sonidos y código propios.";

export class EscenaMenu extends Phaser.Scene {
  constructor() { super("EscenaMenu"); }

  async create(): Promise<void> {
    const { vertical: V, ancho: W, alto: H } = planoDe(innerWidth, innerHeight, false);
    this.scale.setGameSize(W, H);
    let cerrada = false;
    // Si giras el móvil, el menú se vuelve a montar con el otro reparto.
    const alGirar = () => { const p = planoDe(innerWidth, innerHeight, false); if (p.vertical !== V || p.alto !== H) this.scene.restart(); };
    window.addEventListener("resize", alGirar);
    this.events.once("shutdown", () => { cerrada = true; window.removeEventListener("resize", alGirar); });
    await cargarArte(this);
    if (cerrada) return;
    document.getElementById("cargando")?.remove();

    const capa = this.add.layer(), medio = W / 2;
    capa.add(this.add.image(V ? -300 : 0, V ? H - 720 : 0, "sala").setOrigin(0).setScale(V ? 2 : 1).setTint(0xa8a0c0));
    const pon = (clase: string, x: number, y: number, k = 1) => {
      capa.add(this.add.ellipse(x, y, 40 * k, 11 * k, 0x08060c, 0.55));
      capa.add(this.add.sprite(x, y, clase, 0).setScale(k).setOrigin(62 / 150, 102 / 112).play({ key: `${clase}-quieto`, startFrame: Math.round(x) % 4 }));
    };
    const jefe = (x: number, y: number) => capa.add(this.add.sprite(x, y, "coloso", 0).setOrigin(144 / 290, 221 / 232).play("coloso-quieto"));
    if (V) { jefe(medio, 288); pon("mago", 60, 262); pon("clerigo", 128, 288); pon("guerrera", 212, 300); pon("picaro", 300, 274); }
    else { pon("mago", 62, 236); pon("clerigo", 120, 218); pon("guerrera", 156, 268); pon("picaro", 88, 290); jefe(540, 332); }
    for (const [x, y] of V ? [[30, H - 14], [W - 30, H - 14]] : [[212, 330], [430, 330]]) {
      capa.add(this.add.image(x, y - 20, "luz").setTint(0xb85a1e).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.6).setScale(1.5));
      capa.add(this.add.sprite(x, y, "brasero").setOrigin(0.5, 57 / 64).play("fuego"));
    }
    capa.add(this.add.particles(0, 0, "particulas", { frame: [0, 0, 1], tint: [0xffaa46, 0xff6e28], x: { min: 0, max: W }, y: { min: H * 0.55, max: H }, speedY: { min: -30, max: -10 }, lifespan: 4000, alpha: { start: 1, end: 0 }, frequency: 110 }));
    capa.add(texto(this, medio + 3, 43, "DND", 0x7a2a1c).setOrigin(0.5).setScale(5));
    capa.add(texto(this, medio, 40, "DND", 0xffd76a).setOrigin(0.5).setScale(5));

    // Los combates van en orden, y el siguiente que te toca brilla.
    let dif: Dificultad = leer("dnd-dificultad") === "normal" ? "normal" : "facil";
    const hecho = (id: string) => !!leer(`dnd-hecho-${id}`), toca = ENCUENTROS.find((e) => !hecho(e.id))?.id;
    const bw = V ? 264 : 222, bh = V ? 46 : 38, x0 = medio - bw / 2, y0 = V ? Math.min(330, H - 296) : 90, paso = bh + 6;
    ENCUENTROS.forEach((e, i) => {
      const b = new Boton(this, capa, x0, y0 + i * paso, bw, bh, `${hecho(e.id) ? "· " : ""}${e.nombre}`, { grande: 2, prof: 10, color: hecho(e.id) ? 0xa8f098 : undefined, al: () => { activarSonido(); this.scene.start("EscenaCombate", { encuentro: e.id, dificultad: dif }); } });
      if (e.id === toca) { b.estado(false, true); this.tweens.add({ targets: b.fondo, alpha: 0.65, duration: 500, yoyo: true, repeat: -1 }); }
    });
    const y1 = y0 + ENCUENTROS.length * paso + 4, mitad = (bw - 6) / 2, nombre = () => `Dificultad: ${dif === "facil" ? "fácil" : "normal"}`;
    const d = new Boton(this, capa, x0, y1, bw, V ? 40 : 28, nombre(), { grande: V ? 2 : 1, prof: 10, al: () => { dif = dif === "facil" ? "normal" : "facil"; guardar("dnd-dificultad", dif); d.texto.setText(nombre()); } });
    const y2 = y1 + (V ? 46 : 34), teclado = !this.sys.game.device.input.touch;
    new Boton(this, capa, teclado ? x0 : medio - mitad / 2, y2, mitad, V ? 34 : 26, "Créditos", { prof: 10, al: () => ventana(this, capa, W, H, "Créditos", CREDITOS, [{ nombre: () => "Cerrar", al: () => undefined }], false) });
    // El mapa antiguo se maneja con WASD, así que solo lo ofrecemos si hay teclado.
    if (teclado) new Boton(this, capa, x0 + mitad + 6, y2, mitad, V ? 34 : 26, "Mapa antiguo", { prof: 10, al: () => this.scene.start("EscenaCreacion") });
    this.input.keyboard?.on("keydown", (e: KeyboardEvent) => { const q = ENCUENTROS[Number(e.key) - 1]; if (q) this.scene.start("EscenaCombate", { encuentro: q.id, dificultad: dif }); });
  }
}
