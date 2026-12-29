// ============================================================
// LIENZO: piezas de interfaz para las pantallas de la expedición
// Cada pantalla borra lo anterior y se vuelve a pintar entera. Es
// menos eficiente, pero nunca queda nada desincronizado.
// ============================================================
import Phaser from "phaser";
import { cabe, marco, talla, texto, type Fuente } from "../combate/vista/arte";
import { Boton, type OpcionesBoton } from "../combate/vista/Hud";
import type { Rareza } from "./talentos";

export const CREMA = 0xf7efd8, GRIS = 0xa89fb8, ORO = 0xffd76a, ROJO = 0xff9a8a, VERDE = 0xa8f098, AGUA = 0x7ff0e4;
export const COLOR_RAREZA: Record<Rareza, number> = { 1: 0xb8c4d0, 2: 0x5ab0ff, 3: 0xc07aff, 4: 0xffb43c };
/** "Talento épico", pero "habilidad épica". */
export const conRareza = (que: string, r: Rareza): string => { const s = `${que} ${["común", "rara", "épica", "legendaria"][r - 1]}`; return /^(talento|amuleto|pacto|fusión)/i.test(que) && !/^fusión/i.test(que) ? s.replace(/a$/, "o") : s; };
export interface VistaCartaGrande { nombre: string; texto: string; rareza: Rareza; icono: number; pie?: string; consejo?: boolean; apagada?: boolean }

export class Lienzo {
  readonly capa: Phaser.GameObjects.Layer;
  private cosas: { destroy(): void }[] = [];
  private botones: Boton[] = [];
  constructor(readonly s: Phaser.Scene, public W: number, public H: number) { this.capa = s.add.layer().setDepth(10); }
  get V(): boolean { return this.H > this.W; }

  limpiar(): void {
    this.cosas.forEach((c) => { this.s.tweens.killTweensOf(c); c.destroy(); }); this.cosas = [];
    this.botones.forEach((b) => { this.s.tweens.killTweensOf(b.fondo); b.destruir(); }); this.botones = [];
  }
  pon<T extends Phaser.GameObjects.GameObject & { setDepth(n: number): unknown }>(o: T, prof = 20): T { o.setDepth(prof); this.capa.add(o); this.cosas.push(o); return o; }

  /** Texto que elige el tamaño más grande que quepa en su hueco. */
  txt(x: number, y: number, t: string, op: { color?: number; k?: number; ancho?: number; alto?: number; centro?: boolean; fuente?: Fuente; prof?: number } = {}): Phaser.GameObjects.BitmapText {
    const k = op.k ?? 1, titulo = op.fuente === "gotica", o = this.pon(texto(this.s, x, y, t, op.color ?? CREMA, op.fuente ?? (k > 1 && !op.alto ? "fuerte" : "letra")), op.prof ?? 30);
    if (op.centro) o.setOrigin(0.5, 0).setCenterAlign();
    if (!op.alto) { // una línea: a su talla o a la que quepa, con las letras centradas siempre a la misma altura
      cabe(o, op.ancho ?? 9999, k);
      o.y = y + (titulo ? 10.5 * k : [0, 9, 14, 20, 27][k]) - o.height / 2 / (t.split("\n").length);
      return o;
    }
    for (let z = talla(k); ; z -= 0.08) { // un párrafo: se encoge hasta que cabe
      o.setScale(z).setMaxWidth(op.ancho ?? 0);
      if (o.height <= op.alto || z < 0.9) break;
    }
    o.y = y + 1;
    return o;
  }
  caja(x: number, y: number, w: number, h: number, prof = 15): Phaser.GameObjects.NineSlice {
    return this.pon(marco(this.s, Math.round(x), Math.round(y), Math.round(w), Math.round(h)), prof);
  }
  sombra(x: number, y: number, w: number, h: number, alfa = 0.6, color = 0x05080f, prof = 12): void { this.pon(this.s.add.rectangle(x, y, w, h, color, alfa).setOrigin(0), prof); }
  img(x: number, y: number, hoja: string, cuadro = 0, k = 1, prof = 25): Phaser.GameObjects.Image { return this.pon(this.s.add.image(x, y, hoja, cuadro).setScale(k), prof); }
  g(prof = 22): Phaser.GameObjects.Graphics { return this.pon(this.s.add.graphics(), prof); }
  boton(x: number, y: number, w: number, h: number, t: string, al: () => void, op: Partial<OpcionesBoton> & { off?: boolean; brilla?: boolean } = {}): Boton {
    const b = new Boton(this.s, this.capa, Math.round(x), Math.round(y), Math.round(w), Math.round(h), t, { grande: 2, prof: 40, ...op, al });
    b.estado(!!op.off, !!op.brilla);
    if (op.brilla) this.latir(b.fondo);
    this.botones.push(b); return b;
  }
  latir(o: Phaser.GameObjects.GameObject): void { this.s.tweens.add({ targets: o, alpha: 0.62, duration: 480, yoyo: true, repeat: -1, ease: "Sine.easeInOut" }); }
  barra(x: number, y: number, w: number, k: number, h = 8): void {
    this.g(26).fillStyle(0x0c0910).fillRect(x, y, w, h).fillStyle(k > 0.5 ? 0x4fae5a : k > 0.25 ? 0xe0a030 : 0xd8443c).fillRect(x + 1, y + 1, Math.max(0, Math.ceil((w - 2) * Math.min(1, k))), h - 2)
      .fillStyle(0xffffff, 0.3).fillRect(x + 1, y + 1, Math.max(0, Math.ceil((w - 2) * Math.min(1, k))), 2);
  }

  /** Una carta para elegir: el marco y el brillo dependen de la rareza. */
  carta(x: number, y: number, w: number, h: number, c: VistaCartaGrande, al: () => void, i = 0): void {
    const color = COLOR_RAREZA[c.rareza], ancha = w > h * 1.4, { s } = this;
    const cont = s.add.container(Math.round(x + w / 2), Math.round(y + h / 2)); this.pon(cont, 30);
    const X = -Math.round(w / 2), Y = -Math.round(h / 2);
    const g = s.add.graphics();
    g.fillStyle(0x080d18, 1).fillRoundedRect(X, Y, w, h, 6);
    const hw = Math.round(Math.min(h * 0.95, w * 0.34)); // ancho del dibujo en las tumbadas
    const alto = ancha ? h - 6 : Math.round(h * 0.42);
    for (let k = 0; k < 8; k++) g.fillStyle(color, 0.022 + c.rareza * 0.009).fillRect(X + 3, Y + 3, ancha ? hw - k * 6 : w - 6, ancha ? alto : alto - k * 6);
    g.lineStyle(2, color, 1).strokeRoundedRect(X + 1, Y + 1, w - 2, h - 2, 6).lineStyle(1, color, 0.4).strokeRoundedRect(X + 5, Y + 5, w - 10, h - 10, 4);
    for (const [a, b] of [[X + 3, Y + 3], [X + w - 3, Y + 3], [X + 3, Y + h - 3], [X + w - 3, Y + h - 3]]) g.fillStyle(color).fillTriangle(a - 4, b, a, b - 4, a + 4, b).fillTriangle(a - 4, b, a, b + 4, a + 4, b);
    const ix = ancha ? X + Math.round(hw * 0.48) : 0, iy = ancha ? 0 : Y + Math.round(alto * 0.56), ke = Math.max(2, Math.min(4, Math.floor((ancha ? Math.min(hw, h) : alto) / 26)));
    const luz = s.add.image(ix, iy, "luz").setTint(color).setBlendMode(Phaser.BlendModes.ADD).setScale(ke * 0.24).setAlpha(0.4 + c.rareza * 0.12);
    const ic = s.add.image(ix, iy, "iconos", c.icono).setScale(ke);
    cont.add([g, luz, ic]);
    const tx = ancha ? X + hw + 4 : X + 9, tw = ancha ? w - hw - 14 : w - 18, ty = ancha ? Y + 6 : Y + alto + 1;
    const pie = c.pie ? texto(s, ancha ? tx : 0, Y + h - 22, c.pie, color, "fuerte").setOrigin(ancha ? 0 : 0.5, 0) : undefined;
    const no = texto(s, ancha ? tx : 0, ty, c.nombre, c.rareza === 4 ? ORO : CREMA, "fuerte").setOrigin(ancha ? 0 : 0.5, 0); cabe(no, tw, 2);
    const d = texto(s, ancha ? tx : 0, ty + no.height + 1, c.texto, 0xd4cbe0).setOrigin(ancha ? 0 : 0.5, 0), hueco = Y + h - (c.pie ? 23 : 8) - d.y;
    if (!ancha) d.setCenterAlign();
    for (let z = 1.35; ; z -= 0.07) { d.setScale(z).setMaxWidth(tw); if (d.height <= hueco || z < 0.9) break; }
    if (ancha && hueco > d.height) { const baja = (hueco - d.height) * 0.42; no.y += baja; d.y += baja; } // el texto, a media altura
    cont.add([no, d, ...(pie ? [pie] : [])]);
    if (c.consejo) cont.add(s.add.image(X + w - 14, Y + 14, "iconos", 1));
    if (c.rareza >= 3) s.tweens.add({ targets: luz, scale: luz.scale * 1.35, duration: 900, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
    if (c.apagada) cont.setAlpha(0.45);
    // Las cartas entran volando de una en una.
    const fin = cont.y; cont.y = fin + 40; const a = cont.alpha; cont.setAlpha(0);
    s.tweens.add({ targets: cont, y: fin, alpha: a, delay: 90 * i, duration: 260, ease: "Back.Out" });
    const z = this.pon(s.add.zone(x, y, w, h).setOrigin(0).setInteractive({ useHandCursor: true }), 45);
    z.on("pointerover", () => cont.setScale(1.02)); z.on("pointerout", () => cont.setScale(1));
    z.on("pointerdown", al);
  }
}
