// ============================================================
// CREADOR DE PERSONAJE: ocho pasos cortos con el dibujo siempre a
// la vista. Todo tiene un valor puesto de antemano, así que se puede
// ir directo al final o cambiar hasta el último detalle.
// ============================================================
import { habilidad } from "../../combate/habilidades";
import type { Atributo } from "../../combate/tipos";
import { cuadroPersona, type Aspecto, type Rasgo3 } from "../../dibujo/persona";
import { ATRIBUTOS, mod } from "../../expedicion/heroe";
import { costeDe, PUNTOS_TOTALES, PUNTUACION_MAXIMA, PUNTUACION_MINIMA } from "../../reglas/compraPorPuntos";
import { ARMAS, aspectoBase, CABEZAS, clase, CLASES, DEFECTOS, nombreAlAzar, origen, ORIGENES, PELOS, pericia, PERICIAS, raza, RAZAS, ROPAS, TELAS, TONOS, VIRTUDES, type Raza } from "../datos";
import type { Eleccion } from "../ficha";
import type { Maestro } from "../maestro";
import { bot, h, pinta, type Hijo } from "./dom";

export interface Inicio { eleccion: Eleccion; tono: string; idea: string; acompanado: boolean }
const PASOS = ["Raza", "Clase", "Aspecto", "Poderes", "Atributos", "Carácter", "Pasado", "Tu aventura"];
const NOMBRES: Record<string, string> = { nada: "Nada", tunica: "Túnica", gi: "Kimono", baston: "Bastón", laud: "Laúd", mono: "Moño", rizado: "Rizado", no: "Sin barba", calvo: "Sin pelo" };
const may = (t: string): string => NOMBRES[t] ?? t[0].toUpperCase() + t.slice(1);
const al = <T,>(x: readonly T[]): T => x[Math.floor(Math.random() * x.length)];

export class Creador {
  private paso = 0;
  private raiz = h("div", "crea");
  private foto = h("div", "foto");
  private quien = h("div", "quien");
  private cuadros: ImageData[] = []; private n = 0; private reloj = 0; private turno = 0;
  private e: Eleccion; private tono = "oscura"; private idea = ""; private acompanado = true;
  private hecho!: (x: Inicio | undefined) => void;

  constructor(private padre: HTMLElement, private maestro: Maestro) { this.e = this.alAzar(); }
  /** Enseña el creador y espera a que termines (o a que salgas). */
  abre(): Promise<Inicio | undefined> {
    this.padre.append(this.raiz); this.monta(); this.dibuja(); this.reloj = window.setInterval(() => { if (this.cuadros.length) this.ponFoto(); }, 210);
    return new Promise((si) => { this.hecho = (x) => { clearInterval(this.reloj); this.raiz.remove(); si(x); }; });
  }
  private alAzar(): Eleccion {
    const ra = al(RAZAS), k = al(CLASES), v = al(VIRTUDES);
    return { nombre: nombreAlAzar(ra.id, Math.random), raza: ra.id, clase: k.id, origen: al(ORIGENES).id, virtud: v[0], defecto: al(DEFECTOS), historia: "", atributos: { ...k.atributos }, poder: k.poderes[0], pericias: [...k.pericias], aspecto: aspectoBase(ra, k, Math.random) };
  }
  private get ra(): Raza { return this.e.inventada ?? raza(this.e.raza); }

  // ---------- el dibujo ----------
  private dibuja(): void {
    const t = ++this.turno, a = { ...this.e.aspecto }; this.cuadros = [cuadroPersona(a, 0)]; this.ponFoto();
    this.quien.replaceChildren(h("b", "", this.ra.nombre), h("br"), clase(this.e.clase).nombre);
    [1, 2, 3].forEach((i) => setTimeout(() => { if (t === this.turno) this.cuadros[i] = cuadroPersona(a, i); }, 60 + i * 50));
  }
  private ponFoto(): void {
    const d = this.cuadros[this.n++ % this.cuadros.length]; if (!d) return; const c = pinta(d, innerHeight <= 480 ? 2 : 1.9); c.style.marginBottom = "-2px"; c.style.transform = "translateX(8%)";
    this.foto.replaceChildren(c);
  }
  private aspecto(x: Partial<Aspecto>): void { Object.assign(this.e.aspecto, x); this.dibuja(); this.monta(true); }

  // ---------- los pasos ----------
  private monta(quieto = false): void {
    const viejo = this.raiz.querySelector(".paso"), y = quieto ? viejo?.scrollTop ?? 0 : 0, p = h("div", "paso", ...this.cuerpo()), ultimo = this.paso === PASOS.length - 1;
    const atras = bot("", "Atrás", () => { if (this.paso) { this.paso--; this.monta(); } else this.hecho(undefined); });
    const sigue = bot("gordo", ultimo ? "¡Empezar!" : "Siguiente", () => { if (!ultimo) { this.paso++; this.monta(); return; } if (!this.e.nombre.trim()) this.e.nombre = nombreAlAzar(this.ra.id, Math.random); this.hecho({ eleccion: this.e, tono: this.tono, idea: this.idea.trim(), acompanado: this.acompanado }); });
    this.raiz.replaceChildren(h("div", "cima", bot("", "Azar", () => { const n = this.e.nombre; this.e = this.alAzar(); if (this.paso === PASOS.length - 1 && !n) this.e.nombre = n; this.dibuja(); this.monta(); }), h("h1", "", PASOS[this.paso]), ultimo ? h("span", "") : bot("", "Al final", () => { this.paso = PASOS.length - 1; this.monta(); })),
      this.foto, this.quien, h("div", "puntos", ...PASOS.map((_, i) => h("i", i === this.paso ? "on" : i < this.paso ? "ya" : ""))), p, h("div", "pie", atras, sigue));
    this.foto.append(); p.scrollTop = y;
  }
  private tarjeta(on: boolean, tit: string, texto: string, da: string, pulsa: () => void): HTMLElement { const b = bot(on ? "si" : "", tit, pulsa, h("small", "", texto), da ? h("em", "", da) : undefined); b.setAttribute("aria-pressed", String(on)); return b; }
  private chips(xs: readonly string[], ahora: string, pon: (x: string) => void): HTMLElement { return h("div", "chips", ...xs.map((x) => { const b = bot(`chip oro ${x === ahora ? "on" : ""}`, may(x), () => pon(x)); b.setAttribute("aria-pressed", String(x === ahora)); return b; })); }
  private colores(tit: string, xs: string[], ahora: string, pon: (x: string) => void): Hijo[] { return [h("h3", "", tit), h("div", "chips", ...xs.map((x, i) => { const b = bot(`chip c ${x === ahora ? "on" : ""}`, "", () => pon(x)); b.style.background = x; b.setAttribute("aria-label", `${tit} ${i + 1}`); return b; }))]; }
  /** Un campo para escribir algo tuyo y un botón que lo convierte en reglas. */
  private inventa(ejemplo: string, boton: string, hazlo: (t: string) => Promise<void>): HTMLElement {
    const i = h("input"); i.placeholder = ejemplo; i.maxLength = 200;
    const b = bot("si", boton, () => { const t = i.value.trim(); if (!t) { i.focus(); return; } b.disabled = true; b.textContent = "Pensando…"; void hazlo(t).then(() => this.monta(true)); });
    i.addEventListener("keydown", (e) => { if (e.key === "Enter") b.click(); }); return h("div", "fila", i, b);
  }

  private cuerpo(): Hijo[] {
    const e = this.e, k = clase(e.clase), a = e.aspecto;
    switch (this.paso) {
      case 0: return [
        h("div", "rej", ...(e.inventada ? [this.tarjeta(true, e.inventada.nombre, e.inventada.texto, e.inventada.sabe, () => undefined)] : []), ...RAZAS.map((r) => this.tarjeta(!e.inventada && e.raza === r.id, r.nombre, r.texto, r.da, () => { e.inventada = undefined; e.raza = r.id; this.vesti(r); }))),
        h("h3", "", "¿Ninguna? Inventa la tuya"), this.inventa("Ej.: gente hecha de niebla", "Crear", async (t) => { const base = RAZAS.find((r) => t.toLowerCase().includes(r.nombre.toLowerCase())) ?? al(RAZAS), x = await this.maestro.inventaRaza(t, base), p = raza(x.parecida); e.raza = p.id; e.inventada = { ...p, nombre: x.nombre, texto: x.texto, sabe: x.sabe }; this.vesti(p, false); })];
      case 1: return [h("div", "rej", ...CLASES.map((c) => this.tarjeta(e.clase === c.id, c.nombre, c.texto, c.da, () => { e.clase = c.id; e.atributos = { ...c.atributos }; e.poder = c.poderes[0]; e.pericias = [...c.pericias]; Object.assign(a, { ropa: c.ropa, arma: c.arma, escudo: !!c.escudo, capa: c.capa, cabeza: c.cabeza ?? "nada", c1: c.c1, c2: c.c2 }); this.dibuja(); this.monta(true); })))];
      case 2: {
        const r = this.ra, pelo = !["draconido", "automata"].includes(r.id);
        return [...this.colores("Piel", r.pieles, a.piel, (x) => this.aspecto({ piel: x })), h("h3", "", "Cuerpo"), this.chips(["fino", "medio", "ancho"], a.cuerpo, (x) => this.aspecto({ cuerpo: x as "medio" })),
          ...(pelo ? [h("h3", "", "Pelo"), this.chips(PELOS, a.pelo, (x) => this.aspecto({ pelo: x as "corto" })), ...this.colores("Color del pelo", r.pelos, a.tinte, (x) => this.aspecto({ tinte: x })), h("h3", "", "Barba"), this.chips(["no", "bigote", "corta", "larga", "trenzada"], a.barba, (x) => this.aspecto({ barba: x as "no" }))] : []),
          ...this.colores("Ojos", r.ojos, a.ojos, (x) => this.aspecto({ ojos: x })), h("h3", "", "Marca"), this.chips(["nada", "cicatriz", "tatuaje", "parche", "pintura"], a.marca, (x) => this.aspecto({ marca: x as "nada" })),
          h("h3", "", "Ropa"), this.chips(ROPAS, a.ropa, (x) => this.aspecto({ ropa: x as "cuero" })), ...this.colores("Color principal", TELAS, a.c1, (x) => this.aspecto({ c1: x })), ...this.colores("Color de detalles y capa", TELAS, a.c2, (x) => this.aspecto({ c2: x })),
          h("h3", "", "En la cabeza"), this.chips(CABEZAS, a.cabeza, (x) => this.aspecto({ cabeza: x as "nada" })), h("h3", "", "En la mano"), this.chips(ARMAS, a.arma, (x) => this.aspecto({ arma: x as "nada" })),
          h("div", "chips", bot(`chip oro ${a.capa ? "on" : ""}`, "Capa", () => this.aspecto({ capa: !a.capa })), bot(`chip oro ${a.escudo ? "on" : ""}`, "Escudo", () => this.aspecto({ escudo: !a.escudo }))), h("p", "nota", "El aspecto no cambia los números. Un mago con mandoble pega igual de bien.")];
      }
      case 3: return [h("p", "nota", "Elige con qué empiezas. Al subir de nivel aprenderás más."), h("div", "rej", ...k.poderes.map((id) => { const x = habilidad(id)!; return this.tarjeta(e.poder === id, x.nombre, x.texto, `${x.usos} ${x.usos === 1 ? "vez" : "veces"} por combate`, () => { e.poder = id; this.monta(true); }); })),
        h("h3", "", "Tu don único"), h("p", "nota", "Describe un poder que solo tengas tú. Servirá en combate y también fuera."), e.don && h("div", "carta", h("div", "", h("b", "", e.don.nombre), h("p", "", e.don.texto), h("p", "nota", `En combate funciona como ${habilidad(e.don.de)?.nombre ?? "un golpe"}.`)), bot("", "Quitar", () => { e.don = undefined; this.monta(true); })),
        this.inventa("Ej.: mi sombra pelea por su cuenta", e.don ? "Cambiar" : "Crear", async (t) => { e.don = await this.maestro.inventaDon(t); })];
      case 4: {
        const gastado = (Object.values(e.atributos)).reduce((s, n) => s + costeDe(n), 0), quedan = PUNTOS_TOTALES - gastado, toca = (x: Atributo, n: number) => { e.atributos[x] += n; this.monta(true); };
        return [h("p", "nota", `Te quedan ${quedan} puntos. Ya está repartido para ${k.nombre}: cámbialo solo si quieres.`), ...ATRIBUTOS.map(({ id, nombre, da }) => { const n = e.atributos[id], ex = this.ra.atributos[id] ?? 0, menos = bot("", "−", () => toca(id, -1)), mas = bot("", "+", () => toca(id, 1)); menos.disabled = n <= PUNTUACION_MINIMA; mas.disabled = n >= PUNTUACION_MAXIMA || costeDe(n + 1) - costeDe(n) > quedan; menos.setAttribute("aria-label", `Bajar ${nombre}`); mas.setAttribute("aria-label", `Subir ${nombre}`); const m = mod(n + ex); return h("div", "atr", h("div", "", h("b", "", `${nombre}${id === k.atr ? " ★" : ""}`), h("small", "", da)), menos, h("div", "n", String(n + ex), h("small", "", `${m >= 0 ? "+" : ""}${m}`)), mas); }),
          h("div", "fila", bot("", "Reparto recomendado", () => { e.atributos = { ...k.atributos }; this.monta(true); }))];
      }
      case 5: {
        const fijas = [...origen(e.origen).pericias, this.ra.pericia];
        return [h("h3", "", "Virtud"), this.chips(VIRTUDES.map((v) => v[0]), e.virtud, (x) => { e.virtud = x; this.monta(true); }), h("h3", "", "Defecto"), h("p", "nota", "La IA lo usará en tu contra. Si lo interpretas bien, te dará inspiración."), this.chips(DEFECTOS, e.defecto, (x) => { e.defecto = x; this.monta(true); }),
          h("h3", "", `En qué eres bueno (${e.pericias.length} de 3)`), h("p", "nota", "La primera que elijas será tu especialidad y cuenta doble."), h("div", "chips", ...PERICIAS.map((p) => { const i = e.pericias.indexOf(p.id), ya = i < 0 && fijas.includes(p.id), b = bot(`chip oro ${i >= 0 ? "on" : ""}`, `${p.nombre}${i === 0 ? " ×2" : ya ? " ✓" : ""}`, () => { if (i >= 0) e.pericias.splice(i, 1); else { if (e.pericias.length >= 3) e.pericias.pop(); e.pericias.push(p.id); } this.monta(true); }); b.title = p.para; return b; })), h("p", "nota", `Con ✓, las que ya te dan tu raza y tu origen: ${fijas.map((x) => pericia(x).nombre).join(", ")}.`)];
      }
      case 6: {
        const t = h("textarea"); t.rows = 4; t.maxLength = 500; t.value = e.historia; t.placeholder = "Opcional. ¿De dónde vienes? ¿Qué perdiste? ¿A quién le debes algo?"; t.addEventListener("input", () => { e.historia = t.value; });
        const b = bot("si", this.maestro.conIA ? "Que la escriba la IA" : "La IA la escribirá al jugar", () => { b.disabled = true; b.textContent = "Escribiendo…"; void this.maestro.inventaHistoria(`${e.nombre}, ${this.ra.nombre} ${k.nombre}, ${origen(e.origen).nombre}, ${e.virtud} y ${e.defecto}. ${e.historia}`).then((x) => { if (x) e.historia = x; this.monta(true); }); }); b.disabled = !this.maestro.conIA;
        return [h("div", "rej", ...ORIGENES.map((o) => this.tarjeta(e.origen === o.id, o.nombre, o.texto, `${o.item.nombre} · ${o.oro} de oro`, () => { e.origen = o.id; this.monta(true); }))), h("h3", "", "Tu historia"), t, b];
      }
      default: {
        const n = h("input"); n.value = e.nombre; n.maxLength = 24; n.setAttribute("aria-label", "Nombre"); n.addEventListener("input", () => { e.nombre = n.value; });
        const i = h("textarea"); i.rows = 3; i.maxLength = 300; i.value = this.idea; i.placeholder = "Opcional. Ej.: un circo que solo aparece cuando muere un rey"; i.addEventListener("input", () => { this.idea = i.value; });
        return [h("h3", "", "Tu nombre"), h("div", "fila", n, bot("", "Otro", () => { e.nombre = nombreAlAzar(this.ra.id, Math.random); this.monta(true); })), h("h3", "", "¿Cómo quieres que sea?"), h("div", "rej", ...TONOS.map((t) => this.tarjeta(this.tono === t.id, t.nombre, t.texto, "", () => { this.tono = t.id; this.monta(true); }))),
          h("h3", "", "¿De qué va?"), h("p", "nota", "Escribe una idea o déjalo en blanco y que te sorprenda."), i, h("h3", "", "¿Con quién viajas?"), h("div", "chips", bot(`chip oro ${this.acompanado ? "on" : ""}`, "Con alguien inventado", () => { this.acompanado = true; this.monta(true); }), bot(`chip oro ${this.acompanado ? "" : "on"}`, "En solitario", () => { this.acompanado = false; this.monta(true); }))];
      }
    }
  }
  /** Cambia el cuerpo a otra raza sin perder la ropa elegida. */
  private vesti(r: Raza, monta = true): void {
    const a = this.e.aspecto; a.raza = r.id as Rasgo3; if (!r.pieles.includes(a.piel)) a.piel = al(r.pieles); if (!r.pelos.includes(a.tinte)) a.tinte = al(r.pelos); if (!r.ojos.includes(a.ojos)) a.ojos = al(r.ojos);
    this.dibuja(); if (monta) this.monta(true);
  }
}
