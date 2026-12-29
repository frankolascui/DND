// ============================================================
// HUD: todo lo que se pinta por encima del tablero
// No conoce las reglas: enseña lo que le dicen y avisa cuando el
// jugador toca algo. Tiene dos repartos: tumbado (640x360) y de pie
// (360 de ancho), que es como se coge un móvil.
// ============================================================
import Phaser from "phaser";
import { cabe, marco, RETRATO, talla, texto } from "./arte";
import { sonido } from "./sonido";
import type { Figura } from "./Figura";

const NORMAL = 0, ENCIMA = 1, APAGADO = 2, ACTIVO = 3;
const CREMA = 0xf7efd8, GRIS = 0x8d8598, ORO = 0xffd76a;
type Capa = Phaser.GameObjects.Layer;

/** Medidas de la pantalla y de cada zona. */
export interface Plano {
  vertical: boolean; ancho: number; alto: number;
  vista: { x: number; y: number; w: number; h: number };   // por dónde se ve el tablero
  panel: number;                                           // dónde empieza el panel de abajo
}
export function planoDe(anchoVentana: number, altoVentana: number, jefe: boolean): Plano {
  if (altoVentana <= anchoVentana) return { vertical: false, ancho: 640, alto: 360, vista: { x: 0, y: 0, w: 640, h: 292 }, panel: 290 };
  const alto = Phaser.Math.Clamp(Math.round(360 * altoVentana / anchoVentana), 620, 800), y = jefe ? 66 : 42;
  return { vertical: true, ancho: 360, alto, vista: { x: 0, y, w: 360, h: 310 }, panel: y + 308 };
}

export interface OpcionesBoton { icono?: number; grande?: number; color?: number; prof?: number; al: (p: Phaser.Input.Pointer) => void; entra?: () => void }

/** Un botón con marco que se estira sin deformar las esquinas. */
export class Boton {
  readonly fondo: Phaser.GameObjects.NineSlice;
  readonly texto: Phaser.GameObjects.BitmapText;
  readonly cosas: Phaser.GameObjects.GameObject[] = [];
  private apagado = false; private activo = false; private dentro = false;
  constructor(s: Phaser.Scene, capa: Capa, x: number, y: number, w: number, h: number, t: string, private op: OpcionesBoton) {
    const prof = op.prof ?? 800;
    this.fondo = marco(s, x, y, w, h, "boton", NORMAL).setDepth(prof).setInteractive({ useHandCursor: true });
    this.texto = texto(s, x + w / 2, y + h / 2, t, op.color ?? CREMA, "fuerte").setOrigin(0.5).setDepth(prof + 1);
    cabe(this.texto, w - 14, op.grande ?? 1);
    capa.add([this.fondo, this.texto]);
    this.fondo.on("pointerover", () => { this.dentro = true; this.pintar(); op.entra?.(); });
    this.fondo.on("pointerout", () => { this.dentro = false; this.pintar(); });
    this.fondo.on("pointerdown", (p: Phaser.Input.Pointer) => { if (!this.apagado) { sonido.clic(); op.al(p); } });
  }
  estado(apagado: boolean, activo = false): this { this.apagado = apagado; this.activo = activo; this.pintar(); return this; }
  resaltar(v: boolean): void { this.dentro = v; this.pintar(); }
  private pintar(): void {
    this.fondo.setFrame(this.apagado ? APAGADO : this.activo ? ACTIVO : this.dentro ? ENCIMA : NORMAL);
    this.texto.setTint(this.apagado ? GRIS : this.op.color ?? CREMA);
  }
  destruir(): void { this.fondo.destroy(); this.texto.destroy(); this.cosas.forEach((c) => c.destroy()); }
}

export interface DatosActor { nombre: string; retrato: number; pg: number; pgMax: number; enemigo: boolean }
export interface VistaCarta { nombre: string; texto: string; icono: number; gratis: boolean; urgente: boolean; consejo: boolean; apagada?: boolean }
export interface VistaBlanco { nombre: string; retrato: number; pg: number; pgMax: number; prob?: number; roto?: boolean; consejo: boolean }
/** Todo lo que hace falta para pintar el panel de abajo. */
export interface EstadoPanel {
  actor?: DatosActor;
  titulo: string;
  grupo?: DatosActor[];                  // mientras no eliges, se ve cómo está cada héroe
  cartas?: VistaCarta[];
  blancos?: VistaBlanco[];
  lista?: VistaCarta[];
  botones: { id: "mas" | "atras" | "fin"; nombre: string; brilla?: boolean }[];
}
export interface AlTocar { carta(i: number): void; blanco(i: number): void; lista(i: number): void; boton(id: "mas" | "atras" | "fin"): void; auto(): void; rapido(): void; opciones(): void }

export class Hud {
  private panel: { destroy(): void }[] = [];
  private botones: Boton[] = [];
  private arriba: { destroy(): void }[] = [];
  private fijos: { destroy(): void }[] = [];
  private gemas: Phaser.GameObjects.Image[] = [];
  private jefe?: { barra: Phaser.GameObjects.Graphics; f: Figura; ve: number };
  private ultimo: EstadoPanel = { titulo: "", botones: [] };
  private valorImpetu = 0;
  private auto?: Boton; private rapido?: Boton;
  elegibles: Boton[] = [];               // para moverse con el teclado
  marcada = 0;

  constructor(private s: Phaser.Scene, private capa: Capa, public plano: Plano, private al: AlTocar) { this.montar(plano); }

  private pon<T extends Phaser.GameObjects.GameObject & { setDepth(n: number): unknown }>(donde: { destroy(): void }[], o: T, prof = 800): T {
    o.setDepth(prof); this.capa.add(o); donde.push(o); return o;
  }

  /** Coloca las piezas fijas. Se repite si giras el móvil. */
  montar(plano: Plano): void {
    this.plano = plano;
    this.fijos.forEach((x) => x.destroy()); this.fijos = []; this.gemas = [];
    this.auto?.destruir(); this.rapido?.destruir();
    const { s } = this, { ancho: W, alto: H, panel: P, vertical: V } = plano;
    if (V) {
      this.pon(this.fijos, s.add.rectangle(0, 0, W, plano.vista.y, 0x0c0910).setOrigin(0), 780);
      this.pon(this.fijos, s.add.rectangle(0, P, W, H - P, 0x0c0910).setOrigin(0), 780);
    }
    this.pon(this.fijos, marco(s, 0, P, W, H - P), 790);
    const [gx, gy] = V ? [268, P + 34] : [522, 305];
    this.pon(this.fijos, texto(s, V ? 261 : 514, V ? P + 10 : 270, "Golpe juntos", 0xffb35a).setVisible(V));
    for (let i = 0; i < 6; i++) this.gemas.push(this.pon(this.fijos, s.add.image(gx + i * 15 + (V ? 0 : 6), gy, "gema", i < this.valorImpetu ? 1 : 0)));
    const bx = W - 4;
    this.auto = new Boton(s, this.capa, bx - 98, 4, 40, 24, "AUTO", { al: () => this.al.auto() });
    this.rapido = new Boton(s, this.capa, bx - 57, 4, 28, 24, "x2", { al: () => this.al.rapido() });
    const q = new Boton(s, this.capa, bx - 28, 4, 28, 24, "?", { al: () => this.al.opciones() });
    this.fijos.push({ destroy: () => q.destruir() });
    this.pintar(this.ultimo);
    if (this.jefe) this.ponerJefe(this.jefe.f);
  }
  interruptores(auto: boolean, rapido: boolean): void { this.auto?.estado(false, auto); this.rapido?.estado(false, rapido); }

  // ---------- panel de abajo ----------
  pintar(e: EstadoPanel): void {
    this.ultimo = e;
    this.panel.forEach((x) => { this.s.tweens.killTweensOf(x as object); x.destroy(); }); this.panel = [];
    this.botones.forEach((b) => { this.s.tweens.killTweensOf(b.fondo); b.destruir(); }); this.botones = []; this.elegibles = [];
    const { vertical: V, panel: P, alto: H, ancho: W } = this.plano;
    if (e.actor) this.pintarActor(e.actor);
    if (e.titulo) this.titulo(e.titulo);

    // La zona de cartas: de pie son 2x2; tumbado, una fila.
    const x0 = V ? 9 : 152, y0 = V ? P + 86 : P + 6, ancho = V ? W - 18 : 354, alto = V ? H - 46 - y0 : 60;
    if (e.grupo) this.grupo(e.grupo, x0, y0, ancho, alto);
    if (e.cartas) this.rejilla(e.cartas.length, V ? (e.cartas.length < 3 ? 1 : 2) : e.cartas.length > 4 ? 3 : 4, x0, y0, ancho, alto, V ? 98 : 60, 4).forEach((r, i) => this.carta(e.cartas![i], r, () => this.al.carta(i)));
    if (e.blancos) this.rejilla(e.blancos.length, V ? 2 : Math.min(6, Math.max(4, e.blancos.length)), x0, y0, ancho, alto, V ? 80 : 60, 6).forEach((r, i) => this.blanco(e.blancos![i], r, () => this.al.blanco(i)));
    if (e.lista) this.lista(e.lista);
    this.marcada = Math.max(0, (e.cartas ?? e.blancos ?? []).findIndex((c) => c.consejo));

    const n = e.botones.length, bw = V ? (W - 18 - (n - 1) * 5) / n : 122, bh = V ? 32 : 18;
    e.botones.forEach((b, i) => {
      const x = V ? 9 + i * (bw + 5) : 510, y = V ? H - 41 : 316 + i * 19;
      const k = new Boton(this.s, this.capa, x, y, bw, bh, b.nombre, { al: () => this.al.boton(b.id), grande: V && b.nombre.length < 9 ? 2 : 1 }).estado(false, !!b.brilla);
      this.botones.push(k);
      if (b.brilla) this.latir(k.fondo);
    });
  }
  private rejilla(n: number, col: number, x: number, y: number, w: number, h: number, maxH: number, g: number): { x: number; y: number; w: number; h: number }[] {
    const filas = Math.max(this.plano.vertical ? 2 : 1, Math.ceil(n / col)), cw = (w - (col - 1) * g) / col, ch = Math.min(maxH, (h - (filas - 1) * g) / filas);
    return Array.from({ length: n }, (_, i) => ({ x: Math.round(x + (i % col) * (cw + g)), y: Math.round(y + Math.floor(i / col) * (ch + g)), w: Math.floor(cw), h: Math.floor(ch) }));
  }
  private grupo(l: DatosActor[], x0: number, y0: number, ancho: number, alto: number): void {
    const V = this.plano.vertical, col = V ? 2 : 4, cw = Math.floor(ancho / col), fila = Math.min(118, alto / 2), kr = fila > 100 ? 3 : fila > 68 ? 2 : 1.5, baja = kr === 3 ? 20 : 0, g = this.pon(this.panel, this.s.add.graphics());
    l.forEach((d, i) => {
      const x = x0 + (i % col) * cw + 4, y = y0 + Math.floor(i / col) * fila + (V ? 12 : 13), k = d.pg / d.pgMax, bx = V ? x + 26 * kr + 8 : x + 30, bw = cw - (V ? 26 * kr + 18 : 38);
      const cara = this.pon(this.panel, this.s.add.image(x, y, "retratos", d.retrato).setOrigin(0).setScale(V ? kr : 1));
      if (k <= 0) cara.setTint(0x5a5464);
      this.pon(this.panel, cabe(texto(this.s, bx, y + (V ? baja : -1), V ? d.nombre : k > 0 ? `${d.pg}` : "Caído", k > 0 ? CREMA : 0xff9a8a, "fuerte"), bw, 1));
      g.fillStyle(0x0c0910).fillRect(bx, y + baja + 16, bw, 8).fillStyle(k > 0.5 ? 0x4fae5a : k > 0.25 ? 0xe0a030 : 0xd8443c).fillRect(bx + 1, y + baja + 17, Math.ceil((bw - 2) * k), 6);
      if (V) this.pon(this.panel, texto(this.s, bx, y + baja + 25, k > 0 ? `${d.pg} de ${d.pgMax}` : "Caído", k > 0 ? 0xc8bcd4 : 0xff9a8a));
    });
  }
  private latir(o: Phaser.GameObjects.NineSlice): void { this.s.tweens.add({ targets: o, alpha: 0.6, duration: 420, yoyo: true, repeat: -1, ease: "Sine.InOut" }); }

  private pintarActor(d: DatosActor): void {
    const { s } = this, { vertical: V, panel: P } = this.plano, x = 9, y = P + 8, p = this.panel;
    this.pon(p, s.add.rectangle(x, y, 56, 56, d.enemigo ? 0xa03a34 : 0xe6bd5c).setOrigin(0));
    this.pon(p, s.add.image(x + 2, y + 2, "retratos", d.retrato).setOrigin(0).setScale(2), 801);
    const n = this.pon(p, texto(s, x + 62, y - 2, d.nombre, d.enemigo ? 0xff9a8a : ORO, "fuerte")), w = V ? 178 : 76;
    cabe(n, w, 2); n.y = y + 15 - n.height / 2;
    const by = y + 32, k = d.pg / d.pgMax, g = this.pon(p, s.add.graphics());
    g.fillStyle(0x0c0910).fillRect(x + 62, by, w, 10).fillStyle(k > 0.5 ? 0x4fae5a : k > 0.25 ? 0xe0a030 : 0xd8443c).fillRect(x + 63, by + 1, Math.ceil((w - 2) * k), 8)
      .fillStyle(0xffffff, 0.3).fillRect(x + 63, by + 1, Math.ceil((w - 2) * k), 3);
    this.pon(p, texto(s, x + 62, by + 11, `${V ? "Vida " : ""}${d.pg} de ${d.pgMax}`));
  }
  private titulo(t: string): void {
    const { s } = this, { vertical: V, panel: P, ancho: W } = this.plano;
    if (V) { this.pon(this.panel, texto(s, W / 2, P + 75, t, ORO).setOrigin(0.5)); return; }
    const m = texto(s, 329, P - 9, t, ORO).setOrigin(0.5);
    this.pon(this.panel, s.add.rectangle(329, P - 9, m.width + 16, 17, 0x0c0910, 0.82), 795); this.pon(this.panel, m, 796);
  }
  private carta(c: VistaCarta, r: { x: number; y: number; w: number; h: number }, al: () => void): void {
    const V = this.plano.vertical, { s } = this, color = c.urgente ? 0xffe9a8 : CREMA;
    const b = new Boton(s, this.capa, r.x, r.y, r.w, r.h, c.nombre, { al, grande: V ? 2 : 1, color }).estado(!!c.apagada, c.urgente);
    const pon = (o: Phaser.GameObjects.GameObject & { setDepth(n: number): unknown }) => { o.setDepth(802); this.capa.add(o); b.cosas.push(o); };
    if (V) {
      pon(s.add.image(r.x + 25, r.y + r.h / 2, "iconos", c.icono).setScale(2));
      const hueco = r.w - 54 - (c.gratis && r.h <= 52 ? (V ? 26 : 8) : 0); // sitio para «gratis»
      cabe(b.texto, hueco, 2).setOrigin(0, 0.5);
      if (r.h > 52) { // nombre y explicación, centrados juntos en la carta
        const d = texto(s, r.x + 50, 0, c.texto, 0xc8bcd4).setMaxWidth(hueco), alto = Math.min(r.h - 10, 20 + d.height), y = r.y + (r.h - alto) / 2;
        if (d.height > r.h - 28) d.setScale(0.88).setMaxWidth(hueco);
        b.texto.setPosition(r.x + 50, y + 9); d.y = y + 20; pon(d);
      } else b.texto.setPosition(r.x + 50, r.y + r.h / 2);
    } else if (r.h < 45) { // seis cartas en tumbado: icono a la izquierda y nombre al lado
      pon(s.add.image(r.x + 15, r.y + r.h / 2, "iconos", c.icono));
      b.texto.setOrigin(0, 0.5).setPosition(r.x + 28, r.y + r.h / 2); cabe(b.texto, r.w - 36);
    } else { pon(s.add.image(r.x + r.w / 2, r.y + 23, "iconos", c.icono).setScale(2)); b.texto.setPosition(r.x + r.w / 2, r.y + r.h - 12); }
    if (c.gratis) pon(texto(s, r.x + r.w - 7, r.y + 4, V ? "gratis" : "+", 0x9be38a, "fuerte").setOrigin(1, 0).setScale(V ? 0.8 : 1.2));
    if (c.consejo) { pon(s.add.image(r.x + 9, r.y + 8, "iconos", 1).setScale(0.8)); this.latir(b.fondo); }
    this.botones.push(b); this.elegibles.push(b);
  }
  private blanco(c: VistaBlanco, r: { x: number; y: number; w: number; h: number }, al: () => void): void {
    const V = this.plano.vertical, { s } = this;
    const b = new Boton(s, this.capa, r.x, r.y, r.w, r.h, c.nombre, { al });
    const pon = (o: Phaser.GameObjects.GameObject & { setDepth(n: number): unknown }) => { o.setDepth(802); this.capa.add(o); b.cosas.push(o); return o; };
    const e = V && r.h > 56 ? 1.5 : 1, lado = 26 * e;
    pon(s.add.image(V ? r.x + 7 : r.x + r.w / 2 - 13, V ? r.y + (r.h - lado) / 2 : r.y + 6, "retratos", c.retrato).setOrigin(0).setScale(V ? e : 1));
    const k = c.pg / c.pgMax, g = s.add.graphics(), bx = V ? r.x + lado + 13 : r.x + 6, bw = V ? r.w - lado - 21 : r.w - 12, by = V ? r.y + r.h / 2 - 3 : r.y + 34;
    g.fillStyle(0x0c0910).fillRect(bx, by, bw, 6).fillStyle(0xc23d2a).fillRect(bx + 1, by + 1, Math.max(0, Math.ceil((bw - 2) * k)), 4);
    pon(g);
    const color = c.prob === undefined ? 0xa8f098 : c.prob >= 0.7 ? 0xa8f098 : c.prob >= 0.45 ? 0xffd76a : 0xff9a8a;
    const pct = c.prob === undefined ? `${c.pg} de ${c.pgMax}` : `${Math.round(c.prob * 100)} %`;
    if (V) { cabe(b.texto, bw).setOrigin(0, 0.5).setPosition(bx, r.y + (r.h > 40 ? r.h / 2 - 14 : 9)); pon(texto(s, bx, by + 8, c.prob === undefined ? pct : `${c.roto ? "¡crítico!" : "acierta"} ${pct}`, c.roto ? ORO : color)); }
    else { b.texto.setVisible(false); pon(texto(s, r.x + r.w / 2, r.y + r.h - 11, pct, color, "fuerte").setOrigin(0.5)); }
    if (c.consejo) { pon(s.add.image(r.x + r.w - 9, r.y + 9, "iconos", 1).setScale(0.8)); this.latir(b.fondo); }
    this.botones.push(b); this.elegibles.push(b);
  }
  /** «Más»: todos los poderes, en pequeño, tapando el tablero. */
  private lista(l: VistaCarta[]): void {
    const { s } = this, { vertical: V, ancho: W, panel: P, alto: H } = this.plano, col = V ? 2 : 3;
    const filas = Math.ceil(l.length / col), h = Math.min(V ? 34 : 30, 34), alto = filas * (h + 3) + 40;
    const y = V ? H - 46 - alto : P - alto - 2;
    this.pon(this.panel, marco(s, 2, y, W - 4, alto).setInteractive(), 810);
    const desc = this.pon(this.panel, texto(s, 12, y + alto - 33, "Toca uno", 0xd8cfe0).setMaxWidth(W - 26), 812);
    const cw = Math.floor((W - 24) / col);
    l.forEach((c, i) => {
      const x = 12 + (i % col) * cw, by = y + 9 + Math.floor(i / col) * (h + 3);
      const cuenta = () => desc.setText(c.texto);
      const b = new Boton(s, this.capa, x, by, cw - 3, h, c.nombre, { al: () => this.al.lista(i), prof: 811, entra: cuenta }).estado(!!c.apagada);
      b.texto.setOrigin(0, 0.5).setX(x + 28);
      cabe(b.texto, cw - 38);
      const ic = s.add.image(x + 15, by + h / 2, "iconos", c.icono).setDepth(813).setAlpha(c.apagada ? 0.35 : 1);
      this.capa.add(ic); b.cosas.push(ic); this.botones.push(b); this.elegibles.push(b);
    });
  }
  /** Dos botones debajo del dado. Resuelve true si el jugador quiere repetir la tirada. */
  preguntar(y: number, quedan: number): Promise<boolean> {
    return new Promise((si) => {
      const w = 150, x = this.plano.ancho / 2;
      const fin = (v: boolean) => { this.responder = undefined; this.s.tweens.killTweensOf(a.fondo); a.destruir(); b.destruir(); si(v); };
      const a = new Boton(this.s, this.capa, x - w - 3, y, w, 32, `Repetir (${quedan})`, { prof: 870, grande: 2, color: ORO, al: () => fin(true) }).estado(false, true);
      const b = new Boton(this.s, this.capa, x + 3, y, w, 32, "Seguir", { prof: 870, grande: 2, al: () => fin(false) });
      this.latir(a.fondo);
      this.responder = fin;
    });
  }
  /** Un golpe va a dar a un héroe: ¿lo intenta parar o lo aguanta? */
  parar(quien: string, prob: number): Promise<boolean> {
    return new Promise((si) => {
      const p = this.plano, V = p.vertical, w = V ? 168 : 170, cx = p.ancho / 2, y = V ? p.panel + Math.max(118, (p.alto - p.panel) / 2 - 40) : p.vista.y + p.vista.h - 74, h = V ? 62 : 48, cosas: { destroy(): void }[] = [];
      const pon = <T extends Phaser.GameObjects.GameObject>(o: T): T => { this.capa.add(o); cosas.push(o); return o; };
      if (V) pon(this.s.add.rectangle(5, p.panel + 5, p.ancho - 10, p.alto - p.panel - 10, 0x15101e).setOrigin(0).setDepth(860));
      else pon(this.s.add.rectangle(cx - 186, y - 46, 372, h + 54, 0x15101e, 0.92).setOrigin(0).setDepth(860));
      const t = pon(texto(this.s, cx, y - 26, `¡Golpe a ${quien}!`, ORO, "gotica").setOrigin(0.5).setDepth(861)); cabe(t, p.ancho - 24, 2);
      const fin = (v: boolean) => { this.responder = undefined; this.s.tweens.killTweensOf(a.fondo); a.destruir(); b.destruir(); cosas.forEach((o) => o.destroy()); si(v); };
      const a = new Boton(this.s, this.capa, cx - w - 3, y, w, h, `¡Parar! ${Math.round(prob * 100)} %`, { prof: 870, grande: 2, color: ORO, al: () => fin(true) }).estado(false, true);
      const b = new Boton(this.s, this.capa, cx + 3, y, w, h, "Aguantar", { prof: 870, grande: 2, al: () => fin(false) });
      if (V) pon(texto(this.s, cx, y + h + 16, "Si lo paras, no te hace daño y pierde guardia.\nSi fallas, duele la mitad más.", 0xc8bcd4).setOrigin(0.5, 0).setCenterAlign().setDepth(861).setScale(p.alto - y - h > 90 ? 1.35 : 1).setMaxWidth(p.ancho - 34));
      this.latir(a.fondo);
      this.responder = fin;
    });
  }
  responder?: (v: boolean) => void;
  marcar(i: number): void {
    if (!this.elegibles.length) return;
    this.marcada = (i + this.elegibles.length) % this.elegibles.length;
    this.elegibles.forEach((b, k) => b.resaltar(k === this.marcada));
  }

  impetu(n: number): void {
    this.valorImpetu = n;
    this.gemas.forEach((g, i) => {
      if (i < n && g.frame.name !== "1") this.s.tweens.add({ targets: g, scale: { from: 2.4, to: 1 }, duration: 320, ease: "Back.Out" });
      g.setFrame(i < n ? 1 : 0);
    });
  }

  // ---------- arriba: orden de turnos y jefe ----------
  pintarOrden(figuras: Figura[], actual: number, muertos: Set<string>): void {
    this.arriba.forEach((x) => x.destroy()); this.arriba = [];
    let x = 21;
    const tope = this.plano.vertical ? 236 : 262;
    for (let i = 0; i < figuras.length && x < tope; i++) {
      const f = figuras[(actual + i) % figuras.length];
      if (muertos.has(f.id)) continue;
      const ya = i === 0, lado = ya ? 30 : 26;
      this.pon(this.arriba, this.s.add.rectangle(x + (ya ? 1 : 0), 19, lado, lado, ya ? 0xffd76a : f.unidad.bando === "heroes" ? 0x4a78c0 : 0xa03a34), 795);
      const cara = this.pon(this.arriba, this.s.add.image(x + (ya ? 1 : 0), 19, "retratos", RETRATO[f.unidad.clase]).setCrop(ya ? 0 : 1, ya ? 0 : 1, ya ? 26 : 24, ya ? 26 : 24), 796);
      if (f.caida) cara.setTint(0x666070);
      x += ya ? 33 : 28;
    }
  }
  ponerJefe(f: Figura): void {
    const V = this.plano.vertical, x = V ? 180 : 407;
    this.pon(this.fijos, texto(this.s, x, V ? 44 : 11, f.unidad.nombre, ORO, "gotica").setOrigin(0.5), 797);
    this.jefe = { f, barra: this.pon(this.fijos, this.s.add.graphics(), 796), ve: this.jefe?.ve ?? f.pg };
  }
  /** Se llama en cada fotograma: la parte blanca baja despacio tras un golpe. */
  actualizar(): void {
    const j = this.jefe;
    if (!j) return;
    j.ve = Math.max(j.f.pg, j.ve - Math.max(0.3, (j.ve - j.f.pg) * 0.06));
    const V = this.plano.vertical, w = V ? 330 : 230, x = V ? 15 : 292, y = V ? 55 : 22, max = j.f.unidad.pgMax;
    j.barra.clear().fillStyle(0xb98a3c).fillRect(x - 2, y - 2, w + 4, 11).fillStyle(0x140c12).fillRect(x - 1, y - 1, w + 2, 9)
      .fillStyle(0xf0dcc0).fillRect(x, y, w * j.ve / max, 7).fillStyle(0xc23d2a).fillRect(x, y, w * j.f.pg / max, 7)
      .fillStyle(0xff8a5a).fillRect(x, y, w * j.f.pg / max, 2).fillStyle(0xffd76a).fillRect(x + w / 2 - 1, y - 3, 2, 13);
    const n = j.f.unidad.guardiaMax, gx = V ? 280 : 474, gy = V ? 42 : 9; // la guardia del jefe, junto a su nombre
    for (let i = 0; i < n; i++) j.barra.fillStyle(0x0c0910).fillRect(gx + i * 10, gy, 9, 7).fillStyle(j.f.rota ? ORO : i < j.f.guardia ? 0xa9c4e8 : 0x3a3446).fillRect(gx + i * 10 + 1, gy + 1, 7, 5);
  }
}

export interface BotonVentana { nombre: () => string; al: () => void; cierra?: boolean }
/** Ventana centrada con título, texto y botones. */
export function ventana(s: Phaser.Scene, capa: Capa, W: number, H: number, titulo: string, cuerpo: string, botones: BotonVentana[], grande = true): () => void {
  const cosas: { destroy(): void }[] = [], bs: Boton[] = [], w = Math.min(W - 16, grande ? 420 : 500), e = grande ? 1.4 : 1;
  const t = texto(s, W / 2, 0, cuerpo, 0xe8dff0).setOrigin(0.5, 0).setScale(e).setMaxWidth(w - 34).setCenterAlign().setDepth(902);
  const filas = Math.ceil(botones.length / 2), bh = 34, h = 58 + (cuerpo ? t.height + 10 : 0) + filas * (bh + 5) + 8, y = Math.max(2, Math.round((H - h) / 2));
  t.setY(y + 46);
  const velo = s.add.rectangle(0, 0, W, H, 0x05030a, 0.7).setOrigin(0).setDepth(900).setInteractive();
  const f = marco(s, (W - w) / 2, y, w, h).setDepth(901);
  const ti = cabe(texto(s, W / 2, y + 26, titulo, ORO, "gotica").setOrigin(0.5).setDepth(902), w - 40, 2);
  capa.add([velo, f, t, ti]); cosas.push(velo, f, t, ti);
  const cerrar = () => { cosas.forEach((c) => c.destroy()); bs.forEach((b) => b.destruir()); };
  const bw = (w - 34) / 2;
  botones.forEach((b, i) => {
    const sola = i === botones.length - 1 && i % 2 === 0, bx = sola ? W / 2 - bw / 2 : W / 2 + (i % 2 ? 3 : -bw - 3);
    const boton = new Boton(s, capa, bx, y + h - 10 - (filas - Math.floor(i / 2)) * (bh + 5) + 3, bw, bh, b.nombre(), { prof: 903, grande: 2, al: () => {
      if (b.cierra !== false) cerrar();
      b.al();
      if (b.cierra === false) boton.texto.setText(b.nombre());
    } });
    bs.push(boton);
  });
  return cerrar;
}
