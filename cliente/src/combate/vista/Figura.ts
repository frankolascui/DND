// ============================================================
// FIGURA: lo que se ve de una criatura en el tablero
// Guarda su propia copia de la vida (`pg`) porque el motor va por
// delante: ya sabe el resultado mientras aquí aún se anima el golpe.
// ============================================================
import Phaser from "phaser";
import { ESTADOS } from "./arte";
import type { Casilla, Unidad } from "../tipos";

export const TX = 32, TY = 24, ORIGEN_Y = 118; // tamaño de casilla y dónde empieza el suelo

interface Medidas { pieX: number; pieY: number; ancho: number; alto: number; miraDerecha: boolean; cabeza: number }
const HEROE: Medidas = { pieX: 62, pieY: 102, ancho: 150, alto: 112, miraDerecha: true, cabeza: 84 };
export const MEDIDAS: Record<string, Medidas> = {
  guerrera: HEROE, picaro: { ...HEROE, cabeza: 76 }, mago: { ...HEROE, cabeza: 92 }, clerigo: HEROE,
  cascote: { pieX: 48, pieY: 76, ancho: 96, alto: 84, miraDerecha: true, cabeza: 64 },
  ascua: { pieX: 36, pieY: 62, ancho: 72, alto: 78, miraDerecha: true, cabeza: 54 },
  coloso: { pieX: 144, pieY: 221, ancho: 290, alto: 232, miraDerecha: false, cabeza: 190 },
  ahogado: { pieX: 50, pieY: 97, ancho: 104, alto: 104, miraDerecha: true, cabeza: 76 },
  medusa: { pieX: 36, pieY: 80, ancho: 72, alto: 84, miraDerecha: true, cabeza: 66 },
  cangrejo: { pieX: 60, pieY: 79, ancho: 132, alto: 88, miraDerecha: true, cabeza: 46 },
  farolero: { pieX: 62, pieY: 117, ancho: 132, alto: 124, miraDerecha: true, cabeza: 88 },
  limo: { pieX: 52, pieY: 86, ancho: 104, alto: 96, miraDerecha: true, cabeza: 48 },
  trasgo: { pieX: 58, pieY: 95, ancho: 120, alto: 104, miraDerecha: true, cabeza: 68 },
  huargo: { pieX: 72, pieY: 87, ancho: 148, alto: 96, miraDerecha: true, cabeza: 64 },
  ronin: { pieX: 60, pieY: 105, ancho: 140, alto: 116, miraDerecha: true, cabeza: 80 },
  kitsune: { pieX: 64, pieY: 105, ancho: 128, alto: 120, miraDerecha: true, cabeza: 76 },
  oni: { pieX: 72, pieY: 132, ancho: 176, alto: 140, miraDerecha: true, cabeza: 102 },
  esqueleto: { pieX: 62, pieY: 104, ancho: 136, alto: 112, miraDerecha: true, cabeza: 86 },
  gargola: { pieX: 76, pieY: 123, ancho: 156, alto: 136, miraDerecha: true, cabeza: 90 },
  acolito: { pieX: 60, pieY: 112, ancho: 128, alto: 122, miraDerecha: true, cabeza: 94 },
  reyLimo: { pieX: 145, pieY: 221, ancho: 290, alto: 232, miraDerecha: false, cabeza: 180 },
  shogun: { pieX: 145, pieY: 223, ancho: 290, alto: 232, miraDerecha: false, cabeza: 190 },
  dragon: { pieX: 145, pieY: 222, ancho: 290, alto: 232, miraDerecha: false, cabeza: 186 },
  reyCangrejo: { pieX: 146, pieY: 222, ancho: 290, alto: 232, miraDerecha: false, cabeza: 170 },
  leviatan: { pieX: 146, pieY: 222, ancho: 290, alto: 232, miraDerecha: false, cabeza: 176 },
};
/** Número de cuadro de cada pose suelta (ver arte/sprites.py). */
const POSES: Record<string, Record<string, number>> = {
  heroe: { alzar: 8, golpe: 9, sigue: 10, dolor: 11, caido: 12, magia: 13 },
  cascote: { alzar: 8, golpe: 9, sigue: 10, dolor: 11 }, bicho: { alzar: 8, golpe: 9, sigue: 10, dolor: 11 }, ascua: { alzar: 8, golpe: 9, sigue: 10, dolor: 11 },
  coloso: { alzar: 6, golpe: 7, sigue: 7, dolor: 10, prepara: 8, aplasta: 9 },
};

export class Figura {
  readonly id: string;
  readonly unidad: Unidad;
  readonly sprite: Phaser.GameObjects.Sprite;
  private sombra: Phaser.GameObjects.Ellipse;
  private barra: Phaser.GameObjects.Graphics;
  private iconos: Phaser.GameObjects.Image[] = [];
  private estados = new Set<string>();
  private halo?: Phaser.GameObjects.Image;   // resplandor de los enemigos de élite y de los héroes con linaje
  escudo = 0; sangre = 0;
  private m: Medidas;
  private hoja: string;
  pg: number;
  caida = false;
  guardia: number;
  muerta = false;
  preparada = false;
  casilla: Casilla;

  constructor(private s: Phaser.Scene, private capa: Phaser.GameObjects.Layer, u: Unidad) {
    this.id = u.id; this.unidad = u; this.pg = u.pg; this.guardia = u.guardiaMax; this.hoja = u.hoja ?? u.clase; this.m = u.hoja ? HEROE : MEDIDAS[u.clase];
    this.casilla = { x: u.x, y: u.y };
    const p = this.punto(u);
    const r = u.tam > 1 ? 118 : u.clase === "ascua" || u.clase === "medusa" ? 20 : ["cangrejo", "huargo"].includes(u.clase) ? 52 : u.clase === "oni" || u.clase === "gargola" ? 46 : 36, k = u.escala ?? 1;
    this.sombra = s.add.ellipse(p.x, p.y, r * k, r * k * 0.3, 0x08060c, 0.55);
    this.sprite = s.add.sprite(p.x, p.y, this.hoja, 0).setScale(k);
    if (k !== 1) this.m = { ...this.m, cabeza: this.m.cabeza * k };
    this.barra = s.add.graphics();
    capa.add([this.sombra, this.sprite, this.barra]);
    if (u.aura) {
      this.halo = s.add.image(p.x, p.y, "luz").setTint(Phaser.Display.Color.HexStringToColor(u.aura).color).setBlendMode(Phaser.BlendModes.ADD).setScale(0.75, 0.9).setAlpha(u.bando === "heroes" ? 0.5 : 0.8);
      capa.add(this.halo); if (u.bando === "enemigos") this.sprite.setScale(k * 1.18);
      s.tweens.add({ targets: this.halo, alpha: u.bando === "heroes" ? 0.22 : 0.4, duration: 700, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
    }
    this.mirar(u.bando === "heroes" ? 1 : -1);
    this.quieto(true);
    this.colocar();
  }

  /** Punto de la pantalla donde se apoyan los pies. */
  punto(c: Casilla): { x: number; y: number } {
    const t = this.unidad.tam;
    return { x: (c.x + t / 2) * TX, y: ORIGEN_Y + (c.y + t) * TY - (t > 1 ? 6 : 7) };
  }
  /** Centro del cuerpo: a dónde van los proyectiles y los números. */
  get centro(): { x: number; y: number } {
    return { x: this.sprite.x, y: this.sprite.y - this.m.cabeza * (this.caida ? 0.15 : 0.5) };
  }
  get cima(): { x: number; y: number } { return { x: this.sprite.x, y: this.sprite.y - (this.caida ? 24 : this.m.cabeza) }; }
  /** ¿Está el puntero encima del cuerpo? */
  toca(x: number, y: number): boolean {
    const a = this.unidad.tam > 1 ? 62 : 17;
    return Math.abs(x - this.sprite.x) <= a && y <= this.sprite.y + 5 && y >= this.cima.y;
  }

  mirar(dir: number): void {
    if (!dir) return;
    const espejo = (dir > 0) !== this.m.miraDerecha;
    this.sprite.setFlipX(espejo);
    this.sprite.setOrigin((espejo ? this.m.ancho - this.m.pieX : this.m.pieX) / this.m.ancho, this.m.pieY / this.m.alto);
  }
  get lado(): number { return this.sprite.flipX === this.m.miraDerecha ? -1 : 1; }

  colocar(): void {
    const { x, y } = this.sprite;
    this.sombra.setPosition(x, y).setDepth(1);
    this.sprite.setDepth(this.caida ? 2 + y / 1000 : y);
    this.barra.setDepth(y + 0.2);
    this.halo?.setPosition(x, y - this.m.cabeza * 0.5).setDepth(y - 0.2);
    const w = this.unidad.tam > 1 ? 0 : 28; // la vida del jefe va arriba, en grande
    const g = this.barra.clear();
    if (w && !this.muerta) {
      const k = this.pg / this.unidad.pgMax, bx = Math.round(x - w / 2), by = Math.round(y + 4);
      g.fillStyle(0x0c0910).fillRect(bx, by, w, 5);
      const heroe = this.unidad.bando === "heroes";
      g.fillStyle(heroe ? (k > 0.5 ? 0x4fae5a : k > 0.25 ? 0xe0a030 : 0xd8443c) : 0xc23d2a).fillRect(bx + 1, by + 1, Math.ceil((w - 2) * k), 3);
      g.fillStyle(0xffffff, 0.35).fillRect(bx + 1, by + 1, Math.ceil((w - 2) * k), 1);
    }
    if (!this.muerta && this.escudo > 0) g.lineStyle(1, 0x9fc8ff, 1).strokeRect(Math.round(x - 14) - 0.5, Math.round(y + 4) - 0.5, 29, 6);
    if (!this.muerta) for (let i = 0; i < this.sangre; i++) g.fillStyle(0xff3a54).fillRect(Math.round(x - 14) + i * 5, y + (this.unidad.guardiaMax && w ? 17 : 10), 4, 3); // sangrado acumulado
    if (w && !this.muerta && this.unidad.guardiaMax) { // la guardia: un escudito por cada golpe que aguanta
      const n = this.unidad.guardiaMax, paso = 9, x0 = Math.round(x - (n * paso) / 2);
      for (let i = 0; i < n; i++) g.fillStyle(0x0c0910).fillRect(x0 + i * paso, y + 10, 8, 5).fillStyle(this.rota ? 0xffd76a : i < this.guardia ? 0xa9c4e8 : 0x3a3446).fillRect(x0 + i * paso + 1, y + 11, 6, 3);
    }
    const lista = this.iconos, n = lista.length;
    lista.forEach((i, k) => i.setPosition(Math.round(x + (k - (n - 1) / 2) * 10), Math.round(this.cima.y - 5)).setDepth(400));
  }

  estado(nombre: string, pone: boolean): void {
    if (pone) this.estados.add(nombre); else this.estados.delete(nombre);
    this.iconos.forEach((i) => i.destroy());
    this.iconos = [...this.estados].filter((e) => e !== "roto").map((e) => this.s.add.image(0, 0, "estados", ESTADOS.indexOf(e)));
    this.capa.add(this.iconos);
    if (this.rota) this.sprite.setTint(0xffe08a); else if (this.estados.has("congelado")) this.sprite.setTint(0x8fd8ff); else if (this.estados.has("encantado")) this.sprite.setTint(0xff9ad0); else this.sprite.clearTint();
    this.sprite.setAlpha(this.estados.has("invisible") || this.estados.has("escondido") ? 0.55 : 1);
    this.colocar();
  }
  get rota(): boolean { return this.estados.has("roto"); }
  limpiar(): void { this.estados.clear(); this.estado("", false); }

  quieto(azar = false): void {
    if (this.muerta) return;
    if (this.caida) { this.sprite.anims.stop(); this.sprite.setFrame(12); return; }
    if (this.preparada) { this.pose("prepara"); return; }
    this.sprite.play({ key: `${this.hoja}-quieto`, startFrame: azar ? Math.floor(Math.random() * 4) : 0 }, true);
  }
  andar(): void { this.sprite.play(`${this.hoja}-andar`, true); }
  pose(p: string): void {
    const t = this.unidad.tam > 1 ? POSES.coloso : this.unidad.bando === "heroes" ? POSES.heroe : POSES.bicho;
    this.sprite.anims.stop();
    this.sprite.setFrame(t[p] ?? t.golpe);
  }
  fase2(): void { this.hoja = `${this.unidad.clase}2`; this.sprite.setTexture(this.hoja, 0); this.quieto(); }

  destruir(): void { this.muerta = true; this.sprite.destroy(); this.sombra.destroy(); this.halo?.destroy(); this.barra.destroy(); this.iconos.forEach((i) => i.destroy()); this.iconos = []; }
}
