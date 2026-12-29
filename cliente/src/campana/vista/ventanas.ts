// ============================================================
// VENTANAS DE LA CAMPAÑA: bolsa, ficha, diario, mapa, tienda,
// ajustes y subir de nivel. Cada una enseña un trozo del mundo y,
// si cambias algo, avisa a la mesa para que lo apunte y lo guarde.
// ============================================================
import { habilidad } from "../../combate/habilidades";
import { guardar } from "../../combate/vista/ajustes";
import { estaMudo, hayMusica, ponerMusica, silenciar, sonido } from "../../combate/vista/sonido";
import { cara, cuadroPersona, type Aspecto } from "../../dibujo/persona";
import { objeto } from "../../expedicion/equipo";
import { ATRIBUTOS, frascosMax, mod, rangoDe, NOMBRE_RANGO, vidaMax, type Heroe } from "../../expedicion/heroe";
import { linaje } from "../../expedicion/linajes";
import { atributoRecomendado, beberFrasco, cartaMejora, cartaRecomendada, opcionesLinaje, repartirCartas, type Partida } from "../../expedicion/partida";
import { talento } from "../../expedicion/talentos";
import { inventar } from "../../combate/habilidades";
import { clase, origen, PERICIAS } from "../datos";
import { bonoDe, nivelDe } from "../ficha";
import { claveGemini, guardaGemini, type Maestro } from "../maestro";
import { darItem, lugar, nuevoId, regala, relojDe, usaItem, type Resultado } from "../mundo";
import type { Item, Mundo, Persona, PericiaId } from "../tipos";
import { bot, h, pinta, ventana, type Hijo } from "./dom";

/** Lo que las ventanas necesitan de la escena. */
export interface Mesa {
  m: Mundo; raiz: HTMLElement; maestro: Maestro; textos: { nube: boolean };
  resuelve(r: Resultado): Promise<void>; cambia(): void; aviso(t: string, c?: string): void;
  viaja(id: string): void; viajaA(nombre: string): void; tirada(per: PericiaId, cd: number, titulo: string): Promise<boolean>;
  nueva(): void; menu(): void; conectaGemini(): void;
}
const caras = new Map<string, ImageData>();
export function retrato(a: Aspecto, zoom = 1.7): HTMLCanvasElement { const k = JSON.stringify(a); if (!caras.has(k)) caras.set(k, cuadroPersona(a, 0)); return pinta(caras.get(k)!, zoom, cara(a)); }
const signo = (n: number): string => (n >= 0 ? `+${n}` : `−${-n}`);
const carta = (a: Hijo, tit: string, texto: string, ...mas: Hijo[]): HTMLElement => h("div", "carta", a, h("div", "", h("b", "", tit), h("p", "", texto)), ...mas);
const quien = (m: Mundo): { h: Heroe; a: Aspecto; n: string; k: string }[] => [{ h: m.ficha.heroe, a: m.ficha.aspecto, n: m.ficha.nombre, k: m.ficha.clase }, ...m.grupo.map((g) => ({ h: g.heroe, a: g.aspecto, n: g.nombre, k: g.clase }))];
const RASGO: Record<string, string> = { dano: "daño", magia: "daño mágico", acierto: "acertar", ca: "defensa", pg: "vida", mov: "movimiento", robo: "robo de vida", regenera: "vida por turno", quema: "fuego", hiela: "hielo", sangra: "sangrado", salva: "salvaciones" };
const numeros = (i: { rasgos?: object }): string => Object.entries(i.rasgos ?? {}).map(([k, v]) => `${signo(v as number)} ${RASGO[k] ?? k}`).join(", ");
/** Botones para elegir a quién del grupo miramos. */
const grupo = (m: Mundo, i: number, al: (i: number) => void): HTMLElement | undefined => { const xs = quien(m); return xs.length < 2 ? undefined : h("div", "chips", ...xs.map((x, k) => bot(`chip oro ${k === i ? "on" : ""}`, x.n, () => al(k)))); };

export function bolsa(z: Mesa, de = 0): void {
  const { m } = z, q = quien(m)[de] ?? quien(m)[0]; let cierra = (): void => undefined; const otra = (i = de) => { cierra(); bolsa(z, i); };
  const usa = (i: Item) => { const r = usaItem(m, i, q.h); if (r.maestro || r.entradas.length) { cierra(); void z.resuelve(r); } else { void z.resuelve(r); otra(); } };
  const puesto = Object.values(q.h.equipo).map((id) => id && objeto(id)).filter((x) => !!x);
  cierra = ventana(z.raiz, "Bolsa", [
    grupo(m, de, otra),
    h("div", "carta", h("div", "", h("b", "", `Frasco de curación ×${q.h.frascos}`), h("p", "", `${q.n}: ${q.h.pg} de ${vidaMax(q.h)} de vida. Se rellenan al dormir.`)), (() => { const b = bot("si", "Beber", () => { if (beberFrasco(q.h)) { sonido.cura(); z.cambia(); otra(); } }); b.disabled = q.h.frascos < 1 || q.h.pg >= vidaMax(q.h); return b; })()),
    puesto.length ? h("h3", "", `Lleva puesto ${q.n}`) : undefined, ...puesto.map((o) => carta(undefined, o.nombre, `${o.texto} ${numeros(o)}`)),
    h("h3", "", "En la bolsa"), ...(m.bolsa.length ? m.bolsa.map((i) => carta(undefined, i.nombre, [i.desc, i.cura ? `Cura ${i.cura}.` : "", numeros(i)].filter(Boolean).join(" "), bot("si", i.ranura ? "Equipar" : i.cura ? "Usar" : i.texto ? "Leer" : "Usar", () => usa(i)))) : [h("p", "nota", "Vacía. Hay mucho mundo por registrar.")]),
  ]);
}
export function ficha(z: Mesa, de = 0): void {
  const { m } = z, q = quien(m)[de] ?? quien(m)[0], yo = de === 0, f = m.ficha, H = q.h, comp = m.grupo[de - 1]; let cierra = (): void => undefined;
  const poder = (id: string) => { const x = habilidad(id); return x && carta(undefined, `${x.nombre}${rangoDe(H, id) ? ` (${NOMBRE_RANGO[rangoDe(H, id)]})` : ""}`, x.texto); };
  cierra = ventana(z.raiz, q.n, [
    grupo(m, de, (i) => { cierra(); ficha(z, i); }),
    h("div", "carta", retrato(q.a, 2.2), h("div", "", h("b", "", `${yo ? `${f.razaNombre} ` : ""}${clase(q.k).nombre}, nivel ${nivelDe(H)}`), h("p", "", yo ? `${origen(f.origen).nombre}. ${f.virtud}, pero ${f.defecto.toLowerCase()}.` : comp?.desc ?? ""), h("p", "", `Vida ${H.pg}/${vidaMax(H)} · Frascos ${H.frascos}/${frascosMax(H, 0)}`))),
    yo && m.pendientes.length ? bot("gordo", m.pendientes[0] === "subir" ? "¡Subir de nivel!" : "¡Elegir linaje!", () => { cierra(); pendiente(z); }) : undefined,
    h("div", "seis", ...ATRIBUTOS.map((a) => h("div", "", h("small", "", a.id.toUpperCase()), h("b", "", String(H.atributos[a.id])), h("small", "", signo(mod(H.atributos[a.id])))))),
    yo ? h("h3", "", "Lo que se te da bien") : undefined, yo ? h("p", "", PERICIAS.map((p) => ({ n: p.nombre, b: bonoDe(m, p.id) })).filter((p) => p.b >= 2).sort((a, b) => b.b - a.b).map((p) => `${p.n} ${signo(p.b)}`).join(", ") || "Nada en especial.") : undefined,
    h("h3", "", "Poderes"), ...H.habilidades.map(poder), ...H.talentos.map((t) => { const x = talento(t); return x && carta(undefined, x.nombre, x.texto); }), ...H.linajes.map((t) => { const x = linaje(t); return x && carta(undefined, x.nombre, x.texto); }),
    yo && f.historia ? h("h3", "", "Tu historia") : undefined, yo && f.historia ? h("p", "nota", f.historia) : undefined,
    comp ? bot("malo", `Despedirte de ${comp.nombre}`, () => { m.grupo = m.grupo.filter((g) => g !== comp); m.hechos.push(`Se separó de ${comp.nombre} en ${lugar(m).nombre}`); cierra(); z.cambia(); }) : undefined,
  ]);
}
export function diario(z: Mesa): void {
  const { m } = z, abiertas = m.misiones.filter((x) => !x.hecha), hechas = m.misiones.filter((x) => x.hecha);
  ventana(z.raiz, "Diario", [
    h("p", "nota", `${m.nombre}. ${m.premisa}`), h("h3", "", "Misiones"), ...(abiertas.length ? abiertas.map((x) => carta(undefined, x.nombre, x.desc)) : [h("p", "nota", "Ninguna. Haz lo que te apetezca.")]),
    ...hechas.map((x) => h("p", x.hecha === "bien" ? "pc" : "pc mal", `${x.hecha === "bien" ? "Cumplida" : "Fallida"}: ${x.nombre}`)),
    m.animo && m.animo.hasta > m.minutos ? h("p", "info", `${m.animo.nombre}: ${signo(m.animo.bono)} a tus tiradas`) : undefined,
    h("h3", "", "Lo que el mundo recuerda"), ...(m.hechos.length ? [...m.hechos].reverse().slice(0, 40).map((t) => h("p", "nota", t)) : [h("p", "nota", "Todavía nada. Lo que hagas quedará aquí.")]),
  ]);
}
const SVG = "http://www.w3.org/2000/svg";
const s = (t: string, a: Record<string, string | number>, ...hijos: (Node | string)[]): SVGElement => { const e = document.createElementNS(SVG, t); for (const [k, v] of Object.entries(a)) e.setAttribute(k, String(v)); e.append(...hijos); return e; };
export function mapa(z: Mesa): void {
  const { m } = z, ls = Object.values(m.lugares), xs = ls.map((l) => l.mx), ys = ls.map((l) => l.my), x0 = Math.min(...xs) - 0.8, y0 = Math.min(...ys) - 0.6, w = Math.max(...xs) - x0 + 0.8, H = Math.max(...ys) - y0 + 0.8, K = 100; let cierra = (): void => undefined;
  const g = s("svg", { viewBox: `${x0 * K} ${y0 * K} ${w * K} ${H * K}`, class: "mapa", role: "img", "aria-label": "Mapa de los lugares que conoces" });
  for (const l of ls) for (const q of l.salidas) { const o = q.a && m.lugares[q.a]; if (o && l.id < o.id) g.append(s("line", { x1: l.mx * K, y1: l.my * K, x2: o.mx * K, y2: o.my * K, stroke: "#c8a060", "stroke-width": 2, "stroke-dasharray": "5 5" })); }
  const k = Math.max(w, H) / 4;
  for (const l of ls) { const aqui = l.id === m.aqui, n = l.nombre.length > 20 ? `${l.nombre.slice(0, 19)}…` : l.nombre, c = s("g", { style: "cursor:pointer" }, s("circle", { cx: l.mx * K, cy: l.my * K, r: 24 * Math.max(1, k), fill: "transparent" }), s("circle", { cx: l.mx * K, cy: l.my * K, r: (aqui ? 11 : 8) * Math.max(1, k), fill: aqui ? "#ffd76a" : ["#6aa86a", "#a8a060", "#c87a3a", "#c83a34"][l.peligro], stroke: "#17101a", "stroke-width": 2 }), s("text", { x: l.mx * K, y: l.my * K + 26 * Math.max(1, k), "text-anchor": "middle", style: `font-size:${13 * Math.max(1, k)}px` }, n)); c.addEventListener("click", () => { if (!aqui) { cierra(); z.viaja(l.id); } }); g.append(c); }
  const i = h("input"); i.placeholder = "Un sitio que conozcas de oídas o que te inventes"; i.maxLength = 80; i.setAttribute("aria-label", "A dónde quieres ir");
  const va = () => { const t = i.value.trim(); if (t) { cierra(); z.viajaA(t); } else i.focus(); }; i.addEventListener("keydown", (e) => { if (e.key === "Enter") va(); });
  cierra = ventana(z.raiz, "Mapa", [h("p", "nota", "Toca un sitio para volver. El color dice lo peligroso que es."), g as unknown as HTMLElement, h("h3", "", "¿A dónde quieres ir?"), h("div", "fila", i, bot("si", "Ir", va))]);
}
export function tienda(z: Mesa, p: Persona): void {
  const { m } = z, reg = p.recuerda.includes("Le hizo un buen precio"), por = (reg ? 0.8 : 1) * (1.25 - p.actitud * 0.08); let cierra = (): void => undefined; const otra = () => { cierra(); tienda(z, p); };
  const compra = (i: Item): HTMLElement => { const c = Math.max(1, Math.round(i.valor * por)), b = bot("si", `${c} oro`, () => { m.oro -= c; p.vende = p.vende!.filter((x) => x !== i); const r: Resultado = { entradas: [], avisos: [] }; darItem(m, r, i); void z.resuelve(r); otra(); }); b.disabled = m.oro < c; return carta(undefined, i.nombre, [i.desc, i.cura ? `Cura ${i.cura}.` : "", numeros(i)].filter(Boolean).join(" "), b); };
  const vende = (i: Item): HTMLElement => { const c = Math.max(1, Math.round(i.valor * 0.45)); return carta(undefined, i.nombre, i.desc, bot("", `+${c} oro`, () => { m.oro += c; m.bolsa = m.bolsa.filter((x) => x !== i); (p.vende ??= []).push(i); sonido.impetu(); z.cambia(); otra(); })); };
  cierra = ventana(z.raiz, p.nombre, [h("p", "info", `Tienes ${m.oro} de oro`), !reg && !p.recuerda.includes("Regateó fatal") ? bot("", `Regatear (Persuasión ${signo(bonoDe(m, "persuasion"))})`, () => { cierra(); void z.tirada("persuasion", 13, "Regatear").then((ok) => { p.recuerda.push(ok ? "Le hizo un buen precio" : "Regateó fatal"); z.cambia(); tienda(z, p); }); }) : undefined,
    h("h3", "", "Vende"), ...(p.vende?.length ? p.vende.map(compra) : [h("p", "nota", "No le queda nada.")]), m.bolsa.length ? h("h3", "", "Te compra") : undefined, ...m.bolsa.map(vende)]);
}
export function regalar(z: Mesa, p: Persona): void {
  let cierra = (): void => undefined; cierra = ventana(z.raiz, `Darle algo a ${p.nombre}`, z.m.bolsa.map((i) => carta(undefined, i.nombre, i.desc, bot("si", "Dar", () => { cierra(); void z.resuelve(regala(z.m, p, i)); }))));
}
export function ajustes(z: Mesa): void {
  const { maestro } = z, g = claveGemini(), dentro = !!window.claude, c = h("input"), mo = h("input"); let cierra = (): void => undefined; const otra = () => { cierra(); ajustes(z); };
  c.type = "password"; c.value = g.clave; c.placeholder = "Clave de Gemini"; c.autocomplete = "off"; mo.value = g.modelo; mo.placeholder = "Modelo"; c.setAttribute("aria-label", "Clave de Gemini"); mo.setAttribute("aria-label", "Modelo de Gemini");
  cierra = ventana(z.raiz, "Opciones", [
    carta(undefined, maestro.cerebro ? `Dirige la partida: ${maestro.cerebro.nombre}` : "Dirige la partida: el improvisador", maestro.cerebro ? "Inventa sobre la marcha. Cada acción libre gasta un poco de tu uso." : "Funciona sin IA, con mucha menos imaginación."),
    ...(dentro ? [] : [h("p", "nota", "Para jugar con IA fuera de Claude pega tu clave de Gemini. Solo se guarda en este navegador."), c, h("div", "fila", mo, bot("si", "Guardar", () => { guardaGemini(c.value, mo.value); z.conectaGemini(); otra(); }))]),
    h("div", "fila", bot("", `Sonido: ${estaMudo() ? "no" : "sí"}`, () => { silenciar(!estaMudo()); guardar("dnd-mudo", estaMudo() ? "si" : "no"); otra(); }), bot("", `Música: ${hayMusica() ? "sí" : "no"}`, () => { ponerMusica(!hayMusica()); guardar("dnd-musica", hayMusica() ? "si" : "no"); otra(); })),
    h("p", "nota", `${relojDe(z.m)}. ${z.textos.nube ? "Se guarda sola en este navegador y en tu cuenta." : "Se guarda sola en este navegador."}`),
    h("div", "fila", bot("", "Menú", () => { cierra(); z.menu(); }), bot("malo", "Nueva campaña", () => { cierra(); let no = (): void => undefined; no = ventana(z.raiz, "¿Empezar de cero?", [h("p", "", `Se borrará la partida de ${z.m.ficha.nombre}. No se puede deshacer.`)], { pie: [bot("", "Seguir jugando", () => no()), bot("malo", "Borrar y empezar", () => { no(); z.nueva(); })] }); })),
  ]);
}
/** Partida de mentira para poder usar el reparto de cartas y linajes de la expedición. */
const falsa = (m: Mundo): Partida => ({ azar: { semilla: (m.semilla ^ (nivelDe(m.ficha.heroe) * 7919)) >>> 0 }, zona: Math.min(2, Math.floor(nivelDe(m.ficha.heroe) / 3)), heroes: [m.ficha.heroe], pendientes: [] }) as unknown as Partida;
export function pendiente(z: Mesa): void {
  const { m } = z, H = m.ficha.heroe; let cierra = (): void => undefined; const fin = () => { m.pendientes.shift(); H.pg = Math.min(vidaMax(H), H.pg); cierra(); sonido.legendario(); z.cambia(); if (m.pendientes.length) pendiente(z); };
  if (m.pendientes[0] === "linaje") {
    cierra = ventana(z.raiz, "Tu sangre despierta", [h("p", "nota", "Elige en qué te conviertes. Es para siempre."), h("div", "rej", ...opcionesLinaje(falsa(m), H).map((id) => { const x = linaje(id)!; return bot("", x.nombre, () => { const antes = vidaMax(H); H.linajes.push(id); H.pg += Math.max(0, vidaMax(H) - antes); m.hechos.push(`Su sangre cambió: ${x.nombre}`); fin(); }, h("small", "", x.texto)); }))]); return;
  }
  let puntos = 2; const cartas = repartirCartas(falsa(m), H, 3), mejor = cartas.length ? cartaRecomendada(H, cartas) : "";
  const pintaTodo = (): Hijo[] => {
    if (puntos) { const r = atributoRecomendado(H); return [h("p", "info", `Reparte ${puntos} ${puntos === 1 ? "punto" : "puntos"}`), h("div", "rej", ...ATRIBUTOS.map((a) => { const n = H.atributos[a.id], b = bot(a.id === (m.ficha.clase && clase(m.ficha.clase).atr) || a.id === r ? "si" : "", `${a.nombre} ${n} → ${n + 1}`, () => { const antes = vidaMax(H); H.atributos[a.id]++; H.pg += vidaMax(H) - antes; puntos--; cuerpo.replaceChildren(...(pintaTodo().filter(Boolean) as Node[])); z.cambia(); }, h("small", "", a.da)); b.disabled = n >= 20; return b; }))]; }
    const i = h("input"); i.placeholder = "Ej.: llamo a un cuervo hecho de tinta"; i.maxLength = 200;
    const crea = bot("si", "Inventar", () => { const t = i.value.trim(); if (!t) { i.focus(); return; } crea.disabled = true; crea.textContent = "Pensando…"; void z.maestro.inventaDon(t).then((d) => { const id = nuevoId(m, "x"); (m.poderes ??= []).push({ ...d, id }); inventar(id, d.de, d.nombre, d.texto); H.habilidades.push(id); z.aviso(`Aprendes: ${d.nombre}`, "bien"); fin(); }); });
    return [h("p", "info", "Elige una mejora"), h("div", "rej", ...cartas.map((id) => { const c = cartaMejora(id); return bot(id === mejor ? "si" : "", `${id === mejor ? "★ " : ""}${c.nombre}`, () => { const antes = vidaMax(H); (c.tipo === "habilidad" ? H.habilidades : H.talentos).push(id); H.pg = Math.max(1, H.pg + vidaMax(H) - antes); fin(); }, h("small", "", c.texto)); })),
      ...((m.poderes?.length ?? 0) < 4 ? [h("h3", "", "O invéntate un poder"), h("div", "fila", i, crea)] : [])];
  };
  const cuerpo = h("div", "cuerpo"); cuerpo.append(...(pintaTodo().filter(Boolean) as Node[])); cierra = ventana(z.raiz, `Nivel ${nivelDe(H)}`, [cuerpo], { fija: true });
}
