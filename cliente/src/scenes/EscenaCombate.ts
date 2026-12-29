// ============================================================
// ESCENA DE COMBATE
// Une las piezas: el MOTOR (reglas), las CARTAS (qué te conviene),
// el ANIMADOR (lo que se ve) y el HUD (los botones). El ciclo:
//   1. alguien decide (el jugador con una carta, o la IA)
//   2. el motor aplica la acción y devuelve una lista de eventos
//   3. el animador la reproduce
//   4. vuelta a empezar
// ============================================================
import Phaser from "phaser";
import { cartasDe, masCartas, sigueValiendo, turnoGastado, type Blanco, type Carta } from "../combate/cartas";
import { crearCombate, type Dificultad } from "../combate/encuentros";
import { conParada, decidirEnemigo, decidirHeroe, peligro } from "../combate/ia";
import { camino, destinos, misma, ocupa, separacion, unidadEn } from "../combate/mapa";
import { actor, aplicar, empezar, enUltimaAccion } from "../combate/motor";
import { objetivos } from "../combate/poderes";
import { enPie, IMPETU_MAX, probParar, puedeParar, tiene, vivos } from "../combate/reglas";
import type { Accion, Casilla, Combate, Evento, Unidad } from "../combate/tipos";
import { Animador, type Ambiente } from "../combate/vista/Animador";
import { caraDe, cargarArte } from "../combate/vista/arte";
import { Figura, ORIGEN_Y, TX, TY } from "../combate/vista/Figura";
import { Hud, planoDe, ventana, type BotonVentana, type EstadoPanel } from "../combate/vista/Hud";
import { ajustarPantalla, camaraFija, escala, temblorJusto } from "../combate/vista/pantalla";
import { activarSonido, estaMudo, hayMusica, musica, paralaMusica, ponerMusica, silenciar, sonido } from "../combate/vista/sonido";
import { guardar, leer } from "../combate/vista/ajustes";
import { guardarFaro, guardarPartida, leerFaro, leerPartida } from "../expedicion/guardado";
import { combateDe, ganar, perder, type Partida } from "../expedicion/partida";
import { region } from "../expedicion/travesia";

/** Qué está haciendo el jugador ahora mismo. */
type Modo =
  | { t: "espera" }                              // se anima algo o juega la IA
  | { t: "cartas" }                              // elige carta, o toca el suelo para andar
  | { t: "blancos"; carta: Carta }               // elige a quién
  | { t: "suelo"; carta: Carta }                 // elige una casilla
  | { t: "mas" };                                // mira la lista entera de poderes

const AYUDA = "1. Elige una carta.\n2. Elige a quién.\n3. ¡Toca el dado!\n\nTu héroe se acerca solo.\nLa estrella es un consejo.";

export interface CombateExterno { combate: Combate; fondo: Ambiente; alAcabar(c: Combate): void }

export class EscenaCombate extends Phaser.Scene {
  private c!: Combate;
  private an!: Animador;
  private hud!: Hud;
  private lista = false;                          // true cuando todo está montado
  private modo: Modo = { t: "espera" };
  private cartas: Carta[] = [];
  private mas: ReturnType<typeof masCartas> = [];
  private cursor: Casilla = { x: 4, y: 3 };
  private conTeclado = false;
  private zonas!: Phaser.GameObjects.Graphics;
  private marca!: Phaser.GameObjects.Graphics;
  private flechas: Phaser.GameObjects.Image[] = [];
  private mundo!: Phaser.GameObjects.Layer;
  private capaHud!: Phaser.GameObjects.Layer;
  private camHud!: Phaser.Cameras.Scene2D.Camera;
  private auto = false;
  private rapido = false;
  private ordenVisto = 0;
  private muertos = new Set<string>();
  private encuentro = "entrenamiento";
  private dificultad: Dificultad = "facil";
  private cerrada = false;
  private ventanaAbierta = false;
  private rehacerVentana?: () => void;   // al girar el móvil, la ventana abierta se vuelve a colocar
  private arrastre?: { x: number; y: number; movido: boolean; ui: boolean };

  constructor() { super("EscenaCombate"); }

  /** Si estamos dentro de una expedición, aquí está su estado. */
  private partida?: Partida;

  /** Un combate que trae hecho otra escena: la campaña. */
  private externo?: CombateExterno;

  init(d: { encuentro?: string; dificultad?: Dificultad; expedicion?: boolean; externo?: CombateExterno }): void {
    this.externo = d.externo;
    this.partida = d.expedicion ? leerPartida() : undefined; this.quienTocaba = "";
    this.encuentro = d.encuentro ?? "entrenamiento"; this.dificultad = d.dificultad ?? "facil";
    this.modo = { t: "espera" }; this.auto = false; this.ordenVisto = 0; this.flechas = []; this.arrastre = undefined;
    this.muertos = new Set(); this.cerrada = false; this.ventanaAbierta = false; this.lista = false; this.conTeclado = false;
  }

  async create(): Promise<void> {
    this.events.once("shutdown", () => { this.cerrada = true; paralaMusica(); window.removeEventListener("resize", this.alGirar); });
    this.c = this.externo ? this.externo.combate : this.partida ? combateDe(this.partida) : crearCombate(this.encuentro, Math.floor(Math.random() * 2 ** 31), this.dificultad);
    const jefe = this.c.unidades.find((u) => u.tam > 1);
    const plano = planoDe(innerWidth, innerHeight, !!jefe);
    ajustarPantalla(this, plano.ancho, plano.alto);
    await cargarArte(this);
    if (this.cerrada) return;

    const mundo = this.mundo = this.add.layer(), encima = this.capaHud = this.add.layer();
    // Dos cámaras: la del mundo se mueve, tiembla y hace zoom; la del HUD se queda quieta.
    this.camHud = this.cameras.add(0, 0, 10, 10);
    encima.cameraFilter |= this.cameras.main.id;
    mundo.cameraFilter |= this.camHud.id;

    this.hud = new Hud(this, encima, plano, {
      carta: (i) => this.elegirCarta(this.cartas[i]), lista: (i) => this.elegirCarta(this.mas[i]),
      blanco: (i) => { if (this.modo.t === "blancos") void this.usar(this.modo.carta.blancos[i]); },
      boton: (id) => { if (id === "mas") this.ponerModo({ t: "mas" }); else if (id === "atras") this.ponerModo({ t: "cartas" }); else void this.hacer([{ t: "fin" }]); },
      auto: () => { this.auto = !this.auto; this.ajustar(); this.an.alTocar?.(); this.hud.responder?.(false); if (this.auto && this.modo.t !== "espera") void this.seguir(); },
      rapido: () => { this.rapido = !this.rapido; this.ajustar(); guardar("dnd-rapido", this.rapido ? "2" : "1"); },
      opciones: () => this.opciones(),
    });
    this.an = new Animador(this, this.c, mundo, encima, { alEvento: (e) => this.alEvento(e) });
    if (this.partida) this.an.ambiente = region(this.partida.region).sala;
    if (this.externo) this.an.ambiente = this.externo.fondo;
    this.an.montar((u) => new Figura(this, mundo, u));
    this.zonas = this.add.graphics().setDepth(0.8); this.marca = this.add.graphics().setDepth(1.5);
    mundo.add([this.zonas, this.marca]);
    this.rapido = leer("dnd-rapido") === "2";
    this.an.temblor = leer("dnd-temblor") !== "no";
    silenciar(leer("dnd-mudo") === "si"); ponerMusica(leer("dnd-musica") !== "no");
    this.ajustar(); this.encajar();
    if (jefe) this.hud.ponerJefe(this.an.figuras.get(jefe.id)!);
    window.addEventListener("resize", this.alGirar);
    this.controles();
    this.lista = true;
    musica(!!jefe);

    if (jefe) await this.an.entradaDelJefe(jefe.id);
    if (this.cerrada) return;
    if (!leer("dnd-ayuda-cartas")) { guardar("dnd-ayuda-cartas", "1"); await this.explicar("Cómo se juega", AYUDA); }
    await this.an.reproducir(empezar(this.c));
    void this.seguir();
  }

  update(): void {
    if (!this.lista) return;
    this.hud.actualizar();
    this.an.destapar();
  }

  // ---------- pantalla: de pie o tumbada ----------
  private alGirar = (): void => {
    if (!this.lista || this.cerrada) return;
    const p = planoDe(innerWidth, innerHeight, this.c.unidades.some((u) => u.tam > 1));
    if (p.vertical === this.hud.plano.vertical && p.alto === this.hud.plano.alto) { ajustarPantalla(this, p.ancho, p.alto); this.encajar(); return; }
    ajustarPantalla(this, p.ancho, p.alto);
    this.hud.montar(p); this.encajar(); this.ajustar(); this.pintarOrden();
    if (this.ventanaAbierta) this.rehacerVentana?.();
    if (this.modo.t !== "espera") this.ponerModo(this.modo);
  };
  private encajar(): void {
    const p = this.hud.plano, cam = this.cameras.main, u = this.c.unidades[0];
    camaraFija(this.camHud, p.ancho, p.alto); temblorJusto(cam);
    cam.setViewport(p.vista.x * escala, p.vista.y * escala, p.vista.w * escala, p.vista.h * escala).setBounds(0, 0, 640, p.vertical ? 310 : 318);
    this.an.ancho = p.ancho; this.an.alto = p.alto; this.an.vista = p.vista; this.an.panel = p.vertical ? p.panel : 0;
    const quien = this.c.ronda ? this.an.figuras.get(actor(this.c).id)!.sprite.x : u.x * TX;
    cam.setZoom(escala).centerOn(quien, 175);
    void this.an.enfocar(quien, 1, 164, 1);
  }
  private ajustar(): void {
    this.an.velocidad = this.rapido ? 2 : 1;
    this.an.tocar = !this.auto && leer("dnd-dado") !== "solo";
    this.hud.interruptores(this.auto, this.rapido);
  }

  // ---------- el ciclo del combate ----------
  private async seguir(): Promise<void> {
    while (!this.cerrada) {
      if (this.c.fin) return this.terminar();
      const u = actor(this.c);
      if (u.bando === "heroes" && !this.auto) {
        if (turnoGastado(this.c, u)) { await this.aplicarUna({ t: "fin" }); continue; } // no queda nada útil: pasa solo
        return this.darControl(u);
      }
      if (this.modo.t !== "espera") this.ponerModo({ t: "espera" });
      if (u.bando === "heroes" && u.aprendidos.length) { // con habilidades nuevas, el automático sigue el consejo de las cartas
        const b = turnoGastado(this.c, u) ? undefined : cartasDe(this.c, u)[0]?.blancos[0];
        if (!b) { await this.aplicarUna({ t: "fin" }); continue; }
        for (const [i, a] of b.pasos.entries()) { if (this.cerrada || !sigueValiendo(this.c, a) || actor(this.c).id !== u.id || (i > 0 && !enPie(u))) break; await this.aplicarUna(a); }
        continue;
      }
      const a = u.bando === "heroes" ? decidirHeroe(this.c, u) : decidirEnemigo(this.c, u);
      // Los turnos de los enemigos van algo más deprisa: lo interesante es el tuyo.
      this.an.velocidad = (this.rapido ? 2 : 1) * (u.bando === "enemigos" ? 1.35 : 1);
      await this.aplicarUna(a);
      this.an.velocidad = this.rapido ? 2 : 1;
    }
  }
  /** Un enemigo golpea a un héroe que aún puede reaccionar: se pregunta si quiere pararlo. */
  private async golpeEnemigo(a: Extract<Accion, { t: "poder" }>, o: Unidad): Promise<void> {
    if (!this.an.tocar) { await this.an.reproducir(aplicar(this.c, conParada(this.c, a, 2))); return; }
    const u = actor(this.c), ensayo = aplicar(structuredClone(this.c), a), k = ensayo.findIndex((e) => e.t === "tirada" && e.que === "ataque" && e.exito);
    // Solo se pregunta si el golpe va a dar: si falla, no hay nada que parar.
    if (k < 0) { await this.an.reproducir(aplicar(this.c, a)); return; }
    this.an.retener = true; await this.an.reproducir(ensayo.slice(0, k + 1)); this.an.retener = false;
    if (this.cerrada) return;
    if (!leer("dnd-ayuda-parar")) { guardar("dnd-ayuda-parar", "1"); await this.explicar("¡Para el golpe!", "Un anillo se cierra. Toca justo cuando llegue al dorado: tu dado tendrá más suerte.\n\nCada héroe puede parar una vez por ronda."); }
    const quiere = await this.hud.parar(o.nombre, probParar(u, o, 2));
    if (this.cerrada) return;
    const ayuda = quiere ? await this.an.anillo(o.id) : 0;
    if (this.cerrada) return;
    if (!quiere) await this.an.soltar(true);
    await this.an.reproducir(aplicar(this.c, quiere ? { ...a, parar: ayuda } : a).slice(k + 1), true);
  }
  private async aplicarUna(a: Accion): Promise<void> {
    if (a.t === "poder" && a.poder === "golpe" && a.objetivo && actor(this.c).bando === "enemigos") {
      const o = this.c.unidades.find((x) => x.id === a.objetivo)!;
      if (puedeParar(o)) return this.golpeEnemigo(a, o);
    }
    if (a.t === "poder" && this.c.inspiracion > 0 && this.an.tocar && actor(this.c).bando === "heroes") {
      // Ensayamos en una COPIA del combate. Como los dados salen de la semilla, el resultado
      // será el mismo. Si la primera tirada falla, enseñamos hasta ahí y preguntamos.
      const ensayo = aplicar(structuredClone(this.c), a), k = ensayo.findIndex((e) => e.t === "tirada" && e.que === "ataque"), t = ensayo[k];
      if (t?.t === "tirada" && !t.exito) {
        this.an.alFallar = (y) => this.hud.preguntar(y, this.c.inspiracion);
        const repite = await this.an.reproducir(ensayo.slice(0, k + 1));
        this.an.alFallar = undefined;
        if (this.cerrada) return;
        await this.an.reproducir(aplicar(this.c, repite ? { ...a, inspirado: true } : a).slice(k + 1), true);
        return;
      }
    }
    await this.an.reproducir(aplicar(this.c, a));
  }

  private async darControl(u: Unidad): Promise<void> {
    if (this.quienTocaba !== u.id || enUltimaAccion(this.c)) {
      this.quienTocaba = u.id;
      this.an.aviso(enUltimaAccion(this.c) ? "Última acción" : u.nombre, enUltimaAccion(this.c) ? 0xff9a8a : 0xffd76a);
      sonido.impetu();
    }
    this.cursor = { x: u.x, y: u.y };
    void this.an.enfocar(this.an.figuras.get(u.id)!.sprite.x);
    // Cada cosa se explica una sola vez, justo cuando hace falta.
    if (this.c.anuncio && peligro(this.c, u, u) && !leer("dnd-ayuda-rojo")) { guardar("dnd-ayuda-rojo", "1"); await this.explicar("¡Cuidado!", "En el suelo rojo va a caer un golpe enorme.\n\nToca «¡Fuera!» para salir."); }
    if (vivos(this.c, "enemigos").some((e) => tiene(e, "roto")) && !leer("dnd-ayuda-guardia")) { guardar("dnd-ayuda-guardia", "1"); await this.explicar("¡Guardia rota!", "Cada ataque gasta los escudos azules, aunque falles.\n\nSin escudos brilla: ¡tu próximo acierto es crítico!"); }
    if (enUltimaAccion(this.c) && !leer("dnd-ayuda-ultima")) { guardar("dnd-ayuda-ultima", "1"); await this.explicar("Última acción", "Tu héroe ha caído, pero puede dar un golpe más.\n\nLuego levántalo con otro."); }
    if (this.c.impetu >= IMPETU_MAX && !leer("dnd-ayuda-juntos")) { guardar("dnd-ayuda-juntos", "1"); await this.explicar("¡Juntos!", "Habéis llenado la barra.\n\nDos héroes atacan a la vez y hacen muchísimo daño."); }
    if (this.puedeAbsorber(u) && !leer("dnd-ayuda-absorber")) { guardar("dnd-ayuda-absorber", "1"); await this.explicar("¡Absorber!", "Ese enemigo está débil.\n\nAbsórbelo y aprenderás su poder para siempre."); }
    if (this.auto) return this.seguir(); // lo ha encendido mientras leía una explicación
    this.ponerModo({ t: "cartas" });
  }
  private puedeAbsorber(u: Unidad): boolean { return !enUltimaAccion(this.c) && cartasDe(this.c, u).some((k) => k.id === "absorber"); }
  private quienTocaba = "";

  /** Hace una lista de acciones seguidas (acercarse y atacar, por ejemplo). */
  private async hacer(pasos: Accion[]): Promise<void> {
    if (this.modo.t === "espera") return;
    const u = actor(this.c);
    this.ponerModo({ t: "espera" });
    for (const [i, a] of pasos.entries()) {
      // Si por el camino lo han tumbado, el resto del plan ya no vale.
      if (this.c.fin || actor(this.c).id !== u.id || (i > 0 && (u.pg <= 0 || !sigueValiendo(this.c, a)))) break;
      try { await this.aplicarUna(a); } catch (e) { this.an.aviso((e as Error).message, 0xff9a8a); break; }
    }
    void this.seguir();
  }
  private usar(b: Blanco): Promise<void> { return this.hacer(b.pasos); }

  private alEvento(e: Evento): void {
    if (e.t === "turno") { this.ordenVisto = Math.max(0, this.c.orden.indexOf(e.id)); this.pintarOrden(); this.pintarPanel(); }
    if (e.t === "impetu") { this.hud.impetu(e.valor); sonido.impetu(); }
    if (e.t === "morir") this.muertos.add(e.id);
    if (e.t === "morir" || e.t === "caer" || e.t === "levantar" || e.t === "aparece") this.pintarOrden();
    if (e.t === "dano" || e.t === "cura") this.time.delayedCall(60, () => { if (!this.cerrada && this.modo.t === "espera") this.pintarPanel(); });
    if (e.t === "anuncio" || e.t === "anuncioFuera") this.time.delayedCall(1, () => this.pintarZonas());
  }
  private pintarOrden(): void {
    // Los refuerzos ya están en el orden, pero su figura no existe hasta que se anima su llegada.
    const hay = this.c.orden.filter((id) => this.an.figuras.has(id));
    if (hay.length) this.hud.pintarOrden(hay.map((id) => this.an.figuras.get(id)!), Math.max(0, hay.indexOf(this.c.orden[this.ordenVisto])), this.muertos);
  }

  // ---------- modos ----------
  private ponerModo(m: Modo): void {
    this.modo = m;
    const u = actor(this.c);
    if (m.t === "cartas") this.cartas = cartasDe(this.c, u);
    if (m.t === "mas") this.mas = masCartas(this.c, u);
    this.pintarPanel(); this.pintarZonas(); this.pintarCursor();
  }

  private pintarPanel(): void {
    const m = this.modo;
    const id = m.t === "espera" ? this.c.orden[this.ordenVisto] : actor(this.c).id, f = id ? this.an.figuras.get(id) : undefined;
    const e: EstadoPanel = { titulo: "", botones: [] };
    if (f) e.actor = { nombre: f.unidad.nombre, retrato: caraDe(f.unidad), pg: f.pg, pgMax: f.unidad.pgMax, enemigo: f.unidad.bando === "enemigos" };
    if (m.t === "espera") e.titulo = f && f.unidad.bando === "enemigos" ? "Turno del enemigo" : "";
    if (m.t === "espera") e.grupo = [...this.an.figuras.values()].filter((k) => k.unidad.bando === "heroes").map((k) => ({ nombre: k.unidad.nombre, retrato: caraDe(k.unidad), pg: k.pg, pgMax: k.unidad.pgMax, enemigo: false }));
    if (m.t === "cartas") {
      const u = actor(this.c), andar = !enUltimaAccion(this.c) && u.turno.movimiento > 0;
      e.titulo = enUltimaAccion(this.c) ? "Has caído: elige tu último golpe" : u.turno.acciones < 1 ? "Aún puedes hacer algo más" : andar ? "Elige una carta, o toca el suelo azul para moverte" : "Elige una carta";
      e.cartas = this.cartas.map((c, i) => ({ nombre: c.nombre, texto: c.texto, icono: c.icono, gratis: c.gratis, urgente: !!c.urgente, consejo: i === 0 }));
      e.botones = [{ id: "mas", nombre: "Más..." }, { id: "fin", nombre: "Pasar", brilla: !this.cartas.length }];
    }
    if (m.t === "blancos") {
      e.titulo = `${m.carta.nombre}: ¿a quién?`;
      e.blancos = m.carta.blancos.slice(0, 4).map((b, i) => {
        const o = this.c.unidades.find((x) => x.id === b.id)!;
        return { nombre: o.nombre, retrato: caraDe(o), pg: o.pg, pgMax: o.pgMax, prob: o.bando === "enemigos" ? b.prob : undefined, roto: tiene(o, "roto"), consejo: i === 0 };
      });
      e.botones = [{ id: "atras", nombre: "Volver" }];
    }
    if (m.t === "suelo") { e.titulo = `${m.carta.nombre}: toca una casilla`; e.botones = [{ id: "atras", nombre: "Volver" }]; }
    if (m.t === "mas") {
      e.lista = this.mas.map((c) => ({ nombre: c.nombre, texto: c.texto, icono: c.icono, gratis: c.gratis, urgente: false, consejo: false, apagada: !!c.no }));
      e.botones = [{ id: "atras", nombre: "Volver" }];
    }
    this.hud.pintar(e);
  }

  private elegirCarta(k: Carta | undefined): void {
    if (!k || this.modo.t === "espera") return;
    if (k.libre) { this.ponerModo({ t: "suelo", carta: k }); return; }
    // Si solo hay una opción, no hace falta preguntar.
    if (k.blancos.length === 1) { void this.usar(k.blancos[0]); return; }
    if (k.blancos.length) this.ponerModo({ t: "blancos", carta: k });
  }

  // ---------- tocar el tablero ----------
  private tocar(p: Casilla): void {
    const m = this.modo, u = actor(this.c);
    const o = unidadEn(this.c, p) ?? this.c.unidades.find((x) => !x.muerto && misma(x, p));
    if (m.t === "blancos") {
      const b = o && m.carta.blancos.find((x) => x.id === o.id);
      if (b) void this.usar(b); else this.ponerModo({ t: "cartas" });
    } else if (m.t === "suelo") {
      if (objetivos(this.c, u, m.carta.libre!).casillas.some((q) => misma(q, p))) void this.hacer([{ t: "poder", poder: m.carta.id, casilla: { ...p } }]);
      else sonido.fallo();
    } else if (m.t === "mas") this.ponerModo({ t: "cartas" });
    else if (m.t === "cartas") {
      if (o && o.bando === "enemigos") { // tocar a un enemigo = atacarle
        const b = this.cartas.find((k) => k.id === "atacar")?.blancos.find((x) => x.id === o.id);
        if (b) void this.usar(b); else { this.an.aviso("No llegas a ese", 0xff9a8a); sonido.fallo(); }
      } else if (!enUltimaAccion(this.c) && destinos(this.c, u).some((d) => misma(d, p))) void this.hacer([{ t: "mover", a: { ...p } }]);
    }
  }

  private caja(g: Phaser.GameObjects.Graphics, p: Casilla, color: number, relleno: number, borde: number): void {
    const x = p.x * TX, y = ORIGEN_Y + p.y * TY;
    g.fillStyle(color, relleno).fillRect(x + 1, y + 1, TX - 2, TY - 2);
    g.lineStyle(1, color, borde).strokeRect(x + 1.5, y + 1.5, TX - 3, TY - 3);
  }
  private pintarZonas(): void {
    const g = this.zonas.clear(), m = this.modo;
    this.flechas.forEach((f) => { this.tweens.killTweensOf(f); f.destroy(); }); this.flechas = [];
    if (this.an.anuncio) for (const p of this.an.anuncio.casillas) { // rayas rojas: ahí caerá el golpe
      this.caja(g, p, 0xe03020, 0.3, 0.9);
      const x = p.x * TX, y = ORIGEN_Y + p.y * TY;
      g.lineStyle(2, 0xff5a40, 0.65);
      for (let k = 6; k < TX + TY - 4; k += 10) g.lineBetween(x + Math.max(2, k - TY + 2), y + Math.min(TY - 2, k), x + Math.min(TX - 2, k), y + Math.max(2, k - TX + 2));
    }
    if (m.t === "espera") return;
    const u = actor(this.c);
    if (m.t === "cartas" && !enUltimaAccion(this.c)) for (const p of destinos(this.c, u)) this.caja(g, p, 0x5a9cff, 0.14, 0.38);
    if (m.t === "suelo") for (const p of objetivos(this.c, u, m.carta.libre!).casillas) this.caja(g, p, 0xb080ff, 0.3, 0.8);
    for (const q of ocupa(u)) this.caja(g, q, 0xffd76a, 0.3, 1);
    if (m.t === "blancos") for (const b of m.carta.blancos) {
      const o = this.c.unidades.find((x) => x.id === b.id)!, f = this.an.figuras.get(o.id)!, color = o.bando === "heroes" ? 0x60d070 : 0xff4a3a;
      for (const q of ocupa(o)) this.caja(g, q, color, 0.4, 1);
      const a = this.add.image(f.cima.x, Math.max(16, f.cima.y - 10), "iconos", 6).setFlipY(true).setTint(o.bando === "heroes" ? 0xa0ffa0 : 0xffffff).setDepth(520);
      this.mundo.add(a); this.flechas.push(a);
      this.tweens.add({ targets: a, y: a.y - 6, duration: 300, yoyo: true, repeat: -1, ease: "Sine.InOut" });
    }
  }
  private pintarCursor(): void {
    const g = this.marca.clear(), m = this.modo, p = this.cursor;
    if (m.t === "espera" || m.t === "mas" || (!this.conTeclado && this.sys.game.device.input.touch)) return;
    const u = actor(this.c), o = unidadEn(this.c, p), t = o?.tam ?? 1, x = (o ?? p).x * TX, y = ORIGEN_Y + (o ?? p).y * TY, w = TX * t, h = TY * t;
    g.lineStyle(2, 0xffffff, 1);
    for (const [cx, cy, sx, sy] of [[x + 1, y + 1, 1, 1], [x + w - 1, y + 1, -1, 1], [x + 1, y + h - 1, 1, -1], [x + w - 1, y + h - 1, -1, -1]])
      g.lineBetween(cx, cy, cx + 8 * sx, cy).lineBetween(cx, cy, cx, cy + 7 * sy);
    if (m.t !== "cartas" || o || enUltimaAccion(this.c)) return;
    const ruta = camino(this.c, u, p), mal = this.golpeado(u, ruta) || ruta.some((q) => this.c.lava.some((l) => misma(l, q)));
    g.fillStyle(mal ? 0xff6a5a : 0xffffff, 0.9);
    for (const q of ruta) g.fillRect(q.x * TX + 14, ORIGEN_Y + q.y * TY + 10, 4, 4);
  }
  /** ¿Te golpearán al alejarte por ese camino? Entonces la ruta se pinta en rojo. */
  private golpeado(u: Unidad, ruta: Casilla[]): boolean {
    if (tiene(u, "destrabado") || tiene(u, "escondido") || tiene(u, "invisible")) return false;
    const todo = [{ x: u.x, y: u.y }, ...ruta];
    return vivos(this.c, "enemigos").some((e) => e.reaccion && !e.ataques[0].distancia
      && todo.some((q, i) => i > 0 && separacion(u, e, todo[i - 1]) <= e.ataques[0].alcance && separacion(u, e, q) > e.ataques[0].alcance));
  }

  // ---------- ratón, dedo y teclado ----------
  private casillaDe(p: Phaser.Input.Pointer): Casilla | undefined {
    const v = this.hud.plano.vista;
    if (p.x < v.x * escala || p.y < v.y * escala || p.x >= (v.x + v.w) * escala || p.y >= (v.y + v.h) * escala) return undefined;
    const q = this.cameras.main.getWorldPoint(p.x, p.y);
    const suelo = { x: Math.floor(q.x / TX), y: Math.floor((q.y - ORIGEN_Y) / TY) };
    const enSuelo = suelo.x >= 0 && suelo.x < this.c.ancho && suelo.y >= 0 && suelo.y < this.c.alto;
    const m = this.modo, u = actor(this.c), alli = enSuelo && unidadEn(this.c, suelo);
    if (alli) return { x: alli.x, y: alli.y };
    // Si no hay nadie en esa casilla, quizá señala el cuerpo de alguien. Al elegir a quién, eso manda.
    const andable = enSuelo && m.t === "cartas" && destinos(this.c, u).some((d) => misma(d, suelo));
    if (m.t !== "suelo") {
      const f = [...this.an.figuras.values()].filter((k) => !k.muerta && !k.unidad.muerto && k.toca(q.x, q.y) && (m.t === "blancos" || k.unidad.bando === "enemigos"))
        .sort((a, b) => b.sprite.y - a.sprite.y).find((k) => k.unidad.tam === 1 || !andable);
      if (f) return { x: f.unidad.x, y: f.unidad.y };
    }
    return enSuelo ? suelo : undefined;
  }
  private controles(): void {
    this.input.on("pointerdown", (p: Phaser.Input.Pointer, sobre: unknown[]) => {
      activarSonido();
      if (this.an.alTocar && !sobre.length) { this.an.alTocar(); this.arrastre = undefined; return; }
      this.arrastre = { x: p.x, y: p.y, movido: false, ui: sobre.length > 0 };
    });
    this.input.on("pointermove", (p: Phaser.Input.Pointer, sobre: unknown[]) => {
      const a = this.arrastre;
      // De pie no cabe todo el tablero: se arrastra con el dedo para mirar.
      if (a && p.isDown && !a.ui && this.hud.plano.vertical && (a.movido || Math.abs(p.x - a.x) > 9 * escala)) { this.an.arrastrar(p.x - a.x); a.x = p.x; a.movido = true; return; }
      if (this.modo.t === "espera" || this.modo.t === "mas" || this.ventanaAbierta || p.wasTouch || sobre.length) return;
      const q = this.casillaDe(p);
      if (q && !misma(q, this.cursor)) { this.cursor = q; this.pintarCursor(); }
    });
    this.input.on("pointerup", (p: Phaser.Input.Pointer) => {
      const a = this.arrastre;
      this.arrastre = undefined;
      if (!a || a.movido || a.ui || this.modo.t === "espera" || this.ventanaAbierta) return;
      const q = this.casillaDe(p);
      if (q) { this.cursor = q; this.tocar(q); }
    });
    this.input.keyboard?.on("keydown", (e: KeyboardEvent) => {
      activarSonido();
      const k = e.key.toLowerCase(), ok = k === "e" || k === "enter" || k === " ";
      if (ok || k === "tab" || k.startsWith("arrow")) e.preventDefault();
      if (this.hud.responder && (ok || k === "escape")) { this.hud.responder(ok); return; }
      if (this.an.alTocar && ok) { this.an.alTocar(); return; }
      if (this.modo.t === "espera" || this.ventanaAbierta) return;
      const n = Number(k);
      const d = ({ w: [0, -1], arrowup: [0, -1], s: [0, 1], arrowdown: [0, 1], a: [-1, 0], arrowleft: [-1, 0], d: [1, 0], arrowright: [1, 0] } as Record<string, number[]>)[k];
      if (n >= 1 && n <= 6) this.pulsarNumero(n - 1);
      else if (k === "tab") this.hud.marcar(this.hud.marcada + 1);
      else if (k === "escape") this.ponerModo({ t: "cartas" });
      else if (d && this.modo.t !== "mas") {
        this.conTeclado = true;
        const q = { x: this.cursor.x + d[0], y: this.cursor.y + d[1] };
        if (q.x >= 0 && q.y >= 0 && q.x < this.c.ancho && q.y < this.c.alto) { this.cursor = q; this.pintarCursor(); }
      } else if (ok) {
        const u = actor(this.c);
        if (this.conTeclado && !misma(this.cursor, u)) this.tocar(this.cursor); else this.pulsarNumero(this.hud.marcada);
      }
    });
  }
  private pulsarNumero(i: number): void {
    if (this.modo.t === "cartas") this.elegirCarta(this.cartas[i]);
    else if (this.modo.t === "blancos" && this.modo.carta.blancos[i]) void this.usar(this.modo.carta.blancos[i]);
  }

  // ---------- ventanas ----------
  private explicar(t: string, c: string): Promise<void> {
    return new Promise((si) => this.abrirVentana(t, c, [{ nombre: () => "¡Vale!", al: si }]));
  }
  private opciones(): void {
    if (this.ventanaAbierta || this.an.alTocar || this.hud.responder) return;
    this.abrirVentana("Opciones", "", [
      { nombre: () => `Sonido: ${estaMudo() ? "no" : "sí"}`, cierra: false, al: () => { silenciar(!estaMudo()); guardar("dnd-mudo", estaMudo() ? "si" : "no"); } },
      { nombre: () => `Música: ${hayMusica() ? "sí" : "no"}`, cierra: false, al: () => { ponerMusica(!hayMusica()); guardar("dnd-musica", hayMusica() ? "si" : "no"); } },
      { nombre: () => `Temblor: ${this.an.temblor ? "sí" : "no"}`, cierra: false, al: () => { this.an.temblor = !this.an.temblor; guardar("dnd-temblor", this.an.temblor ? "si" : "no"); } },
      { nombre: () => `Dado: ${leer("dnd-dado") === "solo" ? "solo" : "tú"}`, cierra: false, al: () => { guardar("dnd-dado", leer("dnd-dado") === "solo" ? "tocar" : "solo"); this.ajustar(); } },
      { nombre: () => "Ayuda", al: () => this.time.delayedCall(60, () => void this.explicar("Cómo se juega", AYUDA)) },
      { nombre: () => (this.externo ? "Rendirse" : this.partida ? "Salir" : "Menú"), al: () => { if (this.externo) { this.c.fin = "enemigos"; this.externo.alAcabar(this.c); } else this.scene.start(this.partida ? "EscenaExpedicion" : "EscenaMenu"); } },
      { nombre: () => "Seguir", al: () => undefined },
    ]);
  }
  private abrirVentana(t: string, c: string, b: BotonVentana[]): void {
    this.ventanaAbierta = true;
    const abre = (): (() => void) => ventana(this, this.capaHud, this.hud.plano.ancho, this.hud.plano.alto, t, c, b.map((x) => ({ ...x, al: () => { if (x.cierra !== false) this.time.delayedCall(30, () => { this.ventanaAbierta = false; }); x.al(); } })));
    let quita = abre();
    this.rehacerVentana = () => { quita(); quita = abre(); };
  }

  private async terminar(): Promise<void> {
    this.ponerModo({ t: "espera" });
    paralaMusica();
    const gana = this.c.fin === "heroes";
    await this.an.espera(400);
    if (this.cerrada) return;
    if (this.externo) {
      if (gana) sonido.victoria(); else sonido.derrota();
      this.an.aviso(gana ? "¡Victoria!" : "Has caído", gana ? 0xffd76a : 0xff8a7a);
      await this.an.espera(1100);
      if (!this.cerrada) this.externo.alAcabar(this.c);
      return;
    }
    if (this.partida) {
      const f = leerFaro();
      if (gana) sonido.victoria(); else sonido.derrota();
      const botin = gana ? ganar(this.partida, f, this.c) : undefined, fin = gana ? undefined : perder(this.partida, f);
      guardarFaro(f); guardarPartida(this.partida);
      this.an.aviso(gana ? "¡Victoria!" : "Habéis caído", gana ? 0xffd76a : 0xff8a7a);
      await this.an.espera(1100);
      if (!this.cerrada) this.scene.start("EscenaExpedicion", { botin, derrota: fin, partida: this.partida });
      return;
    }
    if (gana) { sonido.victoria(); guardar(`dnd-hecho-${this.encuentro}`, "1"); } else sonido.derrota();
    const caidos = this.c.unidades.filter((u) => u.bando === "heroes" && u.pg <= 0).length;
    const sigue = { entrenamiento: "escaramuza", escaramuza: "coloso" }[this.encuentro as "escaramuza"];
    const ir = (encuentro: string) => () => this.scene.start("EscenaCombate", { encuentro, dificultad: this.dificultad });
    this.abrirVentana(gana ? "¡Victoria!" : "Derrota", gana ? (caidos ? "Por los pelos, pero lo habéis logrado." : "¡Y todos en pie!") : "Haz caso a la estrella y levanta a los caídos.", [
      ...(gana && sigue ? [{ nombre: () => "Siguiente", al: ir(sigue) }] : []),
      { nombre: () => "Otra vez", al: ir(this.encuentro) },
      { nombre: () => "Menú", al: () => this.scene.start("EscenaMenu") },
    ]);
  }
}

