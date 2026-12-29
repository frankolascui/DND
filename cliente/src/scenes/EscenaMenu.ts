// ============================================================
// MENÚ DE INICIO: elegir a qué jugar
// ============================================================
import Phaser from "phaser";
import { ENCUENTROS, type Dificultad } from "../combate/encuentros";
import { cargarArte, texto } from "../combate/vista/arte";
import { Boton, planoDe, ventana } from "../combate/vista/Hud";
import { activarSonido } from "../combate/vista/sonido";
import { ajustarPantalla, camaraFija } from "../combate/vista/pantalla";
import { guardar, leer } from "../combate/vista/ajustes";
import { leerCampana } from "../campana/guardado";
import { leerPartida } from "../expedicion/guardado";

const CREDITOS = "This work includes material from the System Reference Document 5.2.1 (\"SRD 5.2.1\") by Wizards of the Coast LLC, "
  + "available at https://www.dndbeyond.com/srd. The SRD 5.2.1 is licensed under the Creative Commons Attribution 4.0 International License, "
  + "available at https://creativecommons.org/licenses/by/4.0/legalcode.\n\nLetras: Cinzel y Alegreya Sans (licencia OFL). Dibujos, sonidos y código propios.";

export class EscenaMenu extends Phaser.Scene {
  constructor() { super("EscenaMenu"); }

  async create(): Promise<void> {
    const { vertical: V, ancho: W, alto: H } = planoDe(innerWidth, innerHeight, false);
    ajustarPantalla(this, W, H); camaraFija(this.cameras.main, W, H);
    let cerrada = false;
    // Si giras el móvil, el menú se vuelve a montar con el otro reparto.
    const alGirar = () => { const p = planoDe(innerWidth, innerHeight, false); if (p.vertical !== V || p.alto !== H) this.scene.restart(); else { ajustarPantalla(this, W, H); camaraFija(this.cameras.main, W, H); } };
    window.addEventListener("resize", alGirar);
    this.events.once("shutdown", () => { cerrada = true; window.removeEventListener("resize", alGirar); });
    await cargarArte(this);
    if (cerrada) return;
    document.getElementById("cargando")?.remove();

    const capa = this.add.layer(), medio = W / 2;
    capa.add(this.add.image((W - 640) / 2, 0, "portada").setOrigin(0));
    const luz = this.add.image(medio, 84, "luz").setTint(0xffb080).setBlendMode(Phaser.BlendModes.ADD).setScale(1.2);
    capa.add(luz); this.tweens.add({ targets: luz, alpha: 0.45, scale: 1.8, duration: 1900, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
    capa.add(this.add.particles(0, 0, "particulas", { frame: [0, 0, 1], tint: [0xffaa46, 0xff6e28, 0xffe28c], x: { min: 0, max: W }, y: { min: 190, max: H }, speedY: { min: -26, max: -8 }, lifespan: 4600, alpha: { start: 1, end: 0 }, frequency: 100 }));
    const ty = V ? 222 : 46;
    capa.add(texto(this, medio + 3, ty + 3, "DND", 0x2a0c14, "gotica").setOrigin(0.5).setScale(5));
    capa.add(texto(this, medio, ty, "DND", 0xffd76a, "gotica").setOrigin(0.5).setScale(5));

    // Lo principal, arriba y en grande. Los combates sueltos quedan debajo, más pequeños.
    const ew = V ? 300 : 260, ey = V ? 268 : 84;
    const e = new Boton(this, capa, medio - ew / 2, ey, ew, V ? 60 : 44, leerCampana() ? "Seguir campaña" : "Campaña", { grande: 2, prof: 10, color: 0xffd76a, al: () => { activarSonido(); this.scene.start("EscenaCampana"); } }).estado(false, true);
    this.tweens.add({ targets: e.fondo, alpha: 0.7, duration: 600, yoyo: true, repeat: -1 });
    capa.add(texto(this, medio, ey + (V ? 70 : 51), "Crea tu héroe. La historia la inventáis la IA y tú", 0xf0dcc8).setOrigin(0.5).setDepth(11));
    new Boton(this, capa, medio - ew / 2, ey + (V ? 86 : 61), ew, V ? 44 : 32, leerPartida() ? "Seguir expedición" : "Expedición", { grande: 2, prof: 10, al: () => { activarSonido(); this.scene.start("EscenaExpedicion"); } });

    // Los combates van en orden, y el siguiente que te toca brilla.
    let dif: Dificultad = leer("dnd-dificultad") === "normal" ? "normal" : "facil";
    const hecho = (id: string) => !!leer(`dnd-hecho-${id}`), toca = ENCUENTROS.find((e) => !hecho(e.id))?.id;
    const bw = V ? 264 : 260, bh = V ? 36 : 30, x0 = medio - bw / 2, y0 = V ? 412 : 186, paso = bh + 5;
    ENCUENTROS.forEach((e, i) => {
      const b = new Boton(this, capa, x0, y0 + i * paso, bw, bh, `${hecho(e.id) ? "· " : ""}${e.nombre}`, { grande: 2, prof: 10, color: hecho(e.id) ? 0xa8f098 : undefined, al: () => { activarSonido(); this.scene.start("EscenaCombate", { encuentro: e.id, dificultad: dif }); } });
      if (e.id === toca) b.texto.setTint(0xffe9a8);
    });
    const y1 = y0 + ENCUENTROS.length * paso + 4, mitad = (bw - 6) / 2, nombre = () => `Dificultad: ${dif === "facil" ? "fácil" : "normal"}`;
    const d = new Boton(this, capa, x0, y1, bw, V ? 34 : 26, nombre(), { grande: V ? 2 : 1, prof: 10, al: () => { dif = dif === "facil" ? "normal" : "facil"; guardar("dnd-dificultad", dif); d.texto.setText(nombre()); } });
    const y2 = y1 + (V ? 40 : 31), teclado = !this.sys.game.device.input.touch;
    new Boton(this, capa, teclado ? x0 : medio - mitad / 2, y2, mitad, V ? 34 : 26, "Créditos", { prof: 10, al: () => ventana(this, capa, W, H, "Créditos", CREDITOS, [{ nombre: () => "Cerrar", al: () => undefined }], false) });
    // El mapa antiguo se maneja con WASD, así que solo lo ofrecemos si hay teclado.
    if (teclado) new Boton(this, capa, x0 + mitad + 6, y2, mitad, V ? 34 : 26, "Mapa antiguo", { prof: 10, al: () => this.scene.start("EscenaCreacion") });
    this.input.keyboard?.on("keydown", (e: KeyboardEvent) => { const q = ENCUENTROS[Number(e.key) - 1]; if (q) this.scene.start("EscenaCombate", { encuentro: q.id, dificultad: dif }); });
  }
}
