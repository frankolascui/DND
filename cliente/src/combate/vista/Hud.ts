// ============================================================
// HUD: todo lo que se pinta por encima del tablero
// No conoce las reglas: enseña lo que le dicen y avisa cuando
// el jugador pulsa algo.
// ============================================================
import Phaser from "phaser";
import { RETRATO, texto } from "./arte";
import { sonido } from "./sonido";
import type { Figura } from "./Figura";
import type { Grupo } from "../poderes";

export type BotonMenu = Grupo | "fin";
export const MENU: { id: BotonMenu; nombre: string; icono: number; x: number; w: number }[] = [
  { id: "atacar", nombre: "Atacar", icono: 0, x: 157, w: 47 }, { id: "poderes", nombre: "Poderes", icono: 1, x: 205, w: 56 }, { id: "objeto", nombre: "Objeto", icono: 2, x: 262, w: 47 },
  { id: "hablar", nombre: "Hablar", icono: 3, x: 310, w: 47 }, { id: "otras", nombre: "Otras", icono: 4, x: 358, w: 44 }, { id: "fin", nombre: "Fin", icono: 5, x: 403, w: 42 },
];
const NORMAL = 0, ENCIMA = 1, APAGADO = 2, ACTIVO = 3;
const CREMA = 0xf7efd8, GRIS = 0x8d8598, ORO = 0xffd76a;

/** Un botón con marco que se estira sin deformar las esquinas. */
export class Boton {
  readonly fondo: Phaser.GameObjects.NineSlice;
  readonly texto: Phaser.GameObjects.BitmapText;
  readonly icono?: Phaser.GameObjects.Image;
  private apagado = false;
  private activo = false;
  private dentro = false;
  constructor(s: Phaser.Scene, capa: Phaser.GameObjects.Layer, x: number, y: number, w: number, h: number, t: string,
    alPulsar: (p: Phaser.Input.Pointer) => void, icono?: number, prof = 800, alEntrar?: () => void) {
    this.fondo = s.add.nineslice(x, y, "boton", NORMAL, w, h, 8, 8, 8, 8).setOrigin(0).setDepth(prof).setInteractive({ useHandCursor: true });
    this.texto = texto(s, x + w / 2, icono === undefined ? y + h / 2 : y + h - 5, t, CREMA).setOrigin(0.5, icono === undefined ? 0.5 : 1).setDepth(prof + 1);
    capa.add([this.fondo, this.texto]);
    if (icono !== undefined) { this.icono = s.add.image(x + w / 2, y + 14, "iconos", icono).setDepth(prof + 1); capa.add(this.icono); }
    this.fondo.on("pointerover", () => { this.dentro = true; this.pintar(); alEntrar?.(); });
    this.fondo.on("pointerout", () => { this.dentro = false; this.pintar(); });
    this.fondo.on("pointerdown", (p: Phaser.Input.Pointer) => { if (!this.apagado) { sonido.clic(); alPulsar(p); } });
  }
  estado(apagado: boolean, activo = false): this { this.apagado = apagado; this.activo = activo; this.pintar(); return this; }
  /** Para el teclado: se ilumina como si el ratón estuviera encima. */
  resaltar(v: boolean): void { this.dentro = v; this.pintar(); }
  private pintar(): void {
    this.fondo.setFrame(this.apagado ? APAGADO : this.activo ? ACTIVO : this.dentro ? ENCIMA : NORMAL);
    this.texto.setTint(this.apagado ? GRIS : this.activo || this.dentro ? 0xffffff : CREMA);
    this.icono?.setAlpha(this.apagado ? 0.35 : 1);
  }
  destruir(): void { this.fondo.destroy(); this.texto.destroy(); this.icono?.destroy(); }
}

export interface Fila { nombre: string; coste: string; texto: string; no?: string }
export interface DatosActor {
  nombre: string; retrato: number; pg: number; pgMax: number; temp: number; mov: number; accion: number; adicional: boolean; espacios: number[]; ultima: boolean; enemigo: boolean;
}

export class Hud {
  private botones: Boton[] = [];
  private especiales: Boton[] = [];
  private gemas: Phaser.GameObjects.Image[] = [];
  private actor: Phaser.GameObjects.GameObject[] = [];
  private orden: Phaser.GameObjects.GameObject[] = [];
  private registro: string[] = [];
  private lineas: Phaser.GameObjects.BitmapText[] = [];
  private fondoRegistro: Phaser.GameObjects.Rectangle;
  private mensaje: Phaser.GameObjects.BitmapText;
  private mensajeFondo: Phaser.GameObjects.Rectangle;
  private lista: { filas: Boton[]; todo: { destroy(): void }[]; desc: Phaser.GameObjects.BitmapText; datos: Fila[] } | undefined;
  private ficha: Phaser.GameObjects.GameObject[] = [];
  private jefe?: { barra: Phaser.GameObjects.Graphics; texto: Phaser.GameObjects.BitmapText; f: Figura; ve: number };
  private ronda: Phaser.GameObjects.BitmapText;

  constructor(private s: Phaser.Scene, private capa: Phaser.GameObjects.Layer,
    al: { menu(id: BotonMenu): void; especial(i: number): void }) {
    capa.add(s.add.nineslice(0, 310, "panel", 0, 640, 50, 14, 14, 14, 14).setOrigin(0).setDepth(790));
    MENU.forEach((m) => this.botones.push(new Boton(s, capa, m.x, 315, m.w, 40, m.nombre, () => al.menu(m.id), m.icono)));
    for (let i = 0; i < 6; i++) { const g = s.add.image(520 + i * 15, 323, "gema", 0).setDepth(800); capa.add(g); this.gemas.push(g); }
    capa.add(texto(s, 455, 317, "Ímpetu", 0xffb35a).setDepth(800));
    ["Heroico", "¡Ahora!", "Juntos"].forEach((t, i) => {
      const x = 451 + i * 61;
      this.especiales.push(new Boton(s, capa, x, 333, 60, 22, t, () => al.especial(i)));
      this.especiales[i].texto.x -= 3;
      capa.add(texto(s, x + 56, 336, String([2, 3, 6][i]), 0xffb35a, "mini").setOrigin(1, 0).setDepth(802)); // lo que cuesta en Ímpetu
    });
    this.fondoRegistro = s.add.rectangle(3, 35, 10, 14, 0x0c0910, 0.6).setOrigin(0).setDepth(794);
    capa.add(this.fondoRegistro);
    for (let i = 0; i < 3; i++) { const l = texto(s, 8, 50 + i * 13, "", CREMA).setDepth(795); capa.add(l); this.lineas.push(l); }
    this.mensajeFondo = s.add.rectangle(320, 299, 10, 17, 0x0c0910, 0.82).setDepth(795).setVisible(false);
    this.mensaje = texto(s, 320, 299, "", ORO).setOrigin(0.5).setDepth(796);
    this.ronda = texto(s, 8, 36, "", 0xb0a8c0).setDepth(795);
    capa.add([this.mensajeFondo, this.mensaje, this.ronda]);
  }

  // ---------- panel de abajo ----------
  menu(apagados: Set<BotonMenu>, activo?: BotonMenu, finBrilla = false): void {
    this.botones.forEach((b, i) => b.estado(apagados.has(MENU[i].id), MENU[i].id === activo || (finBrilla && MENU[i].id === "fin")));
  }
  especial(apagados: boolean[], activos: boolean[]): void { this.especiales.forEach((b, i) => b.estado(apagados[i], activos[i])); }
  impetu(n: number): void {
    this.gemas.forEach((g, i) => {
      const lleno = i < n;
      if (lleno && g.frame.name !== "1") this.s.tweens.add({ targets: g, scale: { from: 1.8, to: 1 }, duration: 220 });
      g.setFrame(lleno ? 1 : 0);
    });
  }
  mostrarActor(d?: DatosActor): void {
    this.actor.forEach((x) => x.destroy());
    this.actor = [];
    if (!d) return;
    const s = this.s, p = (o: Phaser.GameObjects.GameObject & { setDepth(n: number): unknown }) => { o.setDepth(800); this.capa.add(o); this.actor.push(o); };
    p(s.add.rectangle(24, 335, 30, 30, 0xe6bd5c)); p(s.add.image(24, 335, "retratos", d.retrato));
    p(texto(s, 44, 313, d.nombre, ORO));
    const g = s.add.graphics(), k = d.pg / d.pgMax;
    g.fillStyle(0x0c0910).fillRect(44, 331, 70, 8).fillStyle(k > 0.5 ? 0x4fae5a : k > 0.25 ? 0xe0a030 : 0xd8443c).fillRect(45, 332, Math.ceil(68 * k), 6)
      .fillStyle(0xffffff, 0.3).fillRect(45, 332, Math.ceil(68 * k), 2);
    p(g); if (d.espacios.length) p(texto(s, 112, 340, `Esp ${d.espacios.join("/")}`, 0x9fc0ff));
    p(texto(s, 118, 327, `${d.pg}/${d.pgMax}${d.temp ? `+${d.temp}` : ""}`));
    if (d.enemigo) return;
    if (d.ultima) { p(texto(s, 44, 341, "Última acción", 0xff9a8a)); return; }
    // Rombos de lo que te queda: acción (roja) y adicional (dorada).
    const g2 = s.add.graphics();
    const rombo = (x: number, c: number, lleno: boolean) => {
      g2.fillStyle(0x0c0910).fillPoints([{ x: x - 5, y: 348 }, { x, y: 343 }, { x: x + 5, y: 348 }, { x, y: 353 }].map((q) => new Phaser.Math.Vector2(q.x, q.y)), true);
      g2.fillStyle(lleno ? c : 0x3a3444).fillPoints([{ x: x - 3, y: 348 }, { x, y: 345 }, { x: x + 3, y: 348 }, { x, y: 351 }].map((q) => new Phaser.Math.Vector2(q.x, q.y)), true);
    };
    rombo(50, 0xff6a5a, d.accion > 0); if (d.accion > 1) rombo(60, 0xff6a5a, true);
    rombo(d.accion > 1 ? 72 : 62, 0xffc850, d.adicional);
    p(g2);
    p(texto(s, d.accion > 1 ? 82 : 72, 340, `Mov ${d.mov}`, 0xb8d0f0));
  }

  // ---------- arriba: orden de turnos, registro y jefe ----------
  pintarOrden(figuras: Figura[], actual: number, muertos: Set<string>): void {
    this.orden.forEach((x) => x.destroy());
    this.orden = [];
    let x = 21;
    for (let i = 0; i < figuras.length; i++) {
      const f = figuras[(actual + i) % figuras.length];
      if (muertos.has(f.id)) continue;
      const ya = i === 0, lado = ya ? 30 : 26;
      const marco = this.s.add.rectangle(x + (ya ? 1 : 0), 19, lado, lado, ya ? 0xffd76a : f.unidad.bando === "heroes" ? 0x4a78c0 : 0xa03a34).setDepth(795);
      const cara = this.s.add.image(x + (ya ? 1 : 0), 19, "retratos", RETRATO[f.unidad.clase]).setDepth(796).setCrop(ya ? 0 : 1, ya ? 0 : 1, ya ? 26 : 24, ya ? 26 : 24);
      if (f.caida) cara.setTint(0x666070);
      this.capa.add([marco, cara]); this.orden.push(marco, cara);
      const num = f.unidad.nombre.match(/\d+$/);
      if (num) { const t = texto(this.s, x + 11, 32, num[0], CREMA, "mini").setOrigin(1, 1).setDepth(797); this.capa.add(t); this.orden.push(t); }
      x += ya ? 33 : 28;
    }
  }
  ponerRonda(n: number): void { this.ronda.setText(`Ronda ${n}`); this.registrar(); }
  registrar(t?: string): void {
    if (t) this.registro = [...this.registro, t].slice(-3);
    this.lineas.forEach((l, i) => l.setText(this.registro[i] ?? "").setAlpha(0.45 + 0.55 * ((i + 1) / Math.max(1, this.registro.length))));
    this.fondoRegistro.setSize(Math.max(this.ronda.width, ...this.lineas.map((l) => l.width)) + 10, 17 + this.registro.length * 13);
  }
  ponerJefe(f: Figura): void {
    const t = texto(this.s, 425, 4, f.unidad.nombre, ORO, "gotica").setOrigin(0.5, 0).setDepth(797);
    this.jefe = { f, texto: t, barra: this.s.add.graphics().setDepth(796), ve: f.pg };
    this.capa.add([t, this.jefe.barra]);
  }
  /** Se llama en cada fotograma: la parte blanca baja despacio tras un golpe. */
  actualizar(): void {
    const j = this.jefe;
    if (!j) return;
    j.ve = Math.max(j.f.pg, j.ve - Math.max(0.3, (j.ve - j.f.pg) * 0.06));
    const x = 315, y = 24, w = 220, max = j.f.unidad.pgMax;
    j.barra.clear().fillStyle(0xb98a3c).fillRect(x - 2, y - 2, w + 4, 12).fillStyle(0x140c12).fillRect(x - 1, y - 1, w + 2, 10)
      .fillStyle(0xf0dcc0).fillRect(x, y, w * j.ve / max, 8).fillStyle(0xc23d2a).fillRect(x, y, w * j.f.pg / max, 8)
      .fillStyle(0xff8a5a).fillRect(x, y, w * j.f.pg / max, 2).fillStyle(0xffd76a).fillRect(x + w / 2 - 1, y - 3, 2, 14);
  }

  // ---------- mensajes ----------
  decir(t: string): void {
    this.mensaje.setText(t);
    this.mensajeFondo.setVisible(!!t).setSize(this.mensaje.width + 14, 17).setPosition(320, 299);
  }

  // ---------- lista de poderes ----------
  abrirLista(col: number, datos: Fila[], alElegir: (i: number) => void): void {
    this.cerrarLista();
    const w = 262, alto = 14 + datos.length * 21 + 34, x = Phaser.Math.Clamp(MENU[col].x - 40, 4, 640 - w - 4), y = 308 - alto;
    const fondo = this.s.add.nineslice(x, y, "panel", 0, w, alto, 14, 14, 14, 14).setOrigin(0).setDepth(810).setInteractive();
    const desc = texto(this.s, x + 10, y + alto - 38, "", 0xd8cfe0).setDepth(812).setMaxWidth(w - 18);
    this.capa.add([fondo, desc]);
    const todo: { destroy(): void }[] = [fondo, desc];
    const l = { filas: [] as Boton[], todo, desc, datos };
    this.lista = l;
    datos.forEach((d, i) => {
      const fy = y + 7 + i * 21;
      const b = new Boton(this.s, this.capa, x + 7, fy, w - 14, 20, "", (p) => {
        if (p.wasTouch && this.marcada !== i) this.marcar(i); else alElegir(i); // en el móvil, el primer toque explica
      }, undefined, 811, () => this.marcar(i));
      b.texto.setText(d.nombre).setOrigin(0, 0.5).setX(x + 15);
      const c = texto(this.s, x + w - 14, fy + 10, d.coste, d.no ? GRIS : 0xffc850).setOrigin(1, 0.5).setDepth(812);
      this.capa.add(c); todo.push(c);
      b.estado(!!d.no); l.filas.push(b);
    });
    this.marcar(Math.max(0, datos.findIndex((d) => !d.no)));
  }
  marcada = -1;
  marcar(i: number): void {
    if (!this.lista) return;
    this.marcada = i;
    this.lista.filas.forEach((f, k) => f.resaltar(k === i));
    const d = this.lista.datos[i];
    this.lista.desc.setText(d.no ? d.no : d.texto).setTint(d.no ? 0xff9a8a : 0xd8cfe0);
  }
  get filas(): number { return this.lista?.datos.length ?? 0; }
  cerrarLista(): void {
    if (!this.lista) return;
    this.lista.todo.forEach((o) => o.destroy()); this.lista.filas.forEach((b) => b.destruir());
    this.lista = undefined; this.marcada = -1;
  }

  // ---------- cartelito junto al objetivo ----------
  mostrarFicha(x: number, y: number, lineas: [string, number][]): void {
    this.quitarFicha();
    const textos = lineas.map(([t, c]) => texto(this.s, 0, 0, t, c).setDepth(806));
    const w = Math.max(...textos.map((t) => t.width)) + 14, h = lineas.length * 13 + 9;
    const px = Phaser.Math.Clamp(Math.round(x - w / 2), 2, 638 - w), py = Phaser.Math.Clamp(Math.round(y - h), 38, 306 - h);
    textos.forEach((t, i) => t.setPosition(px + 7, py + 3 + i * 13));
    const r = this.s.add.rectangle(px, py, w, h, 0x140f1c, 0.93).setOrigin(0).setStrokeStyle(1, 0xb98a3c).setDepth(805);
    this.ficha = [r, ...textos];
    this.capa.add(this.ficha);
  }
  quitarFicha(): void { this.ficha.forEach((f) => f.destroy()); this.ficha = []; }
}

/** Ventana centrada con título, texto y botones. */
export function ventana(s: Phaser.Scene, capa: Phaser.GameObjects.Layer, titulo: string, cuerpo: string,
  botones: { nombre: () => string; al: () => void; cierra?: boolean }[], w = 360): () => void {
  const cosas: { destroy(): void }[] = [], bs: Boton[] = [];
  const t = texto(s, 320, 0, cuerpo, 0xe8dff0).setOrigin(0.5, 0).setMaxWidth(w - 36).setDepth(902);
  const filas = Math.ceil(botones.length / 2), h = 58 + (cuerpo ? t.height + 8 : 0) + filas * 28 + 8, y = Math.round(180 - h / 2);
  t.setY(y + 48);
  const velo = s.add.rectangle(0, 0, 640, 360, 0x05030a, 0.65).setOrigin(0).setDepth(900).setInteractive();
  const f = s.add.nineslice(320 - w / 2, y, "panel", 0, w, h, 14, 14, 14, 14).setOrigin(0).setDepth(901);
  const ti = texto(s, 320, y + 10, titulo, ORO, "gotica").setOrigin(0.5, 0).setScale(titulo.length > 14 ? 1 : 2).setDepth(902);
  capa.add([velo, f, t, ti]); cosas.push(velo, f, t, ti);
  const cerrar = () => { cosas.forEach((c) => c.destroy()); bs.forEach((b) => b.destruir()); };
  const bw = Math.min(150, (w - 40) / 2);
  botones.forEach((b, i) => {
    const enFila = i === botones.length - 1 && i % 2 === 0 ? 1 : 2, bx = enFila === 1 ? 320 - bw / 2 : 320 + (i % 2 ? 4 : -bw - 4);
    const boton = new Boton(s, capa, bx, y + h - 10 - (filas - Math.floor(i / 2)) * 28, bw, 24, b.nombre(), () => {
      if (b.cierra !== false) cerrar();
      b.al();
      if (b.cierra === false) boton.texto.setText(b.nombre());
    }, undefined, 903);
    bs.push(boton);
  });
  return cerrar;
}
