// ============================================================
// CAMPAÑA: la historia que no está escrita
// Arriba (o a la izquierda) se ve el lugar, y se puede tocar todo.
// Abajo se lee lo que pasa y se escribe lo que se quiera hacer.
// Esta escena solo coordina: las reglas están en campana/mundo.ts,
// la IA en campana/maestro.ts y el dibujo en campana/vista/.
// ============================================================
import Phaser from "phaser";
import type { Combate } from "../combate/tipos";
import { guardar, leer } from "../combate/vista/ajustes";
import { cargarArte } from "../combate/vista/arte";
import { ajustarPantalla, escala } from "../combate/vista/pantalla";
import { activarSonido, ponerMusica, silenciar, sonido } from "../combate/vista/sonido";
import { FH, FW } from "../dibujo/escenarios";
import { combateDeCampana, trasCombate } from "../campana/combates";
import { pericia } from "../campana/datos";
import { ayudante, bonoDe, nivelDe } from "../campana/ficha";
import { conectaNube, guardarCampana, leerCampana } from "../campana/guardado";
import { cerebroClaude, cerebroGemini, Maestro } from "../campana/maestro";
import { aleat, anota, aplica, BICHOS, busca, creaLugar, d, entra, hacer, horaDe, lugar, prob, relojDe, suerte, verbos, vivas, type Ref, type Resultado, type Verbo } from "../campana/mundo";
import { arranca, mundoVacio } from "../campana/nueva";
import type { Entrada, Mundo, PericiaId, Rama } from "../campana/tipos";
import { bot, estilo, h, icono, ventana } from "../campana/vista/dom";
import { Creador, type Inicio } from "../campana/vista/creador";
import { Escenario } from "../campana/vista/Escenario";
import { completa } from "../campana/vista/texturas";
import { tira } from "../campana/vista/tirada";
import { ajustes, bolsa, diario, ficha, mapa, pendiente, regalar, retrato, tienda, type Mesa } from "../campana/vista/ventanas";
import { vidaMax } from "../expedicion/heroe";

const SONIDOS: Record<string, () => void> = { puerta: sonido.paso, llave: sonido.impetu, golpe: sonido.golpe, romper: sonido.explosion, fuego: sonido.fuego, agua: sonido.hielo, moneda: sonido.impetu, secreto: sonido.magia, nivel: sonido.legendario };
const MOTAS: Record<string, number[]> = { nieve: [0xffffff, 0xd8e8f0], ceniza: [0xff8a3a, 0x9a9098], luciernagas: [0xd8f07a, 0x9af0c8], petalos: [0xf08aa0, 0xf8b8c4], lluvia: [0x9fc0d0, 0xd8e8f0] };
const AYUDA = "Toca cualquier cosa para ver qué puedes hacer con ella. Y si lo que quieres no está en los botones, escríbelo abajo: puedes intentar lo que sea.";
const ahora = <T,>(p: Promise<T>, ms: number): Promise<T | undefined> => Promise.race([p, new Promise<undefined>((si) => setTimeout(() => si(undefined), ms))]);

export class EscenaCampana extends Phaser.Scene {
  private m!: Mundo; private sitio!: Escenario; private maestro = new Maestro(); private z!: Mesa;
  private raiz!: HTMLElement; private vista!: HTMLElement; private zona!: HTMLElement; private hud!: HTMLElement; private salidas!: HTMLElement; private texto!: HTMLElement; private abajo!: HTMLElement; private letrero!: HTMLElement; private avisos!: HTMLElement;
  private caja!: HTMLInputElement; private etiquetas = new Map<string, HTMLElement>(); private globos: { e: HTMLElement; r: Ref; hasta: number }[] = [];
  private elegido?: Ref; private todos = false; private ocupado = false; private nombres = true; private cerrada = false; private jugando = false;
  private ojea?: ResizeObserver; private mira?: HTMLElement;   // para que lo último escrito quede siempre a la vista
  private caja0 = { x: 0, y: 0, w: 0, h: 0 }; private vengo?: { mundo: Mundo; combate: Combate };
  constructor() { super("EscenaCampana"); }
  init(x: { mundo?: Mundo; combate?: Combate }): void { this.vengo = x.mundo && x.combate ? { mundo: x.mundo, combate: x.combate } : undefined; this.elegido = undefined; this.todos = this.ocupado = this.cerrada = this.jugando = false; this.etiquetas.clear(); this.globos = []; }

  async create(): Promise<void> {
    this.raiz = h("div"); this.raiz.id = "cam"; document.body.append(this.raiz);
    this.events.once("shutdown", () => { this.cerrada = true; this.raiz.remove(); this.ojea?.disconnect(); document.getElementById("juego")!.style.cssText = ""; window.removeEventListener("resize", this.encaja); window.visualViewport?.removeEventListener("resize", this.encaja); });
    this.input.keyboard?.clearCaptures(); if (this.input.keyboard) this.input.keyboard.enabled = false;
    silenciar(leer("dnd-mudo") === "si"); ponerMusica(leer("dnd-musica") !== "no"); this.nombres = leer("dnd-nombres") !== "no";
    await Promise.all([estilo(), cargarArte(this)]); if (this.cerrada) return;
    document.getElementById("cargando")?.remove(); this.sitio = new Escenario(this);
    window.addEventListener("resize", this.encaja); window.visualViewport?.addEventListener("resize", this.encaja);
    this.maestro.cerebro ??= cerebroGemini(); const ia = this.maestro.cerebro ? Promise.resolve() : cerebroClaude().then((c) => { if (c) { this.maestro.cerebro = c; } }).catch(() => undefined);
    if (this.vengo) { const { mundo, combate } = this.vengo; this.vengo = undefined; this.juega(mundo); void this.ocupa(() => this.resuelve(trasCombate(mundo, combate))); return; }
    const espera = this.cartel("Abriendo la campaña…"), nube = conectaNube(); let m = await ahora(nube, 5000); if (this.cerrada) return; m ??= leerCampana(); espera.remove();
    // Si la partida de tu cuenta llega tarde y es más nueva, se pregunta antes de pisarla.
    const ya = m; void nube.then((x) => { if (!x || x === ya || this.cerrada) return; let no = (): void => undefined; no = ventana(this.raiz, "Tienes una partida", [h("p", "", `En tu cuenta hay una más reciente: ${x.ficha.nombre}, en ${lugar(x).nombre}. ¿La sigues?`)], { pie: [bot("", "No", () => no()), bot("gordo", "Seguirla", () => { no(); guardarCampana(x); this.scene.restart(); })] }); });
    if (m) { this.juega(m); return; }
    await this.crea(ia);
  }

  // ---------- empezar ----------
  private cartel(t: string, texto?: HTMLElement): HTMLElement { const e = h("div", "inicio", h("h1", "", t), texto, h("div", "piensa", h("i"), h("i"), h("i"))); this.raiz.append(e); return e; }
  private async crea(ia: Promise<void>): Promise<void> {
    const x: Inicio | undefined = await new Creador(this.raiz, this.maestro).abre(); if (this.cerrada) return; if (!x) { this.scene.start("EscenaMenu"); return; }
    activarSonido(); const p = h("p"), c = this.cartel("Inventando tu mundo", p); p.textContent = "Un momento. Nadie ha estado aquí antes que tú.";
    await ahora(ia, 15000); const m = mundoVacio(x.eleccion, x.tono), a = await this.maestro.empieza(m, x.idea, (t) => { if (t) p.textContent = t; }); if (this.cerrada) return;
    arranca(m, a, x.acompanado); guardarCampana(m); c.remove(); this.juega(m);
    if (this.maestro.aviso) this.avisa(this.maestro.aviso, "mal");
    if (!leer("dnd-ayuda-campana")) { guardar("dnd-ayuda-campana", "1"); let no = (): void => undefined; no = ventana(this.raiz, m.nombre, [h("p", "", m.premisa), h("p", "", AYUDA)], { pie: [bot("gordo", "A jugar", () => no())] }); }
  }
  private juega(m: Mundo): void {
    this.m = m; this.jugando = true; Object.assign(window, import.meta.env.DEV ? { mundo: m } : {});
    this.z = {
      m, raiz: this.raiz, maestro: this.maestro, textos: { nube: !!window.claude }, resuelve: (r) => this.ocupa(() => this.resuelve(r)), cambia: () => { this.refresca(); this.guarda(); }, aviso: (t, c) => this.avisa(t, c),
      viaja: (id) => void this.ocupa(() => this.vuelve(id)), viajaA: (n) => void this.ocupa(() => this.viaja(n)), tirada: (p, cd, t) => this.tirada(p, cd, t), nueva: () => { guardarCampana(); this.scene.restart(); }, menu: () => this.scene.start("EscenaMenu"), conectaGemini: () => { this.maestro.cerebro = cerebroGemini(); },
    };
    this.monta(); this.encaja(); this.sitio.sincroniza(m); this.sitio.sigue = true;
    m.diario.slice(-24).forEach((e, i, xs) => this.escribe(e, i < xs.length - 6)); this.refresca(); this.texto.scrollTop = 1e6; this.toques();
  }

  // ---------- el panel ----------
  private monta(): void {
    this.vista = h("div", "vista"); this.zona = h("div", "zona"); this.hud = h("div", "hud"); this.salidas = h("div", "salidas"); this.texto = h("div", "diario"); this.texto.setAttribute("aria-live", "polite"); this.abajo = h("div", "abajo");
    this.letrero = h("div", "letrero"); this.avisos = h("div", "avisos"); const ojo = icono("ojo", "", () => { this.nombres = !this.nombres; ojo.classList.toggle("on", this.nombres); guardar("dnd-nombres", this.nombres ? "si" : "no"); }, `ojo${this.nombres ? " on" : ""}`);
    this.vista.append(this.letrero, ojo, this.avisos); this.zona.append(this.hud, this.salidas, this.texto, this.abajo); this.raiz.append(this.vista, this.zona); this.ojea = new ResizeObserver(() => this.baja(this.mira)); this.ojea.observe(this.texto);
    this.caja = h("input"); this.caja.maxLength = 300; this.caja.enterKeyHint = "send"; this.caja.autocomplete = "off"; this.caja.addEventListener("keydown", (e) => { if (e.key === "Enter") this.envia(); });
    this.caja.addEventListener("focus", () => setTimeout(this.encaja, 350)); this.caja.addEventListener("blur", () => setTimeout(this.encaja, 120));
  }
  private encaja = (): void => {
    if (this.cerrada || !this.jugando) return; const vv = window.visualViewport, W = innerWidth, H = Math.round(vv ? Math.min(vv.height, innerHeight) : innerHeight), tecla = document.activeElement === this.caja && innerHeight - H > 120, de = innerHeight >= innerWidth;
    this.raiz.style.height = `${H}px`; this.raiz.style.bottom = "auto"; this.raiz.style.top = `${vv?.offsetTop ?? 0}px`; this.raiz.classList.toggle("teclado", tecla);
    const lado = W < 1000 ? Math.max(340, Math.round(W * 0.44)) : Math.min(480, Math.round(W * 0.38)), c = (this.caja0 = de ? { x: 0, y: 0, w: W, h: Math.round(innerHeight * 0.43) } : { x: 0, y: 0, w: W - lado, h: innerHeight });
    const px = (e: HTMLElement, x: number, y: number, w: number, al: number): void => { Object.assign(e.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${al}px` }); };
    const y = de ? (tecla ? Math.min(c.h, Math.max(0, H - 230)) : c.h - 2) : 0; px(this.vista, 0, 0, c.w, de ? y : H); px(this.zona, de ? 0 : c.w, y, de ? W : lado, H - y); this.zona.classList.toggle("tapa", de); this.zona.classList.toggle("lado", !de);
    const j = document.getElementById("juego")!; j.style.width = `${c.w}px`; j.style.height = `${c.h}px`; ajustarPantalla(this, c.w, c.h); const cam = this.cameras.main; cam.setViewport(0, 0, Math.round(c.w * escala), Math.round(c.h * escala)).setZoom(Math.max((c.h * escala) / FH, (c.w * escala) / FW)); cam.setBackgroundColor("#0c0910"); this.sitio.lleva2(this.sitio.izquierda); this.sitio.sigue = true;
    this.baja(this.mira);
  };
  private refresca(): void {
    const m = this.m, H = m.ficha.heroe, l = lugar(m), max = vidaMax(H), toca = nivelDe(H) * 100, barra = (n: number, de: number, t: string, c = "") => { const i = h("i"); i.style.width = `${Math.min(100, (n / de) * 100)}%`; return h("div", `vida ${c}`, i, h("span", "", t)); };
    const c = bot("ico cara", retrato(m.ficha.aspecto, 1.6), () => (m.pendientes.length ? pendiente(this.z) : ficha(this.z))); c.setAttribute("aria-label", "Tu ficha"); if (m.pendientes.length) c.append(h("span", "pto"));
    this.hud.replaceChildren(c, h("div", "num", barra(H.pg, max, `${H.pg}/${max}`), barra(m.px, toca, `Nivel ${nivelDe(H)}`, "px"), h("div", "datos", h("b", "", `${m.oro} oro`), m.inspiracion ? `★ ${m.inspiracion}` : "")),
      icono("bolsa", "Bolsa", () => bolsa(this.z)), icono("diario", "Diario", () => diario(this.z)), icono("mapa", "Mapa", () => mapa(this.z)), icono("mas", "Más", () => ajustes(this.z)));
    this.letrero.replaceChildren(h("h2", "", l.nombre), h("span", "", relojDe(m)));
    this.salidas.replaceChildren(...l.salidas.map((s) => bot(`chip ${this.elegido && "salida" in this.elegido && this.elegido.salida === s.id ? "on" : ""}`, `→ ${s.nombre}`, () => this.elige({ salida: s.id })))); this.botones();
  }
  private nombreDe(r: Ref): { n: string; t: string } | undefined {
    const l = lugar(this.m); if ("cosa" in r) { const c = l.cosas.find((x) => x.id === r.cosa); return c && { n: c.nombre, t: c.desc }; }
    if ("persona" in r) { const p = l.gente.find((x) => x.id === r.persona && !x.fuera); return p && { n: p.nombre, t: `${p.rol}. ${["Te odia.", "Te detesta.", "No se fía de ti.", "", "Le caes bien.", "Confía en ti.", "Haría casi cualquier cosa por ti."][p.actitud + 3]}` }; }
    const s = l.salidas.find((x) => x.id === r.salida); return s && { n: s.nombre, t: s.a ? "Ya conoces el camino." : s.pista ?? "" };
  }
  private elige(r?: Ref): void { if (this.ocupado) return; this.elegido = r; this.todos = false; this.sitio.marca(r); this.refresca(); }
  private botones(): void {
    const m = this.m, r = this.elegido, q = r && this.nombreDe(r); if (r && !q) { this.elegido = undefined; this.sitio.marca(); }
    const envia = bot("si envia", "Hacer", () => this.envia()), fila = h("div", "fila", this.caja, envia); this.caja.placeholder = q ? `Otra idea con: ${q.n}` : "Haz o di lo que quieras"; this.caja.setAttribute("aria-label", this.caja.placeholder); envia.disabled = this.ocupado;
    this.zona.classList.toggle("elige", !!(r && q)); if (this.ocupado) { this.abajo.replaceChildren(fila); return; }
    if (r && q) {
      const vs = verbos(m, r), pocos = vs.length <= 6 || this.todos ? vs : vs.slice(0, 5);
      this.abajo.replaceChildren(h("div", "sel", h("div", "", h("h3", "", q.n), q.t && h("p", "", q.t)), bot("x", "✕", () => this.elige())),
        h("div", "verbos", ...pocos.map((v) => { const p = v.per ? Math.round(prob(m, v) * 100) : 0; return bot(v.malo ? "malo" : "", v.nombre, () => void this.actua(r, v), v.per ? h("small", `pc ${p >= 65 ? "" : p >= 40 ? "med" : "mal"}`, `${p} %`) : undefined); }), pocos.length < vs.length ? bot("", "Más…", () => { this.todos = true; this.botones(); }) : undefined), fila); return;
    }
    this.abajo.replaceChildren(h("div", "ops", ...this.ideas().map((t) => bot("", t, () => void this.libre(t)))), fila);
  }
  /** Las ideas de la IA o, si no hay, algo que se pueda hacer con lo que tienes delante. */
  private ideas(): string[] { const l = lugar(this.m), p = vivas(l)[0], c = l.cosas.find((x) => !x.est.registrado && !x.est.roto); return this.m.opciones.length ? this.m.opciones.slice(0, 3) : [p && `Hablar con ${p.nombre}`, c && `Examinar: ${c.nombre}`, "Mirar alrededor"].filter((x): x is string => !!x); }

  // ---------- leer ----------
  private escribe(e: Entrada, viejo = false): HTMLElement {
    const x = e.q === "habla" ? h("div", "habla", h("b", "", e.de ?? ""), e.t) : h("p", e.q === "dado" ? `dado ${e.t.startsWith("Éxito") ? "ok" : "no"}` : e.q === "narra" ? "" : e.q, e.t); if (viejo) x.classList.add("viejo"); this.texto.append(x); while (this.texto.children.length > 90) this.texto.firstElementChild!.remove(); return x;
  }
  private envejece(): void { for (const x of Array.from(this.texto.children)) x.classList.add("viejo"); }
  private baja(a?: HTMLElement): void { this.mira = a; const t = this.texto; t.scrollTop = a ? Math.min(t.scrollHeight, a.offsetTop - t.offsetTop - 34) : 1e6; }
  private avisa(t: string, c = ""): void { const e = h("div", `aviso ${c}`, t); this.avisos.append(e); setTimeout(() => e.remove(), 2800); }
  private dice(e: Entrada): void {
    const l = lugar(this.m), p = e.de ? busca(vivas(l), e.de) ?? busca(this.m.grupo, e.de) : undefined; if (!p) return; const g = h("div", "globo", e.t.length > 90 ? `${e.t.slice(0, 88)}…` : e.t); this.globos.filter((x) => "persona" in x.r && x.r.persona === p.id).forEach((x) => { x.hasta = 0; });
    this.sitio.enfoca({ persona: p.id }); this.vista.append(g); this.globos.push({ e: g, r: { persona: p.id }, hasta: this.time.now + 2200 + Math.min(90, e.t.length) * 50 });
  }
  private guarda(): void { if (this.m.hechos.length > 80) this.m.hechos.splice(0, this.m.hechos.length - 80); guardarCampana(this.m); }

  // ---------- hacer ----------
  /** Mientras pasa algo no se puede pedir otra cosa. */
  private async ocupa(f: () => Promise<void>): Promise<void> {
    if (this.ocupado) return; this.ocupado = true; this.elegido = undefined; this.sitio.marca(); this.refresca();
    try { await f(); } catch (e) { console.error(e); this.avisa("Algo ha fallado. Prueba otra vez.", "mal"); }
    if (this.cerrada) return; this.ocupado = false; this.refresca(); if (this.m.pendientes.length && !this.raiz.querySelector(".velo")) pendiente(this.z);
  }
  private envia(): void { const t = this.caja.value.trim(); if (!t || this.ocupado) return; const q = this.elegido && this.nombreDe(this.elegido); this.caja.value = ""; this.caja.blur(); activarSonido(); void this.libre(q && !t.toLowerCase().includes(q.n.toLowerCase()) ? `${t} (con: ${q.n})` : t); }
  private async tirada(per: PericiaId, cd: number, titulo: string): Promise<boolean> {
    const m = this.m, bono = bonoDe(m, per), a = ayudante(m, per), hoja = this.textures.get("dadoGrande").getSourceImage() as HTMLImageElement;
    const { ok, n } = await tira(this.raiz, hoja, { titulo, con: pericia(per).nombre, bono, cd, ayuda: a?.nombre, inspiracion: m.inspiracion, dado: () => d(m, 20), gasta: () => { m.inspiracion--; } });
    if (this.cerrada) return ok; const e: Entrada = { q: "dado", t: `${ok ? "Éxito" : "Fallo"} · ${pericia(per).nombre}: ${n} ${bono >= 0 ? "+" : "−"} ${Math.abs(bono)} = ${n + bono} contra ${cd}` }; anota(m, [e]); this.escribe(e); return ok;
  }
  /** Un verbo de los botones. */
  private actua(r: Ref, v: Verbo): Promise<void> {
    activarSonido(); return this.ocupa(async () => {
      const m = this.m, q = this.nombreDe(r)!, e: Entrada = { q: "tu", t: `${v.nombre}: ${q.n}` }; this.envejece(); anota(m, [e]); const a = this.escribe(e); this.baja(a);
      if (!("salida" in r)) await this.sitio.acerca(r); if (this.cerrada) return;
      const ok = v.per ? await this.tirada(v.per, v.cd!, `${v.nombre}: ${q.n}`) : true; if (this.cerrada) return;
      if (!["mirar", "hablar", "leer", "comerciar", "ir"].includes(v.id)) this.sitio.gesto(["romper", "forzar", "atacar", "empujar"].includes(v.id) ? 9 : 8);
      const x = hacer(m, r, v, ok); await this.resuelve(x, a, r);
    });
  }
  /** Lo que escribe el jugador, o una de las ideas. */
  private libre(t: string): Promise<void> {
    activarSonido(); return this.ocupa(async () => { const e: Entrada = { q: "tu", t }; this.envejece(); anota(this.m, [e]); const a = this.escribe(e); this.baja(a); await this.turno(t, a); });
  }
  private piensa(a?: HTMLElement): { on: (t: string) => void; fin: () => void } {
    const p = h("p"), e = h("div", "piensa", h("i"), h("i"), h("i"), this.maestro.conIA ? "El mundo reacciona…" : ""); this.texto.append(e); this.baja(a); let puesto = false;
    return { on: (t) => { if (!t) return; if (!puesto) { puesto = true; e.before(p); } p.textContent = t; if (this.texto.scrollHeight - this.texto.scrollTop - this.texto.clientHeight < 80) this.baja(a); }, fin: () => { p.remove(); e.remove(); } };
  }
  private async turno(accion: string, a?: HTMLElement): Promise<void> {
    const m = this.m, w = this.piensa(a), x = await this.maestro.turno(m, accion, w.on); if (this.cerrada) return; w.fin(); if (this.maestro.aviso) this.avisa(this.maestro.aviso, "mal");
    m.ultimo = []; m.opciones = x.opciones; m.hechos.push(...x.recuerda); let r = aplica(m, x), dado: Rama | undefined;
    if (x.tirada) { this.ensena(r, a); const ok = await this.tirada(x.tirada.per, x.tirada.cd, x.tirada.por); if (this.cerrada) return; dado = ok ? x.exito : x.fallo; this.sitio.gesto(ok ? 8 : 11); const s = aplica(m, dado ?? { n: ok ? "Sale bien." : "No sale.", habla: [], ef: [] }); s.combate ??= r.combate; s.destino ??= r.destino; r = s; if (ok) m.px += 0; }
    m.minutos += 5; await this.resuelve(r, a);
  }
  /** Enseña un resultado: texto, bocadillos, avisos, sonido y lo que haya cambiado en el lugar. */
  private ensena(r: Resultado, a?: HTMLElement): void {
    anota(this.m, r.entradas); for (const e of r.entradas) { const x = this.escribe(e); a ??= x; if (e.q === "habla") this.dice(e); } r.avisos.forEach((x, i) => setTimeout(() => { if (!this.cerrada) this.avisa(x.t, x.c); }, i * 420)); if (r.sonido) SONIDOS[r.sonido]?.();
    if (r.sonido === "romper" || r.sonido === "golpe") this.cameras.main.shake(160, 0.004); this.sitio.sincroniza(this.m); this.refresca(); this.baja(a); this.guarda();
  }
  private async resuelve(r: Resultado, a?: HTMLElement, de?: Ref): Promise<void> {
    this.ensena(r, a); const l = lugar(this.m);
    if (r.combate) { await this.pelea(r.combate); return; }
    if (r.ir) { const s = l.salidas.find((x) => x.id === r.ir)!; if (s.a && this.m.lugares[s.a]) await this.vuelve(s.a); else await this.viaja(s.nombre, (id) => { s.a = id; }); return; }
    if (r.destino) { if (!r.destino.startsWith("nuevo:")) await this.vuelve(r.destino); else { const n = r.destino.slice(6), c = de && "cosa" in de ? l.cosas.find((x) => x.id === de.cosa) : undefined; await this.viaja(c ? `lo que hay al otro lado de: ${n}` : n, (id) => { if (c) c.a = id; }); } return; }
    if (r.maestro) { await this.turno(r.maestro, a); return; }
    const p = l.gente.find((x) => x.id === (r.tienda ?? r.regala)); if (p) (r.tienda ? tienda : regalar)(this.z, p);
  }

  // ---------- viajar ----------
  private async viaja(nombre: string, une?: (id: string) => void): Promise<void> {
    const m = this.m, ya = busca(Object.values(m.lugares), nombre); if (ya && ya.nombre.toLowerCase() === nombre.toLowerCase()) { if (ya.id !== m.aqui) await this.vuelve(ya.id); return; }
    const velo = h("div", "viaje", h("h2", "", "De camino"), h("p", "nota", nombre)); this.vista.append(velo); const w = this.piensa(), x = await this.maestro.viaja(m, nombre, w.on); if (this.cerrada) return; w.fin(); if (this.maestro.aviso) this.avisa(this.maestro.aviso, "mal");
    m.minutos += 40 + d(m, 60); m.ultimo = []; const l = creaLugar(m, x, m.aqui); une?.(l.id); m.opciones = x.opciones; this.llega(l.id, x.n, velo); await this.susto();
  }
  private async vuelve(id: string): Promise<void> {
    const m = this.m, l = m.lugares[id], velo = h("div", "viaje", h("h2", "", l.nombre)); this.vista.append(velo); await new Promise((si) => setTimeout(si, 500)); if (this.cerrada) return;
    m.minutos += 40; m.opciones = []; this.llega(id, `Vuelves a ${l.nombre}. ${{ noche: "De noche parece otro sitio.", amanecer: "La primera luz lo cambia todo.", dia: "Todo sigue donde lo dejaste. O casi.", tarde: "Las sombras son largas." }[horaDe(m)]}`, velo); await this.susto();
  }
  private llega(id: string, t: string, velo: HTMLElement): void { entra(this.m, id); this.globos.forEach((g) => { g.hasta = 0; }); this.etiquetas.forEach((e) => e.remove()); this.etiquetas.clear(); this.envejece(); this.ensena({ entradas: [{ q: "narra", t }], avisos: [] }); velo.remove(); sonido.paso(); }
  /** En los sitios peligrosos, a veces te están esperando. */
  private async susto(): Promise<void> {
    const m = this.m, l = lugar(m); if (l.peligro < 2 || suerte(m) > 0.25) return;
    this.ensena({ entradas: [{ q: "narra", t: "Algo se mueve donde no debería moverse nada. No te da tiempo a más." }], avisos: [] }); await this.pelea({ porque: "Emboscada", enemigos: [{ clase: aleat(m, BICHOS[l.fondo.sitio] ?? ["trasgo"]), n: 1 + m.grupo.length }] });
  }
  private async pelea(x: NonNullable<Resultado["combate"]>): Promise<void> {
    const m = this.m, l = lugar(m); sonido.aviso(); this.avisa(x.porque || "¡A las armas!", "mal"); this.cameras.main.shake(260, 0.006); m.opciones = [];
    await Promise.all([completa(this, "campana-yo", m.ficha.aspecto), ...m.grupo.map((g) => completa(this, `campana-${g.id}`, g.aspecto)), ...x.enemigos.map(async (e) => { const p = l.gente.find((q) => q.id === e.persona); if (p && "p" in p.cuerpo) await completa(this, `campana-${p.id}`, p.cuerpo.p); }), new Promise((si) => setTimeout(si, 1100))]); if (this.cerrada) return;
    this.guarda(); const combate = combateDeCampana(m, x.enemigos), juego = this.game, clima = l.fondo.clima;
    this.scene.start("EscenaCombate", { externo: { combate, fondo: { sala: this.sitio.textura, motas: MOTAS[clima] ?? [0xfff0d0, 0xffd0a0], lluvia: clima === "lluvia", petalos: clima === "petalos", niebla: clima === "niebla" ? 0x8a9aa8 : undefined }, alAcabar: (c: Combate) => juego.scene.getScene("EscenaCombate").scene.start("EscenaCampana", { mundo: m, combate: c }) } });
  }

  // ---------- tocar el escenario ----------
  private toques(): void {
    let x0 = 0, y0 = 0, iz = 0, arrastra = false, abajo = false; const dentro = (p: Phaser.Input.Pointer) => p.x < this.caja0.w * escala && p.y < this.caja0.h * escala, k = () => this.cameras.main.zoom;
    this.input.on("pointerdown", (p: Phaser.Input.Pointer) => { abajo = dentro(p); arrastra = false; x0 = p.x; y0 = p.y; iz = this.sitio.izquierda; if (document.activeElement === this.caja) this.caja.blur(); });
    this.input.on("pointermove", (p: Phaser.Input.Pointer) => { if (!abajo || !p.isDown) return; if (!arrastra && Math.hypot(p.x - x0, p.y - y0) > 9 * escala) arrastra = true; if (arrastra) { this.sitio.sigue = false; this.sitio.lleva2(iz - (p.x - x0) / k()); } });
    this.input.on("pointerup", (p: Phaser.Input.Pointer) => {
      if (!abajo || arrastra) { abajo = false; return; } abajo = false; if (this.ocupado) return; activarSonido(); const x = this.sitio.izquierda + p.x / k(), y = this.sitio.arriba + p.y / k(), r = this.sitio.que(x, y);
      if (r) { sonido.clic(); this.elige(r); } else { this.elige(); void this.sitio.anda(x, y); }
    });
  }
  update(): void {
    if (!this.jugando || this.cerrada || !this.m.aqui) return; this.sitio.update(); const z = this.cameras.main.zoom / escala, iz = this.sitio.izquierda, ar = this.sitio.arriba, W = this.caja0.w, sel = this.elegido, clave = (r: Ref) => Object.values(r)[0] as string, vistos = new Set<string>(), puestas: { x: number; y: number; w: number }[] = [];
    const xs = this.sitio.nombres().filter((q) => this.nombres || (sel && clave(sel) === clave(q.r))).sort((a, b) => (sel ? Number(clave(sel) === clave(b.r)) - Number(clave(sel) === clave(a.r)) : 0) || Number(b.gente) - Number(a.gente));
    for (const q of xs) {
      const id = clave(q.r), on = !!sel && clave(sel) === id; let e = this.etiquetas.get(id); if (!e) { e = h("div", "etiq"); this.vista.append(e); this.etiquetas.set(id, e); } if (e.textContent !== q.n) { e.textContent = q.n; e.dataset.w = ""; }
      const c = `etiq${q.gente ? " gente" : ""}${on ? " on" : ""}`; if (e.className !== c) { e.className = c; e.dataset.w = ""; } if (!e.dataset.w) { e.style.display = ""; e.dataset.w = String(e.offsetWidth); }
      const w = Number(e.dataset.w), cx = (q.x - iz) * z; let y = Math.max(52, (q.y - ar) * z - 20); if (cx < 6 || cx > W - 6) { e.style.display = "none"; vistos.add(id); continue; } const x = Math.max(3, Math.min(W - w - 3, cx - w / 2)); let choca = true;
      for (let i = 0; i < 3 && choca; i++) { choca = puestas.some((o) => Math.abs(o.y - y) < 20 && x < o.x + o.w + 2 && o.x < x + w + 2); if (choca) y += 21; } if (choca) { e.style.display = "none"; vistos.add(id); continue; }
      puestas.push({ x, y, w }); e.style.display = ""; e.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px)`; vistos.add(id);
    }
    for (const [id, e] of this.etiquetas) if (!vistos.has(id)) { e.remove(); this.etiquetas.delete(id); }
    this.globos = this.globos.filter((g) => { const p = this.sitio.punto(g.r); if (!p || this.time.now > g.hasta) { g.e.remove(); return false; } const w = g.e.offsetWidth, al = g.e.offsetHeight; g.e.style.transform = `translate(${Math.round(Math.max(4, Math.min(W - w - 4, (p.x - iz) * z - w / 2)))}px,${Math.round(Math.max(50, (p.y - p.alto - ar) * z - al - 6))}px)`; return true; });
  }
}
