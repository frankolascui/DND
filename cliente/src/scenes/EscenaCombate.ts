// ============================================================
// ESCENA DE COMBATE
// Une las tres piezas: el MOTOR (reglas), el ANIMADOR (lo que se ve)
// y el HUD (los botones). El ciclo es siempre el mismo:
//   1. alguien decide una acción (el jugador o la IA)
//   2. el motor la aplica y devuelve una lista de eventos
//   3. el animador la reproduce
//   4. vuelta a empezar
// ============================================================
import Phaser from "phaser";
import { crearCombate } from "../combate/encuentros";
import { decidirEnemigo, decidirHeroe } from "../combate/ia";
import { camino, cono, destinos, misma, ocupa, separacion, unidadEn } from "../combate/mapa";
import { actor, aplicar, ataqueRapido, empezar, enUltimaAccion, NOMBRE_CONJUNTO, objetivosAhora, parejaDe, parejas, turnoVacio } from "../combate/motor";
import { impedimento, objetivos, poder, poderesDe, zonaObjeto, type Poder } from "../combate/poderes";
import { balance, COSTE, enPie, IMPETU_MAX, probabilidad, signo, tiene, vivos } from "../combate/reglas";
import type { Accion, Casilla, Combate, Evento, Unidad } from "../combate/tipos";
import { Animador } from "../combate/vista/Animador";
import { cargarArte, RETRATO } from "../combate/vista/arte";
import { Figura, ORIGEN_Y, TX, TY } from "../combate/vista/Figura";
import { Hud, MENU, ventana, Boton, type BotonMenu } from "../combate/vista/Hud";
import { activarSonido, estaMudo, silenciar, sonido } from "../combate/vista/sonido";

/** Qué está haciendo el jugador ahora mismo. */
type Modo =
  | { t: "espera" }                              // se anima algo o juega la IA
  | { t: "libre" }                               // puede moverse, atacar o abrir el menú
  | { t: "lista"; grupo: BotonMenu; poderes: Poder[] }
  | { t: "apunta"; poder: Poder }
  | { t: "ahora"; aliado?: Unidad }
  | { t: "conjunto"; objetivo?: Unidad };

const AYUDA = "Te toca con tus cuatro héroes, uno por turno. Azul: a dónde llegas. Pulsa un enemigo para atacarle o abre el menú. "
  + "Rojo rayado: ahí caerá un golpe en el próximo turno del jefe, sal de ahí. Pelear en equipo llena el Ímpetu.\n\n"
  + "Teclado: WASD cursor, E confirmar, Esc atrás, 1-6 menú.";

export class EscenaCombate extends Phaser.Scene {
  private c!: Combate;
  private an!: Animador;
  private hud!: Hud;
  private lista = false;                          // true cuando todo está montado
  private modo: Modo = { t: "espera" };
  private cursor: Casilla = { x: 4, y: 3 };
  private zonas!: Phaser.GameObjects.Graphics;
  private marca!: Phaser.GameObjects.Graphics;
  private capaHud!: Phaser.GameObjects.Layer;
  private heroico = false;
  private auto = false;
  private ordenVisto = 0;
  private muertos = new Set<string>();
  private encuentro = "escaramuza";
  private cerrada = false;
  private ventanaAbierta = false;

  constructor() { super("EscenaCombate"); }

  init(d: { encuentro?: string }): void {
    this.encuentro = d.encuentro ?? "escaramuza";
    this.modo = { t: "espera" }; this.heroico = false; this.auto = false; this.ordenVisto = 0;
    this.muertos = new Set(); this.cerrada = false; this.ventanaAbierta = false; this.lista = false;
  }

  async create(): Promise<void> {
    this.scale.setGameSize(640, 360);
    this.events.once("shutdown", () => { this.cerrada = true; });
    await cargarArte(this);
    if (this.cerrada) return;

    const mundo = this.add.layer(), encima = this.add.layer();
    this.capaHud = encima;
    // Dos cámaras: la del mundo tiembla y hace zoom; la del HUD se queda quieta.
    const camHud = this.cameras.add(0, 0, 640, 360);
    camHud.setBackgroundColor("rgba(0,0,0,0)");
    this.cameras.main.setBounds(0, 0, 640, 360);
    encima.cameraFilter |= this.cameras.main.id;
    mundo.cameraFilter |= camHud.id;

    this.c = crearCombate(this.encuentro, Math.floor(Math.random() * 2 ** 31));
    this.hud = new Hud(this, encima, { menu: (id) => this.pulsarMenu(id), especial: (i) => this.pulsarEspecial(i) });
    this.an = new Animador(this, this.c, mundo, encima, { alEvento: (e) => this.alEvento(e), registrar: (t) => this.hud.registrar(t) });
    this.an.montar((u) => new Figura(this, mundo, u));
    this.zonas = this.add.graphics().setDepth(0.8); this.marca = this.add.graphics().setDepth(1.5);
    mundo.add([this.zonas, this.marca]);
    this.botonesDeArriba();
    this.controles();
    const jefe = this.c.unidades.find((u) => u.clase === "coloso");
    if (jefe) this.hud.ponerJefe(this.an.figuras.get(jefe.id)!);
    this.refrescarPanel();
    this.lista = true;

    if (jefe) await this.an.entradaDelJefe(jefe.id);
    if (this.cerrada) return;
    if (!leer("dnd-ayuda-combate")) { guardar("dnd-ayuda-combate", "1"); await new Promise<void>((si) => this.abrirVentana("Cómo se juega", AYUDA, [{ nombre: () => "Empezar", al: () => si() }])); }
    const ev = empezar(this.c);
    await this.an.reproducir(ev);
    void this.seguir();
  }

  update(): void {
    if (!this.lista) return;
    this.hud.actualizar();
    this.an.destapar();
  }

  // ---------- el ciclo del combate ----------
  private async seguir(): Promise<void> {
    while (!this.cerrada) {
      if (this.c.fin) return this.terminar();
      const u = actor(this.c);
      if (u.bando === "heroes" && !this.auto) { this.darControl(u); return; }
      this.ponerModo({ t: "espera" });
      const a = u.bando === "heroes" ? decidirHeroe(this.c, u) : decidirEnemigo(this.c, u);
      await this.an.reproducir(aplicar(this.c, a));
      if (a.t !== "fin") await this.an.espera(90);
    }
  }
  private darControl(u: Unidad): void {
    const f = this.an.figuras.get(u.id)!;
    this.cursor = { x: u.x, y: u.y };
    if (enUltimaAccion(this.c)) { this.an.aviso("Última acción", 0xff9a8a); sonido.aviso(); }
    f.colocar();
    this.ponerModo({ t: "libre" });
  }
  private async hacer(a: Accion): Promise<void> {
    if (this.modo.t === "espera") return;
    let ev: Evento[];
    try { ev = aplicar(this.c, a); } catch (e) { this.hud.decir((e as Error).message); sonido.fallo(); return; }
    this.heroico = false;
    this.ponerModo({ t: "espera" });
    await this.an.reproducir(ev);
    void this.seguir();
  }

  private alEvento(e: Evento): void {
    if (e.t === "turno") { this.ordenVisto = Math.max(0, this.c.orden.indexOf(e.id)); this.pintarOrden(); this.refrescarPanel(); }
    if (e.t === "ronda") this.hud.ponerRonda(e.ronda);
    if (e.t === "impetu") { this.hud.impetu(e.valor); sonido.impetu(); }
    if (e.t === "texto") this.hud.registrar(e.texto);
    if (e.t === "morir") this.muertos.add(e.id);
    if (e.t === "morir" || e.t === "caer" || e.t === "levantar") this.pintarOrden();
    if (e.t === "anuncio" || e.t === "anuncioFuera") this.time.delayedCall(1, () => this.pintarZonas());
  }
  private pintarOrden(): void {
    if (this.c.orden.length) this.hud.pintarOrden(this.c.orden.map((id) => this.an.figuras.get(id)!), this.ordenVisto, this.muertos);
  }

  // ---------- quién juega ----------
  /** En la última acción el héroe está a 0: para el menú fingimos que tiene una acción. */
  private yo(): Unidad {
    const u = actor(this.c);
    return enUltimaAccion(this.c) ? { ...u, pg: 1, turno: { ...turnoVacio(), acciones: 1 } } : u;
  }
  private get basico(): Poder { return poder(ataqueRapido(this.yo())); }

  private ponerModo(m: Modo): void {
    this.modo = m;
    if (m.t !== "lista") this.hud.cerrarLista();
    this.refrescarPanel(); this.pintarZonas(); this.pintarCursor();
    const T: Partial<Record<Modo["t"], string>> = {
      ahora: m.t === "ahora" && m.aliado ? `${m.aliado.nombre}: elige un enemigo para atacar o una casilla para moverse` : "¡Ahora! Elige a qué aliado le das un turno rápido",
      conjunto: m.t === "conjunto" && m.objetivo ? "Elige con quién haces el golpe conjunto" : "Golpe conjunto: elige al enemigo",
    };
    this.hud.decir(m.t === "apunta" ? `${m.poder.nombre}: elige ${{ enemigo: "un enemigo", aliado: "un aliado", casilla: "una casilla", cono: "hacia dónde", objeto: "qué tirar", yo: "" }[m.poder.apunta]}`
      : m.t === "libre" && enUltimaAccion(this.c) ? "Has caído. Te queda una última acción, con ventaja" : T[m.t] ?? "");
  }

  private refrescarPanel(): void {
    const m = this.modo;
    if (m.t === "espera") {
      this.hud.menu(new Set(MENU.map((x) => x.id)));
      this.hud.especial([true, true, true], [false, false, false]);
      const id = this.c.orden[this.ordenVisto], f = id ? this.an.figuras.get(id) : undefined;
      if (f) this.actorEnPanel(f.unidad, f.pg); else this.hud.mostrarActor();
      return;
    }
    const u = this.yo(), ultima = enUltimaAccion(this.c);
    this.actorEnPanel(u, ultima ? 0 : u.pg);
    const off = new Set<BotonMenu>();
    for (const b of MENU) if (b.id !== "fin" && !this.delGrupo(u, b.id).some((p) => !impedimento(this.c, u, p))) off.add(b.id);
    const nada = off.size === 5 && !destinos(this.c, actor(this.c)).length;
    this.hud.menu(off, m.t === "lista" ? m.grupo : m.t === "apunta" ? m.poder.grupo : undefined, nada);
    const i = this.c.impetu;
    this.hud.especial([i < COSTE.heroico || u.turno.acciones < 1, ultima || i < COSTE.ahora, ultima || i < IMPETU_MAX || this.c.conjuntoUsado || u.turno.acciones < 1 || !parejas(this.c, u).length],
      [this.heroico, m.t === "ahora", m.t === "conjunto"]);
  }
  private actorEnPanel(u: Unidad, pg: number): void {
    this.hud.mostrarActor({ nombre: u.nombre, retrato: RETRATO[u.clase], pg, pgMax: u.pgMax, temp: u.pgTemp, mov: u.turno.movimiento, accion: u.turno.acciones,
      adicional: u.turno.adicional, espacios: u.espacios, ultima: this.modo.t !== "espera" && enUltimaAccion(this.c), enemigo: u.bando === "enemigos" });
  }
  private delGrupo(u: Unidad, g: BotonMenu): Poder[] { return poderesDe(u).filter((p) => p.grupo === g); }

  // ---------- menú ----------
  private pulsarMenu(id: BotonMenu): void {
    if (this.modo.t === "espera" || this.ventanaAbierta) return;
    if (id === "fin") { void this.hacer({ t: "fin" }); return; }
    if (this.modo.t === "lista" && this.modo.grupo === id) { this.ponerModo({ t: "libre" }); return; }
    const u = this.yo(), lista = this.delGrupo(u, id);
    this.ponerModo({ t: "lista", grupo: id, poderes: lista });
    this.hud.abrirLista(MENU.findIndex((m) => m.id === id), lista.map((p) => ({
      nombre: p.nombre, texto: p.texto, no: impedimento(this.c, u, p),
      coste: `${p.coste === "accion" ? "Acción" : "Adicional"}${p.espacio ? ` · Esp ${p.espacio}` : p.uso ? ` · x${u.usos[p.uso] ?? 0}` : ""}`,
    })), (i) => this.elegirPoder(lista[i]));
  }
  private elegirPoder(p: Poder): void {
    const no = impedimento(this.c, this.yo(), p);
    if (no) { this.hud.decir(no); sonido.fallo(); return; }
    if (p.apunta === "yo") { void this.hacer({ t: "poder", poder: p.id }); return; }
    this.ponerModo({ t: "apunta", poder: p });
    this.saltarObjetivo(0);
  }
  private pulsarEspecial(i: number): void {
    if (this.modo.t === "espera" || this.ventanaAbierta) return;
    if (i === 0) {
      this.heroico = !this.heroico;
      this.refrescarPanel();
      this.hud.decir(this.heroico ? "Golpe heroico: si tu próximo ataque acierta, hace mucho más daño" : "");
    }
    if (i === 1) this.ponerModo(this.modo.t === "ahora" ? { t: "libre" } : { t: "ahora" });
    if (i === 2) this.ponerModo(this.modo.t === "conjunto" ? { t: "libre" } : { t: "conjunto" });
  }

  // ---------- a dónde se puede apuntar ----------
  private opciones(): Casilla[] {
    const m = this.modo, u = m.t === "espera" ? undefined : this.yo();
    const de = (ids: string[]) => ids.map((id) => this.c.unidades.find((x) => x.id === id)!).map((x) => ({ x: x.x, y: x.y }));
    if (!u) return [];
    if (m.t === "apunta") { const o = objetivos(this.c, u, m.poder); return [...de(o.ids), ...o.casillas]; }
    if (m.t === "ahora") return m.aliado ? de(objetivosAhora(this.c, m.aliado).map((o) => o.id)) : vivos(this.c, "heroes").filter((h) => h.id !== u.id).map((h) => ({ x: h.x, y: h.y }));
    if (m.t === "conjunto") return m.objetivo ? parejas(this.c, u, m.objetivo).map((h) => ({ x: h.x, y: h.y }))
      : vivos(this.c, "enemigos").filter((e) => parejas(this.c, u, e).length).map((e) => ({ x: e.x, y: e.y }));
    return [];
  }
  private saltarObjetivo(paso: number): void {
    const o = this.opciones();
    if (!o.length) return;
    const i = o.findIndex((p) => misma(p, this.cursor));
    const k = i < 0 ? 0 : (i + paso + o.length) % o.length;
    this.cursor = { ...o[k] };
    this.pintarCursor();
  }

  /** Pulsar sobre una casilla (con ratón, dedo o tecla E). */
  private confirmar(): void {
    const m = this.modo, p = this.cursor;
    if (m.t === "espera" || this.ventanaAbierta) return;
    if (m.t === "lista") { this.ponerModo({ t: "libre" }); return; }
    const u = this.yo(), otro = unidadEn(this.c, p) ?? this.c.unidades.find((x) => !x.muerto && misma(x, p));
    const heroico = this.heroico && this.c.impetu >= COSTE.heroico;
    if (m.t === "libre") {
      if (otro && otro.bando === "enemigos") {
        const b = this.ataqueLibre(u, otro);
        if (b) void this.hacer({ t: "poder", poder: b.id, objetivo: otro.id, heroico });
        else { this.hud.decir(impedimento(this.c, u, this.basico) ?? "No llegas a ese enemigo"); sonido.fallo(); }
      } else if (!enUltimaAccion(this.c) && destinos(this.c, u).some((d) => misma(d, p))) void this.hacer({ t: "mover", a: { ...p } });
      return;
    }
    const vale = (id?: string) => !!id;
    if (m.t === "apunta") {
      const o = objetivos(this.c, u, m.poder);
      if (otro && o.ids.includes(otro.id)) void this.hacer({ t: "poder", poder: m.poder.id, objetivo: otro.id, heroico });
      else {
        const q = m.poder.apunta === "cono" ? { x: u.x + Math.sign(p.x - u.x), y: u.y + Math.sign(p.y - u.y) } : p;
        if (o.casillas.some((k) => misma(k, q))) void this.hacer({ t: "poder", poder: m.poder.id, casilla: { ...q } });
        else sonido.fallo();
      }
    } else if (m.t === "ahora") {
      if (!m.aliado) { if (otro && otro.bando === "heroes" && enPie(otro) && otro.id !== u.id) this.ponerModo({ t: "ahora", aliado: otro }); else sonido.fallo(); }
      else if (vale(otro?.id) && objetivosAhora(this.c, m.aliado).some((o) => o.id === otro!.id)) void this.hacer({ t: "ahora", aliado: m.aliado.id, objetivo: otro!.id });
      else if (destinos(this.c, m.aliado, m.aliado.mov).some((d) => misma(d, p))) void this.hacer({ t: "ahora", aliado: m.aliado.id, a: { ...p } });
      else sonido.fallo();
    } else if (m.t === "conjunto") {
      if (!m.objetivo) { if (otro && otro.bando === "enemigos" && parejas(this.c, u, otro).length) { this.ponerModo({ t: "conjunto", objetivo: otro }); this.saltarObjetivo(0); } else sonido.fallo(); }
      else if (otro && parejas(this.c, u, m.objetivo).includes(otro)) void this.hacer({ t: "conjunto", aliado: otro.id, objetivo: m.objetivo.id });
      else sonido.fallo();
    }
  }
  private ataqueLibre(u: Unidad, o: Unidad): Poder | undefined {
    // Al pulsar un enemigo usamos el ataque normal, o el de lejos si no llegas.
    const lista = [this.basico, ...this.delGrupo(u, "atacar").filter((p) => p.coste === "accion" && p.id !== "empujar" && p !== this.basico)];
    return lista.find((p) => !impedimento(this.c, u, p) && objetivos(this.c, u, p).ids.includes(o.id));
  }
  private atras(): void {
    if (this.modo.t === "espera") return;
    if (this.modo.t === "apunta") this.pulsarMenu(this.modo.poder.grupo);
    else this.ponerModo({ t: "libre" });
  }

  // ---------- dibujar casillas ----------
  private caja(g: Phaser.GameObjects.Graphics, p: Casilla, color: number, relleno: number, borde: number): void {
    const x = p.x * TX, y = ORIGEN_Y + p.y * TY;
    g.fillStyle(color, relleno).fillRect(x + 1, y + 1, TX - 2, TY - 2);
    g.lineStyle(1, color, borde).strokeRect(x + 1.5, y + 1.5, TX - 3, TY - 3);
  }
  private pintarZonas(): void {
    const g = this.zonas.clear(), m = this.modo;
    if (this.an.anuncio) for (const p of this.an.anuncio.casillas) { // rayas rojas: zona del golpe anunciado
      this.caja(g, p, 0xe03020, 0.3, 0.9);
      const x = p.x * TX, y = ORIGEN_Y + p.y * TY;
      g.lineStyle(2, 0xff5a40, 0.65);
      for (let k = 6; k < TX + TY - 4; k += 10) g.lineBetween(x + Math.max(2, k - TY + 2), y + Math.min(TY - 2, k), x + Math.min(TX - 2, k), y + Math.max(2, k - TX + 2));
    }
    if (m.t === "espera") return;
    const u = this.yo();
    if ((m.t === "libre" || m.t === "lista") && !enUltimaAccion(this.c)) for (const p of destinos(this.c, u)) this.caja(g, p, 0x5a9cff, 0.2, 0.5);
    if (m.t === "ahora" && m.aliado) for (const p of destinos(this.c, m.aliado, m.aliado.mov)) this.caja(g, p, 0xffb030, 0.18, 0.5);
    const amigo = m.t === "apunta" ? m.poder.apunta === "aliado" : m.t === "ahora" ? !m.aliado : m.t === "conjunto" && !!m.objetivo;
    for (const p of this.opciones()) {
      const o = unidadEn(this.c, p) ?? this.c.unidades.find((x) => !x.muerto && misma(x, p));
      const casilla = m.t === "apunta" && m.poder.apunta !== "enemigo" && m.poder.apunta !== "aliado";
      for (const q of o && !casilla ? ocupa(o) : [p]) this.caja(g, q, casilla ? 0xb080ff : amigo ? 0x60d070 : 0xff4a3a, 0.32, 1);
    }
    for (const q of ocupa(u)) this.caja(g, q, 0xffd76a, 0.25, 1);
  }

  private pintarCursor(): void {
    const g = this.marca.clear(), m = this.modo, p = this.cursor;
    this.hud.quitarFicha();
    if (m.t === "espera" || m.t === "lista") return;
    const u = this.yo();
    const o = unidadEn(this.c, p) ?? this.c.unidades.find((x) => !x.muerto && misma(x, p));
    // Esquinas blancas alrededor de lo señalado.
    const t = o?.tam ?? 1, x = (o ?? p).x * TX, y = ORIGEN_Y + (o ?? p).y * TY, w = TX * t, h = TY * t;
    g.lineStyle(2, 0xffffff, 1);
    for (const [cx, cy, sx, sy] of [[x + 1, y + 1, 1, 1], [x + w - 1, y + 1, -1, 1], [x + 1, y + h - 1, 1, -1], [x + w - 1, y + h - 1, -1, -1]])
      g.lineBetween(cx, cy, cx + 8 * sx, cy).lineBetween(cx, cy, cx, cy + 7 * sy);

    const ruta = m.t === "libre" && !enUltimaAccion(this.c) && !o ? camino(this.c, u, p) : m.t === "ahora" && m.aliado && !o ? camino(this.c, m.aliado, p, m.aliado.mov) : [];
    if (ruta.length) {
      const quien = m.t === "ahora" ? m.aliado! : u;
      g.fillStyle(0xffffff, 0.85);
      for (const q of ruta) g.fillRect(q.x * TX + 14, ORIGEN_Y + q.y * TY + 10, 4, 4);
      const golpea = this.quienGolpea(quien, ruta), quema = ruta.some((q) => this.c.lava.some((l) => misma(l, q)));
      const zona = this.an.anuncio?.casillas.some((q) => misma(q, p));
      const avisos: [string, number][] = [];
      if (golpea.length) avisos.push([`Te golpeará al salir: ${golpea.join(", ")}`, 0xff9a8a]);
      if (quema) avisos.push(["Pisas brasas: 1d6", 0xffb35a]);
      if (zona) avisos.push(["Ahí caerá el golpe", 0xff6a5a]);
      if (avisos.length) this.hud.mostrarFicha(p.x * TX + 16, ORIGEN_Y + p.y * TY - 4, avisos);
    }
    if (m.t === "apunta" && (m.poder.apunta === "cono" || m.poder.apunta === "objeto")) {
      const q = m.poder.apunta === "cono" ? { x: u.x + Math.sign(p.x - u.x), y: u.y + Math.sign(p.y - u.y) } : p;
      const obj = this.c.objetos.find((b) => !b.usado && misma(b, q));
      for (const z of m.poder.apunta === "cono" ? cono(this.c, u, q) : obj && objetivos(this.c, u, m.poder).casillas.some((k) => misma(k, q)) ? zonaObjeto(this.c, u, obj) : []) this.caja(g, z, 0xff8a3a, 0.4, 1);
    }
    if (o && !(m.t === "libre" && o.id === u.id)) this.fichaDe(u, o);
  }
  private quienGolpea(u: Unidad, ruta: Casilla[]): string[] {
    if (tiene(u, "destrabado") || tiene(u, "escondido") || tiene(u, "invisible")) return [];
    const todo = [{ x: u.x, y: u.y }, ...ruta];
    return vivos(this.c, "enemigos").filter((e) => e.reaccion && !e.ataques[0].distancia
      && todo.some((q, i) => i > 0 && separacion(u, e, todo[i - 1]) <= e.ataques[0].alcance && separacion(u, e, q) > e.ataques[0].alcance)).map((e) => e.nombre);
  }
  /** Cartel con la vida y, si le vas a atacar, la probabilidad de acertar y por qué. */
  private fichaDe(u: Unidad, o: Unidad): void {
    const m = this.modo, f = this.an.figuras.get(o.id)!;
    const l: [string, number][] = [[`${o.nombre}  ${o.pg}/${o.pgMax}`, o.bando === "heroes" ? 0xa8f098 : 0xffd76a]];
    if (o.bando === "enemigos") {
      const p = m.t === "libre" ? this.ataqueLibre(u, o) : m.t === "apunta" ? m.poder : m.t === "ahora" && m.aliado ? poder(objetivosAhora(this.c, m.aliado).find((q) => q.id === o.id)?.poder ?? "espada") : undefined;
      const a = m.t === "ahora" && m.aliado ? m.aliado : u;
      if (p?.ataque && objetivos(this.c, a, p).ids.includes(o.id)) {
        const at = p.ataque(a), b = balance(this.c, a, o, at), s = signo(b);
        l.push([`${p.nombre}: acierta ${Math.round(probabilidad(this.c, a, o, at) * 100)} %`, 0xffffff]);
        if (s > 0) l.push([`Ventaja: ${b.favor.join(", ")}`, 0xa8f098]);
        if (s < 0) l.push([`Desventaja: ${b.contra.join(", ")}`, 0xff9a8a]);
      }
      if (o.resiste.length) l.push([`Aguanta: ${o.resiste.join(", ")}`, 0xb8b0c4]);
      if (o.vulnerable.length) l.push([`Débil: ${o.vulnerable.join(", ")}`, 0x9fe0ff]);
    } else if (m.t === "conjunto" && m.objetivo && o.id !== u.id) l.push([NOMBRE_CONJUNTO[parejaDe(u, o)] ?? "", 0xffe9a8]);
    if (o.pg <= 0) l.push([o.muerte.estable ? "Estable" : `Muriendo: ${o.muerte.fallos} fallos de 3`, 0xff9a8a]);
    if (o.estados.length) l.push([o.estados.map((e) => e.nombre).join(", "), 0xc79be8]);
    this.hud.mostrarFicha(f.sprite.x, Math.max(70, f.cima.y + (o.tam > 1 ? 70 : 0)), l);
  }

  // ---------- ratón, dedo y teclado ----------
  private casillaDe(p: Phaser.Input.Pointer): Casilla | undefined {
    // Primero miramos si señala el cuerpo de alguien; si no, el suelo.
    const m = this.modo;
    const suelo = { x: Math.floor(p.x / TX), y: Math.floor((p.y - ORIGEN_Y) / TY) };
    const enSuelo = suelo.x >= 0 && suelo.x < this.c.ancho && suelo.y >= 0 && suelo.y < this.c.alto;
    const alli = enSuelo && unidadEn(this.c, suelo);
    if (!alli && !(enSuelo && m.t === "apunta" && ["casilla", "cono", "objeto"].includes(m.poder.apunta))) {
      const f = [...this.an.figuras.values()].filter((q) => !q.muerta && !q.unidad.muerto && q.toca(p.x, p.y)).sort((a, b) => b.sprite.y - a.sprite.y)
        .find((q) => q.unidad.tam === 1 || !enSuelo || !destinos(this.c, this.yo()).some((d) => misma(d, suelo)));
      if (f) return { x: f.unidad.x, y: f.unidad.y };
    }
    return enSuelo ? (alli ? { x: alli.x, y: alli.y } : suelo) : undefined;
  }
  private controles(): void {
    this.input.on("pointermove", (p: Phaser.Input.Pointer, sobre: unknown[]) => {
      if (this.modo.t === "espera" || this.modo.t === "lista" || this.ventanaAbierta || p.wasTouch || sobre.length) return;
      const q = this.casillaDe(p);
      if (q && !misma(q, this.cursor)) { this.cursor = q; this.pintarCursor(); }
    });
    this.input.on("pointerdown", (p: Phaser.Input.Pointer, sobre: unknown[]) => {
      activarSonido();
      if (sobre.length || this.modo.t === "espera" || this.ventanaAbierta) return;
      if (p.rightButtonDown()) { this.atras(); return; }
      const q = this.casillaDe(p);
      if (!q) return;
      // Con el dedo, el primer toque enseña y el segundo confirma.
      const repetido = misma(q, this.cursor);
      this.cursor = q; this.pintarCursor();
      if (!p.wasTouch || repetido || this.modo.t === "lista") this.confirmar(); else sonido.clic();
    });
    this.input.mouse?.disableContextMenu();
    this.input.keyboard?.on("keydown", (e: KeyboardEvent) => {
      activarSonido();
      if (this.modo.t === "espera" || this.ventanaAbierta) return;
      const k = e.key.toLowerCase();
      const d = ({ w: [0, -1], arrowup: [0, -1], s: [0, 1], arrowdown: [0, 1], a: [-1, 0], arrowleft: [-1, 0], d: [1, 0], arrowright: [1, 0] } as Record<string, number[]>)[k];
      const n = Number(k);
      if (d || k === "tab" || k === " ") e.preventDefault();
      if (d && this.modo.t === "lista") { if (d[1]) this.hud.marcar((this.hud.marcada + d[1] + this.hud.filas) % this.hud.filas); }
      else if (d) this.moverCursor(d[0], d[1]);
      else if (k === "tab") this.saltarObjetivo(e.shiftKey ? -1 : 1);
      else if (k === "e" || k === "enter" || k === " ") { if (this.modo.t === "lista") this.elegirPoder(this.modo.poderes[this.hud.marcada]); else this.confirmar(); }
      else if (k === "escape") this.atras();
      else if (n >= 1 && n <= 6) this.pulsarMenu(MENU[n - 1].id);
    });
  }
  private moverCursor(dx: number, dy: number): void {
    const o = unidadEn(this.c, this.cursor);
    let q = { ...this.cursor };
    // Si el cursor está sobre algo grande, lo cruzamos entero de una vez.
    do { q = { x: q.x + dx, y: q.y + dy }; } while (o && o.tam > 1 && ocupa(o).some((k) => misma(k, q)));
    if (q.x < 0 || q.y < 0 || q.x >= this.c.ancho || q.y >= this.c.alto) return;
    this.cursor = q;
    this.pintarCursor();
  }

  // ---------- arriba a la derecha: AUTO, velocidad y opciones ----------
  private botonesDeArriba(): void {
    const s = this.capaHud;
    const auto = new Boton(this, s, 546, 4, 38, 20, "AUTO", () => {
      this.auto = !this.auto; auto.estado(false, this.auto);
      if (this.auto && this.modo.t !== "espera") void this.seguir();
    });
    const rapido = new Boton(this, s, 585, 4, 26, 20, "x2", () => { this.an.velocidad = this.an.velocidad === 1 ? 2 : 1; rapido.estado(false, this.an.velocidad === 2); guardar("dnd-rapido", String(this.an.velocidad)); });
    if (leer("dnd-rapido") === "2") { this.an.velocidad = 2; rapido.estado(false, true); }
    this.an.temblor = leer("dnd-temblor") !== "no";
    silenciar(leer("dnd-mudo") === "si");
    new Boton(this, s, 612, 4, 24, 20, "?", () => {
      if (this.ventanaAbierta) return;
      this.abrirVentana("Opciones", AYUDA, [
        { nombre: () => `Sonido: ${estaMudo() ? "no" : "sí"}`, cierra: false, al: () => { silenciar(!estaMudo()); guardar("dnd-mudo", estaMudo() ? "si" : "no"); } },
        { nombre: () => `Temblor: ${this.an.temblor ? "sí" : "no"}`, cierra: false, al: () => { this.an.temblor = !this.an.temblor; guardar("dnd-temblor", this.an.temblor ? "si" : "no"); } },
        { nombre: () => "Seguir", al: () => undefined },
        { nombre: () => "Salir al menú", al: () => this.scene.start("EscenaMenu") },
      ]);
    });
  }
  private abrirVentana(t: string, c: string, b: { nombre: () => string; al: () => void; cierra?: boolean }[]): void {
    this.ventanaAbierta = true;
    ventana(this, this.capaHud, t, c, b.map((x) => ({ ...x, al: () => { if (x.cierra !== false) this.time.delayedCall(30, () => { this.ventanaAbierta = false; }); x.al(); } })));
  }

  private async terminar(): Promise<void> {
    this.ponerModo({ t: "espera" });
    const gana = this.c.fin === "heroes";
    await this.an.espera(400);
    (gana ? sonido.victoria : sonido.derrota)();
    const caidos = this.c.unidades.filter((u) => u.bando === "heroes" && u.pg <= 0).length;
    this.abrirVentana(gana ? "Victoria" : "Derrota", gana
      ? `En ${this.c.ronda} rondas. ${caidos ? `Acaban en el suelo: ${caidos}.` : "Todos en pie."}`
      : "Prueba a separarte de los golpes rojos y a usar el Ímpetu antes.", [
      { nombre: () => "Otra vez", al: () => this.scene.restart({ encuentro: this.encuentro }) },
      { nombre: () => "Menú", al: () => this.scene.start("EscenaMenu") },
    ]);
  }
}

// El navegador puede bloquear el almacenamiento (modo privado): no pasa nada.
function leer(k: string): string | null { try { return localStorage.getItem(k); } catch { return null; } }
function guardar(k: string, v: string): void { try { localStorage.setItem(k, v); } catch { /* sin guardar */ } }
