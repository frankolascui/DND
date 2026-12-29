// ============================================================
// MUNDO: las reglas de lo que se puede tocar
// Cada cosa tiene un MATERIAL y un TIPO, y de ahí sale lo que se le
// puede hacer: la madera arde, el cristal se rompe, lo hueco guarda
// cosas. Nada de esto necesita IA: funciona siempre y al instante.
// La IA solo entra cuando hace falta imaginación (hablar, inventar).
// ============================================================
import { azar } from "../dibujo/motor";
import { FW, SUELO, type Hora } from "../dibujo/escenarios";
import { medidaCosa, type Material, type TipoCosa } from "../dibujo/cosas";
import { inventarObjeto, objeto, type Objeto } from "../expedicion/equipo";
import { vidaMax, frascosMax, NIVEL_MAX } from "../expedicion/heroe";
import { inventar } from "../combate/habilidades";
import type { Clase } from "../combate/tipos";
import { bonoDe, crearCompanero, nivelDe } from "./ficha";
import { pericia } from "./datos";
import type { Cosa, Efecto, Entrada, Item, Lugar, LugarNuevo, Mundo, Persona, PericiaId, Rama, Salida } from "./tipos";

// ---------- Azar y tiempo ----------
/** Un número al azar que depende del mundo: al recargar sale lo mismo. */
export function suerte(m: Mundo): number { m.semilla = (Math.imul(m.semilla, 1664525) + 1013904223) >>> 0; return azar(m.semilla)(); }
export const d = (m: Mundo, n: number): number => 1 + Math.floor(suerte(m) * n);
export const aleat = <T,>(m: Mundo, x: readonly T[]): T => x[Math.floor(suerte(m) * x.length)];
export const nuevoId = (m: Mundo, k: string): string => `${k}${++m.cuenta}`;
const reloj = (m: Mundo): number => (8 * 60 + m.minutos) % 1440;
export const horaDe = (m: Mundo): Hora => { const h = reloj(m) / 60; return h < 6 || h >= 21 ? "noche" : h < 8 ? "amanecer" : h < 18 ? "dia" : "tarde"; };
export const relojDe = (m: Mundo): string => { const r = reloj(m); return `Día ${1 + Math.floor((8 * 60 + m.minutos) / 1440)}, ${String(Math.floor(r / 60)).padStart(2, "0")}:${String(r % 60).padStart(2, "0")}`; };
export const lugar = (m: Mundo): Lugar => m.lugares[m.aqui];
export const vivas = (l: Lugar): Persona[] => l.gente.filter((p) => !p.fuera && !p.muerto);

// ---------- Propiedades ----------
const ARDE: Material[] = ["madera", "tela", "papel", "planta"];
const DUREZA: Record<Material, number> = { madera: 12, piedra: 17, metal: 18, tela: 8, papel: 5, cristal: 8, hueso: 10, hielo: 10, planta: 9, tierra: 10, oro: 16, carne: 10, agua: 30, magia: 17 };
const es = (...t: TipoCosa[]) => (c: Cosa): boolean => t.includes(c.tipo);
export const guarda = es("cofre", "barril", "caja", "saco", "vasija", "estanteria", "armero", "tumba", "carro", "nido", "jaula", "huevo", "puesto", "caldero", "huesos");
export const seAbre = es("cofre", "puerta", "reja", "trampilla", "jaula", "caja", "barril", "armero");
export const fuego = es("vela", "farol", "hoguera", "chimenea", "fragua");
const seLee = es("libro", "pergamino", "cartel", "estanteria", "tumba", "cuadro");
const descanso = es("cama", "tienda", "hoguera", "trono", "silla");
const agua = es("fuente", "pozo", "charco", "caldero");
const seTrepa = es("arbol", "arbolSeco", "columna", "estatua", "estanteria", "roca");
const ligera = es("libro", "pergamino", "vela", "farol", "vasija", "cuadro", "seta", "flor", "huevo", "bandera", "silla", "espejo");
export const animal = es("gato", "perro", "ave", "caballo");
const mecanismo = es("palanca", "maquina", "campana", "reloj", "portal", "altar", "espejo", "yunque");
const PARED: TipoCosa[] = ["estanteria", "chimenea", "puerta", "reja", "armero", "espejo", "reloj", "bandera", "trono", "columna", "portal", "fragua", "altar", "estatua", "arbol", "arbolSeco", "maquina", "tienda", "puesto", "campana"];

/** Reparte cosas y gente por el escenario sin que se pisen. */
export function coloca(l: Lugar): void {
  const g = azar(l.semilla), fila = (cs: { ancho: number; pon: (x: number, y: number) => void }[], y: number, dy: number, x0: number, x1: number) => {
    const total = cs.reduce((s, c) => s + c.ancho, 0), hueco = Math.max(-10, (x1 - x0 - total) / (cs.length + 1)); let x = x0 + hueco;
    for (const c of cs) { c.pon(Math.round(Math.min(FW - 30, Math.max(30, x + c.ancho / 2 + (g() - 0.5) * Math.max(0, hueco) * 0.7))), Math.round(y + (g() - 0.5) * dy)); x += c.ancho + hueco; }
  };
  const pon = (c: Cosa) => ({ ancho: medidaCosa(c.tipo)[0] * 0.9, pon: (x: number, y: number) => { c.x = x; c.y = c.tipo === "cuadro" || c.tipo === "telarana" ? SUELO - 26 : c.tipo === "alfombra" || c.tipo === "charco" ? Math.max(y, 190) : y; } });
  const suelta = l.cosas.filter((c) => !PARED.includes(c.tipo) && !["cuadro", "telarana"].includes(c.tipo)), atras = l.cosas.filter((c) => !suelta.includes(c));
  const media = suelta.filter((_, i) => i % 2 === 0), delante = suelta.filter((_, i) => i % 2 === 1);
  fila(atras.map(pon), SUELO + 17, 12, 20, FW - 20); fila(media.map(pon), 196, 26, 110, FW - 16); fila(delante.map(pon), 276, 22, 150, FW - 16);
  fila(l.gente.map((p) => ({ ancho: 56, pon: (x: number, y: number) => { p.x = x; p.y = y; } })), 236, 30, 170, FW - 30);
}
/** Busca algo por su id o por su nombre, aunque no esté escrito igual. */
const llano = (t: string): string => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9 ]/g, " ");
export function busca<T extends { id: string; nombre: string }>(xs: T[], ref: string): T | undefined {
  const r = llano(ref).trim(); if (!r) return undefined;
  const palabras = r.split(/ +/).filter((p) => p.length > 3);
  return xs.find((x) => x.id === ref) ?? xs.find((x) => llano(x.nombre).trim() === r) ?? xs.find((x) => llano(x.nombre).includes(r) || r.includes(llano(x.nombre).trim())) ?? xs.find((x) => palabras.some((p) => llano(x.nombre).split(" ").some((q) => q.length > 3 && (q.startsWith(p.slice(0, 5)) && p.slice(0, 5).length > 3))));
}

// ---------- Verbos ----------
export type Ref = { cosa: string } | { persona: string } | { salida: string };
export interface Verbo { id: string; nombre: string; icono: string; per?: PericiaId; cd?: number; ia?: boolean; malo?: boolean }
const v = (id: string, nombre: string, icono: string, extra: Partial<Verbo> = {}): Verbo => ({ id, nombre, icono, ...extra });
/** Todo lo que se puede hacer con algo. Lo primero de la lista es lo que más suele interesar. */
export function verbos(m: Mundo, r: Ref): Verbo[] {
  const l = lugar(m), hayFuego = l.cosas.some((c) => (fuego(c) && !c.est.apagado && !c.est.roto) || c.est.ardiendo) || m.bolsa.some((i) => /antorcha|mechero|yesca|farol|vela/i.test(i.nombre)) || m.ficha.razaNombre === "Tiefling" || ["mago", "hechicero"].includes(m.ficha.clase);
  const hayAgua = l.cosas.some((c) => agua(c) && !c.est.roto && c.tipo !== "caldero") || m.bolsa.some((i) => /agua|cubo|odre/i.test(i.nombre));
  if ("salida" in r) return [v("ir", "Ir allí", "→"), v("escuchar", "Escuchar antes", "◔", { per: "percepcion", cd: 11 })];
  if ("persona" in r) {
    const p = l.gente.find((x) => x.id === r.persona)!, a = p.actitud; if (p.muerto) return [v("registrar", "Registrar", "⌕", { per: "investigacion", cd: 8 }), v("mirar", "Mirar", "◉")];
    const xs = [v("hablar", "Hablar", "❝", { ia: true })];
    if (p.vende?.length) xs.push(v("comerciar", "Comerciar", "⛁"));
    if (a >= 2 && m.grupo.length < 3 && "p" in p.cuerpo) xs.push(v("unir", "Pedir que venga", "✚", { per: "persuasion", cd: 16 - a * 2 }));
    xs.push(v("caer", a < 0 ? "Calmar" : "Caerle bien", "♥", { per: "persuasion", cd: 12 - a * 2 }), v("calar", "Calarle", "◉", { per: "perspicacia", cd: 12 }));
    if (m.bolsa.length) xs.push(v("regalar", "Darle algo", "❖"));
    xs.push(v("robar", "Robarle", "✋", { per: "manos", cd: 14, malo: true }), v("asustar", "Asustar", "☠", { per: "intimidacion", cd: 13, malo: true }), v("atacar", "Atacar", "⚔", { malo: true }));
    return xs;
  }
  const c = l.cosas.find((x) => x.id === r.cosa)!, e = c.est, xs: Verbo[] = [];
  if (!c) return [];
  if (e.ardiendo) { if (hayAgua) xs.push(v("apagar", "Echarle agua", "≈")); else xs.push(v("apagar", "Apagar a pisotones", "≈", { per: "acrobacias", cd: 12 })); return [...xs, v("mirar", "Mirar", "◉")]; }
  if (e.roto || e.quemado) { xs.push(v("mirar", "Mirar los restos", "◉")); if (!e.registrado) xs.push(v("registrar", "Rebuscar", "⌕", { per: "investigacion", cd: 10 })); if (e.roto && m.bolsa.some((i) => /herramienta/i.test(i.tipo))) xs.push(v("arreglar", "Arreglar", "⚒", { per: "investigacion", cd: 13 })); return xs; }
  if (animal(c)) return [v("acariciar", "Acercarte", "♥", { per: "animales", cd: 10 }), v("hablarBicho", "Hablarle", "❝", { ia: true }), ...(m.bolsa.some((i) => i.tipo === "comida") ? [v("alimentar", "Darle comida", "❖")] : []), v("mirar", "Mirar", "◉"), v("espantar", "Espantar", "☠", { malo: true })];
  if (e.cerrado) { xs.push(...(m.bolsa.some((i) => i.tipo === "llave") ? [v("llave", "Probar una llave", "⚿")] : []), v("ganzua", "Abrir con maña", "⚿", { per: "manos", cd: e.cerrado, malo: true }), v("forzar", "Forzar", "✊", { per: "atletismo", cd: e.cerrado + 1, malo: true })); }
  else if (seAbre(c)) xs.push(v(e.abierto ? "cerrar" : "abrir", e.abierto ? "Cerrar" : "Abrir", e.abierto ? "▣" : "▢"));
  if (c.a || ((c.tipo === "puerta" || c.tipo === "trampilla" || c.tipo === "portal" || c.tipo === "reja") && e.abierto) || (c.tipo === "portal" && !e.apagado)) xs.push(v("cruzar", "Cruzar", "→", { ia: !c.a }));
  if (e.abierto && (c.dentro.length || c.oro)) xs.unshift(v("coger", "Coger lo de dentro", "✋"));
  if (seLee(c)) xs.push(v("leer", "Leer", "❡", { ia: !c.texto }));
  if (descanso(c)) xs.push(v("descansar", c.tipo === "silla" || c.tipo === "trono" ? "Sentarte" : "Dormir aquí", "☾"));
  if (agua(c)) xs.push(v("beber", "Beber", "≈"));
  if (mecanismo(c)) xs.push(v("usar", c.tipo === "palanca" ? "Tirar" : c.tipo === "campana" ? "Tocarla" : c.tipo === "altar" ? "Rezar" : "Usar", "✦", { ia: true }));
  if (guarda(c) && !e.registrado && !(seAbre(c) && !e.abierto)) xs.push(v("registrar", "Registrar", "⌕", { per: "investigacion", cd: 9 }));
  else if (!e.registrado) xs.push(v("registrar", "Examinar a fondo", "⌕", { per: "percepcion", cd: 11 }));
  if (ligera(c)) xs.push(v("llevar", "Llevártelo", "✋", { malo: c.tipo !== "seta" && c.tipo !== "flor" }));
  if (fuego(c)) xs.push(v(e.apagado ? "encender" : "apagar", e.apagado ? "Encender" : "Apagar", "♨"));
  if (seTrepa(c)) xs.push(v("trepar", "Trepar", "↑", { per: "atletismo", cd: 11 }));
  if (ARDE.includes(c.mat) && hayFuego && !fuego(c)) xs.push(v("quemar", "Prenderle fuego", "♨", { malo: true }));
  if (c.mat !== "agua" && c.tipo !== "charco") xs.push(v("romper", "Romper", "✊", { per: "atletismo", cd: DUREZA[c.mat], malo: true }));
  if (["mesa", "barril", "caja", "estanteria", "carro", "roca", "estatua", "columna", "armero", "tronco"].includes(c.tipo)) xs.push(v("empujar", "Empujar", "⇥", { per: "atletismo", cd: c.mat === "piedra" ? 15 : 11 }));
  if (c.tipo === "alfombra") xs.unshift(v("levantar", "Mirar debajo", "⌕", { per: "percepcion", cd: 8 }));
  xs.push(v("mirar", "Mirar", "◉"));
  return xs;
}
export const prob = (m: Mundo, x: Verbo): number => Math.min(0.95, Math.max(0.05, (21 - x.cd! + bonoDe(m, x.per!)) / 20));

// ---------- Hacer ----------
export interface Resultado { entradas: Entrada[]; avisos: { t: string; c: "bien" | "mal" | "oro" | "nuevo" }[]; combate?: { enemigos: { clase: Clase; n: number; nombre?: string; persona?: string }[]; porque: string }; ir?: string; destino?: string; maestro?: string; sonido?: string; tienda?: string; regala?: string }
const vacio = (): Resultado => ({ entradas: [], avisos: [] });
const di = (r: Resultado, t: string, q: Entrada["q"] = "narra", de?: string): void => { r.entradas.push({ q, t, de }); };
export function apunta(m: Mundo, t: string): void { m.ultimo.push(t); if (m.ultimo.length > 8) m.ultimo.shift(); }
export function anota(m: Mundo, xs: Entrada[]): void { m.diario.push(...xs); if (m.diario.length > 240) m.diario.splice(0, m.diario.length - 240); }
export function darItem(m: Mundo, r: Resultado, i: Item): void { m.bolsa.push(i); registra(i); r.avisos.push({ t: i.nombre, c: "nuevo" }); }
/** Un objeto equipable se apunta en el combate para que cuenten sus números. */
export function registra(i: Item): void { if (i.ranura) inventarObjeto({ id: i.id, nombre: i.nombre, ranura: i.ranura, rareza: i.rareza ?? 1, texto: i.desc, rasgos: i.rasgos ?? {} } satisfies Objeto); }
export function ganarPx(m: Mundo, r: Resultado, n: number): void {
  m.px += n; const h = m.ficha.heroe; let cuesta = nivelDe(h) * 100;
  while (m.px >= cuesta && h.nivel < NIVEL_MAX) {
    m.px -= cuesta;
    for (const x of [h, ...m.grupo.map((g) => g.heroe)]) { const antes = vidaMax(x); x.nivel++; x.pg += vidaMax(x) - antes; }
    for (const g of m.grupo) g.heroe.atributos[["fue", "des", "con", "int", "sab", "car"].sort((a, b) => g.heroe.atributos[b as "fue"] - g.heroe.atributos[a as "fue"])[0] as "fue"] += 1;
    m.pendientes.push("subir"); if (nivelDe(h) === 3 || nivelDe(h) === 6) m.pendientes.push("linaje");
    r.avisos.push({ t: `¡Nivel ${nivelDe(h)}!`, c: "bien" }); r.sonido = "nivel"; cuesta = nivelDe(h) * 100;
  }
}
function saca(m: Mundo, r: Resultado, c: Cosa): void {
  if (c.oro) { m.oro += c.oro; r.avisos.push({ t: `+${c.oro} de oro`, c: "oro" }); r.sonido = "moneda"; }
  for (const i of c.dentro) darItem(m, r, i);
  const que = [...c.dentro.map((i) => i.nombre), ...(c.oro ? [`${c.oro} monedas`] : [])]; c.dentro = []; c.oro = 0;
  if (que.length) { di(r, `Te llevas: ${que.join(", ")}.`); apunta(m, `Coge de ${c.nombre}: ${que.join(", ")}`); }
}
const QUEJA = ["¡Eh! ¿Qué te crees que haces?", "Eso no es tuyo.", "¿Pero qué haces?", "Lo he visto. Lo he visto todo.", "Una más y te echo de aquí."];
/** Hacer daño o robar delante de gente tiene consecuencias. */
function testigos(m: Mundo, r: Resultado, que: string, menos?: string): void {
  const l = lugar(m), ven = vivas(l).filter((p) => p.id !== menos); if (!ven.length) return;
  for (const p of ven) p.actitud = Math.max(-3, p.actitud - 1);
  const p = aleat(m, ven); di(r, aleat(m, QUEJA), "habla", p.nombre); apunta(m, `${p.nombre} le ha visto ${que}`);
  if (p.actitud <= -3 && suerte(m) > 0.4) ataca(m, r, p, `${p.nombre} ha perdido la paciencia.`);
}
function ataca(m: Mundo, r: Resultado, p: Persona, porque: string): void {
  const l = lugar(m), amigos = vivas(l).filter((x) => x.id !== p.id && x.actitud <= -2).slice(0, 2);
  di(r, porque); r.combate = { porque, enemigos: [p, ...amigos].map((x) => ({ clase: "b" in x.cuerpo ? x.cuerpo.b : CLASE_PERSONA[Math.abs(x.nombre.length + x.id.length) % 3], n: 1, nombre: x.nombre, persona: x.id })) };
}
const CLASE_PERSONA: Clase[] = ["ronin", "trasgo", "acolito"];
function trampa(m: Mundo, r: Resultado, c: Cosa): void {
  if (!c.est.trampa) return; const dano = Math.min(m.ficha.heroe.pg - 1, c.est.trampa); c.est.trampa = 0;
  m.ficha.heroe.pg -= dano; di(r, aleat(m, ["¡Clac! Una aguja salta del cierre.", "Algo silba en el aire y te muerde el hombro.", "Un chasquido, un fogonazo. Era una trampa."])); r.avisos.push({ t: `-${dano} de vida`, c: "mal" }); r.sonido = "golpe"; apunta(m, `Salta una trampa en ${c.nombre}`);
}
const MIRA_EST = (c: Cosa): string => [c.est.roto && "Está hecho pedazos.", c.est.quemado && "Solo queda ceniza y olor a humo.", c.est.ardiendo && "¡Está ardiendo!", c.est.cerrado && "Está cerrado con llave.", c.est.helado && "Lo cubre una capa de hielo.", c.est.mojado && "Chorrea agua.", c.est.abierto && (c.dentro.length || c.oro) && "Hay algo dentro."].filter(Boolean).join(" ");

/** Aplica un verbo. `ok` es si ha salido bien la tirada (los que no tiran, siempre). */
export function hacer(m: Mundo, ref: Ref, x: Verbo, ok = true): Resultado {
  const r = vacio(), l = lugar(m); pasa(m, r, x.id === "descansar" ? 0 : 5);
  if (x.per && ok) ganarPx(m, r, 5);
  if ("salida" in ref) { const s = l.salidas.find((q) => q.id === ref.salida)!; if (x.id === "ir") r.ir = s.id; else di(r, ok ? s.pista || aleat(m, ["No se oye nada raro. Eso ya es raro.", "Pasos. Muy lejos.", "El viento, y algo que imita al viento."]) : "Solo oyes tu propia respiración."); return r; }
  if ("persona" in ref) return conPersona(m, r, l.gente.find((q) => q.id === ref.persona)!, x, ok);
  const c = l.cosas.find((q) => q.id === ref.cosa); if (!c) return r;
  const n = c.nombre, e = c.est, mal = (t: string) => { di(r, t); apunta(m, `Falla al intentar ${x.nombre.toLowerCase()}: ${n}`); };
  switch (x.id) {
    case "mirar": di(r, [c.desc, MIRA_EST(c)].filter(Boolean).join(" ") || "Nada fuera de lo normal."); return r;
    case "abrir": e.abierto = true; r.sonido = "puerta"; trampa(m, r, c); di(r, c.dentro.length || c.oro ? `Abres: ${n}. Hay algo dentro.` : c.tipo === "puerta" || c.tipo === "reja" || c.tipo === "trampilla" ? "Se abre con un quejido. Al otro lado, oscuridad." : "Está vacío."); apunta(m, `Abre ${n}`); break;
    case "cerrar": e.abierto = false; r.sonido = "puerta"; di(r, "Lo cierras."); break;
    case "coger": saca(m, r, c); if (c.tipo !== "cofre" || vivas(l).length) testigos(m, r, `coger cosas de ${n}`); break;
    case "llave": { const k = m.bolsa.find((i) => i.tipo === "llave")!, va = suerte(m) < 0.45 || busca([c], k.desc + " " + k.nombre); if (va) { e.cerrado = 0; di(r, `La llave gira. «${k.nombre}» abre: ${n}.`); r.sonido = "llave"; m.bolsa.splice(m.bolsa.indexOf(k), 1); } else di(r, "Entra, pero no gira. No es la de aquí."); break; }
    case "ganzua": if (ok) { e.cerrado = 0; r.sonido = "llave"; di(r, "Un clic. Abierto."); apunta(m, `Abre la cerradura de ${n}`); } else { mal("La ganzúa resbala y rasca el metal."); trampa(m, r, c); testigos(m, r, `forzar ${n}`); } break;
    case "forzar": if (ok) { e.cerrado = 0; e.abierto = seAbre(c); r.sonido = "golpe"; di(r, "Cede con un crujido que se oye en todas partes."); trampa(m, r, c); testigos(m, r, `forzar ${n}`); } else { mal("Te dejas el hombro. No cede."); hiere(m, r, 2); } break;
    case "romper": if (ok) { e.roto = true; e.cerrado = 0; e.ardiendo = 0; r.sonido = "romper"; di(r, aleat(m, [`${n}: hecho pedazos.`, `Un golpe seco y adiós a esto: ${n}.`, `Salta en trozos.`])); saca(m, r, c); if (c.tipo === "charco" || c.tipo === "caldero" || c.tipo === "barril") moja(l, c); if (fuego(c)) prende(m, r, c, 80); if (animal(c)) c.est = {}; apunta(m, `Rompe ${n}`); testigos(m, r, `romper ${n}`); } else mal("Aguanta el golpe. Tu mano, regular."); break;
    case "empujar": if (ok) { const dir = c.x < FW / 2 ? 1 : -1, antes = c.x; c.x = Math.max(40, Math.min(FW - 40, c.x + dir * 80)); r.sonido = "golpe"; di(r, `Lo empujas y se arrastra con un chirrido.`); if (c.secreto && !e.registrado) { e.registrado = true; di(r, `Debajo había algo: ${c.secreto}`); secreto(m, r, c); } const p = vivas(l).find((q) => q.x > Math.min(antes, c.x) - 20 && q.x < Math.max(antes, c.x) + 20 && Math.abs(q.y - c.y) < 34); if (p) { di(r, `Se lleva por delante a ${p.nombre}.`); p.actitud = Math.max(-3, p.actitud - 2); if (p.actitud <= -3) ataca(m, r, p, `${p.nombre} se levanta con muy mala cara.`); } apunta(m, `Empuja ${n}`); } else mal("Ni se mueve."); break;
    case "quemar": prende(m, r, c, 0, true); di(r, `Las llamas suben por: ${n}.`); r.sonido = "fuego"; apunta(m, `Prende fuego a ${n}`); testigos(m, r, `prender fuego a ${n}`); break;
    case "apagar": if (!ok) { mal("Las llamas te lamen la bota."); hiere(m, r, 3); break; } if (e.ardiendo) { e.ardiendo = 0; e.mojado = true; di(r, "Se apaga con un siseo."); } else { e.apagado = true; di(r, "La luz se va. Tus ojos tardan un momento."); } r.sonido = "agua"; apunta(m, `Apaga ${n}`); break;
    case "encender": e.apagado = false; r.sonido = "fuego"; di(r, "Prende a la primera. El sitio cambia de cara."); break;
    case "registrar": case "levantar": e.registrado = true; if (!ok) { mal(aleat(m, ["Nada. O eso crees.", "Buscas un rato y no encuentras nada.", "Polvo. Solo polvo."])); break; }
      if (c.secreto) { di(r, c.secreto); secreto(m, r, c); } if (guarda(c) || c.dentro.length || c.oro) { const algo = c.dentro.length || c.oro; if (algo) saca(m, r, c); else if (!c.secreto) di(r, "Está vacío, y alguien se tomó la molestia de vaciarlo."); } else if (!c.secreto) di(r, aleat(m, ["Nada raro. Ahora ya lo sabes.", "Marcas de uso, un arañazo, nada más.", "Lo revisas entero. Es justo lo que parece."])); break;
    case "leer": if (c.texto) { di(r, c.texto, "habla", n); apunta(m, `Lee ${n}: «${c.texto.slice(0, 120)}»`); } else r.maestro = `Lee esto: ${n} (${c.desc}). Inventa qué pone, breve, útil y con intención: una pista, un nombre o un secreto del lugar.`; break;
    case "llevar": { const i: Item = { id: nuevoId(m, "i"), nombre: n, desc: c.desc || "Lo cogiste por el camino.", tipo: c.tipo === "libro" || c.tipo === "pergamino" ? "libro" : c.tipo === "seta" ? "comida" : c.tipo === "vela" || c.tipo === "farol" ? "herramienta" : "tesoro", valor: c.mat === "oro" ? 30 : 4, texto: c.texto, cura: c.tipo === "seta" ? 4 : undefined }; l.cosas = l.cosas.filter((q) => q !== c); saca(m, r, c); darItem(m, r, i); di(r, `Te lo guardas: ${n}.`); apunta(m, `Se lleva ${n}`); if (x.malo) testigos(m, r, `llevarse ${n}`); break; }
    case "trepar": if (ok) { di(r, aleat(m, ["Desde arriba se ve todo de otra manera.", "Subes sin hacer ruido. Buena vista."])); const o = l.cosas.find((q) => q.secreto && !q.est.registrado && q !== c); if (o) { o.est.registrado = true; di(r, `Y ves algo que desde abajo no se ve (${o.nombre}): ${o.secreto}`); secreto(m, r, o); } else if (c.secreto && !e.registrado) { e.registrado = true; di(r, c.secreto); secreto(m, r, c); } } else { mal("Resbalas a media subida."); hiere(m, r, 4); } break;
    case "beber": if (c.tipo === "caldero" || (l.peligro > 1 && suerte(m) < 0.35)) { if (suerte(m) < 0.5) { hiere(m, r, 5); di(r, "Sabe a metal y a mala idea."); } else { cura(m, r, 8); di(r, "Quema al bajar. Luego, calor en los huesos."); } } else { cura(m, r, 3); di(r, "Agua fría. No sabías cuánta falta te hacía."); } r.sonido = "agua"; break;
    case "descansar": if (["silla", "trono"].includes(c.tipo)) { pasa(m, r, 30); cura(m, r, 4); di(r, c.tipo === "trono" ? "Te sientas. Por un segundo, el mundo entero parece esperar una orden." : "Te sientas un rato. Las piernas lo agradecen."); if (c.tipo === "trono") testigos(m, r, "sentarse en el trono"); } else dormir(m, r); break;
    case "acariciar": if (ok) { di(r, aleat(m, ["Se deja. Has hecho un amigo.", "Te huele la mano, decide que vales y se queda cerca.", "Cierra los ojos. Confía en ti."])); c.desc = "Te mira con cariño."; if (c.secreto && !e.registrado) { e.registrado = true; di(r, `Te lleva hasta algo: ${c.secreto}`); secreto(m, r, c); } apunta(m, `Se hace amigo de ${n}`); } else mal("Se aparta y te enseña los dientes. O el pico."); break;
    case "alimentar": { const i = m.bolsa.find((q) => q.tipo === "comida")!; m.bolsa.splice(m.bolsa.indexOf(i), 1); di(r, `${i.nombre} desaparece en dos bocados. Ahora te sigue con la mirada.`); if (c.secreto) { di(r, `Agradecido, te enseña algo: ${c.secreto}`); secreto(m, r, c); c.secreto = undefined; } apunta(m, `Da de comer a ${n}`); break; }
    case "espantar": l.cosas = l.cosas.filter((q) => q !== c); di(r, "Huye sin mirar atrás."); testigos(m, r, `espantar a ${n}`); break;
    case "arreglar": if (ok) { e.roto = false; di(r, "No queda como antes, pero aguanta."); apunta(m, `Arregla ${n}`); for (const p of vivas(l)) p.actitud = Math.min(3, p.actitud + 1); } else mal("Has conseguido que parezca aún más roto."); break;
    case "cruzar": if (c.a) r.destino = c.a; else r.destino = `nuevo:${n}`; break;
    case "usar": case "hablarBicho": r.maestro = x.id === "usar" ? `${x.nombre} (${n}). ${c.desc} ${c.secreto ? `Secreto que solo tú sabes: ${c.secreto}` : ""} Decide qué ocurre: que pase algo de verdad.` : `Le habla a ${n} (un animal). Puede que lo entienda, puede que no; sorprende.`; break;
  }
  return r;
}
function secreto(m: Mundo, r: Resultado, c: Cosa): void { ganarPx(m, r, 10); apunta(m, `Descubre en ${c.nombre}: ${c.secreto}`); m.hechos.push(`Sabe que: ${c.secreto}`); r.sonido ??= "secreto"; if (c.dentro.length || c.oro) saca(m, r, c); }
function cura(m: Mundo, r: Resultado, n: number): void { const h = m.ficha.heroe, k = Math.min(n, vidaMax(h) - h.pg); if (k > 0) { h.pg += k; r.avisos.push({ t: `+${k} de vida`, c: "bien" }); } }
function hiere(m: Mundo, r: Resultado, n: number): void { const h = m.ficha.heroe, k = Math.min(n, h.pg - 1); if (k > 0) { h.pg -= k; r.avisos.push({ t: `-${k} de vida`, c: "mal" }); } }
export function dormir(m: Mundo, r: Resultado): void {
  const l = lugar(m), susto = l.peligro >= 2 && suerte(m) < 0.3 + l.peligro * 0.1; m.minutos += susto ? 180 : 480;
  if (susto) { di(r, "Un ruido te despierta en mitad de la noche. No estáis solos."); r.combate = { porque: "Os atacan mientras dormís", enemigos: [{ clase: aleat(m, BICHOS[l.fondo.sitio] ?? ["trasgo"]), n: 1 + m.grupo.length }] }; return; }
  for (const h of [m.ficha.heroe, ...m.grupo.map((g) => g.heroe)]) { h.pg = vidaMax(h); h.frascos = frascosMax(h, 0); } m.inspiracion = Math.max(m.inspiracion, 1);
  di(r, "Duermes de un tirón. Al despertar, casi nada duele."); r.avisos.push({ t: "Vida y frascos al máximo", c: "bien" }); apunta(m, "Duerme y se recupera"); for (const c of l.cosas) if (c.est.ardiendo) { c.est.ardiendo = 0; c.est.quemado = true; }
}
/** El fuego salta a lo que tenga cerca y pueda arder. */
function prende(m: Mundo, r: Resultado, c: Cosa, radio: number, el = false): void {
  if (el && ARDE.includes(c.mat) && !c.est.roto && !c.est.quemado && !c.est.mojado) c.est.ardiendo = 3;
  if (radio) for (const o of lugar(m).cosas) if (o !== c && !o.est.ardiendo && !o.est.quemado && !o.est.roto && !o.est.mojado && !fuego(o) && !animal(o) && ARDE.includes(o.mat) && Math.hypot(o.x - c.x, (o.y - c.y) * 1.4) < radio && suerte(m) < 0.55) { o.est.ardiendo = 3; di(r, `El fuego salta a: ${o.nombre}.`); }
}
function moja(l: Lugar, c: Cosa): void { for (const o of l.cosas) if (Math.hypot(o.x - c.x, (o.y - c.y) * 1.4) < 90) { o.est.ardiendo = 0; o.est.mojado = true; if (fuego(o) && o.tipo !== "fragua") o.est.apagado = true; } }
/** Pasa el tiempo: lo que arde se consume y contagia. */
export function pasa(m: Mundo, r: Resultado, min: number): void {
  m.minutos += min; const l = lugar(m), arden = l.cosas.filter((c) => c.est.ardiendo); if (!arden.length) return;
  for (const c of arden) { prende(m, r, c, 95); c.est.ardiendo!--; if (!c.est.ardiendo) { c.est.quemado = true; if (c.oro) c.dentro = []; else c.dentro = c.dentro.filter((i) => i.tipo !== "libro"); di(r, `De esto solo queda ceniza: ${c.nombre}.`); if (animal(c)) l.cosas = l.cosas.filter((q) => q !== c); } }
  if (l.cosas.filter((c) => c.est.ardiendo).length >= 3) { hiere(m, r, 3); if (vivas(l).length && suerte(m) < 0.6) { const p = aleat(m, vivas(l)); di(r, "¡Fuego! ¡Fuera todos!", "habla", p.nombre); p.fuera = true; m.hechos.push(`${p.nombre} huyó del incendio en ${l.nombre}`); } }
}
const punto = (t: string): string => (/[.!?…»]$/.test(t) ? t : `${t}.`);
function conPersona(m: Mundo, r: Resultado, p: Persona, x: Verbo, ok: boolean): Resultado {
  const l = lugar(m), n = p.nombre;
  switch (x.id) {
    case "mirar": di(r, p.desc); break;
    case "hablar": r.maestro = `Se acerca a hablar con ${n}.`; break;
    case "calar": di(r, ok ? [p.quiere && `${n} quiere algo: ${punto(p.quiere)}`, p.secreto && `Y calla algo: ${punto(p.secreto)}`].filter(Boolean).join(" ") || `${n} es justo lo que parece.` : `${n} tiene cara de póker. O de no haber dormido.`); if (ok) { m.hechos.push(`Ha calado a ${n}: ${p.secreto ?? p.quiere ?? "es sincero"}`); ganarPx(m, r, 5); } break;
    case "caer": if (ok) { p.actitud = Math.min(3, p.actitud + 1); di(r, aleat(m, [`${n} suelta una risa corta. Vais por buen camino.`, `Le cambia la cara. Ahora ${n} te mira de otra forma.`, `${n} asiente despacio. Le caes bien.`])); } else { p.actitud = Math.max(-3, p.actitud - 1); di(r, `${n} arquea una ceja. No ha funcionado.`); } apunta(m, `${ok ? "Le cae mejor" : "Le cae peor"} a ${n}`); break;
    case "asustar": if (ok) { di(r, `${n} traga saliva y da un paso atrás.`); p.recuerda.push("Le tiene miedo"); if (p.secreto) { di(r, `Vale, vale. ${p.secreto}`, "habla", n); m.hechos.push(`${n} confesó: ${p.secreto}`); p.secreto = undefined; } p.actitud = Math.max(-3, p.actitud - 1); } else { p.actitud = Math.max(-3, p.actitud - 2); di(r, `A ${n} no le has dado miedo. Le has dado rabia.`); if (p.actitud <= -3) ataca(m, r, p, `${n} echa mano a su arma.`); } apunta(m, `Intenta asustar a ${n}`); break;
    case "robar": if (ok) { const o = p.vende?.length && suerte(m) > 0.4 ? p.vende.splice(Math.floor(suerte(m) * p.vende.length), 1)[0] : undefined, k = 3 + d(m, 14); if (o) { darItem(m, r, o); di(r, `Ni se entera. Ahora es tuyo: ${o.nombre}.`); } else { m.oro += k; r.avisos.push({ t: `+${k} de oro`, c: "oro" }); di(r, "Dos dedos, un segundo. Su bolsa pesa menos."); } apunta(m, `Roba a ${n} sin que se entere`); } else { p.actitud = -3; di(r, "¡Al ladrón!", "habla", n); if (suerte(m) < 0.5) ataca(m, r, p, `${n} te agarra la muñeca.`); testigos(m, r, `robar a ${n}`, n); } break;
    case "atacar": p.actitud = -3; ataca(m, r, p, `Vas a por ${n}. Ya no hay vuelta atrás.`); m.hechos.push(`Atacó a ${n} en ${l.nombre}`); break;
    case "comerciar": r.tienda = p.id; break;
    case "regalar": r.regala = p.id; break;
    case "unir": if (ok) une(m, r, p); else { di(r, "Aún no. Pregúntame otro día.", "habla", n); p.actitud--; } break;
    case "registrar": if (ok) { const k = 4 + d(m, 12); m.oro += k; r.avisos.push({ t: `+${k} de oro`, c: "oro" }); for (const i of p.vende ?? []) darItem(m, r, i); p.vende = []; di(r, `Llevaba ${k} monedas${p.secreto ? ` y una nota: «${p.secreto}»` : ""}.`); } else di(r, "Nada de valor."); p.fuera = true; break;
  }
  return r;
}
export function une(m: Mundo, r: Resultado, p: Persona): void {
  if (!("p" in p.cuerpo) || m.grupo.length >= 3) return;
  const k = { placas: "guerrero", malla: "clerigo", cuero: "picaro", tunica: "mago", pieles: "barbaro", gi: "monje", campesino: "guerrero", noble: "bardo", harapos: "picaro" }[p.cuerpo.p.ropa];
  m.grupo.push(crearCompanero(nuevoId(m, "c"), p.nombre, p.desc, p.cuerpo.p.raza, k, m.ficha.heroe.nivel, () => suerte(m), p.cuerpo.p)); p.fuera = true;
  di(r, `${p.nombre} se une a ti.`, "info"); r.avisos.push({ t: `${p.nombre} se une al grupo`, c: "bien" }); m.hechos.push(`${p.nombre} viaja con el grupo`); r.sonido = "nivel";
}

// ---------- Usar objetos ----------
export function regala(m: Mundo, p: Persona, i: Item): Resultado {
  const r = vacio(); m.bolsa = m.bolsa.filter((x) => x !== i); const n = i.valor >= 25 || i.tipo === "comida" ? 2 : 1; p.actitud = Math.min(3, p.actitud + n); p.recuerda.push(`Le regaló: ${i.nombre}`);
  di(r, `${p.nombre} coge el regalo (${i.nombre}) y se queda un momento sin saber qué decir.`); apunta(m, `Regala ${i.nombre} a ${p.nombre}`); return r;
}
export function usaItem(m: Mundo, i: Item, h = m.ficha.heroe): Resultado {
  const r = vacio();
  if (i.ranura) { const viejo = h.equipo[i.ranura]; h.equipo[i.ranura] = i.id; registra(i); (m.puesto ??= []).push(i); m.bolsa = m.bolsa.filter((x) => x !== i); if (viejo) { const o = objeto(viejo); if (o) m.bolsa.push({ id: o.id, nombre: o.nombre, desc: o.texto, tipo: i.ranura, valor: 20 * o.rareza, ranura: o.ranura, rasgos: o.rasgos, rareza: o.rareza }); } h.pg = Math.min(h.pg, vidaMax(h)); r.avisos.push({ t: `Equipado: ${i.nombre}`, c: "bien" }); }
  else if (i.cura) { cura(m, r, i.cura); m.bolsa = m.bolsa.filter((x) => x !== i); di(r, `Usas: ${i.nombre}.`); }
  else if (i.texto) di(r, i.texto, "habla", i.nombre);
  else r.maestro = `Usa esto: ${i.nombre} (${i.desc}). Decide qué pasa aquí y ahora.`;
  return r;
}

// ---------- Efectos que propone el director ----------
export function aplica(m: Mundo, rama: Rama): Resultado {
  const r = vacio(), l = lugar(m); if (rama.n) di(r, rama.n);
  for (const h of rama.habla) { const p = busca(vivas(l), h.quien) ?? busca(m.grupo, h.quien); di(r, h.dice, "habla", p?.nombre ?? h.quien); }
  for (const e of rama.ef) efecto(m, r, l, e);
  return r;
}
function efecto(m: Mundo, r: Resultado, l: Lugar, e: Efecto): void {
  switch (e.t) {
    case "dar": e.item.id = nuevoId(m, "i"); darItem(m, r, e.item); apunta(m, `Consigue ${e.item.nombre}`); break;
    case "quitar": { const i = busca(m.bolsa, e.nombre); if (i) { m.bolsa = m.bolsa.filter((x) => x !== i); r.avisos.push({ t: `Pierdes: ${i.nombre}`, c: "mal" }); } break; }
    case "oro": { const n = Math.max(-m.oro, e.n); if (n) { m.oro += n; r.avisos.push({ t: `${n > 0 ? "+" : ""}${n} de oro`, c: n > 0 ? "oro" : "mal" }); r.sonido ??= "moneda"; } break; }
    case "vida": if (e.n > 0) cura(m, r, e.n); else hiere(m, r, -e.n); break;
    case "px": ganarPx(m, r, e.n); break;
    case "cosa": { const c = busca(l.cosas, e.ref); if (c) { Object.assign(c.est, e.est); if (e.est.ardiendo && !ARDE.includes(c.mat)) c.est.ardiendo = 0; if (e.est.roto) saca(m, r, c); if (e.desc) c.desc = e.desc; } break; }
    case "nueva": if (l.cosas.length < 16) { const c: Cosa = { ...e.cosa, id: nuevoId(m, "o"), x: 0, y: 0 }, y = m.ficha.heroe ? 215 + d(m, 55) : 230; c.x = 180 + d(m, 330); c.y = PARED.includes(c.tipo) ? SUELO + 18 : y; l.cosas.push(c); } break;
    case "borra": { const c = busca(l.cosas, e.ref); if (c) l.cosas = l.cosas.filter((x) => x !== c); break; }
    case "persona": if (vivas(l).length < 6) { l.gente.push({ ...e.persona, id: nuevoId(m, "p"), x: 260 + d(m, 280), y: 205 + d(m, 65) }); } break;
    case "vase": { const p = busca(vivas(l), e.ref); if (p) p.fuera = true; else { const g = busca(m.grupo, e.ref); if (g) { m.grupo = m.grupo.filter((x) => x !== g); r.avisos.push({ t: `${g.nombre} deja el grupo`, c: "mal" }); m.hechos.push(`${g.nombre} dejó el grupo`); } } break; }
    case "muere": { const p = busca(vivas(l), e.ref); if (p) { p.muerto = true; m.hechos.push(`${p.nombre} murió en ${l.nombre}`); } break; }
    case "actitud": { const p = busca(vivas(l), e.ref); if (p) { p.actitud = Math.max(-3, Math.min(3, p.actitud + e.n)); } break; }
    case "une": { const p = busca(vivas(l), e.ref); if (p) une(m, r, p); break; }
    case "combate": r.combate = { porque: e.porque, enemigos: e.enemigos.map((x) => { const p = x.nombre ? busca(vivas(l), x.nombre) : undefined; return p ? { ...x, n: 1, persona: p.id, clase: "b" in p.cuerpo ? p.cuerpo.b : x.clase } : x; }) }; break;
    case "salida": if (l.salidas.length < 5 && !busca(l.salidas, e.nombre)) { l.salidas.push({ id: nuevoId(m, "s"), nombre: e.nombre, pista: e.pista }); r.avisos.push({ t: `Nuevo camino: ${e.nombre}`, c: "nuevo" }); } break;
    case "mision": if (!m.misiones.some((x) => x.nombre === e.nombre) && m.misiones.filter((x) => !x.hecha).length < 6) { m.misiones.push({ id: nuevoId(m, "q"), nombre: e.nombre, desc: e.desc }); r.avisos.push({ t: `Misión: ${e.nombre}`, c: "nuevo" }); } break;
    case "cumple": { const q = busca(m.misiones.filter((x) => !x.hecha), e.ref); if (q) { q.hecha = e.bien ? "bien" : "mal"; r.avisos.push({ t: `${e.bien ? "Misión cumplida" : "Misión fallida"}: ${q.nombre}`, c: e.bien ? "bien" : "mal" }); m.hechos.push(`${e.bien ? "Cumplió" : "Fracasó en"}: ${q.nombre}`); if (e.bien) ganarPx(m, r, 60); } break; }
    case "tiempo": m.minutos += e.min; break;
    case "clima": l.fondo.clima = e.clima; break;
    case "ir": r.destino = `nuevo:${e.nombre}`; break;
    case "animo": m.animo = { nombre: e.nombre, bono: e.bono, hasta: m.minutos + 240 }; r.avisos.push({ t: `${e.nombre} (${e.bono > 0 ? "+" : ""}${e.bono} a tus tiradas)`, c: e.bono > 0 ? "bien" : "mal" }); break;
    case "poder": if ((m.poderes?.length ?? 0) < 4) { const id = nuevoId(m, "x"); (m.poderes ??= []).push({ ...e.don, id }); inventar(id, e.don.de, e.don.nombre, e.don.texto); m.ficha.heroe.habilidades.push(id); r.avisos.push({ t: `Aprendes: ${e.don.nombre}`, c: "bien" }); r.sonido = "nivel"; } break;
    case "inspira": m.inspiracion = Math.min(3, m.inspiracion + 1); r.avisos.push({ t: "Inspiración", c: "bien" }); break;
  }
}

// ---------- Lugares ----------
export const BICHOS: Record<string, Clase[]> = {
  casa: ["trasgo", "acolito"], taberna: ["trasgo", "ronin"], salon: ["ronin", "gargola"], templo: ["acolito", "gargola"], biblioteca: ["acolito", "ascua"], mazmorra: ["esqueleto", "limo", "trasgo"], cueva: ["limo", "cascote", "huargo"], pueblo: ["trasgo", "huargo"], ciudad: ["ronin", "trasgo"], bosque: ["huargo", "trasgo", "limo"], pantano: ["limo", "ahogado", "medusa"], campo: ["huargo", "trasgo"], montana: ["cascote", "huargo", "gargola"], nieve: ["huargo", "esqueleto"], desierto: ["cascote", "esqueleto", "ascua"], costa: ["cangrejo", "ahogado", "medusa"], ruinas: ["esqueleto", "gargola", "cascote"], cementerio: ["esqueleto", "acolito"], volcan: ["ascua", "cascote"], cielo: ["gargola", "medusa"], dojo: ["ronin", "kitsune"], bambu: ["kitsune", "oni", "ronin"], abismo: ["farolero", "medusa", "ahogado"], barco: ["ahogado", "cangrejo"] };
export function creaLugar(m: Mundo, n: LugarNuevo, desde?: string): Lugar {
  const id = nuevoId(m, "l"), de = desde ? m.lugares[desde] : undefined; let mx = 0, my = 0;
  for (let i = 0; i < 40; i++) { const a = suerte(m) * 6.28, k = 0.9 + i * 0.06; mx = (de?.mx ?? 0) + Math.cos(a) * k; my = (de?.my ?? 0) + Math.sin(a) * k; if (!Object.values(m.lugares).some((o) => Math.hypot(o.mx - mx, o.my - my) < 0.75)) break; }
  const l: Lugar = { id, nombre: n.nombre, desc: n.desc, fondo: { ...n.fondo, hora: horaDe(m) }, semilla: Math.floor(suerte(m) * 1e9), mx, my, peligro: n.peligro,
    cosas: n.cosas.map((c) => ({ ...c, id: nuevoId(m, "o") })), gente: n.gente.map((p) => ({ ...p, id: nuevoId(m, "p") })), salidas: n.salidas.map((s): Salida => ({ ...s, id: nuevoId(m, "s") })) };
  for (const c of l.cosas) for (const i of c.dentro) i.id = nuevoId(m, "i"); for (const p of l.gente) for (const i of p.vende ?? []) i.id = nuevoId(m, "i");
  if (de && !l.salidas.some((s) => s.a === de.id)) l.salidas.unshift({ id: nuevoId(m, "s"), nombre: `Volver: ${de.nombre}`, a: de.id });
  coloca(l); m.lugares[id] = l; return l;
}
export function entra(m: Mundo, id: string): void { m.antes = m.aqui; m.aqui = id; const l = lugar(m); l.fondo.hora = horaDe(m); apunta(m, `Llega a ${l.nombre}`); }
export { pericia };
