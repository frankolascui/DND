// ============================================================
// ESCENARIO: lo que se ve del lugar donde estás
// Compara el mundo con lo que hay dibujado y añade, cambia o quita
// lo que haga falta. No conoce las reglas: solo pinta y dice qué
// se ha tocado.
// ============================================================
import Phaser from "phaser";
import { MEDIDAS } from "../../combate/vista/Figura";
import { luzDe, medidaCosa } from "../../dibujo/cosas";
import { AMBIENTE, esInterior, FH, FW, SUELO } from "../../dibujo/escenarios";
import { CH, CW, ESCALA, PX, PY } from "../../dibujo/persona";
import { lugar, vivas, type Ref } from "../mundo";
import type { Cosa, Mundo, Persona } from "../tipos";
import { completa, ponCosa, ponFondo, ponPersona } from "./texturas";

interface Actor { sp: Phaser.GameObjects.Sprite; sombra: Phaser.GameObjects.Ellipse; hoja: string; pieX: number; ancho: number; cabeza: number; a?: Phaser.Tweens.Tween }
interface Bulto { im: Phaser.GameObjects.Image; luz?: Phaser.GameObjects.Image; fuego?: Phaser.GameObjects.Particles.ParticleEmitter }

export class Escenario {
  private cosas = new Map<string, Bulto>(); private gente = new Map<string, Actor>();
  private fondo?: Phaser.GameObjects.Image; private tiempo: Phaser.GameObjects.GameObject[] = [];
  private aro: Phaser.GameObjects.Ellipse; private donde = ""; private clima = ""; private sitioY = new Map<string, number>();
  sigue = true; private foco?: { r: Ref; hasta: number }; private paseo = 0; private m!: Mundo;
  constructor(private s: Phaser.Scene) { this.aro = s.add.ellipse(0, 0, 46, 16).setStrokeStyle(2, 0xffd76a, 1).setVisible(false).setDepth(2); s.tweens.add({ targets: this.aro, scaleX: 1.18, scaleY: 1.18, alpha: 0.55, duration: 520, yoyo: true, repeat: -1 }); }

  private get tinte(): number { const f = lugar(this.m).fondo; return Phaser.Display.Color.HexStringToColor(esInterior(f.sitio) ? "#f4ecf4" : AMBIENTE[f.hora]).color; }
  sincroniza(m: Mundo): void {
    this.m = m; const l = lugar(m), nuevo = this.donde !== l.id;
    if (nuevo) { for (const id of [...this.cosas.keys()]) this.quitaCosa(id); for (const id of [...this.gente.keys()]) this.quitaActor(id); this.donde = l.id; this.clima = ""; this.sigue = true; }
    const k = ponFondo(this.s, l.fondo, l.semilla); if (this.fondo) this.fondo.setTexture(k); else this.fondo = this.s.add.image(0, 0, k).setOrigin(0).setDepth(0);
    if (this.clima !== l.fondo.clima) { this.clima = l.fondo.clima; this.ponTiempo(); }
    for (const id of this.cosas.keys()) if (!l.cosas.some((c) => c.id === id)) this.quitaCosa(id);
    for (const c of l.cosas) this.ponCosa(c, nuevo);
    const aqui = l.gente.filter((p) => !p.fuera), ids = new Set(["yo", ...m.grupo.map((g) => g.id), ...aqui.map((p) => p.id)]);
    for (const id of this.gente.keys()) if (!ids.has(id)) this.quitaActor(id);
    this.ponActor("yo", ponPersona(this.s, "campana-yo", m.ficha.aspecto), 74, 238, ESCALA[m.ficha.aspecto.raza]);
    m.grupo.forEach((g, i) => this.ponActor(g.id, ponPersona(this.s, `campana-${g.id}`, g.aspecto), 40 - i * 8, 212 + i * 46, ESCALA[g.aspecto.raza]));
    for (const p of aqui) this.ponPersona(p);
    void completa(this.s, "campana-yo", m.ficha.aspecto).then(async () => { for (const g of m.grupo) await completa(this.s, `campana-${g.id}`, g.aspecto); });
    if (nuevo) { this.lleva2(FW); this.paseo = this.s.time.now + 2200; } // al llegar, la vista recorre el sitio hasta ti
  }
  private quitaCosa(id: string): void { const b = this.cosas.get(id); b?.im.destroy(); b?.luz?.destroy(); b?.fuego?.destroy(); this.cosas.delete(id); }
  private quitaActor(id: string): void { const a = this.gente.get(id); a?.a?.stop(); a?.sp.destroy(); a?.sombra.destroy(); this.gente.delete(id); }
  private ponCosa(c: Cosa, nuevo: boolean): void {
    const [w, h] = medidaCosa(c.tipo), k = ponCosa(this.s, c), suelo = c.tipo === "alfombra" || c.tipo === "charco"; let b = this.cosas.get(c.id);
    if (!b) { b = { im: this.s.add.image(c.x, c.y, k).setOrigin(0.5, (h - 5) / h) }; this.cosas.set(c.id, b); if (!nuevo) { b.im.setAlpha(0).setScale(0.7); this.s.tweens.add({ targets: b.im, alpha: 1, scale: 1, duration: 320, ease: "Back.Out" }); } }
    else if (b.im.texture.key !== k) { b.im.setTexture(k); this.s.tweens.add({ targets: b.im, scaleX: { from: 1.12, to: 1 }, scaleY: { from: 0.9, to: 1 }, duration: 220 }); }
    if (Math.abs(b.im.x - c.x) > 1) this.s.tweens.add({ targets: b.im, x: c.x, duration: 420, ease: "Quad.Out" });
    b.im.setDepth(suelo ? 1 + c.y / 1000 : c.y).setTint(this.tinte);
    const L = c.est.ardiendo ? { y: h * 0.4, r: 96, c: [255, 140, 60] } : luzDe(c.tipo, c.mat, c.est);
    if (L) { const y = c.y - L.y; b.luz ??= this.brillo(c.x, y); b.luz.setPosition(c.x, y).setTint(Phaser.Display.Color.GetColor(L.c[0], L.c[1], L.c[2])).setData("k", L.r / 60); } else { b.luz?.destroy(); b.luz = undefined; }
    if (c.est.ardiendo && !b.fuego) b.fuego = this.s.add.particles(c.x, c.y, "particulas", { frame: [0, 1], tint: [0xffe28c, 0xffa034, 0xff5a1e, 0x8a2a10], x: { min: -w * 0.35, max: w * 0.35 }, y: { min: -h * 0.6, max: 0 }, speedY: { min: -70, max: -28 }, speedX: { min: -8, max: 8 }, scale: { start: 1.6, end: 0.3 }, alpha: { start: 1, end: 0 }, lifespan: 620, frequency: 16, quantity: 2, blendMode: "ADD" }).setDepth(c.y + 0.5);
    else if (!c.est.ardiendo && b.fuego) { b.fuego.destroy(); b.fuego = undefined; }
  }
  private brillo(x: number, y: number): Phaser.GameObjects.Image { return this.s.add.image(x, y, "luz").setBlendMode(Phaser.BlendModes.ADD).setDepth(420); }
  private ponPersona(p: Persona): void {
    if ("p" in p.cuerpo) { const a = p.cuerpo.p, hoja = ponPersona(this.s, `campana-${p.id}`, a), n = this.ponActor(p.id, hoja, p.x, p.y, ESCALA[a.raza]); if (p.muerto) void completa(this.s, hoja, a).then(() => { if (n.sp.active) n.sp.anims.stop(), n.sp.setFrame(12); }); else void completa(this.s, hoja, a); }
    else { const M = MEDIDAS[p.cuerpo.b], n = this.ponActor(p.id, p.cuerpo.b, p.x, p.y, 1, M); if (p.muerto) n.sp.setVisible(false), n.sombra.setVisible(false); }
  }
  private ponActor(id: string, hoja: string, x: number, y: number, k = 1, M?: { pieX: number; pieY: number; ancho: number; alto: number; cabeza: number }): Actor {
    let a = this.gente.get(id);
    if (!a) {
      const sp = this.s.add.sprite(x, y, hoja, 0), pieX = M?.pieX ?? PX, ancho = M?.ancho ?? CW;
      sp.setOrigin(pieX / ancho, (M?.pieY ?? PY) / (M?.alto ?? CH)); a = { sp, hoja, pieX, ancho, cabeza: M?.cabeza ?? 84 * k, sombra: this.s.add.ellipse(x, y, 34 * k, 11 * k, 0x08060c, 0.5).setDepth(1) }; this.gente.set(id, a);
      if (id !== "yo" && !this.m.grupo.some((g) => g.id === id)) this.mira(a, -1); sp.play({ key: `${hoja}-quieto`, startFrame: Math.floor(Math.random() * 4) });
    } else if (a.hoja !== hoja) { a.hoja = hoja; a.sp.setTexture(hoja, 0).play(`${hoja}-quieto`); }
    else if (!a.sp.anims.isPlaying) a.sp.play(`${hoja}-quieto`);
    a.sp.setDepth(a.sp.y).setTint(this.tinte); return a;
  }
  private mira(a: Actor, dir: number): void { a.sp.setFlipX(dir < 0).setOrigin((dir < 0 ? a.ancho - a.pieX : a.pieX) / a.ancho, a.sp.originY); }

  // ---------- moverse ----------
  /** El héroe anda hasta un punto y el grupo le sigue. */
  anda(x: number, y: number): Promise<void> {
    this.sigue = true; const X = Phaser.Math.Clamp(x, 24, FW - 24), Y = Phaser.Math.Clamp(y, SUELO + 30, FH - 8);
    this.m.grupo.forEach((g, i) => { const a = this.gente.get(g.id), yo = this.gente.get("yo")!; if (a) void this.lleva(a, Phaser.Math.Clamp(X - (X >= yo.sp.x ? 1 : -1) * (44 + i * 26), 20, FW - 20), Phaser.Math.Clamp(Y + [-22, 22, 0][i % 3], SUELO + 30, FH - 8), 180 + i * 90); });
    return this.lleva(this.gente.get("yo")!, X, Y);
  }
  private lleva(a: Actor, x: number, y: number, retraso = 0): Promise<void> {
    a.a?.stop(); const d = Math.hypot(x - a.sp.x, y - a.sp.y); if (d < 4) return Promise.resolve();
    return new Promise((si) => {
      a.a = this.s.tweens.add({ targets: a.sp, x, y, delay: retraso, duration: Math.min(1500, d * 5.4), onStart: () => { this.mira(a, x >= a.sp.x ? 1 : -1); a.sp.play(`${a.hoja}-andar`, true); }, onUpdate: () => { a.sp.setDepth(a.sp.y); a.sombra.setPosition(a.sp.x, a.sp.y); }, onComplete: () => { a.sp.play(`${a.hoja}-quieto`, true); si(); }, onStop: () => si() });
    });
  }
  /** Se acerca a algo hasta tenerlo a mano, y lo mira. */
  async acerca(r: Ref): Promise<void> {
    const p = this.punto(r), yo = this.gente.get("yo")!; if (!p) return; const lado = yo.sp.x <= p.x ? -1 : 1, x = p.x + lado * (p.ancho / 2 + 22);
    await this.anda(x < 24 || x > FW - 24 ? p.x - lado * (p.ancho / 2 + 22) : x, p.y + 4); this.mira(yo, p.x >= yo.sp.x ? 1 : -1); if ("persona" in r) { const a = this.gente.get(r.persona); if (a) this.mira(a, yo.sp.x >= a.sp.x ? 1 : -1); }
  }
  gesto(cuadro: number): void { const a = this.gente.get("yo")!; a.sp.anims.stop(); a.sp.setFrame(cuadro); this.s.time.delayedCall(330, () => { if (a.sp.active) a.sp.play(`${a.hoja}-quieto`, true); }); }

  // ---------- tocar y mirar ----------
  punto(r: Ref): { x: number; y: number; ancho: number; alto: number } | undefined {
    if ("cosa" in r) { const c = lugar(this.m).cosas.find((q) => q.id === r.cosa); if (!c) return undefined; const [w, h] = medidaCosa(c.tipo); return { x: c.x, y: c.y, ancho: w * 0.8, alto: c.est.roto ? 22 : h - 8 }; }
    if ("persona" in r) { const a = this.gente.get(r.persona); return a && { x: a.sp.x, y: a.sp.y, ancho: 40, alto: a.cabeza }; }
    return undefined;
  }
  /** Qué hay en ese punto. Con margen, porque los dedos no son finos. */
  que(x: number, y: number): Ref | undefined {
    let mejor: Ref | undefined, nota = -1e9; const l = lugar(this.m);
    const mira = (r: Ref, extra: number) => { const p = this.punto(r); if (!p) return; const mx = Math.max(0, 22 - p.ancho / 2), my = Math.max(3, 40 - p.alto) / 2, dx = Math.abs(x - p.x) - p.ancho / 2, dentro = dx <= mx && y <= p.y + 4 + my && y >= p.y - p.alto - my; if (!dentro) return; const n = p.y + extra - Math.max(0, dx) * 2 - p.ancho * 0.25; if (n > nota) { nota = n; mejor = r; } };
    for (const c of l.cosas) mira({ cosa: c.id }, c.tipo === "alfombra" || c.tipo === "charco" ? -140 : 0); for (const p of l.gente) if (!p.fuera) mira({ persona: p.id }, 30); return mejor;
  }
  marca(r?: Ref): void { const p = r && this.punto(r); this.aro.setVisible(!!p); if (p) this.aro.setPosition(p.x, p.y).setSize(Math.max(34, p.ancho + 12), Math.max(12, p.ancho * 0.3)); }
  update(): void {
    for (const b of this.cosas.values()) if (b.luz) { const k = b.luz.getData("k") as number, t = this.s.time.now / 1000 + b.luz.x; b.luz.setScale(k * (1 + Math.sin(t * 7) * 0.04 + Math.sin(t * 13) * 0.03)).setAlpha(0.5 + Math.sin(t * 9) * 0.06); }
    if (this.sigue) this.centra();
  }
  private centra(): void { const c = this.s.cameras.main, yo = this.gente.get("yo"); if (!yo) return; const w = c.width / c.zoom, f = this.foco && this.s.time.now < this.foco.hasta ? this.punto(this.foco.r) : undefined, x = Phaser.Math.Clamp((f ? (Math.abs(f.x - yo.sp.x) < w * 0.7 ? (f.x + yo.sp.x) / 2 : f.x) : yo.sp.x + w * 0.12) - w / 2, 0, Math.max(0, FW - w)), x0 = c.scrollX + (c.width - w) / 2; this.lleva2(x0 + (x - x0) * (this.s.time.now < this.paseo ? 0.03 : 0.07)); }
  /** Mira un rato hacia algo, para que se vea quién habla. */
  enfoca(r: Ref, ms = 3500): void { this.foco = { r, hasta: this.s.time.now + ms }; this.sigue = true; }
  /** Coloca el borde izquierdo de la cámara en el punto x del mundo. */
  lleva2(x: number): void { const c = this.s.cameras.main, w = c.width / c.zoom, h = c.height / c.zoom; c.setScroll(Phaser.Math.Clamp(x, 0, Math.max(0, FW - w)) - (c.width - w) / 2, FH - h - (c.height - h) / 2); }
  get izquierda(): number { const c = this.s.cameras.main; return c.scrollX + (c.width - c.width / c.zoom) / 2; }
  get arriba(): number { const c = this.s.cameras.main; return c.scrollY + (c.height - c.height / c.zoom) / 2; }

  // ---------- el tiempo ----------
  private ponTiempo(): void {
    this.tiempo.forEach((t) => t.destroy()); this.tiempo = []; const k = this.clima, x = { min: 0, max: FW }, mas = (c: Phaser.Types.GameObjects.Particles.ParticleEmitterConfig, tex = "particulas") => { const p = this.s.add.particles(0, 0, tex, c).setDepth(450); this.tiempo.push(p); };
    if (k === "lluvia") { if (!this.s.textures.exists("gota")) { const g = this.s.make.graphics({}, false); g.fillStyle(0xffffff, 0.35).fillRect(0, 0, 1, 6).fillStyle(0xffffff, 0.9).fillRect(0, 6, 1, 7); g.generateTexture("gota", 1, 13); g.destroy(); } mas({ x: { min: 0, max: FW + 90 }, y: -14, speedY: { min: 520, max: 680 }, speedX: -120, rotate: 11, lifespan: 620, alpha: { min: 0.2, max: 0.5 }, tint: 0xa8c8e0, frequency: 10, quantity: 2 }, "gota"); }
    if (k === "nieve") mas({ frame: 0, tint: 0xffffff, x, y: -6, speedY: { min: 18, max: 44 }, speedX: { min: -16, max: 6 }, lifespan: 9000, alpha: { start: 0.9, end: 0.2 }, scale: { min: 0.5, max: 1.1 }, frequency: 55 });
    if (k === "ceniza") mas({ frame: [0, 1], tint: [0x9a9098, 0xff8a3a, 0x6a6068], x, y: { min: -6, max: 220 }, speedY: { min: 8, max: 26 }, speedX: { min: -20, max: 4 }, lifespan: 6000, alpha: { start: 0.8, end: 0 }, frequency: 70 });
    if (k === "luciernagas") mas({ frame: 0, tint: [0xd8f07a, 0x9af0c8], x, y: { min: 100, max: 290 }, speed: { min: 3, max: 14 }, lifespan: 3600, alpha: { start: 0, end: 0.95, ease: (t: number) => Math.sin(t * Math.PI) }, frequency: 120, blendMode: "ADD" });
    if (k === "petalos") mas({ frame: [5, 6], tint: [0xf08aa0, 0xd85a78, 0xf8b8c4], x: { min: 40, max: FW + 120 }, y: { min: -10, max: 100 }, speedY: { min: 16, max: 34 }, speedX: { min: -46, max: -20 }, rotate: { start: 0, end: 540 }, lifespan: 8000, frequency: 160 });
    if (k === "nada" || k === "niebla") mas({ frame: 0, tint: 0xfff0d0, x, y: { min: 60, max: 280 }, speed: { min: 2, max: 9 }, lifespan: 5000, alpha: { start: 0, end: 0.3, ease: (t: number) => Math.sin(t * Math.PI) }, scale: 0.5, frequency: 240 });
  }
  get textura(): string { return this.fondo!.texture.key; }
  /** Todo lo que se puede tocar, para poner los nombres encima. */
  nombres(): { r: Ref; n: string; x: number; y: number; gente: boolean }[] {
    const l = lugar(this.m), f = (r: Ref, n: string, gente: boolean) => { const p = this.punto(r)!; return { r, n, x: p.x, y: p.y - p.alto - 3, gente }; };
    return [...l.cosas.map((c) => f({ cosa: c.id }, c.nombre, false)), ...vivas(l).map((p) => f({ persona: p.id }, p.nombre, true))];
  }
}
