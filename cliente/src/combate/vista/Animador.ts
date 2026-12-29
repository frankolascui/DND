// ============================================================
// ANIMADOR: convierte la lista de eventos del motor en imágenes
// Va de uno en uno. `await` significa "espera a que esto acabe
// antes de seguir con la línea siguiente".
// ============================================================
import Phaser from "phaser";
import { clave } from "../mapa";
import { ORIGEN_Y, TX, TY, type Figura } from "./Figura";
import { cabe, texto, type Fuente } from "./arte";
import { escala } from "./pantalla";
import { sonido } from "./sonido";
import { habilidad } from "../habilidades";
import type { Casilla, Combate, Evento, GolpeAnunciado } from "../tipos";

type Tirada = Extract<Evento, { t: "tirada" }>;
const PALABRA: Record<string, [string, string]> = { ataque: ["acierta", "falla"], "salvación": ["se salva", "no se salva"], prueba: ["lo consigue", "no lo consigue"] };
const MUNDO = 640; // ancho del tablero en píxeles
const COLOR_DANO: Record<string, number> = {
  fuego: 0xffa040, "frío": 0x9fe0ff, fuerza: 0xd0a8ff, radiante: 0xffe89a, contundente: 0xfff0d8, cortante: 0xfff0d8, perforante: 0xfff0d8, rayo: 0x8fe0ff, "ácido": 0xa8f060,
};
/** Cómo es cada escenario: imagen, color de la luz y qué flota en el aire. */
export interface Ambiente { sala: string; motas: number[]; lluvia?: boolean; niebla?: number; petalos?: boolean }
export const AMBIENTES: Record<string, Ambiente> = {
  sala: { sala: "sala", motas: [0xffaa46, 0xff6e28, 0xffe28c] },
  "sala-costa": { sala: "sala-costa", motas: [0x9fc0d0, 0xd8e8f0], lluvia: true, niebla: 0x8aa8c0 },
  "sala-bosque": { sala: "sala-bosque", motas: [0xc8f07a, 0x7ae0c8, 0xf0f0a0], niebla: 0x4a8a6a },
  "sala-luna": { sala: "sala-luna", motas: [0xffa060, 0xf08aa0], petalos: true, niebla: 0x7a3a4a },
  "sala-ciudadela": { sala: "sala-ciudadela", motas: [0xffaa46, 0xff6e28, 0xffe28c], niebla: 0x5a2c20 },
  "sala-abismo": { sala: "sala-abismo", motas: [0x5ae6dc, 0xa87aff, 0xff6aa8], niebla: 0x2a8a90 },
};

export interface Pantalla {
  /** El HUD escucha para cambiar vida, Ímpetu, orden y registro. */
  alEvento(e: Evento): void;
}

export class Animador {
  velocidad = 1;
  tocar = true;                          // el jugador lanza sus dados con el dedo
  ancho = 640; alto = 360;               // tamaño de la pantalla
  vista = { x: 0, y: 0, w: 640, h: 292 }; // parte de la pantalla por la que se ve el tablero
  panel = 0;                             // de pie: dónde empieza el panel de abajo (0 si está tumbado)
  /** Pregunta al jugador si repite una tirada fallida. Devuelve true si quiere. */
  alFallar?: (y: number) => Promise<boolean>;
  /** Si hay un dado esperando, tocar la pantalla lo lanza. */
  alTocar?: () => void;
  temblor = true;
  ambiente: string | Ambiente = "sala";
  private crear!: (u: Combate["unidades"][number]) => Figura;
  figuras = new Map<string, Figura>();
  anuncio?: GolpeAnunciado;
  private objetos = new Map<string, Phaser.GameObjects.Sprite>();
  private luces = new Map<string, Phaser.GameObjects.Image>();
  private dadosVivos: Phaser.GameObjects.GameObject[] = [];
  private brasas!: Phaser.GameObjects.Particles.ParticleEmitter;

  constructor(private s: Phaser.Scene, private c: Combate, private mundo: Phaser.GameObjects.Layer,
    private encima: Phaser.GameObjects.Layer, private pantalla: Pantalla) {}

  // ---------- cámara ----------
  private camara = { x: 320, zoom: 1 };
  /** Lleva la cámara a un punto. De pie no cabe todo el tablero, así que hace falta. */
  enfocar(x: number, zoom = 1, y = 164, ms = 260): Promise<void> {
    const cam = this.s.cameras.main;
    if (Math.abs(this.camara.x - x) < 6 && this.camara.zoom === zoom) return Promise.resolve();
    this.camara = { x, zoom };
    const t = ms / this.velocidad;
    if (zoom === 1) cam.pan(x, this.vista.h > 300 ? 155 : 164, t, "Sine.easeInOut", true); else cam.pan(x, y, t, "Sine.easeInOut", true);
    cam.zoomTo(zoom * escala, t, "Sine.easeInOut", true);
    return this.vista.w >= MUNDO && zoom === 1 ? Promise.resolve() : this.espera(ms * 0.8);
  }
  /** El jugador arrastra el tablero con el dedo. */
  arrastrar(dx: number): void { const cam = this.s.cameras.main; cam.scrollX -= dx / escala; this.camara = { x: -999, zoom: 1 }; }
  private entre(a: Figura, b?: Figura): number { return b && Math.abs(b.sprite.x - a.sprite.x) < this.vista.w - 50 ? (a.sprite.x + b.sprite.x) / 2 : (b ?? a).sprite.x; }

  // ---------- utilidades ----------
  espera(ms: number): Promise<void> {
    return new Promise((si) => this.s.time.delayedCall(ms / this.velocidad, si));
  }
  private mueve(targets: object | object[], props: Record<string, unknown>, ms: number, ease = "Linear"): Promise<void> {
    return new Promise((si) => {
      this.s.tweens.add({ targets, ...props, duration: ms / this.velocidad, ease, onComplete: () => si(), onStop: () => si() });
    });
  }
  private f(id: string): Figura { return this.figuras.get(id)!; }
  centroDe(p: Casilla): { x: number; y: number } { return { x: p.x * TX + 16, y: ORIGEN_Y + p.y * TY + 12 }; }
  private agita(fuerza: number, ms: number): void {
    if (this.temblor) this.s.cameras.main.shake(ms / this.velocidad, fuerza);
  }

  /** Efecto animado de un solo uso, que se borra al acabar. */
  efecto(anim: string, x: number, y: number, op: { escala?: number; tinte?: number; flip?: boolean; angulo?: number; suma?: boolean; origenY?: number } = {}): Phaser.GameObjects.Sprite {
    const e = this.s.add.sprite(x, y, anim, 0).setDepth(500).setScale(op.escala ?? 1).setFlipX(!!op.flip).setAngle(op.angulo ?? 0);
    if (op.tinte !== undefined) e.setTint(op.tinte);
    if (op.suma) e.setBlendMode(Phaser.BlendModes.ADD);
    if (op.origenY !== undefined) e.setOrigin(0.5, op.origenY);
    this.mundo.add(e);
    e.anims.timeScale = this.velocidad;
    e.play(anim).once("animationcomplete", () => e.destroy());
    return e;
  }
  destello(x: number, y: number, color: number, escala = 1, ms = 350): void {
    const l = this.s.add.image(x, y, "luz").setTint(color).setBlendMode(Phaser.BlendModes.ADD).setScale(escala).setDepth(490);
    this.mundo.add(l);
    this.s.tweens.add({ targets: l, alpha: 0, duration: ms / this.velocidad, onComplete: () => l.destroy() });
  }
  particulas(x: number, y: number, frame: number, tinte: number | number[], n: number, vel = 90, vida = 450, gravedad = 120): void {
    const p = this.s.add.particles(x, y, "particulas", {
      frame, tint: Array.isArray(tinte) ? tinte : [tinte], speed: { min: vel * 0.3, max: vel }, angle: { min: 0, max: 360 }, lifespan: { min: vida * 0.5, max: vida },
      gravityY: gravedad, alpha: { start: 1, end: 0 }, emitting: false,
    }).setDepth(510);
    this.mundo.add(p);
    p.explode(n);
    this.s.time.delayedCall(vida + 50, () => p.destroy());
  }
  numero(x: number, y: number, t: string, color: number, grande = false): void {
    const n = texto(this.s, x, y, t, color, "fuerte").setOrigin(0.5, 1).setScale(grande ? 2.9 : 2).setDepth(600);
    this.mundo.add(n);
    this.s.tweens.add({ targets: n, y: y - 18, duration: 260 / this.velocidad, ease: "Back.Out" });
    this.s.tweens.add({ targets: n, alpha: 0, y: y - 30, delay: 620 / this.velocidad, duration: 260 / this.velocidad, onComplete: () => n.destroy() });
  }

  /** Lo alto se vuelve algo transparente si tapa a alguien. Se llama en cada fotograma. */
  destapar(): void {
    const figs = [...this.figuras.values()].filter((f) => !f.muerta);
    const suaviza = (sp: Phaser.GameObjects.Sprite, ancho: number, alto: number, minimo: number, yo?: Figura) => {
      const tapa = figs.some((o) => o !== yo && o.sprite.y < sp.y && sp.y - o.sprite.y < alto && Math.abs(o.sprite.x - sp.x) < ancho);
      sp.alpha += ((tapa ? minimo : 1) - sp.alpha) * 0.15;
    };
    for (const f of figs) if (f.unidad.tam > 1) suaviza(f.sprite, 72, 150, 0.72, f);
    for (const o of this.c.objetos) if (o.tipo === "columna") suaviza(this.objetos.get(o.id)!, 40, o.usado ? 40 : 110, 0.5);
  }

  // ---------- montar la sala ----------
  montar(crear: (u: Combate["unidades"][number]) => Figura): void {
    const am = typeof this.ambiente === "string" ? AMBIENTES[this.ambiente] ?? AMBIENTES.sala : this.ambiente;
    this.crear = crear;
    this.mundo.add(this.s.add.image(0, 0, am.sala).setOrigin(0).setDepth(0));
    for (const o of this.c.objetos) {
      const p = this.centroDe(o);
      const col = o.tipo === "columna";
      const sp = this.s.add.sprite(p.x, p.y + 6, o.tipo, 0).setOrigin(0.5, col ? 124 / 132 : 57 / 64).setDepth(p.y + 6);
      const sombra = this.s.add.ellipse(p.x, p.y + 6, col ? 50 : 30, col ? 16 : 9, 0x08060c, 0.5).setDepth(1);
      this.mundo.add([sombra, sp]);
      if (!col) { sp.play({ key: "fuego", startFrame: Math.floor(Math.random() * 4) }); this.luz(o.id, p.x, p.y - 12); }
      this.objetos.set(o.id, sp);
    }
    for (const u of this.c.unidades) this.figuras.set(u.id, crear(u));
    // Ascuas flotando siempre en el aire: la sala nunca está del todo quieta.
    this.brasas = this.s.add.particles(0, 0, "particulas", {
      frame: [0, 0, 1], tint: am.motas, x: { min: am.lluvia ? 0 : 180, max: MUNDO }, y: { min: 180, max: 320 },
      speedY: { min: -26, max: -8 }, speedX: { min: -8, max: 8 }, lifespan: { min: 2500, max: 5000 }, alpha: { start: 0.9, end: 0 }, frequency: 130,
    }).setDepth(480);
    this.mundo.add(this.brasas);
    if (am.lluvia) this.lluvia();
    if (am.petalos) this.mundo.add(this.s.add.particles(0, 0, "particulas", { frame: [5, 6], tint: [0xf08aa0, 0xd85a78, 0xf8b8c4], x: { min: 40, max: MUNDO + 160 }, y: { min: -10, max: 120 }, speedY: { min: 16, max: 34 }, speedX: { min: -46, max: -20 }, rotate: { start: 0, end: 540 }, lifespan: { min: 5000, max: 8000 }, alpha: { start: 1, end: 0 }, frequency: 150 }).setDepth(482));
    if (am.niebla) this.niebla(am.niebla);
  }
  /** Lluvia inclinada, salpicaduras y, de vez en cuando, un relámpago. */
  private lluvia(): void {
    if (!this.s.textures.exists("gota")) { const g = this.s.make.graphics({}, false); g.fillStyle(0xffffff, 0.35).fillRect(0, 0, 1, 6).fillStyle(0xffffff, 0.9).fillRect(0, 6, 1, 7); g.generateTexture("gota", 1, 13); g.destroy(); }
    const p = this.s.add.particles(0, 0, "gota", { x: { min: 0, max: MUNDO + 90 }, y: -14, speedY: { min: 520, max: 680 }, speedX: { min: -130, max: -110 }, rotate: 11, lifespan: 620, alpha: { min: 0.25, max: 0.6 }, tint: 0xa8c8e0, frequency: 9, quantity: 2 }).setDepth(485);
    const q = this.s.add.particles(0, 0, "particulas", { frame: 0, x: { min: 0, max: MUNDO }, y: { min: ORIGEN_Y + 4, max: ORIGEN_Y + 196 }, speedY: { min: -34, max: -16 }, speedX: { min: -14, max: 14 }, gravityY: 150, lifespan: 260, alpha: { start: 0.7, end: 0 }, tint: 0xc0dcec, frequency: 22 }).setDepth(1.2);
    this.mundo.add([p, q]);
    const rayo = () => {
      const x = Phaser.Math.Between(150, 610), g = this.s.add.graphics().setDepth(0.2).setBlendMode(Phaser.BlendModes.ADD);
      this.mundo.add(g); this.trazo(g, x, 0, x + Phaser.Math.Between(-30, 30), 92, 0xcfe6ff);
      this.destello(x, 40, 0x7a9ad8, 2.6, 500); this.s.cameras.main.flash(120, 90, 110, 150, true); sonido.trueno();
      this.s.tweens.add({ targets: g, alpha: 0, duration: 340, onComplete: () => g.destroy() });
      this.s.time.delayedCall(Phaser.Math.Between(9000, 19000), rayo);
    };
    this.s.time.delayedCall(4000, rayo);
  }
  /** Bancos de niebla que cruzan despacio. */
  private niebla(color: number): void {
    for (let i = 0; i < 6; i++) {
      const n = this.s.add.image(Phaser.Math.Between(0, MUNDO), ORIGEN_Y + i * 34, "luz").setTint(color).setBlendMode(Phaser.BlendModes.ADD).setScale(2.6, 0.5).setAlpha(0.13).setDepth(i % 2 ? 460 : 1.1);
      this.mundo.add(n);
      this.s.tweens.add({ targets: n, x: { from: -220, to: MUNDO + 220 }, duration: 26000 + i * 5200, repeat: -1, delay: -i * 6000 }).seek(i * 4300);
    }
  }
  /** Un rayo dibujado a trazos quebrados. */
  private trazo(g: Phaser.GameObjects.Graphics, x0: number, y0: number, x1: number, y1: number, color: number): void {
    const n = Math.max(4, Math.round(Phaser.Math.Distance.Between(x0, y0, x1, y1) / 14)), pts = [{ x: x0, y: y0 }];
    for (let i = 1; i < n; i++) pts.push({ x: x0 + (x1 - x0) * i / n + Phaser.Math.Between(-7, 7), y: y0 + (y1 - y0) * i / n + Phaser.Math.Between(-7, 7) });
    pts.push({ x: x1, y: y1 });
    for (const [w, c, a] of [[5, color, 0.35], [2, 0xffffff, 1]]) { g.lineStyle(w, c, a); g.beginPath(); g.moveTo(pts[0].x, pts[0].y); pts.slice(1).forEach((p) => g.lineTo(p.x, p.y)); g.strokePath(); }
  }
  private luz(id: string, x: number, y: number): void {
    const l = this.s.add.image(x, y, "luz").setTint(0xb85a1e).setBlendMode(Phaser.BlendModes.ADD).setScale(1.7, 1.3).setAlpha(0.55).setDepth(470);
    this.mundo.add(l);
    this.s.tweens.add({ targets: l, alpha: 0.42, scaleX: 1.6, duration: 170, yoyo: true, repeat: -1, repeatDelay: 90, ease: "Stepped", easeParams: [2] });
    this.luces.set(id, l);
  }

  // ---------- reproducir ----------
  /** Devuelve true si se ha parado a mitad porque el jugador quiere repetir la tirada. */
  async reproducir(ev: Evento[], sigue = false): Promise<boolean> {
    if (!sigue) this.yaTiro = false;
    this.repetir = false;
    for (let i = 0; i < ev.length; i++) {
      const e = ev[i];
      this.pantalla.alEvento(e);
      if (e.t === "turno") { const f = this.f(e.id); if (!f.muerta) await this.enfocar(f.sprite.x); }
      if (e.t === "mover" && e.modo !== "empujado") await this.enfocar((this.f(e.id).sprite.x + this.f(e.id).punto(e.ruta[e.ruta.length - 1]).x) / 2);
      if (e.t === "gesto" && e.poder !== "anunciar") { const f = this.f(e.id), o = e.objetivo ? this.f(e.objetivo) : undefined; await this.enfocar(this.entre(f, o)); }
      if (e.t === "anuncio" || e.t === "golpeAnunciado") { const k = e.golpe.casillas; await this.enfocar(k.reduce((t, p) => t + this.centroDe(p).x, 0) / Math.max(1, k.length)); }
      switch (e.t) {
        case "mover": await this.mover(e.id, e.ruta, e.modo); break;
        case "gesto": await this.gesto(e, ev[i + 1]?.t === "tirada" ? ev[i + 1] as Tirada : undefined); break;
        case "tirada": { const q = ev[i + 1]; this.retenido = this.retener || (q?.t === "tirada" && q.nombre === "Parada"); } await this.tirada(e); if (this.repetir) return true; break;
        case "inspiracion": this.yaTiro = false; sonido.impetu(); break;
        case "guardia": await this.guardia(e.id, e.valor, !!e.rota); break;
        case "parada": await this.parada(e.id, e.de, e.exito); break;
        case "absorbe": await this.absorbe(e.id, e.de, e.habilidad); break;
        case "fallo": await this.fallo(e.id); break;
        case "dano": if (e.id !== this.absorbido) await this.dano(e, ev[i + 1]?.t === "dano"); break;
        case "cura": await this.cura(e.id, e.cantidad, e.pg); break;
        case "estado": this.f(e.id).estado(e.estado, e.pone); break;
        case "caer": await this.caer(e.id); break;
        case "levantar": { const f = this.f(e.id); f.caida = false; f.quieto(); f.colocar(); await this.espera(150); break; }
        case "morir": if (e.id === this.absorbido) { const f = this.f(e.id); f.limpiar(); f.destruir(); this.absorbido = ""; } else await this.morir(e.id); break;
        case "ultima": break;
        case "rayo": {
          const a = this.f(e.de), b = this.f(e.a), g = this.s.add.graphics().setDepth(506).setBlendMode(Phaser.BlendModes.ADD);
          this.mundo.add(g); this.trazo(g, a.centro.x, a.centro.y, b.centro.x, b.centro.y, 0x5ab8ff); sonido.rayo();
          this.destello(b.centro.x, b.centro.y, 0x5ab8ff, 0.9);
          this.s.tweens.add({ targets: g, alpha: 0, duration: 260 / this.velocidad, onComplete: () => g.destroy() });
          await this.espera(90); break;
        }
        case "sangre": {
          const f = this.f(e.id); f.sangre = e.valor; f.colocar();
          if (e.revienta) { this.numero(f.cima.x, f.cima.y - 4, "¡Revienta!", 0xff4a64, true); this.particulas(f.centro.x, f.centro.y, 0, [0xff3a54, 0xa01830], 34, 170, 700, 320); this.agita(0.007, 180); sonido.critico(); await this.espera(260); }
          break;
        }
        case "escudo": { const f = this.f(e.id); f.escudo = e.valor; f.colocar(); this.destello(f.centro.x, f.centro.y, 0x5a90ff, 0.6); break; }
        case "aguanta": { const f = this.f(e.id); f.pg = 1; f.colocar(); this.numero(f.cima.x, f.cima.y - 6, "¡Aún no!", 0xffd76a, true); this.destello(f.centro.x, f.centro.y, 0xffd76a, 1.4, 700); this.agita(0.01, 300); sonido.conjunto(); await this.espera(600); break; }
        case "aparece": {
          const u = this.c.unidades.find((x) => x.id === e.id)!, f = this.crear(u);
          this.figuras.set(u.id, f); f.sprite.setAlpha(0);
          await this.enfocar(f.sprite.x); sonido.magia();
          this.efecto("onda", f.sprite.x, f.sprite.y, { escala: 0.8, tinte: 0x7ae0e0 }); this.particulas(f.sprite.x, f.sprite.y, 0, [0x7ae0e0, 0xffffff], 24, 120, 600, 240);
          await this.mueve(f.sprite, { alpha: 1 }, 260); break;
        }
        case "conjunto": await this.conjunto(e); break;
        case "anuncio": await this.anunciar(e.golpe); break;
        case "anuncioFuera": {
          const f = this.anuncio && this.f(this.anuncio.de);
          if (f) { f.preparada = false; f.quieto(); }
          this.anuncio = undefined;
          if (e.motivo === "interrumpido") { this.aviso("¡Interrumpido!", 0x9fe0ff); await this.espera(500); }
          break;
        }
        case "golpeAnunciado": await this.golpeAnunciado(e.golpe); break;
        case "fase": await this.fase(e.id, e.lava); break;
        case "objeto": await this.objeto(e.id, e.casillas); break;
        case "turno": this.quitarDados(); break;
        default: break;
      }
    }
    this.quitarDados();
    return false;
  }
  private repetir = false;
  private absorbido = "";
  /** true: el golpe se queda en alto al acertar, a la espera de que el jugador decida si lo para. */
  retener = false;
  private retenido = false;
  /** El golpe que estaba en alto, cae. */
  async soltar(acierta: boolean): Promise<void> { const p = this.pendiente; this.pendiente = undefined; this.quitarDados(); if (p) await this.lanzar(p.poder, p.de, p.a, acierta); }

  /** El anillo se cierra: hay que tocar cuando coincide con el dorado. Devuelve la ayuda para la tirada (0, 2 o 5). */
  async anillo(id: string): Promise<number> {
    const f = this.f(id), s = this.s, P = this.panel, cx = this.ancho / 2, cy = P ? P + (this.alto - P) / 2 + 12 : this.vista.y + this.vista.h * 0.5, META = 30;
    this.quitarDados(); f.pose("alzar");
    const cosas: Phaser.GameObjects.GameObject[] = [], pon = <T extends Phaser.GameObjects.GameObject>(o: T): T => { this.encima.add(o); cosas.push(o); return o; };
    if (P) pon(s.add.rectangle(5, P + 5, this.ancho - 10, this.alto - P - 10, 0x15101e).setOrigin(0).setDepth(860)); else pon(s.add.rectangle(this.vista.x, this.vista.y, this.vista.w, this.vista.h, 0x05030a, 0.6).setOrigin(0).setDepth(860));
    pon(this.titular(P ? Math.max(P + 30, cy - 136) : cy - 104, "¡Toca al cerrarse!", 0xffffff, 2, "fuerte").setDepth(866));
    pon(s.add.image(cx, cy, "iconos", 63).setScale(2).setDepth(862));
    const g = pon(s.add.graphics().setDepth(864)), zona = pon(s.add.zone(0, 0, this.ancho, this.alto).setOrigin(0).setDepth(900).setInteractive());
    let r = 108;
    const pinta = (c: number) => g.clear().lineStyle(7, 0xffd76a, 0.35).strokeCircle(cx, cy, META).lineStyle(3, 0xffd76a, 1).strokeCircle(cx, cy, META).lineStyle(4, c, 1).strokeCircle(cx, cy, Math.max(2, r));
    const total = await new Promise<number>((si) => {
      const fin = (tocado: boolean) => { t.stop(); this.alTocar = undefined; zona.disableInteractive(); const d = Math.abs(r - META); si(!tocado ? 0 : d <= 7 ? 5 : d <= 18 ? 2 : 0); };
      const t = s.tweens.addCounter({ from: 108, to: 6, duration: 1250, delay: 160, onUpdate: (q) => { r = q.getValue() ?? 0; pinta(Math.abs(r - META) <= 7 ? 0xffffff : 0x9fd0ff); }, onComplete: () => fin(false) });
      zona.on("pointerdown", () => fin(true)); this.alTocar = () => fin(true);
    });
    pinta(total === 5 ? 0xffffff : total ? 0xa8f098 : 0xff8a7a);
    pon(this.titular(cy + 62, total === 5 ? "¡Perfecto! +5" : total ? "¡Bien! +2" : "Sin ayuda", total === 5 ? 0xffd76a : total ? 0xaef0a0 : 0xffa090, 2, "fuerte").setDepth(866));
    if (total === 5) { sonido.critico(); s.cameras.main.flash(120, 255, 250, 220); } else if (total) sonido.impetu(); else sonido.fallo();
    await this.espera(420); cosas.forEach((o) => o.destroy());
    return total;
  }
  private async parada(id: string, de: string, exito: boolean): Promise<void> {
    const f = this.f(id), a = this.f(de), x = (f.centro.x + a.centro.x) / 2, y = f.centro.y - 6;
    if (!exito) { this.numero(f.cima.x, f.cima.y - 8, "¡No llega!", 0xffa090); return; }
    f.mirar(a.sprite.x - f.sprite.x); f.pose("golpe"); a.pose("dolor");
    sonido.critico(); sonido.rayo(); this.agita(0.012, 240); this.s.cameras.main.flash(130, 255, 250, 225);
    this.efecto("estrella", x, y, { escala: 1.7, tinte: 0xffe9a8, suma: true }); this.destello(x, y, 0xffe08a, 1.5, 450); this.particulas(x, y, 5, [0xffffff, 0xffe08a, 0xffa040], 34, 240, 600, 420);
    this.numero(f.cima.x, f.cima.y - 8, "¡Parado!", 0xffd76a, true);
    await this.espera(130);
    if (a.unidad.tam === 1 && !a.muerta) { const x0 = a.sprite.x; void this.mueve(a.sprite, { x: x0 + Math.sign(x0 - f.sprite.x || 1) * 12 }, 90, "Quad.Out").then(() => this.mueve(a.sprite, { x: x0 }, 200)); }
    await this.espera(480); f.quieto(); if (!a.muerta) a.quieto();
  }
  /** La criatura se deshace en luz y entra en el héroe. */
  private async absorbe(id: string, de: string, hab: string): Promise<void> {
    const f = this.f(id), o = this.f(de), s = this.s; this.absorbido = de;
    this.velo(0x1a0a3a, 1500); sonido.magia(); f.pose("magia"); this.circulo(f, 0xc06aff); o.pose("dolor");
    const v = s.add.sprite(f.sprite.x, f.sprite.y, "circulo").setTint(0xc06aff).setDepth(2).setBlendMode(Phaser.BlendModes.ADD).play("circulo"); this.mundo.add(v);
    for (let i = 0; i < 40; i++) {
      const a = Math.random() * 6.28, r = Math.random() * 26, g = s.add.image(o.centro.x + Math.cos(a) * r, o.centro.y + Math.sin(a) * r, "particulas", i % 3 ? 0 : 1).setTint([0xc06aff, 0xffffff, 0x7a5aff][i % 3]).setScale(1.6).setDepth(507).setAlpha(0); this.mundo.add(g);
      s.tweens.add({ targets: g, alpha: 1, duration: 60, delay: i * 16 / this.velocidad }); s.tweens.add({ targets: g, x: f.centro.x, y: f.centro.y, delay: i * 16 / this.velocidad, duration: 340 / this.velocidad, ease: "Quad.easeIn", onComplete: () => g.destroy() });
    }
    o.sprite.setTintFill(0xd8a0ff); await this.mueve(o.sprite, { scaleX: 0.1, scaleY: 0.1, x: f.centro.x, y: f.centro.y, angle: 220 }, 720, "Quad.easeIn"); o.sprite.setVisible(false); v.destroy();
    sonido.legendario(); this.agita(0.01, 300); s.cameras.main.flash(260, 200, 130, 255); this.destello(f.centro.x, f.centro.y, 0xc06aff, 2, 800); this.particulas(f.centro.x, f.centro.y, 3, [0xe0b0ff, 0xffffff], 40, 160, 900, -40);
    const h = habilidad(hab), W = this.ancho, y = this.vista.y + 92, b = s.add.rectangle(0, y - 38, W, 98, 0x12081e, 0.9).setOrigin(0).setDepth(700), ic = s.add.image(W / 2, y - 10, "iconos", h?.icono ?? 62).setScale(2).setDepth(853), t1 = this.titular(y + 22, h?.nombre ?? "", 0xffd76a, 2), t2 = this.titular(y + 45, "¡Habilidad nueva!", 0xe0b8ff, 1, "letra");
    this.encima.add([b, ic, t1, t2]); await this.espera(1500); [b, ic, t1, t2].forEach((k) => k.destroy()); f.quieto();
  }

  private async guardia(id: string, valor: number, rota: boolean): Promise<void> {
    const f = this.f(id);
    f.guardia = valor; f.colocar();
    if (!rota) return;
    sonido.critico(); this.agita(0.006, 200);
    this.numero(f.cima.x, f.cima.y - 4, "¡Guardia rota!", 0xffd76a, true);
    this.particulas(f.centro.x, f.centro.y, 2, [0xa9c4e8, 0xffffff, 0xffd76a], 26, 120, 600, 160);
    this.destello(f.centro.x, f.centro.y, 0xffe08a, 1, 400);
    await this.espera(420);
  }

  private async mover(id: string, ruta: Casilla[], modo = "andar"): Promise<void> {
    const f = this.f(id);
    if (modo === "magia") {
      this.particulas(f.centro.x, f.centro.y, 2, [0x9fb8ff, 0x6a7ad8], 22, 70, 500, -40);
      await this.mueve(f.sprite, { alpha: 0 }, 140);
      const p = f.punto(ruta[0]);
      f.sprite.setPosition(p.x, p.y); f.casilla = ruta[0]; f.colocar();
      this.particulas(f.centro.x, f.centro.y, 2, [0x9fb8ff, 0x6a7ad8], 22, 70, 500, -40);
      await this.mueve(f.sprite, { alpha: 1 }, 140);
      return;
    }
    if (modo === "andar") f.andar(); else f.pose("dolor");
    let n = 0;
    for (const q of ruta) {
      const p = f.punto(q);
      if (modo === "andar") f.mirar(p.x - f.sprite.x);
      if (n++ % 2 === 0) sonido.paso();
      if (f.unidad.tam > 1) { this.agita(0.003, 90); sonido.golpe(); }
      await new Promise<void>((si) => this.s.tweens.add({
        targets: f.sprite, x: p.x, y: p.y, duration: (f.unidad.tam > 1 ? 300 : modo === "andar" ? 105 : 70) / this.velocidad,
        onUpdate: () => f.colocar(), onComplete: () => si(),
      }));
      f.casilla = q;
    }
    f.quieto(); f.colocar();
  }

  // ---------- gestos: cada poder se ve distinto ----------
  private async gesto(e: Extract<Evento, { t: "gesto" }>, prox?: Tirada): Promise<void> {
    const f = this.f(e.id), o = e.objetivo ? this.f(e.objetivo) : undefined;
    if (o && o !== f) f.mirar(o.sprite.x - f.sprite.x);
    else if (e.casillas?.length) f.mirar(this.centroDe(e.casillas[Math.floor(e.casillas.length / 2)]).x - f.sprite.x);
    // Los ataques con tirada esperan al dado: el gesto se hace al saber si acierta.
    if (prox && prox.que === "ataque") { this.pendiente = { poder: e.poder, de: f, a: o }; f.pose("alzar"); return; }
    await this.lanzar(e.poder, f, o, true, e.casillas);
  }
  private pendiente?: { poder: string; de: Figura; a?: Figura };

  private async lanzar(poder: string, f: Figura, o: Figura | undefined, acierta: boolean, casillas?: Casilla[]): Promise<void> {
    const punta = { x: f.sprite.x + f.lado * 26, y: f.centro.y - 12 };
    switch (poder) {
      case "espada": case "espadaCorta": case "segundaDaga": case "maza": case "empujar": case "golpe": {
        if (f.unidad.clase === "ascua" || f.unidad.clase === "acolito" || f.unidad.clase === "trasgo") { f.pose("golpe"); if (f.unidad.clase !== "ascua") sonido.fuego(); await this.proyectil("p_fuego", f.centro, o!, acierta, undefined, f.unidad.clase === "trasgo" ? -40 : 0); if (f.unidad.clase !== "ascua") f.quieto(); break; }
        if (f.unidad.clase === "medusa" || f.unidad.clase === "farolero" || f.unidad.clase === "kitsune") { f.pose("golpe"); sonido.rayo(); await this.proyectil("p_hielo", f.unidad.clase === "farolero" ? { x: punta.x, y: punta.y - 20 } : f.centro, o!, acierta, f.unidad.clase === "medusa" ? 0xc8a0ff : undefined); f.quieto(); break; }
        const x0 = f.sprite.x, dx = o ? Math.sign(o.sprite.x - x0) * 12 : f.lado * 8;
        f.pose("alzar");
        await this.espera(f.unidad.tam > 1 ? 160 : 70);
        f.pose("golpe");
        sonido.tajo();
        void this.mueve(f.sprite, { x: x0 + dx }, 60, "Quad.Out");
        if (o && poder !== "empujar") {
          const jefe = f.unidad.tam > 1;
          this.efecto("tajo", o.sprite.x - dx, o.centro.y, { flip: f.lado < 0, escala: jefe ? 1.4 : 1 });
        }
        await this.espera(90);
        void this.mueve(f.sprite, { x: x0 }, 160).then(() => { if (!f.caida && !f.muerta) f.quieto(); });
        break;
      }
      case "daga": f.pose("golpe"); sonido.tajo(); await this.proyectil("p_saeta", punta, o!, acierta, 0xd5e2f5); f.quieto(); break;
      case "descarga": case "abrasador": f.pose("golpe"); sonido.fuego(); await this.proyectil("p_fuego", punta, o!, acierta); f.quieto(); break;
      case "escarcha": f.pose("golpe"); sonido.hielo(); await this.proyectil("p_hielo", punta, o!, acierta); f.quieto(); break;
      case "saeta": f.pose("magia"); sonido.luz(); await this.proyectil("p_saeta", punta, o!, acierta); f.quieto(); break;
      case "proyectil":
        f.pose("magia"); this.circulo(f, 0xb070ff);
        await this.espera(150);
        await Promise.all([0, 1, 2].map(async (i) => { await this.espera(i * 90); sonido.magia(); await this.proyectil("p_dardo", punta, o!, true, undefined, (i - 1) * 34); }));
        f.quieto(); break;
      case "manosArdientes":
        f.pose("golpe"); sonido.fuego(); sonido.explosion(); this.agita(0.004, 250);
        for (const p of casillas ?? []) {
          const q = this.centroDe(p), d = Phaser.Math.Distance.Between(f.sprite.x, f.sprite.y, q.x, q.y);
          this.s.time.delayedCall(d * 2 / this.velocidad, () => { this.efecto("explosion", q.x, q.y - 8, { escala: 0.7 }); this.destello(q.x, q.y, 0xff7a28, 0.6); });
        }
        await this.espera(420); f.quieto(); break;
      case "llama": f.pose("magia"); sonido.luz(); this.efecto("rayoLuz", o!.sprite.x, o!.sprite.y + 6, { origenY: 136 / 150 }); this.destello(o!.sprite.x, o!.centro.y, 0xffe08a, 0.9, 500); await this.espera(300); f.quieto(); break;
      case "armaEspiritual": {
        const m = this.s.add.image(o!.sprite.x - 34 * f.lado, o!.cima.y - 4, "martillo").setDepth(505).setFlipX(f.lado < 0).setAngle(-70 * f.lado).setAlpha(0);
        this.mundo.add(m); sonido.luz();
        await this.mueve(m, { alpha: 1 }, 120);
        await this.mueve(m, { angle: 50 * f.lado, x: o!.sprite.x - 14 * f.lado, y: o!.centro.y }, 130, "Quad.In");
        void this.mueve(m, { alpha: 0 }, 220).then(() => m.destroy());
        break;
      }
      case "curarHeridas": case "palabra": case "canalizar": case "bendicion": case "segundoAliento": case "ayudar": case "pocion": {
        if (poder !== "pocion" && poder !== "ayudar") { f.pose("magia"); this.circulo(poder === "canalizar" || poder === "segundoAliento" ? f : o ?? f, 0xffe08a); }
        if (poder === "bendicion") { sonido.luz(); for (const x of this.c.unidades) if (x.estados.some((q) => q.nombre === "bendecido")) { const q = this.f(x.id); this.particulas(q.centro.x, q.centro.y - 10, 3, 0xffe9a8, 12, 40, 700, -60); } }
        await this.espera(260); if (!f.caida) f.quieto(); break;
      }
      case "escudo": this.circulo(f, 0x7db4ff); this.destello(f.centro.x, f.centro.y, 0x5a90ff, 0.8); this.aviso("¡Escudo!", 0x9fc8ff, f); sonido.magia(); await this.espera(260); break;
      case "oleada": this.destello(f.centro.x, f.centro.y, 0xff8a3a, 1); this.aviso("¡Oleada!", 0xffb35a, f); sonido.impetu(); await this.espera(300); break;
      case "intimidar": f.pose("magia"); this.efecto("onda", f.sprite.x, f.sprite.y, { tinte: 0xc79be8 }); this.agita(0.003, 160); await this.espera(260); f.quieto(); break;
      case "pasoBrumoso": sonido.magia(); break;
      case "torbellino":
        f.pose("golpe"); sonido.tajo(); this.agita(0.004, 260);
        for (let i = 0; i < 4; i++) { this.efecto("tajo", f.sprite.x + (i % 2 ? -14 : 14), f.centro.y + 6, { flip: i % 2 === 1, escala: 1.2 }); f.sprite.setFlipX(!f.sprite.flipX); sonido.tajo(); await this.espera(85); }
        f.quieto(); break;
      case "seismo":
        f.pose("alzar"); await this.espera(160); f.pose("golpe"); sonido.explosion(); this.agita(0.016, 420);
        for (let i = 0; i < 3; i++) { this.efecto("onda", o!.sprite.x, o!.sprite.y, { escala: 0.7 + i * 0.4, tinte: 0xffc890 }); this.particulas(o!.sprite.x, o!.sprite.y, 5, [0x8a7a90, 0xc4aab0], 16, 190, 700, 420); await this.espera(90); }
        f.quieto(); break;
      case "lluviaDagas":
        f.pose("golpe"); this.velo(0x1a1030);
        await Promise.all(Array.from({ length: 16 }, async (_, i) => {
          await this.espera(i * 28);
          const x = o!.sprite.x + Phaser.Math.Between(-66, 66), y = o!.sprite.y + Phaser.Math.Between(-34, 26), d = this.s.add.image(x + 46, y - 190, "p_saeta", 0).setTint(0xd5e2f5).setRotation(Math.atan2(190, -46)).setDepth(520);
          this.mundo.add(d); if (i % 3 === 0) sonido.tajo();
          await this.mueve(d, { x, y }, 150, "Quad.In"); d.destroy(); this.particulas(x, y, 0, 0xd5e2f5, 4, 70, 250);
        }));
        f.quieto(); break;
      case "cadena": f.pose("magia"); this.velo(0x0a1a3a); this.circulo(f, 0x5ab8ff); await this.espera(220); this.agita(0.006, 200); f.quieto(); break;
      case "bolaFuego":
        f.pose("magia"); this.velo(0x2a0c08); this.circulo(f, 0xff8a3a); await this.espera(180); f.pose("golpe"); sonido.fuego();
        await this.proyectil("p_fuego", punta, o!, true, undefined, -46);
        sonido.explosion(); this.agita(0.02, 520); this.s.cameras.main.flash(220, 255, 190, 110);
        for (let i = 0; i < 9; i++) { const a = i * 0.7, r = i ? 46 : 0; this.s.time.delayedCall(i * 26 / this.velocidad, () => this.efecto("explosion", o!.sprite.x + Math.cos(a) * r, o!.sprite.y - 14 + Math.sin(a) * r * 0.6, { escala: i ? 0.9 : 1.7 })); }
        this.destello(o!.sprite.x, o!.centro.y, 0xff7a28, 2.4, 800); await this.espera(360); f.quieto(); break;
      case "vortice": {
        f.pose("magia"); this.velo(0x06203a); sonido.magia();
        const v = this.s.add.sprite(o!.sprite.x, o!.sprite.y, "circulo").setTint(0x58c0e8).setDepth(2).setScale(0.3).setBlendMode(Phaser.BlendModes.ADD).play("circulo");
        this.mundo.add(v); this.agita(0.006, 700);
        for (let i = 0; i < 22; i++) { const a = i * 0.9, r = 90, g = this.s.add.image(o!.sprite.x + Math.cos(a) * r, o!.sprite.y - 12 + Math.sin(a) * r * 0.55, "particulas", 0).setTint(i % 2 ? 0x58c0e8 : 0xe6fbff).setDepth(506).setScale(1.5); this.mundo.add(g); this.s.tweens.add({ targets: g, x: o!.sprite.x, y: o!.sprite.y - 12, angle: 360, delay: i * 14, duration: 420 / this.velocidad, ease: "Quad.easeIn", onComplete: () => g.destroy() }); }
        await this.mueve(v, { scale: 1.9 }, 520, "Quad.easeOut"); void this.mueve(v, { alpha: 0 }, 300).then(() => v.destroy()); f.quieto(); break;
      }
      case "raices":
        f.pose("magia"); this.circulo(f, 0x7ad860); sonido.aviso(); this.agita(0.005, 300);
        for (let i = 0; i < 9; i++) { const x = o!.sprite.x + Phaser.Math.Between(-44, 44), y = o!.sprite.y + Phaser.Math.Between(-24, 18), z = this.s.add.image(x, y + 4, "iconos", 32).setDepth(y).setOrigin(0.5, 1).setScale(1.6, 0); this.mundo.add(z); this.s.tweens.add({ targets: z, scaleY: 2.1, duration: 160, delay: i * 26, ease: "Back.Out", hold: 420, yoyo: true, onComplete: () => z.destroy() }); }
        await this.espera(380); f.quieto(); break;
      case "pilarLuz":
        f.pose("magia"); this.velo(0x2a2410); sonido.luz(); this.efecto("rayoLuz", o!.sprite.x, o!.sprite.y + 8, { origenY: 136 / 150, escala: 2 }); this.destello(o!.sprite.x, o!.centro.y, 0xffe08a, 2.2, 800);
        this.agita(0.008, 300); await this.espera(260); this.efecto("onda", o!.sprite.x, o!.sprite.y, { tinte: 0xffe9a8 }); sonido.conjunto(); await this.espera(260); f.quieto(); break;
      case "limo": f.pose("magia"); this.circulo(f, 0x5ad8e8); sonido.cura(); this.particulas(f.centro.x, f.centro.y, 0, [0x5ad8e8, 0xc8f8ff], 26, 70, 700, -60); void this.mueve(f.sprite, { scaleY: 0.8, scaleX: 1.15 }, 120).then(() => this.mueve(f.sprite, { scaleY: 1, scaleX: 1 }, 260, "Back.Out")); await this.espera(380); f.quieto(); break;
      case "bomba":
        f.pose("golpe"); sonido.tajo(); await this.proyectil("p_fuego", punta, o!, true, 0x9a8aa8, -60);
        sonido.explosion(); this.agita(0.012, 320); for (let i = 0; i < 5; i++) this.efecto("explosion", o!.sprite.x + Math.cos(i * 1.6) * (i ? 26 : 0), o!.sprite.y - 12 + Math.sin(i * 1.6) * (i ? 14 : 0), { escala: i ? 0.6 : 1.2 });
        this.destello(o!.sprite.x, o!.centro.y, 0xff9a38, 1.6, 600); await this.espera(260); f.quieto(); break;
      case "mordisco": f.pose("golpe"); sonido.rugido(); this.efecto("tajo", o!.sprite.x, o!.centro.y - 10, { angulo: 60 }); this.efecto("tajo", o!.sprite.x, o!.centro.y + 10, { angulo: -120 }); this.agita(0.006, 160); await this.espera(180); f.quieto(); break;
      case "estallido":
        f.pose("alzar"); this.velo(0x2a0c08); this.destello(f.centro.x, f.centro.y, 0xff7a28, 1.4, 500); await this.espera(260); f.pose("golpe"); sonido.explosion(); this.agita(0.016, 420);
        for (let i = 0; i < 10; i++) this.efecto("explosion", f.sprite.x + Math.cos(i * 0.63) * 58, f.sprite.y - 10 + Math.sin(i * 0.63) * 34, { escala: 0.8 }); this.efecto("onda", f.sprite.x, f.sprite.y, { escala: 1.3, tinte: 0xffb060 }); await this.espera(320); f.quieto(); break;
      case "olaLimo":
        f.pose("magia"); this.velo(0x06302a); sonido.rugido(); this.agita(0.01, 600);
        for (let k = 0; k < 3; k++) { this.efecto("onda", (o ?? f).sprite.x, (o ?? f).sprite.y, { escala: 0.9 + k * 0.45, tinte: 0x5af0c0 }); this.particulas((o ?? f).sprite.x, (o ?? f).centro.y, 0, [0x46c09a, 0xc8ffe8], 30, 200, 800, 380); sonido.golpe(); await this.espera(150); }
        f.quieto(); break;
      case "milCortes": {
        this.velo(0x14040a, 1100); sonido.tajo(); await this.mueve(f.sprite, { alpha: 0 }, 90);
        const l = o ? [o] : [...this.figuras.values()].filter((x) => x.unidad.bando !== f.unidad.bando && !x.muerta);
        for (let i = 0; i < 12; i++) { const x = l[i % l.length]; this.efecto("tajo", x.centro.x + Phaser.Math.Between(-16, 16), x.centro.y + Phaser.Math.Between(-16, 16), { escala: 1.3, angulo: Phaser.Math.Between(0, 360), tinte: i % 2 ? 0xffffff : 0xff8a8a }); sonido.tajo(); this.agita(0.006, 70); await this.espera(55); }
        await this.mueve(f.sprite, { alpha: 1 }, 90); this.s.cameras.main.flash(160, 255, 220, 220); break;
      }
      case "absorber": f.pose("magia"); this.circulo(f, 0xc06aff); this.destello(o!.centro.x, o!.centro.y, 0xc06aff, 1, 600); sonido.magia(); await this.espera(320); break;
      default: break;
    }
  }

  /** Oscurece la sala un momento para que un poder grande se luzca. */
  private velo(color: number, ms = 750): void {
    const v = this.s.add.rectangle(0, 0, MUNDO, 360, color, 0).setOrigin(0).setDepth(0.9);
    this.mundo.add(v);
    this.s.tweens.add({ targets: v, fillAlpha: 0.62, duration: 140 / this.velocidad, hold: ms / this.velocidad, yoyo: true, onComplete: () => v.destroy() });
  }
  private circulo(f: Figura, color: number): void {
    const c = this.s.add.sprite(f.sprite.x, f.sprite.y, "circulo").setTint(color).setDepth(2).setScale(0.2).setBlendMode(Phaser.BlendModes.ADD).play("circulo");
    this.mundo.add(c);
    this.s.tweens.add({ targets: c, scale: 0.75, duration: 200 / this.velocidad, ease: "Back.Out" });
    this.s.tweens.add({ targets: c, alpha: 0, delay: 380 / this.velocidad, duration: 250 / this.velocidad, onComplete: () => c.destroy() });
    this.destello(f.sprite.x, f.sprite.y - 10, color, 0.7, 600);
  }

  private async proyectil(anim: string, de: { x: number; y: number }, o: Figura, acierta: boolean, tinte?: number, curva = 0): Promise<void> {
    const a = { ...o.centro };
    if (!acierta) { a.x += Math.sign(a.x - de.x || 1) * 40; a.y -= 26; }
    const p = this.s.add.sprite(de.x, de.y, anim).setDepth(505).play(anim);
    if (tinte !== undefined) p.setTint(tinte);
    this.mundo.add(p);
    const l = this.s.add.image(de.x, de.y, "luz").setTint({ p_fuego: 0xc85a1e, p_hielo: 0x3a7ac8, p_dardo: 0x7a40c8, p_saeta: 0xc8a040 }[anim] ?? 0xffffff)
      .setBlendMode(Phaser.BlendModes.ADD).setScale(0.55).setDepth(504);
    this.mundo.add(l);
    const d = Phaser.Math.Distance.Between(de.x, de.y, a.x, a.y);
    let ux = de.x, uy = de.y;
    await new Promise<void>((si) => this.s.tweens.addCounter({
      from: 0, to: 1, duration: Math.max(120, d * 0.95) / this.velocidad,
      onUpdate: (t) => {
        const k = t.getValue() ?? 1, x = de.x + (a.x - de.x) * k, y = de.y + (a.y - de.y) * k + Math.sin(k * Math.PI) * curva;
        p.setPosition(x, y).setRotation(Math.atan2(y - uy, x - ux)); l.setPosition(x, y); ux = x; uy = y;
      },
      onComplete: () => si(),
    }));
    if (acierta) this.particulas(a.x, a.y, 1, p.tintTopLeft, 8, 80, 300);
    p.destroy(); l.destroy();
  }

  // ---------- dados ----------
  private yaTiro = false;                // en cada acción solo se lanza a mano el primer dado
  /** Texto grande centrado que encoge si no cabe. */
  private titular(y: number, t: string, color: number, escala: number, fuente: Fuente = "gotica"): Phaser.GameObjects.BitmapText {
    const x = texto(this.s, this.ancho / 2, y, t, color, fuente).setOrigin(0.5).setDepth(852);
    return cabe(x, this.ancho - 20, escala);
  }
  private quitarDados(): void { this.dadosVivos.forEach((d) => d.destroy()); this.dadosVivos = []; }

  private async tirada(e: Tirada): Promise<void> {
    this.quitarDados();
    const f = this.f(e.id), heroe = f.unidad.bando === "heroes";
    const mano = this.tocar && heroe && e.que === "ataque" && !this.yaTiro;   // este dado lo lanza el jugador
    if (heroe && e.que === "ataque") this.yaTiro = true;
    const grande = !!e.decisiva || mano, capa = grande ? this.encima : this.mundo, W = this.ancho;
    const hoja = grande ? "dadoGrande" : "dado", paso = grande ? 80 : 38, n = e.dados.length, cam = this.s.cameras.main;
    // Los dados grandes van en la pantalla; los pequeños, encima de quien tira.
    const cx = grande ? W / 2 : Phaser.Math.Clamp(f.sprite.x, cam.worldView.x + 50, cam.worldView.right - 50);
    const P = grande ? this.panel : 0, e2 = P && this.alto - P > 284 ? 1.5 : 1, extra = e2 > 1 ? 12 : 0;   // de pie, el dado gira en el panel, sin tapar la pelea
    const cy = P ? P + Math.max(e2 > 1 ? 160 : 156, (this.alto - P) / 2 + 14) : grande ? this.vista.y + this.vista.h * 0.52 : Phaser.Math.Clamp(f.cima.y - 20, cam.worldView.y + 24, 260);
    const cosas: Phaser.GameObjects.GameObject[] = [];
    const pon = <T extends Phaser.GameObjects.GameObject>(o: T): T => { capa.add(o); cosas.push(o); return o; };
    if (grande) {
      if (P) pon(this.s.add.rectangle(5, P + 68, W - 10, this.alto - P - 73, 0x15101e).setOrigin(0).setDepth(850));
      else pon(this.s.add.rectangle(this.vista.x, this.vista.y, this.vista.w, this.vista.h, 0x05030a, 0.5).setOrigin(0).setDepth(700));
      pon(this.titular(cy - 76, e.nombre, 0xffd76a, 2));
    }
    const base = heroe ? 0 : 8;
    const dados = e.dados.map((_, i) => pon(this.s.add.image(cx + (i - (n - 1) / 2) * paso * e2, cy, hoja, base).setScale(e2).setDepth(851)));
    this.dadosVivos = cosas;
    if (mano) {
      const t = pon(this.titular(cy + 62 + extra, "¡Toca para tirar!", 0xffffff, 2, "fuerte"));
      const late = this.s.tweens.add({ targets: dados, scale: e2 * 1.12, duration: 260, yoyo: true, repeat: -1 });
      // Si no lo toca en unos segundos, se lanza solo: el juego nunca se queda parado.
      await new Promise<void>((si) => { const id = setTimeout(si, 3500); this.alTocar = () => { clearTimeout(id); si(); }; });
      this.alTocar = undefined; late.stop(); dados.forEach((d) => d.setScale(e2)); t.destroy();
    }
    sonido.dado();
    const vueltas = grande ? 10 : 5;
    for (let v = 0; v < vueltas; v++) {
      dados.forEach((d, i) => { d.setFrame(base + ((v + i * 3) % 7)); d.y = cy - Math.abs(Math.sin((v / vueltas) * Math.PI * 1.5)) * (grande ? 30 : 13); });
      await this.espera(grande ? 38 + v * 6 : 38);
    }
    dados.forEach((d, i) => {
      d.y = cy;
      const v = e.dados[i], oro = v === 20 && v === e.usado;
      d.setFrame((oro ? 16 : base) + 7);
      const t = pon(texto(this.s, d.x, cy + (grande ? 2 : 1), String(v), v === 1 ? 0xff9a8a : 0xfff7e0, "fuerte").setOrigin(0.5).setScale(grande ? 1.8 * e2 : 1.05).setDepth(853));
      if (v !== e.usado || (n > 1 && i > 0 && e.dados[0] === e.dados[1])) { d.setAlpha(0.35); t.setAlpha(0.35); }
      if (grande && v === e.usado) for (const o of [d, t]) this.s.tweens.add({ targets: o, scale: { from: o.scale * 1.5, to: o.scale }, duration: 160 });
    });
    if (grande) {
      const bien = e.nombre === "Parada" ? (e.exito ? "¡Parado!" : "No llega...") : e.exito ? (e.critico ? "¡CRÍTICO!" : e.que === "ataque" ? "¡Acierto!" : "¡Bien!") : "Fallo...";
      const r = pon(this.titular(cy + (e.exito ? 60 : 56) + extra, bien, e.critico ? 0xffd76a : e.exito ? 0xaef0a0 : 0xffa090, e.exito ? 3 : 2, "fuerte"));
      this.s.tweens.add({ targets: r, scale: { from: r.scale * 1.4, to: r.scale }, duration: 140 });
      if (!e.exito && mano && this.alFallar) { // falló: ¿gastamos inspiración para repetir?
        this.repetir = await this.alFallar(cy + 73 + extra);
        if (this.repetir) { this.quitarDados(); return; }
      } else pon(this.titular(cy + 88 + extra, `${e.usado} ${e.mod >= 0 ? "+" : "-"} ${Math.abs(e.mod)} = ${e.total}   (hacía falta ${e.contra})`, 0xd8cfe0, 1, "letra"));
      if (e.exito) sonido.impetu(); else sonido.fallo();
    } else if (e.que !== "ataque") {
      pon(texto(this.s, cx, cy + 25, PALABRA[e.que === "muerte" ? "salvación" : e.que][e.exito ? 0 : 1], e.exito ? 0xaef0a0 : 0xffa090, "fuerte").setOrigin(0.5).setDepth(703));
    }
    await this.espera(mano ? 620 : grande ? 800 : 240);
    if (grande) this.quitarDados();

    const p = this.pendiente;
    if (e.nombre === "Parada") { if (p && !e.exito) await this.soltar(true); this.pendiente = undefined; return; }
    if (this.retenido && e.exito) return;
    if (p && e.que === "ataque") { this.pendiente = undefined; await this.lanzar(p.poder, p.de, p.a, e.exito); }
  }

  // ---------- resultados ----------
  private async fallo(id: string): Promise<void> {
    const f = this.f(id);
    sonido.fallo();
    this.numero(f.cima.x, f.cima.y + 14, "¡Falla!", 0xc8c0d0);
    const x = f.sprite.x;
    if (!f.caida && f.unidad.tam === 1) { await this.mueve(f.sprite, { x: x - f.lado * 8 }, 70); await this.mueve(f.sprite, { x }, 90); }
    await this.espera(120);
  }

  private async dano(e: Extract<Evento, { t: "dano" }>, seguido: boolean): Promise<void> {
    const f = this.f(e.id), { x, y } = f.centro;
    f.pg = e.pg;
    const jefe = f.unidad.tam > 1;
    this.efecto("estrella", x + (jefe ? -20 * f.lado * -1 : 0), y, { escala: e.critico ? 1.5 : 0.9, tinte: e.tipo === "frío" ? 0xa8dcff : e.tipo === "fuerza" ? 0xd8b0ff : undefined });
    this.destello(x, y, COLOR_DANO[e.tipo] ?? 0xffffff, e.critico ? 1.3 : 0.7);
    if (f.unidad.bando === "enemigos") this.particulas(x, y, 5, [0xc4aab0, 0x8a7a90, 0xff9a40], e.critico ? 26 : 12, 150, 550, 320);
    else this.particulas(x, y, 0, [0xd8443c, 0xff8a7a], e.critico ? 22 : 10, 110, 400, 260);
    this.numero(f.cima.x, f.cima.y + (jefe ? 60 : 16), String(e.cantidad), COLOR_DANO[e.tipo] ?? 0xffffff, e.critico);
    f.escudo = Math.min(f.escudo, f.unidad.pgTemp);
    f.sprite.setTintFill(0xffffff);
    if (e.critico) { sonido.critico(); this.agita(0.012, 260); this.numero(f.cima.x, f.cima.y - 8, "¡Crítico!", 0xffd76a); } else { sonido.golpe(); this.agita(0.003, 90); }
    await this.espera(e.critico ? 150 : 50);     // la imagen se congela un instante
    f.sprite.clearTint();
    if (!f.caida) f.pose("dolor");
    f.colocar();
    await this.espera(seguido ? 90 : 200);
    if (!f.caida && !f.muerta) f.quieto();
  }

  private async cura(id: string, n: number, pg: number): Promise<void> {
    const f = this.f(id);
    f.pg = pg;
    sonido.cura();
    this.particulas(f.centro.x, f.centro.y, 3, [0x9be38a, 0xd8ffc8], 16, 50, 800, -70);
    this.destello(f.centro.x, f.centro.y, 0x50b848, 0.8, 500);
    this.numero(f.cima.x, f.cima.y + 14, `+${n}`, 0xa8f098);
    f.colocar();
    await this.espera(320);
  }

  private async caer(id: string): Promise<void> {
    const f = this.f(id);
    sonido.caer();
    f.limpiar(); f.pose("dolor");
    await this.espera(200);
    f.caida = true; f.quieto(); f.colocar();
    this.particulas(f.sprite.x, f.sprite.y, 2, 0x8a8098, 10, 40, 500, -10);
    await this.espera(350);
  }

  private async morir(id: string): Promise<void> {
    const f = this.f(id);
    f.limpiar();
    if (f.unidad.tam > 1) return this.muerteDelJefe(f);
    if (f.unidad.bando === "heroes") { f.pg = 0; f.caida = true; f.sprite.setTint(0x6a6478); f.quieto(); this.numero(f.cima.x, f.cima.y, "Muere", 0xff9a8a); await this.espera(500); f.colocar(); return; }
    await this.enfocar(f.centro.x, 1.35, f.centro.y, 110);
    this.numero(f.cima.x, f.cima.y + 6, "¡K.O.!", 0xffd76a, true);
    sonido.explosion(); this.agita(0.008, 200);
    this.efecto("explosion", f.centro.x, f.centro.y, { escala: f.unidad.clase === "ascua" ? 0.9 : 0.6 });
    this.particulas(f.centro.x, f.centro.y, 5, [0xc4aab0, 0x8a7a90, 0x6a5a70], 26, 160, 800, 360);
    f.destruir();
    await this.espera(300);
    await this.enfocar(f.centro.x);
  }

  private async muerteDelJefe(f: Figura): Promise<void> {
    f.pose("dolor"); f.sprite.anims.stop();
    sonido.rugido();
    for (let i = 0; i < 9; i++) {
      const x = f.sprite.x + Phaser.Math.Between(-60, 60), y = f.sprite.y - Phaser.Math.Between(10, 160);
      this.efecto("explosion", x, y, { escala: 0.8 }); this.destello(x, y, 0xff8a3a, 1); this.agita(0.006, 160);
      if (i % 3 === 0) sonido.explosion();
      await this.espera(170);
    }
    this.s.cameras.main.flash(500, 255, 240, 200);
    this.particulas(f.sprite.x, f.sprite.y - 70, 5, [0xc4aab0, 0x8a7a90, 0xff9a40], 90, 260, 1400, 380);
    f.destruir();
    sonido.explosion();
    // Sin el jefe, los demás se deshacen solos.
    for (const x of this.figuras.values()) if (x.unidad.bando === "enemigos" && !x.muerta) { this.particulas(x.centro.x, x.centro.y, 5, 0x8a7a90, 24, 90, 900, 300); x.destruir(); }
    await this.espera(900);
  }

  // ---------- momentos grandes ----------
  aviso(t: string, color: number, sobre?: Figura): void {
    const p = sobre ? { x: sobre.cima.x, y: sobre.cima.y - 8 } : { x: this.ancho / 2, y: this.vista.y + 74 };
    const a = sobre ? texto(this.s, p.x, p.y, t, color, "gotica").setOrigin(0.5).setDepth(710) : this.titular(p.y, t, color, 3).setDepth(710);
    (sobre ? this.mundo : this.encima).add(a);
    const k = a.scale; a.setScale(k * 1.5);
    this.s.tweens.add({ targets: a, scale: k, duration: 140 / this.velocidad, ease: "Quad.Out" });
    this.s.tweens.add({ targets: a, alpha: 0, delay: 700 / this.velocidad, duration: 250 / this.velocidad, onComplete: () => a.destroy() });
  }

  private async anunciar(g: GolpeAnunciado): Promise<void> {
    const f = this.f(g.de);
    f.preparada = true; f.quieto();
    this.anuncio = g;
    sonido.aviso(); this.agita(0.003, 300);
    this.aviso(g.nombre, 0xff6a5a);
    await this.espera(900);
  }

  private async golpeAnunciado(g: GolpeAnunciado): Promise<void> {
    const f = this.f(g.de);
    this.aviso(g.nombre, 0xffb35a);
    if (g.nombre === "Aliento negro" || g.nombre === "Vuelo rasante") {
      const vuela = g.nombre === "Vuelo rasante", cx = g.casillas.reduce((t, p) => t + this.centroDe(p).x, 0) / g.casillas.length, cy = g.casillas.reduce((t, p) => t + this.centroDe(p).y, 0) / g.casillas.length, x0 = f.sprite.x, y0 = f.sprite.y;
      f.pose("prepara"); sonido.rugido(); this.velo(0x2a0a04, 1700);
      for (let i = 0; i < 8; i++) { this.destello(f.sprite.x - 60 * -f.lado, f.sprite.y - 130, 0xff8a30, 0.4 + i * 0.14, 200); await this.espera(60); }
      if (vuela) { await this.mueve(f.sprite, { y: -40 }, 380, "Quad.easeIn"); f.sprite.x = MUNDO + 160; f.sprite.y = cy + 40; f.pose("aplasta"); sonido.rugido(); void this.mueve(f.sprite, { x: -200 }, 900); }
      else f.pose("aplasta");
      const boca = { x: x0 + f.lado * 88, y: y0 - 128 };
      this.agita(0.014, 1000); sonido.fuego(); sonido.explosion();
      const orden = [...g.casillas].sort((a, b) => (f.lado < 0 || vuela ? b.x - a.x : a.x - b.x));
      await Promise.all(orden.map(async (p, i) => {
        const q = this.centroDe(p); await this.espera(i * (vuela ? 700 : 480) / orden.length + (vuela ? 120 : 0));
        if (!vuela && i % 2 === 0) { const b = this.s.add.sprite(boca.x, boca.y, "p_fuego").setDepth(521).setScale(1.5).setRotation(Math.atan2(q.y - boca.y, q.x - boca.x)).play("p_fuego"); this.mundo.add(b); await this.mueve(b, { x: q.x, y: q.y }, 210); b.destroy(); }
        this.efecto("explosion", q.x, q.y - 10, { escala: 0.75, tinte: i % 3 ? undefined : 0xc08aff }); if (i % 5 === 0) { this.destello(q.x, q.y, 0xff6a20, 1, 500); sonido.fuego(); }
      }));
      this.destello(cx, cy, 0xff7a28, 2.4, 700);
      if (vuela) { await this.espera(260); f.sprite.setPosition(x0, -60); await this.mueve(f.sprite, { y: y0 }, 420, "Quad.easeOut"); this.agita(0.012, 260); sonido.explosion(); this.efecto("onda", x0, y0, { escala: 1.4 }); }
    } else if (g.tipo === "cortante") { // tajos de luz que cruzan la zona marcada
      const mil = g.nombre === "Mil cortes", X = g.casillas.map((p) => this.centroDe(p).x), Y = g.casillas.map((p) => this.centroDe(p).y), a = Math.min(...X) - 16, b = Math.max(...X) + 16, c = Math.min(...Y) - 12, d = Math.max(...Y) + 12;
      f.pose("prepara"); this.velo(0x14040a, mil ? 1500 : 900); sonido.aviso(); await this.espera(420); f.pose("aplasta");
      const h = this.s.add.graphics().setDepth(515).setBlendMode(Phaser.BlendModes.ADD); this.mundo.add(h);
      for (let i = 0; i < (mil ? 12 : 4); i++) {
        const y1 = Phaser.Math.Between(c, d), y2 = Phaser.Math.Between(c, d); h.clear();
        for (const [w, k, al] of [[14, 0xc02a30, 0.5], [6, 0xff9a80, 0.8], [2, 0xffffff, 1]]) h.lineStyle(w, k, al).lineBetween(i % 2 ? a : b, y1, i % 2 ? b : a, y2);
        const p = g.casillas[i * 7 % g.casillas.length], q = this.centroDe(p); this.efecto("tajo", q.x, q.y - 12, { escala: 1.3, flip: i % 2 === 0, tinte: 0xffc0b0 });
        sonido.tajo(); this.agita(0.009, 80); await this.espera(mil ? 70 : 110);
      }
      h.destroy(); this.s.cameras.main.flash(180, 255, 230, 220); sonido.critico();
    } else if (g.tipo === "ácido") {
      f.pose("prepara"); sonido.rugido(); this.particulas(f.sprite.x, f.cima.y + 20, 0, [0x46c09a, 0xa8f060], 40, 260, 900, -120);
      await Promise.all(g.casillas.map(async (p, i) => {
        if (i % 2) return;
        const q = this.centroDe(p); await this.espera(i * 25);
        const b = this.s.add.sprite(q.x + 20, q.y - 230, "p_fuego").setTint(0xa8f060).setDepth(520).setScale(1.3).setRotation(Math.PI / 2 + 0.08).play("p_fuego"); this.mundo.add(b);
        await this.mueve(b, { x: q.x, y: q.y }, 280, "Quad.In"); b.destroy(); this.efecto("onda", q.x, q.y, { escala: 0.35, tinte: 0xa8f060 }); this.particulas(q.x, q.y, 0, [0xa8f060, 0xd8ffa0], 10, 110, 500, 260); if (i % 6 === 0) sonido.golpe();
      }));
    } else if (g.nombre === "Rayo abisal") {
      const y = g.casillas.reduce((t, p) => t + this.centroDe(p).y, 0) / g.casillas.length;
      f.pose("prepara"); sonido.rugido(); this.velo(0x04101c, 1300);
      for (let i = 0; i < 10; i++) { this.destello(f.sprite.x, f.centro.y, 0x5ae6ff, 0.5 + i * 0.12, 200); await this.espera(55); }
      f.pose("aplasta"); sonido.explosion(); sonido.rayo(); this.agita(0.02, 800); this.s.cameras.main.flash(200, 150, 240, 255);
      const h = this.s.add.graphics().setDepth(515).setBlendMode(Phaser.BlendModes.ADD); this.mundo.add(h);
      for (const [a, c, k] of [[64, 0x2a90d0, 0.5], [40, 0x6ae0ff, 0.7], [16, 0xffffff, 1]]) h.fillStyle(c, k).fillRect(0, y - a / 2, MUNDO, a);
      this.s.tweens.add({ targets: h, alpha: { from: 1, to: 0.6 }, duration: 60, yoyo: true, repeat: 4 });
      for (let i = 0; i < 12; i++) this.particulas(i * 56, y, 0, [0x6ae0ff, 0xffffff], 6, 160, 600, -30);
      await this.espera(520); await this.mueve(h, { alpha: 0 }, 220); h.destroy();
    } else if (g.tipo === "frío") { // marea negra: una ola cruza la sala entera
      f.pose("prepara"); sonido.rugido(); this.velo(0x04101c, 1500); await this.espera(420); f.pose("aplasta");
      const ola = this.s.add.graphics().setDepth(516); this.mundo.add(ola);
      ola.fillStyle(0x0c3a52, 0.88); for (let y = 0; y < 200; y += 6) ola.fillRect(Math.sin(y / 17) * 16, ORIGEN_Y + y, 250 + Math.sin(y / 23) * 30, 6);
      ola.fillStyle(0xbfeaf0, 0.9); for (let y = 0; y < 200; y += 6) ola.fillRect(Math.sin(y / 17) * 16 - 7, ORIGEN_Y + y, 9, 6);
      ola.x = MUNDO + 20; sonido.explosion(); this.agita(0.014, 1000); void this.enfocar(320, 1, 164, 600);
      await this.mueve(ola, { x: -330 }, 820, "Sine.easeInOut"); ola.destroy();
    } else if (g.tipo === "contundente") {
      f.pose("prepara"); await this.espera(260);
      if (g.nombre === "Salto real") { // se lanza al aire y cae de golpe
        const cx = g.casillas.reduce((t, p) => t + this.centroDe(p).x, 0) / g.casillas.length, x0 = f.sprite.x, y0 = f.sprite.y;
        sonido.impetu(); await this.mueve(f.sprite, { y: -60, x: cx }, 380, "Quad.easeOut"); await this.espera(160); await this.mueve(f.sprite, { y: this.centroDe(g.casillas[g.casillas.length - 1]).y }, 170, "Quad.easeIn");
        this.particulas(cx, f.sprite.y, 0, [0x46c09a, 0xc8ffe8], 60, 260, 900, 420); void this.espera(420).then(() => this.mueve(f.sprite, { x: x0, y: y0 }, 320, "Sine.easeInOut"));
      }
      f.pose("aplasta"); sonido.explosion(); this.agita(0.016, 420);
      this.efecto("onda", f.sprite.x, f.sprite.y, { escala: 1.6 });
      for (const [i, p] of g.casillas.entries()) {
        const q = this.centroDe(p);
        this.s.time.delayedCall((i % 6) * 40 / this.velocidad, () => { if (i % 2 === 0) this.efecto("onda", q.x, q.y, { escala: 0.35 }); this.particulas(q.x, q.y, 5, [0x8a7a90, 0xc4aab0], 5, 130, 600, 380); });
      }
    } else {
      f.pose("prepara"); sonido.rugido();
      await Promise.all(g.casillas.map(async (p, i) => {
        if (i % 2) return;
        const q = this.centroDe(p);
        await this.espera(i * 25);
        const b = this.s.add.sprite(q.x + 70, q.y - 230, "p_fuego").setDepth(520).setScale(1.3).setRotation(Math.atan2(230, -70)).play("p_fuego");
        this.mundo.add(b);
        await this.mueve(b, { x: q.x, y: q.y }, 280, "Quad.In");
        b.destroy(); this.efecto("explosion", q.x, q.y - 8, { escala: 0.6 }); this.destello(q.x, q.y, 0xff7a28, 0.6); this.agita(0.004, 100);
        if (i % 6 === 0) sonido.explosion();
      }));
    }
    await this.espera(350);
    f.quieto();
  }

  private async fase(id: string, lava: Casilla[]): Promise<void> {
    const f = this.f(id);
    f.limpiar(); f.pose("prepara");
    sonido.rugido(); this.agita(0.01, 900);
    await this.espera(300);
    this.s.cameras.main.flash(350, 255, 150, 60);
    f.fase2();
    f.pose("prepara");
    this.aviso(lava.length ? "El suelo se abre" : ({ leviatan: "El fondo despierta", shogun: "La luna sangra", reyLimo: "¡Tiene hambre!" } as Record<string, string>)[f.unidad.clase] ?? "¡Se enfurece!", 0xff8a3a);
    for (const l of lava) { this.ponerLava(l); await this.espera(60); }
    await this.espera(700);
    f.quieto();
  }
  private lavas = new Set<string>();
  private ponerLava(l: Casilla): void {
    if (this.lavas.has(clave(l))) return;
    this.lavas.add(clave(l));
    const p = this.centroDe(l);
    const sp = this.s.add.sprite(p.x, p.y, "lava").setDepth(0.5).play({ key: "lava", startFrame: Phaser.Math.Between(0, 3) });
    const luz = this.s.add.image(p.x, p.y, "luz").setTint(0xa03c14).setBlendMode(Phaser.BlendModes.ADD).setScale(0.45, 0.35).setDepth(0.6);
    this.mundo.add([sp, luz]);
    this.efecto("explosion", p.x, p.y - 6, { escala: 0.5 });
  }

  private async objeto(id: string, casillas: Casilla[]): Promise<void> {
    const sp = this.objetos.get(id)!;
    const o = this.c.objetos.find((x) => x.id === id)!;
    if (o.tipo === "brasero") {
      sp.anims.stop(); sp.setFrame(4);
      this.luces.get(id)?.destroy(); this.luces.delete(id);
      sonido.explosion(); this.agita(0.006, 250);
      for (const p of casillas) { const q = this.centroDe(p); this.efecto("explosion", q.x, q.y - 8, { escala: 0.6 }); this.destello(q.x, q.y, 0xff7a28, 0.7, 500); }
      await this.espera(400);
      return;
    }
    const fin = this.centroDe(casillas[casillas.length - 1] ?? o), dir = Math.sign(fin.x - sp.x) || 1;
    const cae = this.s.add.image(sp.x, sp.y, "columna", 0).setOrigin(0.5, 124 / 132).setDepth(sp.depth + 40);
    this.mundo.add(cae);
    sp.setFrame(1);
    sonido.aviso();
    const vertical = Math.abs(fin.x - sp.x) < 20;
    await this.mueve(cae, vertical ? { scaleY: 0.25, y: fin.y } : { angle: 88 * dir }, 420, "Quad.In");
    sonido.explosion(); this.agita(0.014, 380);
    for (const p of casillas) { const q = this.centroDe(p); this.particulas(q.x, q.y, 5, [0x8f8aa6, 0xa19cb6], 10, 150, 700, 380); this.particulas(q.x, q.y, 2, 0x8a8098, 4, 40, 700, -10); }
    void this.mueve(cae, { alpha: 0 }, 400).then(() => cae.destroy());
    await this.espera(300);
  }

  /** Golpe conjunto: franjas con los dos héroes en grande y después el impacto. */
  private async conjunto(e: Extract<Evento, { t: "conjunto" }>): Promise<void> {
    const a = this.f(e.a), b = this.f(e.b), o = this.f(e.objetivo);
    sonido.conjunto();
    const s = this.s, capa = this.encima;
    const velo = s.add.rectangle(0, 0, this.ancho, this.alto, 0x05030a, 0).setOrigin(0).setDepth(720);
    const COLOR: Record<string, number> = { guerrera: 0x8a2433, picaro: 0x2f5a44, mago: 0x2f4590, clerigo: 0x8a6a2c };
    const W = this.ancho, medio = this.panel ? this.vista.y + this.vista.h / 2 : this.alto / 2, sep = this.panel ? 78 : 65;
    const franja = (y: number, c: number) => s.add.polygon(W / 2, y, [0, 26, W, 0, W, 84, 0, 110], c, 0.95).setDepth(721);
    const f1 = franja(medio - sep - 10, COLOR[a.unidad.clase]), f2 = franja(medio + sep - 10, COLOR[b.unidad.clase]);
    const pose = (u: Figura) => (u.unidad.clase === "mago" || u.unidad.clase === "clerigo" ? 13 : u.unidad.clase === "guerrera" ? 0 : 8);
    // Recortamos la mitad de arriba del cuerpo y la ampliamos: es el primer plano.
    const g1 = s.add.image(-200, medio - sep - 5, a.unidad.hoja ?? a.unidad.clase, pose(a)).setScale(3).setDepth(722).setCrop(0, 0, 150, 58).setOrigin(0.45, 0.32);
    const g2 = s.add.image(W + 200, medio + sep - 5, b.unidad.hoja ?? b.unidad.clase, pose(b)).setScale(3).setDepth(722).setCrop(0, 0, 150, 58).setOrigin(0.55, 0.32).setFlipX(true);
    const t = this.titular(medio - 8, e.nombre, 0xffe9a8, 3).setAlpha(0).setDepth(724), k = t.scale;
    t.setScale(k * 1.6);
    capa.add([velo, f1, f2, g1, g2, t]);
    f1.x -= this.ancho; f2.x += this.ancho;
    void this.mueve(velo, { fillAlpha: 0.75 }, 150);
    void this.mueve(f1, { x: this.ancho / 2 }, 220, "Quad.Out"); void this.mueve(f2, { x: this.ancho / 2 }, 220, "Quad.Out");
    void this.mueve(g1, { x: W * 0.3 }, 300, "Quad.Out"); await this.mueve(g2, { x: W * 0.7 }, 300, "Quad.Out");
    void this.mueve(g1, { x: W * 0.3 + 25 }, 900); void this.mueve(g2, { x: W * 0.7 - 25 }, 900);
    void this.mueve(t, { alpha: 1, scale: k }, 180, "Back.Out");
    this.agita(0.006, 200);
    await this.espera(950);
    await this.mueve([velo, f1, f2, g1, g2, t], { alpha: 0 }, 160);
    [velo, f1, f2, g1, g2, t].forEach((x) => x.destroy());
    await this.enfocar(o.sprite.x, 1.25, o.centro.y);
    // El golpe en sí se ve tras la tirada, junto al daño.
    a.mirar(o.sprite.x - a.sprite.x); b.mirar(o.sprite.x - b.sprite.x);
    const xa = a.sprite.x, ya = a.sprite.y, xb = b.sprite.x, yb = b.sprite.y;
    a.pose("alzar"); b.pose("alzar");
    const hacia = (f: Figura, d: number) => this.mueve(f.sprite, { x: o.sprite.x - Math.sign(o.sprite.x - f.sprite.x) * (o.unidad.tam > 1 ? 70 : 34), y: o.sprite.y + d }, 200, "Quad.In");
    await Promise.all([hacia(a, 2), hacia(b, 10)]);
    a.pose("golpe"); b.pose("golpe");
    sonido.tajo();
    this.efecto("tajo", o.centro.x - 20, o.centro.y, { escala: 1.8 }); this.efecto("tajo", o.centro.x + 20, o.centro.y, { escala: 1.8, flip: true });
    s.cameras.main.flash(180, 255, 250, 230);
    await this.espera(200);
    void this.mueve(a.sprite, { x: xa, y: ya }, 260, "Quad.Out"); await this.mueve(b.sprite, { x: xb, y: yb }, 260, "Quad.Out");
    a.quieto(); b.quieto(); a.colocar(); b.colocar();
    await this.enfocar(o.sprite.x);
  }

  /** Bandas negras y nombre del jefe al empezar. */
  async entradaDelJefe(id: string): Promise<void> {
    const f = this.f(id), s = this.s, capa = this.encima;
    const b1 = s.add.rectangle(0, -40, this.ancho, 40, 0).setOrigin(0).setDepth(730), b2 = s.add.rectangle(0, this.alto, this.ancho, 60, 0).setOrigin(0).setDepth(730);
    const t = this.titular(this.vista.y + this.vista.h - 26, f.unidad.nombre, 0xffd76a, 3).setAlpha(0).setDepth(731);
    capa.add([b1, b2, t]);
    void this.mueve(b1, { y: 0 }, 300); await this.mueve(b2, { y: this.alto - 60 }, 300);
    f.pose("prepara"); sonido.rugido(); this.agita(0.009, 900);
    void this.enfocar(f.sprite.x, 1.5, f.sprite.y - 90, 500);
    await this.mueve(t, { alpha: 1 }, 400);
    await this.espera(1000);
    void this.enfocar(f.sprite.x);
    f.quieto();
    void this.mueve(t, { alpha: 0 }, 250);
    void this.mueve(b1, { y: -40 }, 350); await this.mueve(b2, { y: this.alto }, 350);
    [b1, b2, t].forEach((x) => x.destroy());
  }
}
