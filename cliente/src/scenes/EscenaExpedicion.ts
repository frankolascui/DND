// ============================================================
// ESCENA DE EXPEDICIÓN
// El Faro (lo que dura para siempre), el mapa de caminos y todo lo
// que pasa entre combates. Las reglas viven en src/expedicion/; aquí
// solo se pinta el estado y se llama a sus funciones.
// ============================================================
import Phaser from "phaser";
import type { Dificultad } from "../combate/encuentros";
import { HABILIDADES } from "../combate/habilidades";
import { guardar, leer } from "../combate/vista/ajustes";
import { cargarArte, RETRATO } from "../combate/vista/arte";
import { planoDe } from "../combate/vista/Hud";
import { activarSonido, musica, paralaMusica, sonido } from "../combate/vista/sonido";
import { EQUIPO, objeto, type Ranura } from "../expedicion/equipo";
import { guardarFaro, guardarPartida, leerFaro, leerPartida } from "../expedicion/guardado";
import { abre, ATRIBUTOS, frascosMax, mod, NOMBRE_CLASE, vidaMax, type ClaseHeroe, type Heroe } from "../expedicion/heroe";
import { AGUA, COLOR_RAREZA, CREMA, GRIS, conRareza, Lienzo, ORO, ROJO, VERDE } from "../expedicion/Lienzo";
import * as P from "../expedicion/partida";
import { suceso, type Opcion, type Premio } from "../expedicion/sucesos";
import { talento, TALENTOS } from "../expedicion/talentos";
import { NOMBRE_PARADA, ZONAS, type TipoParada } from "../expedicion/travesia";

const CUADRO: Record<TipoParada, number> = { combate: 0, elite: 1, hoguera: 2, cofre: 3, santuario: 4, tienda: 5, suceso: 6, jefe: 7 };
const ICONO_RANURA: Record<Ranura, number> = { arma: 0, armadura: 36, amuleto: 37 };
const CLASES: ClaseHeroe[] = ["guerrera", "picaro", "mago", "clerigo"];

export class EscenaExpedicion extends Phaser.Scene {
  private l!: Lienzo;
  private f!: P.Faro;
  private p?: P.Partida;
  private fondo!: Phaser.GameObjects.Image;
  private ambiente: Phaser.GameObjects.GameObject[] = [];
  private elegida = -1;
  private pantalla: () => void = () => undefined;
  private entrada: { botin?: P.Botin; derrota?: "refugio" | "fin"; partida?: P.Partida } = {};
  private ocupada = false;               // hay una animación: no se admiten toques

  constructor() { super("EscenaExpedicion"); }
  init(d: EscenaExpedicion["entrada"]): void { this.entrada = d ?? {}; this.elegida = -1; this.ocupada = false; this.ambiente = []; }

  async create(): Promise<void> {
    let cerrada = false;
    const plano = planoDe(innerWidth, innerHeight, false);
    this.scale.setGameSize(plano.ancho, plano.alto);
    const alGirar = () => {
      const q = planoDe(innerWidth, innerHeight, false);
      if (q.ancho === this.l?.W && q.alto === this.l?.H) return;
      if (!this.l) { this.scene.restart(); return; }
      this.scale.setGameSize(q.ancho, q.alto); this.l.W = q.ancho; this.l.H = q.alto; this.pintar();
    };
    window.addEventListener("resize", alGirar);
    this.events.once("shutdown", () => { cerrada = true; paralaMusica(); window.removeEventListener("resize", alGirar); });
    await cargarArte(this);
    if (cerrada) return;
    document.getElementById("cargando")?.remove();
    this.input.on("pointerdown", () => activarSonido());
    this.fondo = this.add.image(0, 0, "travesia").setOrigin(0);
    this.l = new Lienzo(this, plano.ancho, plano.alto);
    this.f = leerFaro(); this.p = this.entrada.partida ?? leerPartida();
    musica(false);
    this.cameras.main.fadeIn(350, 4, 8, 16);
    if (this.p?.fin) this.ver(() => this.fin());
    else if (this.entrada.botin) this.ver(() => this.botin(this.entrada.botin!));
    else if (this.entrada.derrota) this.ver(() => this.renacer());
    else if (this.p) this.sigue(); else this.ver(() => this.faro());
  }

  // ---------- cambiar de pantalla ----------
  private ver(f: () => void): void { this.pantalla = f; this.ocupada = false; this.pintar(); }
  private pintar(): void { this.l.limpiar(); this.ambientar(); this.pantalla(); }
  /** Guarda y enseña lo que toque: algo por elegir, la parada actual o el mapa. */
  private sigue(): void {
    const p = this.p!;
    guardarPartida(p); guardarFaro(this.f);
    const x = p.pendientes[0];
    if (x?.t === "subir") { const h = P.heroe(p, x.heroe); this.ver(x.puntos > 0 ? () => this.atributos(h) : () => this.cartas(h)); }
    else if (x?.t === "carta") { const h = x.heroe && P.heroe(p, x.heroe); this.ver(h ? () => this.cartas(h) : () => this.quienRecibe(!!x.pacto)); }
    else if (x?.t === "objeto") this.ver(() => this.objetos(x.opciones));
    else if (!p.hecha) this.parada();
    else this.ver(() => this.mapa());
  }
  private pulsa(al: () => void): () => void { return () => { if (!this.ocupada) { sonido.clic(); al(); } }; }

  private ambientar(): void {
    const { W, H, V } = this.l, z = this.p && !this.p.fin ? this.p.zona : -1;
    // El fondo es un solo dibujo muy alto: cada zona enseña un trozo más profundo.
    if (z < 0) this.fondo.setScale(1).setPosition((W - 640) / 2, 0);
    else if (V) this.fondo.setScale(2).setPosition((W - 1280) / 2, -[250, 560, 1640 - H][z]);
    else this.fondo.setScale(1).setPosition(0, -[90, 270, 460][z]);
    this.fondo.setTint([0xffffff, 0xffffff, 0xffc8a8, 0xc8c0ff][z + 1]);
    this.ambiente.forEach((a) => a.destroy());
    const motas = this.add.particles(0, 0, "particulas", { frame: [0, 0, 1], tint: z === 1 ? [0xffaa46, 0xff6e28] : [0x5ae6dc, 0xa8e8f0, 0xa87aff], x: { min: 0, max: W }, y: { min: z < 0 ? 200 : 0, max: H }, speedY: { min: -22, max: -6 }, speedX: { min: -5, max: 5 }, lifespan: 5200, alpha: { start: 0.9, end: 0 }, frequency: 120 }).setDepth(2);
    this.ambiente = [motas];
    if (z < 0) { // la luz del faro respira
      const luz = this.add.image(W / 2, 64, "luz").setTint(0xffd890).setBlendMode(Phaser.BlendModes.ADD).setScale(1.2).setDepth(2);
      this.tweens.add({ targets: luz, alpha: 0.45, scale: 1.7, duration: 1900, yoyo: true, repeat: -1, ease: "Sine.easeInOut" }); this.ambiente.push(luz);
    }
  }
  /** Título grande de zona que aparece y se va. */
  private cartel(t: string, sub: string, color = ORO): void {
    const { W, H } = this.l, y = H * 0.36, b = this.add.rectangle(W / 2, y + 22, W, 96, 0x04070f, 0.78).setDepth(80).setScale(1, 0);
    const a = this.add.bitmapText(W / 2, y, "gotica", t).setOrigin(0.5).setTint(color).setDepth(81).setAlpha(0), c = this.add.bitmapText(W / 2, y + 42, "letra", sub).setOrigin(0.5).setTint(CREMA).setDepth(81).setAlpha(0);
    a.setScale(a.width * 3 > W - 16 ? 2 : 3); c.setScale(c.width * 2 > W - 16 ? 1 : 2);
    sonido.aviso();
    this.tweens.add({ targets: b, scaleY: 1, duration: 220 }); this.tweens.add({ targets: [a, c], alpha: 1, delay: 160, duration: 500 });
    this.tweens.add({ targets: [a, b, c], alpha: 0, delay: 2100, duration: 500, onComplete: () => [a, b, c].forEach((o) => o.destroy()) });
  }

  // ============================================================
  // EL FARO: lo que se conserva entre expediciones
  // ============================================================
  private faro(): void {
    const { l, f } = this, { W, H, V } = l, m = W / 2;
    l.txt(m, V ? 196 : 8, "El Faro", { fuente: "gotica", k: 3, color: ORO, centro: true });
    l.txt(m, V ? 250 : 62, V ? "Baja al fondo del mar.\nCada intento te hace más fuerte." : "Baja al fondo del mar. Cada intento te hace más fuerte.", { k: V ? 2 : 1, centro: true, ancho: W - 20, alto: 60, color: 0xd8f0f0 });
    const w = V ? W - 40 : 300, x = m - w / 2; let y = V ? H - 316 : 88;
    l.boton(x, y, w, V ? 58 : 44, "Nueva expedición", this.pulsa(() => this.ver(() => this.nueva())), { brilla: true, color: ORO }); y += V ? 66 : 52;
    const med = (w - 6) / 2, bh = V ? 44 : 36;
    l.boton(x, y, med, bh, "Mejoras", this.pulsa(() => this.ver(() => this.mejoras()))); l.boton(x + med + 6, y, med, bh, "Códice", this.pulsa(() => this.ver(() => this.codice(0)))); y += bh + 8;
    l.boton(x, y, w, bh, "Volver", this.pulsa(() => this.scene.start("EscenaMenu")));
    y += bh + 10;
    l.sombra(x, y, w, V ? 78 : 66, 0.55);
    l.img(x + 20, y + 18, "iconos", 38, 1.4); l.txt(x + 38, y + 7, `${f.perlas} perlas`, { k: 2 });
    l.txt(x + 10, y + (V ? 40 : 33), f.expediciones ? `Expediciones: ${f.expediciones}   Victorias: ${f.victorias}\nLo más lejos: ${f.lejos} de 21 paradas` : "Ganas perlas siempre, aunque pierdas.", { color: 0xc8dce0, ancho: w - 20, alto: 40 });
    if (f.perdidos) l.txt(m, y + (V ? 82 : 70), `Tu eco perdido te espera en ${ZONAS[f.perdidos.zona].nombre}`, { color: AGUA, centro: true, ancho: W - 10 });
  }
  private mejoras(): void {
    const { l, f } = this, { W, H, V } = l;
    this.cabecera("Mejoras", `${f.perlas} perlas`, 38);
    const col = V ? 1 : 2, w = (W - 16 - (col - 1) * 6) / col, filas = Math.ceil(P.MEJORAS.length / col), h = Math.min(74, (H - 104) / filas - 5);
    P.MEJORAS.forEach((m, i) => {
      const x = 8 + (i % col) * (w + 6), y = 54 + Math.floor(i / col) * (h + 5), n = P.tieneMejora(f, m.id), precio = m.precios[n];
      l.caja(x, y, w, h); l.txt(x + 12, y + 7, m.nombre, { k: 2, color: n ? VERDE : CREMA, ancho: w - 110 });
      l.txt(x + 12, y + 30, m.texto, { color: 0xc8bcd4, ancho: w - 112, alto: 30 });
      m.precios.forEach((_, k) => l.g(26).fillStyle(k < n ? 0xffd76a : 0x4a4058).fillCircle(x + w - 51 + (k - (m.precios.length - 1) / 2) * 12, y + h - 9, 3));
      l.boton(x + w - 92, y + h / 2 - 21, 82, 32, precio === undefined ? "Hecha" : String(precio), this.pulsa(() => { if (P.comprarMejora(f, m.id)) { sonido.victoria(); guardarFaro(f); this.pintar(); } else sonido.fallo(); }), { off: precio === undefined || f.perlas < precio });
    });
    this.volver(() => this.ver(() => this.faro()));
  }
  /** Todo lo que existe. Lo que aún no has visto sale tapado: da pistas de qué buscar. */
  private codice(pagina: number): void {
    const { l, f } = this, { W, H, V } = l;
    const todo = [...HABILIDADES.map((x) => ({ id: x.id, tipo: "Habilidad", c: P.cartaMejora(x.id) })), ...TALENTOS.map((x) => ({ id: x.id, tipo: x.tras ? "Fusión" : "Talento", c: P.cartaMejora(x.id) })),
      ...EQUIPO.map((x) => ({ id: x.id, tipo: "Objeto", c: { nombre: x.nombre, texto: x.texto, rareza: x.rareza, icono: ICONO_RANURA[x.ranura], pide: undefined, tras: undefined } }))];
    const col = V ? 1 : 2, h = 64, filas = Math.floor((H - 108) / (h + 4)), por = filas * col, n = Math.ceil(todo.length / por), pag = (pagina + n) % n;
    this.cabecera("Códice", `${f.vistos.length} de ${todo.length}`, 40);
    todo.slice(pag * por, (pag + 1) * por).forEach((x, i) => {
      const w = (W - 16 - (col - 1) * 6) / col, X = 8 + (i % col) * (w + 6), y = 54 + Math.floor(i / col) * (h + 4), v = f.vistos.includes(x.id), color = COLOR_RAREZA[x.c.rareza];
      l.sombra(X, y, w, h, 0.72, 0x080d18); l.g(16).lineStyle(1, color, v ? 1 : 0.35).strokeRect(X + 0.5, y + 0.5, w - 1, h - 1);
      const ic = l.img(X + 24, y + h / 2, "iconos", x.c.icono, 1.6); if (!v) ic.setTintFill(0x1c2a3c);
      l.txt(X + 48, y + 5, v ? x.c.nombre : "???", { color: v ? CREMA : GRIS });
      const pide = x.c.pide ? `${x.c.pide[0].toUpperCase()} ${x.c.pide[1]}` : x.c.tras ? x.c.tras.map((t) => talento(t)!.nombre).join(" + ") : "";
      l.txt(X + w - 8, y + 5, `${x.tipo}${pide && !x.c.tras ? ` · ${pide}` : ""}`, { color }).setOrigin(1, 0);
      l.txt(X + 48, y + 19, v ? x.c.texto : x.c.tras ? `Se consigue con ${pide}` : "Aún no lo has encontrado", { color: v ? 0xc8bcd4 : 0x7f7a90, ancho: w - 54, alto: 44 });
    });
    const y = H - 44, w = (W - 28) / 3;
    l.boton(8, y, w, 36, "<", this.pulsa(() => this.ver(() => this.codice(pag - 1)))); l.boton(14 + w, y, w, 36, "Volver", this.pulsa(() => this.ver(() => (this.p ? this.mapa() : this.faro())))); l.boton(20 + 2 * w, y, w, 36, ">", this.pulsa(() => this.ver(() => this.codice(pag + 1))));
  }

  private prep = { clases: [...CLASES], dif: "facil" as Dificultad, zona: 0, mal: [] as string[] };
  private nueva(): void {
    const { l, f, prep } = this, { W, H, V } = l;
    prep.dif = leer("dnd-dificultad") === "normal" ? "normal" : "facil";
    this.cabecera("Tu grupo", "Toca para cambiar", 7);
    const cw = V ? (W - 22) / 2 : 100, ch = V ? 92 : 118;
    prep.clases.forEach((k, i) => {
      const x = 8 + (V ? i % 2 : i) * (cw + 6), y = 54 + (V ? Math.floor(i / 2) : 0) * (ch + 6);
      l.boton(x, y, cw, ch, "", this.pulsa(() => { prep.clases[i] = CLASES[(CLASES.indexOf(k) + 1) % 4]; this.pintar(); }));
      l.img(V ? x + 36 : x + cw / 2, V ? y + 59 : y + 42, "retratos", RETRATO[k], V ? 1.8 : 2.4, 45);
      const papel = { guerrera: "Aguanta", picaro: "Críticos", mago: "Magia", clerigo: "Cura" }[k];
      if (V) { l.txt(x + 12, y + 7, NOMBRE_CLASE[k], { k: 2, prof: 46 }); l.txt(x + 70, y + 52, papel, { color: 0xc8bcd4, prof: 46 }); }
      else { l.txt(x + cw / 2, y + 80, NOMBRE_CLASE[k], { centro: true, prof: 46 }); l.txt(x + cw / 2, y + 95, papel, { color: 0xc8bcd4, centro: true, prof: 46 }); }
    });
    const px = V ? 8 : 434, pw = V ? W - 16 : W - 442; let y = V ? 54 + 2 * (ch + 6) + 4 : 54;
    l.boton(px, y, pw, 34, `Dificultad: ${prep.dif === "facil" ? "fácil" : "normal"}`, this.pulsa(() => { guardar("dnd-dificultad", prep.dif === "facil" ? "normal" : "facil"); this.pintar(); })); y += 39;
    if (f.atajo) { l.boton(px, y, pw, 34, `Atajo: ${ZONAS[prep.zona].nombre}`, this.pulsa(() => { prep.zona = (prep.zona + 1) % (f.atajo + 1); this.pintar(); }), { color: AGUA }); y += 39; }
    if (!V) y = 190;
    l.txt(12, y + 2, "Maldiciones: más difícil, más perlas (+25 % cada una)", { color: ROJO }); y += 18;
    const mw = V ? W - 16 : (W - 28) / 3, mh = V ? Math.min(46, Math.floor((H - 58 - y) / 5) - 4) : 40;
    P.MALDICIONES.forEach((m, i) => {
      const on = prep.mal.includes(m.id), x = 8 + (V ? 0 : (i % 3) * (mw + 6)), yy = y + (V ? i : Math.floor(i / 3)) * (mh + 4);
      const b = l.boton(x, yy, mw, mh, "", this.pulsa(() => { prep.mal = on ? prep.mal.filter((q) => q !== m.id) : [...prep.mal, m.id]; this.pintar(); }));
      b.estado(false, on);
      l.txt(V ? x + 12 : x + mw / 2, yy + 5, m.nombre, { k: V && mh > 39 ? 2 : 1, prof: 46, centro: !V, color: on ? 0xffc0a8 : CREMA });
      l.txt(V ? x + 12 : x + mw / 2, yy + (V ? mh - 18 : 20), m.texto, { color: 0xc8bcd4, prof: 46, centro: !V });
      if (V) l.txt(x + mw - 12, yy + 8, on ? "Sí" : "No", { k: 2, prof: 46, color: on ? 0xffc0a8 : GRIS }).setOrigin(1, 0);
    });
    const by = H - 50, mitad = (W - 22) / 3;
    l.boton(8, by, mitad, 42, "Volver", this.pulsa(() => this.ver(() => this.faro())));
    l.boton(14 + mitad, by, mitad * 2, 42, "¡Zarpar!", this.pulsa(() => {
      const nombres = prep.clases.map((k, i) => { const n = prep.clases.slice(0, i).filter((q) => q === k).length; return NOMBRE_CLASE[k] + (n ? ` ${n + 1}` : ""); });
      this.p = P.nuevaPartida(f, Math.floor(Math.random() * 2 ** 31), prep.clases, prep.dif, prep.zona, prep.mal, nombres);
      sonido.conjunto(); this.cameras.main.fadeIn(500, 4, 8, 16); this.sigue(); this.cartel(ZONAS[this.p.zona].nombre, ZONAS[this.p.zona].lema);
    }), { brilla: true, color: ORO });
  }

  // ============================================================
  // EL MAPA
  // ============================================================
  private cabecera(t: string, der = "", icono = -1): void {
    const { l } = this; l.sombra(0, 0, l.W, 46, 0.72);
    l.txt(10, 6, t, { fuente: "gotica", k: 2, color: ORO, ancho: l.W - 20 - (der ? 100 : 0) });
    if (der) { const d = l.txt(l.W - 10, der.length > 12 ? 15 : 14, der, { k: der.length > 12 ? 1 : 2, color: CREMA }).setOrigin(1, 0); if (icono >= 0) l.img(d.x - d.width - 13, 23, "iconos", icono); }
  }
  private volver(al: () => void, t = "Volver"): void { const { l } = this, w = Math.min(220, l.W - 16); l.boton(l.W / 2 - w / 2, l.H - 44, w, 36, t, this.pulsa(al)); }

  private mapa(): void {
    const { l } = this, p = this.p!, { W, H, V } = l, z = ZONAS[p.zona], ir = P.caminos(p);
    this.cabecera(z.nombre, String(p.ecos), 35);
    l.txt(12, 47, `Peligro ${p.peligro}   ·   Oportunidades ${p.vidas}   ·   Nivel ${p.heroes[0].nivel}${p.heroes[0].nivel < 10 ? ` (${p.px} de ${P.PX_NIVEL})` : ""}`, { color: 0xb8d4dc });
    if (ir.length && !ir.includes(this.elegida)) this.elegida = ir[Math.floor(ir.length / 2)];
    // Dónde va cada parada: de pie, hacia abajo; tumbado, hacia la derecha.
    const pie = V ? 168 : 92, x0 = V ? 0 : 46, y0 = V ? 88 : 66, largo = V ? H - pie - y0 - 38 : W - 100, ancho = V ? W : H - pie - y0;
    const pos = (f: number, i: number) => {
      const n = p.mapa[f].length, a = largo * f / (p.mapa.length - 1), b = ancho * (i + 1) / (n + 1) + ((f * 37 + i * 53) % 17 - 8);
      return V ? { x: Math.round(b), y: Math.round(y0 + a) } : { x: Math.round(x0 + a), y: Math.round(y0 + b) };
    };
    const g = l.g(16);
    p.mapa.forEach((fila, f) => fila.forEach((x, i) => { if (f + 1 < p.mapa.length) for (const j of x.a) {
      const a = pos(f, i), b = pos(f + 1, j), aqui = f === p.fila && i === p.col, n = Math.round(Phaser.Math.Distance.Between(a.x, a.y, b.x, b.y) / 8);
      for (let k = 2; k < n - 1; k++) g.fillStyle(aqui ? 0xffe9a8 : 0x9fc8d8, aqui ? 1 : f < p.fila ? 0.15 : 0.4).fillRect(a.x + (b.x - a.x) * k / n - 1, a.y + (b.y - a.y) * k / n - 1, aqui ? 4 : 3, aqui ? 4 : 3);
    } }));
    p.mapa.forEach((fila, f) => fila.forEach((x, i) => {
      const { x: X, y: Y } = pos(f, i), puede = f === p.fila + 1 && ir.includes(i), aqui = f === p.fila && i === p.col, jefe = x.tipo === "jefe";
      const im = l.img(X, Y, "paradas", CUADRO[x.tipo], jefe ? 1.7 : 1.2, 24);
      if (!puede && !aqui) im.setTint(f <= p.fila ? 0x46505e : 0xa0b0c0);
      if (p.perdidos && f === p.perdidos.fila) { const e = l.img(X + 15, Y - 13, "iconos", 35, 1, 28); l.latir(e); }
      if (aqui) l.g(23).lineStyle(2, 0x7ff0e4, 1).strokeCircle(X, Y, 22);
      if (!puede) return;
      const sel = i === this.elegida;
      const lu = l.img(X, Y, "luz", 0, sel ? 0.62 : 0.4, 21).setTint(sel ? 0xffd76a : 0x7ff0e4).setBlendMode(Phaser.BlendModes.ADD); l.latir(lu);
      if (sel) { im.setScale(jefe ? 1.9 : 1.5); l.g(26).lineStyle(2, 0xffd76a, 1).strokeCircle(X, Y, jefe ? 30 : 24); }
      const zona = l.pon(this.add.zone(X, Y, 62, 58).setInteractive({ useHandCursor: true }), 45);
      zona.on("pointerdown", this.pulsa(() => { if (this.elegida === i) this.zarpar(); else { this.elegida = i; this.pintar(); } }));
    }));
    if (p.fila < 0) { const a = V ? { x: W / 2, y: y0 - 18 } : { x: 14, y: y0 + ancho / 2 }; l.img(a.x, a.y, "iconos", 39, 1.2); }

    // Pie: el grupo, qué hay en la parada elegida y el botón de ir.
    const yb = H - pie; l.caja(0, yb, W, pie, 18);
    const cw = V ? (W - 16) / 4 : 62;
    p.heroes.forEach((h, i) => {
      const x = 8 + i * cw, yy = yb + 9, k = h.pg / vidaMax(h);
      l.img(x + cw / 2, yy + 20, "retratos", RETRATO[h.clase], 1.5, 45); l.barra(x + 4, yy + 43, cw - 8, k); l.txt(x + cw / 2, yy + 51, `${h.pg}/${vidaMax(h)}`, { centro: true });
      l.img(x + cw - 13, yy + 8, "iconos", 2, 0.7, 46); l.txt(x + cw - 9, yy + 10, String(h.frascos), { prof: 47, color: ORO });
      const zo = l.pon(this.add.zone(x, yy, cw, 66).setOrigin(0).setInteractive({ useHandCursor: true }), 48); zo.on("pointerdown", this.pulsa(() => this.ver(() => this.ficha(h))));
    });
    const x = p.mapa[p.fila + 1]?.[this.elegida], [n, d] = x ? NOMBRE_PARADA[x.tipo] : ["", ""];
    const tx = V ? 12 : 262, ty = V ? yb + 79 : yb + 9, tw = V ? W - 24 : 196;
    if (x) { l.txt(tx, ty, x.tipo === "jefe" ? this.nombreJefe() : n, { k: 2, color: x.tipo === "jefe" || x.tipo === "elite" ? ROJO : ORO, ancho: tw }); l.txt(tx, ty + 24, d, { color: 0xd4cbe0, ancho: tw, alto: 26 }); }
    const by = V ? H - 46 : H - 42, bh = V ? 38 : 34;
    if (V) { l.boton(8, by, 92, bh, "Códice", this.pulsa(() => this.ver(() => this.codice(0))), { grande: 1 }); l.boton(105, by, 62, bh, "Salir", this.pulsa(() => this.salir()), { grande: 1 }); l.boton(172, by, W - 180, bh, "¡Adelante!", this.pulsa(() => this.zarpar()), { brilla: true, color: ORO }); }
    else { l.boton(262, by, 92, bh, "Códice", this.pulsa(() => this.ver(() => this.codice(0))), { grande: 1 }); l.boton(358, by, 70, bh, "Salir", this.pulsa(() => this.salir()), { grande: 1 }); l.boton(470, yb + 9, 162, pie - 18, "¡Adelante!", this.pulsa(() => this.zarpar()), { brilla: true, color: ORO }); }
    if (!leer("dnd-ayuda-mapa")) { guardar("dnd-ayuda-mapa", "1"); this.explicar("Elige tu camino", "Toca una parada que brille y pulsa «¡Adelante!».\n\nToca a un héroe para ver su equipo."); }
  }
  private nombreJefe(): string { return { reyCangrejo: "Rompequillas", coloso: "El Coloso", leviatan: "Leviatán" }[ZONAS[this.p!.zona].jefe as "coloso"]; }
  private explicar(t: string, c: string): void { // encima de la pantalla actual
    const { l } = this, { W, H } = l, w = Math.min(W - 20, 420), h = 270, x = (W - w) / 2, y = (H - h) / 2;
    const velo = l.pon(this.add.rectangle(0, 0, W, H, 0x04070f, 0.72).setOrigin(0).setInteractive(), 60); l.caja(x, y, w, h, 61);
    l.txt(W / 2, y + 10, t, { fuente: "gotica", k: 2, color: ORO, centro: true, prof: 62, ancho: w - 20 }); l.txt(W / 2, y + 50, c, { k: 2, centro: true, ancho: w - 30, alto: h - 104, prof: 62 });
    l.boton(W / 2 - 70, y + h - 46, 140, 36, "¡Vale!", () => this.pintar(), { prof: 63 }); void velo;
  }
  private salir(): void { guardarPartida(this.p); guardarFaro(this.f); this.scene.start("EscenaMenu"); }
  private zarpar(): void {
    const p = this.p!;
    if (!P.caminos(p).includes(this.elegida)) return;
    P.avanzar(p, this.elegida); this.elegida = -1; this.ocupada = true;
    guardarPartida(p); sonido.magia();
    this.cameras.main.fadeOut(240, 4, 8, 16);
    this.time.delayedCall(260, () => { this.cameras.main.fadeIn(260, 4, 8, 16); this.parada(); });
  }
  /** Abre lo que haya en la parada en la que estamos. */
  private parada(): void {
    const p = this.p!, x = P.paradaActual(p)!;
    if (x.tipo === "combate" || x.tipo === "elite" || x.tipo === "jefe") { guardarPartida(p); this.scene.start("EscenaCombate", { expedicion: true }); return; }
    if (x.tipo === "cofre") { p.hecha = true; P.darObjeto(p, 1); sonido.legendario(); this.sigue(); return; }
    this.ver(() => ({ hoguera: () => this.hoguera(), tienda: () => this.tienda(), santuario: () => this.santuario(), suceso: () => this.suceso(suceso(x.suceso!)) })[x.tipo as "hoguera"]());
  }

  // ============================================================
  // SUBIR DE NIVEL
  // ============================================================
  private identidad(h: Heroe, sub: string, y = 0): void {
    const { l } = this; l.sombra(0, y, l.W, 62, 0.78);
    l.img(32, y + 31, "retratos", RETRATO[h.clase], 2); l.txt(64, y + 7, h.nombre, { k: 2, color: ORO, ancho: 180 }); l.txt(64, y + 32, sub, { k: 2, ancho: l.W - 74, color: 0xd8f0f0 });
    l.txt(l.W - 10, y + 10, `Nivel ${h.nivel}`, { color: AGUA }).setOrigin(1, 0);
  }
  private atributos(h: Heroe): void {
    const { l } = this, p = this.p!, { W, H, V } = l, x = p.pendientes[0], quedan = x.t === "subir" ? x.puntos : 0, rec = P.atributoRecomendado(h);
    this.identidad(h, `Reparte ${quedan} ${quedan === 1 ? "punto" : "puntos"}`);
    const col = V ? 1 : 2, w = (W - 16 - (col - 1) * 6) / col, filas = 6 / col, bh = Math.min(92, (H - 126) / filas - 5);
    ATRIBUTOS.forEach((a, i) => {
      const X = 8 + Math.floor(i / filas) * (w + 6), y = 70 + (i % filas) * (bh + 5), n = h.atributos[a.id], sube = mod(n + 1) > mod(n);
      l.boton(X, y, w, bh, "", this.pulsa(() => { P.subirAtributo(p, a.id); sonido.impetu(); this.sigue(); }), { off: n >= 20, brilla: a.id === rec });
      l.txt(X + 12, y + 7, a.nombre, { k: 2, prof: 46, color: a.id === rec ? ORO : CREMA }); l.txt(X + w - 12, y + 7, `${n} > ${n + 1}`, { k: 2, prof: 46, color: sube ? VERDE : CREMA }).setOrigin(1, 0);
      const nuevas = abre(h, a.id, n + 1), pronto = abre(h, a.id, n + 2), t = nuevas.length ? `¡Abre ${nuevas.join(", ")}!` : pronto.length ? `A ${n + 2}: ${pronto.join(", ")}` : a.da;
      l.txt(X + 12, y + 33, t, { k: bh > 70 ? 2 : 1, prof: 46, color: nuevas.length ? VERDE : 0xc8bcd4, ancho: w - 24, alto: bh - 36 });
      if (a.id === rec) l.img(X + w - 112, y + 18, "iconos", 1, 0.9, 46);
    });
    this.volver(() => { while (p.pendientes[0].t === "subir" && (p.pendientes[0] as { puntos: number }).puntos > 0) P.subirAtributo(p, P.atributoRecomendado(h)); sonido.impetu(); this.sigue(); }, "Elige por mí");
  }
  private cartas(h: Heroe): void {
    const { l } = this, p = this.p!, { W, H, V } = l, ids = P.prepararCartas(p, this.f, h);
    guardarPartida(p);
    if (!ids.length) { P.pasarCarta(p); this.sigue(); return; }
    this.identidad(h, "Elige una carta");
    const rec = P.cartaRecomendada(h, ids), n = ids.length, alto = H - 70 - 52;
    ids.forEach((id, i) => {
      const c = P.cartaMejora(id), g = 7, cw = V ? W - 16 : (W - 16 - (n - 1) * g) / n, ch = V ? (alto - (n - 1) * g) / n : alto;
      const nueva = this.f.vistos.includes(id) ? "" : V || !c.pide ? " · nueva" : "";
      l.carta(8 + (V ? 0 : i * (cw + g)), 70 + (V ? i * (ch + g) : 0), Math.round(cw), Math.round(ch), {
        ...c, pie: `${conRareza(c.tras ? "Fusión" : c.tipo === "habilidad" ? "Habilidad" : "Talento", c.rareza)}${n > 3 && !V ? "" : c.pide ? ` · ${c.pide[0].toUpperCase()} ${c.pide[1]}` : ""}${nueva}`, consejo: id === rec,
      }, this.pulsa(() => { P.elegirCarta(p, this.f, h, id); this.celebrar(c.rareza, () => this.sigue()); }), i);
      if (c.rareza === 4) this.time.delayedCall(300, () => sonido.legendario());
    });
    const w = (W - 22) / 2;
    l.boton(8, H - 44, w, 36, `Cambiar (${p.cambios})`, this.pulsa(() => { if (P.cambiarCartas(p, this.f, h)) { sonido.dado(); this.pintar(); } }), { off: p.cambios < 1 });
    l.boton(14 + w, H - 44, w, 36, "Pasar (+20)", this.pulsa(() => { P.pasarCarta(p); this.sigue(); }));
  }
  /** Destello al conseguir algo. Cuanto más raro, más grande. */
  private celebrar(r: 1 | 2 | 3 | 4, luego: () => void): void {
    this.ocupada = true;
    if (r >= 3) sonido.legendario(); else sonido.victoria();
    const c = Phaser.Display.Color.IntegerToColor(COLOR_RAREZA[r]), { W, H } = this.l;
    this.cameras.main.flash(180 + r * 90, c.red, c.green, c.blue); if (r >= 3) this.cameras.main.shake(220, 0.006);
    const e = this.add.particles(W / 2, H / 2, "particulas", { frame: [0, 1, 3], tint: [COLOR_RAREZA[r], 0xffffff], speed: { min: 60, max: 140 + r * 60 }, lifespan: 900, alpha: { start: 1, end: 0 }, scale: 2, emitting: false }).setDepth(90);
    e.explode(16 + r * 14); this.time.delayedCall(900, () => e.destroy());
    this.time.delayedCall(260 + r * 90, luego);
  }
  /** Una carta suelta: primero se decide para quién. */
  private quienRecibe(pacto: boolean): void {
    this.cabecera(pacto ? "Un pacto" : "Una carta"); const { l } = this, { W, V } = l;
    l.txt(W / 2, 62, pacto ? "Mucho poder a cambio de algo. ¿Quién se atreve?" : "¿Quién la recibe?", { k: 2, centro: true, ancho: W - 20, alto: 60 });
    this.elegirHeroe(V ? 130 : 110, (h) => { const x = this.p!.pendientes[0]; if (x.t === "carta") x.heroe = h.id; this.sigue(); });
  }
  private elegirHeroe(y: number, al: (h: Heroe) => void, extra?: (h: Heroe) => { t: string; color?: number; consejo?: boolean }): void {
    const { l } = this, { W, V } = l, col = V ? 1 : 2, w = (W - 16 - (col - 1) * 6) / col, h = 66;
    this.p!.heroes.forEach((k, i) => {
      const x = 8 + (i % col) * (w + 6), yy = y + Math.floor(i / col) * (h + 5), e = extra?.(k);
      l.boton(x, yy, w, h, "", this.pulsa(() => al(k)), { brilla: e?.consejo });
      l.img(x + 34, yy + h / 2, "retratos", RETRATO[k.clase], 2, 46); l.txt(x + 68, yy + 8, k.nombre, { k: 2, prof: 46, color: e?.consejo ? ORO : CREMA });
      l.txt(x + 68, yy + 34, e?.t ?? `Vida ${k.pg} de ${vidaMax(k)}`, { prof: 46, color: e?.color ?? 0xc8bcd4, ancho: w - 78, alto: 28 });
      if (e?.consejo) l.img(x + w - 18, yy + 16, "iconos", 1, 1, 46);
    });
  }

  // ============================================================
  // OBJETOS Y FICHA
  // ============================================================
  private objetos(ids: string[]): void {
    const { l } = this, { W, H, V } = l, p = this.p!;
    this.cabecera(ids.length > 1 ? "¡Botín!" : "Tu compra", ids.length > 1 ? "Elige uno" : "");
    const n = ids.length, g = 7, alto = H - 54 - 52;
    ids.forEach((id, i) => {
      const o = objeto(id)!, cw = V ? W - 16 : Math.min(220, (W - 16 - (n - 1) * g) / n), ch = V ? Math.min(190, (alto - (n - 1) * g) / n) : alto, x0 = V ? 8 : (W - n * cw - (n - 1) * g) / 2;
      l.carta(x0 + (V ? 0 : i * (cw + g)), 54 + (V ? i * (ch + g) : 0), Math.round(cw), Math.round(ch), { nombre: o.nombre, texto: o.texto, rareza: o.rareza, icono: ICONO_RANURA[o.ranura], pie: conRareza(o.ranura[0].toUpperCase() + o.ranura.slice(1), o.rareza) },
        this.pulsa(() => this.ver(() => this.paraQuien(id, ids))), i);
      if (o.rareza === 4) this.time.delayedCall(300, () => sonido.legendario());
    });
    this.volver(() => { p.pendientes.shift(); p.ecos += 15; this.sigue(); }, "Dejarlo (+15)");
  }
  private paraQuien(id: string, ids: string[]): void {
    const { l } = this, o = objeto(id)!, p = this.p!, rec = P.heroeRecomendado(p, id), y = 104;
    this.cabecera("¿Quién lo lleva?");
    l.txt(12, 54, o.nombre, { k: 2, color: COLOR_RAREZA[o.rareza] }); l.txt(12, 80, o.texto, { ancho: l.W - 24, alto: 24 });
    this.elegirHeroe(y, (h) => { P.cogerObjeto(p, this.f, id, h); this.celebrar(o.rareza, () => this.sigue()); }, (h) => { const v = h.equipo[o.ranura]; return { t: v ? `Cambia: ${objeto(v)!.nombre} (${objeto(v)!.texto})` : `Sin ${o.ranura}`, color: v ? 0xc8bcd4 : VERDE, consejo: h === rec }; });
    const w = (l.W - 22) / 2;
    l.boton(8, l.H - 44, w, 36, "Atrás", this.pulsa(() => this.ver(() => this.objetos(ids)))); l.boton(14 + w, l.H - 44, w, 36, "A la bolsa", this.pulsa(() => { P.cogerObjeto(p, this.f, id); this.sigue(); }));
  }
  private ficha(h: Heroe): void {
    const { l } = this, p = this.p!, { W, H, V } = l, max = vidaMax(h), fmax = frascosMax(h, P.extraFrascos(p, this.f));
    this.identidad(h, `Vida ${h.pg} de ${max}`);
    const col = V ? W - 16 : 200; let y = 70;
    ATRIBUTOS.forEach((a, i) => { const w = col / 6, x = 8 + i * w, m = mod(h.atributos[a.id]); l.sombra(x, y, w - 3, 54, 0.7, 0x0c1424); l.txt(x + w / 2 - 1, y + 2, a.id.toUpperCase(), { centro: true, color: GRIS }); l.txt(x + w / 2 - 1, y + 15, String(h.atributos[a.id]), { k: 2, centro: true }); l.txt(x + w / 2 - 1, y + 38, m >= 0 ? `+${m}` : `${m}`, { centro: true, color: AGUA }); });
    y += 59;
    (["arma", "armadura", "amuleto"] as Ranura[]).forEach((r) => {
      const o = h.equipo[r] ? objeto(h.equipo[r]!) : undefined, w = col, bh = 40, hay = p.bolsa.filter((b) => objeto(b)!.ranura === r).length;
      l.boton(8, y, w, bh, "", this.pulsa(() => { if (hay) this.ver(() => this.cambiar(h, r)); }), {});
      l.img(28, y + bh / 2, "iconos", ICONO_RANURA[r], 1.3, 46); l.txt(48, y + 5, o?.nombre ?? `Sin ${r}`, { prof: 46, color: o ? COLOR_RAREZA[o.rareza] : GRIS }); l.txt(48, y + 18, o?.texto ?? (hay ? "" : "Aún no tienes nada"), { prof: 46, color: 0xc8bcd4, ancho: w - 52, alto: 20 });
      if (hay) l.txt(8 + w - 8, y + 5, V ? `cambiar (${hay})` : `(${hay})`, { prof: 46, color: VERDE }).setOrigin(1, 0);
      y += bh + 4;
    });
    const lx = V ? 8 : 218, lw = V ? W - 16 : W - 226; let ly = V ? y + 4 : 70; const tope = H - 52;
    l.sombra(lx, ly, lw, tope - ly, 0.66, 0x0a1220); ly += 5;
    const todo = [...h.habilidades.map((id) => ({ c: P.cartaMejora(id), n: "Habilidad" })), ...h.talentos.map((id) => ({ c: P.cartaMejora(id), n: "Talento" }))];
    if (!todo.length) l.txt(lx + 10, ly, "Al subir de nivel ganarás habilidades y talentos.", { color: GRIS, ancho: lw - 20, alto: 30 });
    const fila = Math.min(44, (tope - ly - 4) / Math.max(1, todo.length));
    todo.forEach(({ c }) => { l.img(lx + 14, ly + fila / 2, "iconos", c.icono, fila > 26 ? 1 : 0.7); l.txt(lx + 28, ly + (fila > 26 ? 1 : fila / 2 - 7), c.nombre, { color: COLOR_RAREZA[c.rareza] }); if (fila > 26) { const q = l.txt(lx + 28, ly + 13, c.texto, { color: 0xc8bcd4, ancho: lw - 34, alto: 30 }); if (q.height > fila - 11) q.setMaxWidth(0).setText(`${c.texto.slice(0, Math.floor((lw - 34) / 6.4))}...`); } ly += fila; });
    const w = (W - 22) / 2;
    l.boton(8, H - 44, w, 36, `Frasco (${h.frascos} de ${fmax})`, this.pulsa(() => { if (P.beberFrasco(h)) { sonido.cura(); guardarPartida(p); this.pintar(); } else sonido.fallo(); }), { off: h.frascos < 1 || h.pg >= max, grande: V ? 1 : 2 });
    l.boton(14 + w, H - 44, w, 36, "Volver", this.pulsa(() => this.sigue()));
  }
  private cambiar(h: Heroe, r: Ranura): void {
    const { l } = this, p = this.p!, { W, H } = l; this.cabecera(`Cambiar ${r}`, h.nombre);
    p.bolsa.filter((b) => objeto(b)!.ranura === r).slice(0, Math.floor((H - 104) / 55)).forEach((id, i) => {
      const o = objeto(id)!, y = 54 + i * 55; l.boton(8, y, W - 16, 50, "", this.pulsa(() => { P.equipar(p, this.f, h, id); sonido.impetu(); guardarPartida(p); this.ver(() => this.ficha(h)); }));
      l.img(30, y + 25, "iconos", ICONO_RANURA[r], 1.5, 46); l.txt(54, y + 6, o.nombre, { k: 2, prof: 46, color: COLOR_RAREZA[o.rareza], ancho: W - 70 }); l.txt(54, y + 29, o.texto, { prof: 46, ancho: W - 70, color: 0xc8bcd4 });
    });
    this.volver(() => this.ver(() => this.ficha(h)));
  }

  // ============================================================
  // PARADAS SIN COMBATE
  // ============================================================
  private grupoSentado(y: number, k: number): void { // los héroes alrededor del fuego
    const { l } = this, { W } = l, m = W / 2;
    const luz = l.img(m, y - 24, "luz", 0, 2.4, 19).setTint(0xe07a2a).setBlendMode(Phaser.BlendModes.ADD); l.latir(luz);
    l.pon(this.add.ellipse(m, y + 4, 300, 46, 0x05080f, 0.55), 18);
    this.p!.heroes.forEach((h, i) => { const s = l.pon(this.add.sprite(m + [-118, -62, 62, 118][i], y + [2, -10, -10, 2][i], h.clase, 0).setOrigin(62 / 150, 102 / 112).setScale(k).setFlipX(i > 1), 24); s.play({ key: `${h.clase}-quieto`, startFrame: i }); if (i > 1) s.setOrigin(1 - 62 / 150, 102 / 112); });
    l.pon(this.add.sprite(m, y + 8, "brasero").setOrigin(0.5, 57 / 64).setScale(1.3).play("fuego"), 25);
  }
  private hoguera(): void {
    const { l } = this, p = this.p!, { W, H, V } = l, w = V ? W - 24 : 300, x = (W - w) / 2;
    this.cabecera("Hoguera", String(p.ecos), 35); this.grupoSentado(V ? H * 0.42 : 176, 1); sonido.fuegoLento();
    let y = V ? H - 226 : 200; const bh = V ? 50 : 44, ir = (al: () => void) => this.pulsa(al);
    const cura = p.heroes.some((h) => h.pg < vidaMax(h) || h.frascos < frascosMax(h, P.extraFrascos(p, this.f)));
    l.boton(x, y, w, bh, "Descansar", ir(() => { P.descansar(p, this.f); p.hecha = true; sonido.cura(); this.cameras.main.fadeOut(300, 4, 8, 16); this.ocupada = true; this.time.delayedCall(320, () => { this.cameras.main.fadeIn(400, 4, 8, 16); this.sigue(); }); }), { brilla: cura, color: ORO }); y += bh;
    l.txt(W / 2, y + 1, "Cura del todo y llena los frascos. El peligro sube 1.", { centro: true, color: 0xd8f0f0 }); y += 17;
    const med = (w - 6) / 2;
    l.boton(x, y, med, bh, `Rehacer (${P.PRECIO_OLVIDAR})`, ir(() => this.ver(() => this.rehacer())), { off: p.ecos < P.PRECIO_OLVIDAR || p.heroes[0].nivel <= 3 }); l.boton(x + med + 6, y, med, bh, "Seguir", ir(() => { p.hecha = true; this.sigue(); })); y += bh;
    l.txt(W / 2, y + 1, "Rehacer: un héroe recupera sus puntos y cartas para probar otra cosa.", { centro: true, color: 0xd8f0f0, ancho: W - 16, alto: 28 });
  }
  private rehacer(): void {
    this.cabecera("¿Quién empieza de cero?"); this.elegirHeroe(60, (h) => { if (P.olvidar(this.p!, h)) { sonido.magia(); this.sigue(); } }, (h) => ({ t: `${h.habilidades.length} habilidades y ${h.talentos.length} talentos` }));
    this.volver(() => this.ver(() => this.hoguera()));
  }
  private santuario(): void {
    const { l } = this, p = this.p!, { W, H, V } = l, m = W / 2, y = V ? H * 0.34 : 118;
    this.cabecera("Santuario"); const lu = l.img(m, y, "luz", 0, 2.2, 19).setTint(0xa87aff).setBlendMode(Phaser.BlendModes.ADD); l.latir(lu); l.img(m, y, "paradas", 4, V ? 4 : 3, 24);
    l.txt(m, y + (V ? 84 : 72), "Algo antiguo te escucha.\n¿Qué le pides?", { k: 2, centro: true, ancho: W - 10, alto: 76 });
    const w = V ? W - 24 : 300, x = V ? 12 : 12, y1 = V ? H - 170 : H - 80, bh = 58, x2 = V ? 12 : W - 12 - w, y2 = V ? y1 + bh + 18 : y1;
    l.boton(x, y1, w, bh, "Sabiduría", this.pulsa(() => { p.hecha = true; p.pendientes.push({ t: "carta" }); this.sigue(); }), { color: AGUA }); l.txt(x + w / 2, y1 + bh, "Una carta para un héroe", { centro: true, color: 0xd8f0f0 });
    l.boton(x2, y2, w, bh, "Poder", this.pulsa(() => { p.hecha = true; p.pendientes.push({ t: "carta", pacto: true }); this.sigue(); }), { color: ROJO }); l.txt(x2 + w / 2, y2 + bh, "Un pacto: muy fuerte, pero te cuesta algo", { centro: true, color: 0xd8f0f0 });
  }
  private tienda(): void {
    const { l } = this, p = this.p!, f = this.f, { W, H, V } = l; this.cabecera("Mercader", String(p.ecos), 35);
    const cosas = [...(p.tienda ?? []).map((t, i) => ({ que: i as number | "cura" | "carta", o: objeto(t.id)!, precio: t.precio, fuera: !!t.vendido })), { que: "cura" as const, o: { nombre: "Caldo caliente", texto: "Cura media vida a todos y +1 frasco", rareza: 1 as const, ranura: undefined }, precio: P.PRECIO_CURA, fuera: false }, { que: "carta" as const, o: { nombre: "Lección", texto: "Una carta para un héroe", rareza: 2 as const, ranura: undefined }, precio: P.PRECIO_CARTA, fuera: false }];
    const col = V ? 1 : 2, w = (W - 16 - (col - 1) * 6) / col, h = Math.min(72, (H - 104) / (Math.ceil(cosas.length / col) + (V ? 0.8 : 0)) - 5);
    cosas.forEach((c, i) => {
      const x = 8 + (i % col) * (w + 6), y = 54 + Math.floor(i / col) * (h + 5), ok = !c.fuera && p.ecos >= c.precio;
      l.boton(x, y, w, h, "", this.pulsa(() => { if (P.comprar(p, f, c.que)) { sonido.impetu(); if (c.que === "cura") sonido.cura(); if (p.pendientes.length) this.sigue(); else { guardarPartida(p); this.pintar(); } } else sonido.fallo(); }), { off: !ok });
      l.img(x + 26, y + h / 2, "iconos", c.o.ranura ? ICONO_RANURA[c.o.ranura] : c.que === "cura" ? 2 : 40, 1.6, 46).setAlpha(ok ? 1 : 0.4);
      l.txt(x + 50, y + 7, c.o.nombre, { k: 2, prof: 46, color: COLOR_RAREZA[c.o.rareza], ancho: w - 116 }); l.txt(x + 50, y + 30, c.fuera ? "Vendido" : c.o.texto, { prof: 46, color: 0xc8bcd4, ancho: w - 116, alto: h - 32 });
      if (!c.fuera) { l.txt(x + w - 12, y + h / 2 - 10, String(c.precio), { k: 2, prof: 46, color: ok ? ORO : ROJO }).setOrigin(1, 0); }
    });
    const venta = p.bolsa.reduce((t, b) => t + P.precioVenta(b), 0), bw = (W - 22) / 2;
    l.boton(8, H - 44, bw, 36, venta ? `Vender (+${venta})` : "Vender", this.pulsa(() => { for (const b of [...p.bolsa]) P.vender(p, b); sonido.impetu(); guardarPartida(p); this.pintar(); }), { off: !venta });
    l.boton(14 + bw, H - 44, bw, 36, "Seguir", this.pulsa(() => { p.hecha = true; this.sigue(); }));
  }
  private suceso(s: ReturnType<typeof suceso>): void {
    const { l } = this, p = this.p!, { W, H, V } = l; this.cabecera(s.titulo, V ? "" : String(p.ecos), V ? -1 : 35);
    const w = V ? W - 24 : W - 60, x = (W - w) / 2, bh = V ? 62 : 50, y0 = H - 12 - s.opciones.length * (bh + 6);
    l.caja(x, 60, w, y0 - 72); l.img(W / 2, V ? 60 + (y0 - 72) * 0.24 : 92, "paradas", 6, V ? 2.6 : 1.6, 24);
    l.txt(W / 2, V ? 60 + (y0 - 72) * 0.46 : 118, s.texto, { k: 2, centro: true, ancho: w - 30, alto: V ? (y0 - 72) * 0.5 : y0 - 128 });
    s.opciones.forEach((o, i) => {
      const y = y0 + i * (bh + 6), caro = (o.cuesta ?? 0) > p.ecos, q = o.prueba, h = q && P.mejorEn(p, q[0]);
      l.boton(x, y, w, bh, "", this.pulsa(() => this.decidir(o)), { off: caro });
      l.txt(x + 14, y + 7, o.texto, { k: 2, prof: 46, color: caro ? GRIS : CREMA, ancho: w - 28 });
      const nota = q && h ? `${ATRIBUTOS.find((a) => a.id === q[0])!.nombre}: tira ${h.nombre}. ${Math.round(P.probPrueba(p, q) * 100)} % de que salga bien` : "Sin tirada";
      l.txt(x + 14, y + bh - 19, `${o.cuesta ? `Cuesta ${o.cuesta} ecos. ` : ""}${nota}`, { prof: 46, color: q ? AGUA : 0xc8bcd4, ancho: w - 28 });
    });
  }
  /** Tira el dado (si hace falta) y enseña qué ha pasado. */
  private decidir(o: Opcion): void {
    const p = this.p!, { l } = this, { W, H } = l;
    if ((o.cuesta ?? 0) > p.ecos) { sonido.fallo(); return; }
    const r = P.resolver(p, this.f, o), t = r.tirada;
    guardarPartida(p); guardarFaro(this.f);
    const final = () => this.ver(() => {
      this.cabecera(t ? (t.exito ? "¡Lo consigue!" : "Sale mal...") : "Así sea", String(p.ecos), 35);
      l.caja(12, H * 0.2, W - 24, H * 0.5); l.txt(W / 2, H * 0.2 + 22, r.texto, { k: 2, centro: true, ancho: W - 60, alto: H * 0.22 });
      l.txt(W / 2, H * 0.48, this.resumen(r.premio), { k: 2, centro: true, ancho: W - 60, alto: H * 0.2, color: !t || t.exito ? VERDE : ROJO });
      this.volver(() => this.sigue(), "Seguir");
    });
    if (!t) { sonido.magia(); final(); return; }
    this.ver(() => {
      const h = P.heroe(p, t.heroe), m = W / 2, cy = H * (l.V ? 0.46 : 0.52); this.identidad(h, `${ATRIBUTOS.find((a) => a.id === t.atributo)!.nombre}`);
      l.txt(m, cy - (l.V ? 116 : 108), `Hace falta un ${Math.max(2, t.cd - t.bono)} o más`, { k: 2, centro: true, ancho: W - 10 });
      const lu = l.img(m, cy, "luz", 0, 1.6, 20).setTint(0x5a90ff).setBlendMode(Phaser.BlendModes.ADD); l.latir(lu);
      const d = l.img(m, cy, "dadoGrande", 0, 1.8, 30), aviso = l.txt(m, cy + 86, "¡Toca para tirar!", { k: 2, centro: true });
      const zona = l.pon(this.add.zone(0, 0, W, H).setOrigin(0).setInteractive(), 70);
      zona.once("pointerdown", () => {
        activarSonido(); sonido.dado(); aviso.destroy(); this.ocupada = true; let v = 0;
        this.time.addEvent({ delay: 55, repeat: 13, callback: () => {
          d.setFrame(v % 7); d.y = cy - Math.abs(Math.sin(v / 13 * Math.PI * 2)) * 36; if (v % 4 === 0) sonido.dado();
          if (++v < 14) return;
          d.setFrame((t.d20 === 20 ? 16 : 0) + 7); d.y = cy; const n = l.txt(m, cy + 13, String(t.d20), { k: 4, centro: true, prof: 32 }).setOrigin(0.5); this.tweens.add({ targets: n, scale: { from: 7, to: 4 }, duration: 180 });
          l.txt(m, cy + 82, t.exito ? "¡Bien!" : "Fallo...", { k: 3, centro: true, color: t.exito ? VERDE : ROJO }); l.txt(m, cy + 116, `${t.d20} ${t.bono >= 0 ? "+" : "-"} ${Math.abs(t.bono)} = ${t.d20 + t.bono}  (hacía falta ${t.cd})`, { centro: true });
          if (t.exito) sonido.victoria(); else { sonido.derrota(); this.cameras.main.shake(260, 0.008); }
          this.time.delayedCall(1500, final);
        } });
      });
    });
  }
  private resumen(x: Premio): string {
    const r: string[] = [];
    if (x.ecos) r.push(`${x.ecos > 0 ? "+" : ""}${x.ecos} ecos`); if (x.vida) r.push(x.vida > 0 ? `Todos se curan un ${Math.round(x.vida * 100)} %` : `Todos pierden un ${Math.round(-x.vida * 100)} % de vida`);
    if (x.objeto) r.push("Un objeto a elegir"); if (x.frascos) r.push(`+${x.frascos} frasco para cada uno`); if (x.px) r.push(`+${x.px} de experiencia`); if (x.peligro) r.push("El peligro sube"); if (x.pacto) r.push("Un pacto a elegir"); if (x.carta) r.push("Una carta a elegir");
    return r.length ? r.join("\n") : "Todo sigue igual";
  }

  // ============================================================
  // DESPUÉS DE UN COMBATE
  // ============================================================
  private botin(b: P.Botin): void {
    const { l } = this, p = this.p!, { W, H } = l, m = W / 2; this.entrada = {};
    l.txt(m, H * 0.16, b.jefe ? "¡Jefe derrotado!" : "¡Victoria!", { fuente: "gotica", k: 3, color: ORO, centro: true, ancho: W - 10 });
    const lineas: [number, string, number][] = [[35, `+${b.ecos} ecos`, AGUA]];
    if (b.recuperado) lineas.push([35, `+${b.recuperado} recuperados`, VERDE]);
    if (b.subidas) lineas.push([6, `¡Subís a nivel ${p.heroes[0].nivel}!`, ORO]); else if (p.heroes[0].nivel < 10) lineas.push([1, `Experiencia: ${p.px} de ${P.PX_NIVEL}`, CREMA]);
    if (b.jefe) lineas.push([39, "Atajo abierto", VERDE], [12, "Todos curados", VERDE]);
    const y = H * 0.34; l.caja(m - Math.min(W - 24, 380) / 2, y, Math.min(W - 24, 380), 24 + lineas.length * 34);
    lineas.forEach(([i, t, c], k) => { const a = l.txt(m + 14, y + 18 + k * 34, t, { k: 2, color: c, centro: true, ancho: W - 80 }), ic = l.img(a.x - a.width / 2 - 18, y + 28 + k * 34, "iconos", i, 1.2); for (const o of [a, ic]) { o.setAlpha(0); this.tweens.add({ targets: o, alpha: 1, delay: 250 + k * 260, duration: 200 }); } this.time.delayedCall(250 + k * 260, () => sonido.impetu()); });
    const zona = p.fila < 0 && b.jefe;
    this.volver(() => { this.sigue(); if (zona) this.cartel(ZONAS[p.zona].nombre, ZONAS[p.zona].lema); }, "Seguir");
  }
  private renacer(): void {
    const { l } = this, p = this.p!, { W, H } = l; this.entrada = {};
    l.txt(W / 2, l.V ? H * 0.14 : 20, "Habéis caído", { fuente: "gotica", k: 3, color: ROJO, centro: true, ancho: W - 10 });
    const y = H * 0.27, h = H * (l.V ? 0.56 : 0.54);
    l.caja(12, y, W - 24, h); l.txt(W / 2, y + 18, `La marea os lleva al último refugio.\n\n${p.perdidos ? `Tus ${p.perdidos.ecos} ecos siguen abajo. Gana el combate donde caíste, o uno más hondo, y serán tuyos.\n\n` : ""}${p.vidas > 1 ? `Oportunidades: ${p.vidas}` : "Si volvéis a caer, se acaba."}`, { k: 2, centro: true, ancho: W - 48, alto: h - 24 });
    this.volver(() => this.sigue(), "Levantarse");
  }
  private fin(): void {
    const { l } = this, p = this.p!, { W, H, V } = l, gana = p.fin === "victoria", m = W / 2; this.entrada = {};
    l.sombra(0, 0, W, H, 0.45); l.txt(m, V ? H * 0.2 : 4, gana ? "¡Habéis vuelto!" : "El mar gana hoy", { fuente: "gotica", k: 3, color: gana ? ORO : ROJO, centro: true, ancho: W - 10 });
    const y = V ? H * 0.32 : 72; l.caja(12, y, W - 24, V ? H * 0.42 : 228);
    const cartas = p.heroes.reduce((t, h) => t + h.talentos.length + h.habilidades.length, 0);
    l.txt(m, y + 18, `Paradas: ${P.lejos(p)} de 21\nCombates ganados: ${p.combates}\nJefes: ${p.jefes} de 3\nCartas conseguidas: ${cartas}`, { k: 2, centro: true, ancho: W - 40, alto: 134 });
    l.img(m - 74, y + 164, "iconos", 38, 1.8); l.txt(m + 14, y + 156, `+${p.perlas} perlas`, { k: 2, color: ORO, centro: true });
    const sig = P.MEJORAS.map((x) => ({ x, precio: x.precios[P.tieneMejora(this.f, x.id)] })).filter((q) => q.precio !== undefined).sort((a, b) => a.precio - b.precio)[0];
    if (sig) l.txt(m, y + 186, this.f.perlas >= sig.precio ? `Ya puedes comprar «${sig.x.nombre}» en el Faro.` : `Te faltan ${sig.precio - this.f.perlas} para «${sig.x.nombre}».`, { k: V ? 2 : 1, centro: true, ancho: W - 44, alto: 84, color: AGUA });
    guardarPartida(undefined); guardarFaro(this.f);
    if (gana) this.time.delayedCall(200, () => sonido.legendario());
    this.volver(() => { this.p = undefined; this.ver(() => this.faro()); }, "Al Faro");
  }
}
