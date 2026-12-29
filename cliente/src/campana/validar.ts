// ============================================================
// VALIDAR: el filtro entre la IA y el juego
// La IA escribe JSON, y puede equivocarse o pasarse de generosa.
// Aquí se comprueba cada campo, se recorta lo exagerado y se tira
// lo que no se entiende. El juego nunca lee nada sin pasar por aquí.
// ============================================================
import type { Clase, Rasgo, Rasgos } from "../combate/tipos";
import { azar, semillaDe } from "../dibujo/motor";
import { TIPOS_COSA, type Material, type TipoCosa } from "../dibujo/cosas";
import { CLIMAS, SITIOS, type Fondo, type Sitio } from "../dibujo/escenarios";
import { aspectoBase, CLASES, PERICIAS, poderParecido, RAZAS, ROPAS } from "./datos";
import type { Arranque, Cosa, Don, Efecto, Item, LugarNuevo, Persona, Rama, Respuesta, Salida } from "./tipos";

type J = Record<string, unknown>;
const obj = (x: unknown): J => (x && typeof x === "object" && !Array.isArray(x) ? (x as J) : {});
const lista = (x: unknown): unknown[] => (Array.isArray(x) ? x : x === undefined || x === null ? [] : [x]);
export const txt = (x: unknown, max = 300): string => {
  const t = (typeof x === "string" ? x : typeof x === "number" ? String(x) : "").replace(/[*_#`]/g, "").replace(/\s*—\s*/g, ", ").replace(/\s+/g, " ").trim();
  if (t.length <= max) return t; const c = t.slice(0, max), p = Math.max(c.lastIndexOf(". "), c.lastIndexOf("! "), c.lastIndexOf("? ")); return p > max * 0.5 ? c.slice(0, p + 1) : `${c.slice(0, c.lastIndexOf(" "))}…`;
};
const num = (x: unknown, min: number, max: number, si: number): number => { const n = typeof x === "number" ? x : parseFloat(String(x)); return Number.isFinite(n) ? Math.round(Math.min(max, Math.max(min, n))) : si; };
const llano = (t: unknown): string => String(t ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/g, "");
/** Elige de una lista cerrada la palabra que más se parece. */
function uno<T extends string>(x: unknown, xs: readonly T[], si: T, sin: Record<string, T> = {}): T {
  const q = llano(x); if (!q) return si;
  return xs.find((k) => llano(k) === q) ?? sin[q] ?? Object.entries(sin).find(([k]) => q.includes(k))?.[1] ?? xs.find((k) => q.startsWith(llano(k)) || (q.length > 3 && llano(k).startsWith(q))) ?? xs.find((k) => k.length > 3 && q.includes(llano(k))) ?? si;
}
export const MATERIALES: Material[] = ["madera", "piedra", "metal", "tela", "papel", "cristal", "hueso", "hielo", "planta", "tierra", "oro", "carne", "agua", "magia"];
const TOPE: Partial<Record<Rasgo, number>> = { dano: 4, magia: 4, acierto: 2, ca: 2, pg: 14, mov: 2, robo: 2, regenera: 2, quema: 1, hiela: 1, sangra: 1, salva: 2, parada: 3, espinas: 4, critico: 1, cura: 3, guardia: 1, fortuna: 1 };
export const NOMBRE_RASGO: Partial<Record<Rasgo, string>> = { dano: "de daño", magia: "de magia", acierto: "a acertar", ca: "a la defensa", pg: "de vida", mov: "de movimiento", robo: "de vida por golpe", regenera: "de vida por turno", salva: "a salvaciones", parada: "para parar", espinas: "de espinas", cura: "al curar", guardia: "de guardia rota", fortuna: "repetición" };
export const textoRasgos = (r: Rasgos): string => (Object.entries(r) as [Rasgo, number][]).map(([k, n]) => k === "quema" ? "prende fuego" : k === "hiela" ? "frena" : k === "sangra" ? "hace sangrar" : k === "critico" ? "más críticos" : `${n > 0 ? "+" : ""}${n} ${NOMBRE_RASGO[k] ?? k}`).join(", ");
export const colorDe = (x: unknown): string | undefined => { const t = String(x ?? "").trim(); return /^#[0-9a-f]{6}$/i.test(t) ? t : undefined; };

const TIPO_ITEM: Item["tipo"][] = ["arma", "armadura", "amuleto", "comida", "pocion", "llave", "libro", "herramienta", "tesoro", "raro"];
export function item(x: unknown): Item | undefined {
  const o = typeof x === "string" ? { nombre: x } : obj(x), nombre = txt(o.nombre, 40); if (!nombre) return undefined;
  const tipo = uno(o.tipo, TIPO_ITEM, "raro", { escudo: "armadura", anillo: "amuleto", collar: "amuleto", espada: "arma", bebida: "pocion", carta: "libro", nota: "libro", joya: "tesoro", gema: "tesoro" });
  const i: Item = { id: "", nombre, tipo, desc: txt(o.desc, 160), valor: num(o.valor, 0, 150, 8) };
  if (tipo === "pocion") i.cura = num(o.cura, 4, 30, 12); if (tipo === "comida") i.cura = num(o.cura, 1, 10, 4); if (o.texto) i.texto = txt(o.texto, 400);
  if (tipo === "arma" || tipo === "armadura" || tipo === "amuleto") {
    i.ranura = tipo; const r: Rasgos = {};
    for (const [k, n] of Object.entries(obj(o.bono)).slice(0, 3)) { const c = uno(k, Object.keys(TOPE) as Rasgo[], "pg", { fuego: "quema", hielo: "hiela", defensa: "ca", vida: "pg", movimiento: "mov", veneno: "sangra" }); r[c] = num(n, -2, TOPE[c]!, 1); }
    if (!Object.keys(r).length) Object.assign(r, tipo === "arma" ? { dano: 2, magia: 2 } : tipo === "armadura" ? { ca: 1 } : { pg: 5 });
    i.rasgos = r; i.rareza = Math.min(4, 1 + Math.floor(Object.entries(r).reduce((s, [k, n]) => s + n / TOPE[k as Rasgo]!, 0) / 0.8)) as 1; i.valor = Math.max(i.valor, i.rareza * 15);
  }
  return i;
}
const SIN_COSA: Record<string, TipoCosa> = { baul: "cofre", arcon: "cofre", tonel: "barril", mostrador: "mesa", barra: "mesa", escritorio: "mesa", banco: "silla", taburete: "silla", tumbona: "cama", armario: "estanteria", librero: "estanteria", anaquel: "estanteria", diario: "libro", tomo: "libro", carta: "pergamino", nota: "pergamino", mapa: "pergamino", vela: "vela", candelabro: "vela", lampara: "farol", antorcha: "farol", fogata: "hoguera", brasero: "hoguera", horno: "fragua", olla: "caldero", marmita: "caldero", idolo: "estatua", busto: "estatua", pilar: "columna", obelisco: "columna", estanque: "charco", sangre: "charco", porton: "puerta", verja: "reja", escotilla: "trampilla", pozo: "pozo", planta: "arbusto", zarza: "arbusto", hongo: "seta", piedra: "roca", cascote: "roca", gema: "cristal", vagon: "carro", carreta: "carro", bote: "barca", campamento: "tienda", tenderete: "puesto", letrero: "cartel", lapida: "tumba", sarcofago: "tumba", ataud: "tumba", esqueleto: "huesos", craneo: "huesos", cadaver: "huesos", estandarte: "bandera", armas: "armero", engranaje: "maquina", artefacto: "maquina", telescopio: "maquina", piano: "maquina", organo: "maquina", tapiz: "cuadro", retrato: "cuadro", cuervo: "ave", buho: "ave", gallina: "ave", lobo: "perro", zorro: "perro", mula: "caballo", burro: "caballo", cubo: "vasija", jarra: "vasija", botella: "vasija", urna: "vasija", saco: "saco", bolsa: "saco", mochila: "saco" };
const MAT_DE: Partial<Record<TipoCosa, Material>> = { saco: "tela", vasija: "tierra", libro: "papel", pergamino: "papel", vela: "metal", farol: "metal", hoguera: "madera", chimenea: "piedra", fragua: "piedra", yunque: "metal", caldero: "metal", altar: "piedra", estatua: "piedra", columna: "piedra", fuente: "piedra", pozo: "piedra", reja: "metal", palanca: "metal", espejo: "cristal", alfombra: "tela", arbol: "planta", arbolSeco: "madera", arbusto: "planta", seta: "planta", flor: "planta", roca: "piedra", cristal: "cristal", tienda: "tela", tumba: "piedra", huesos: "hueso", jaula: "metal", bandera: "tela", portal: "piedra", maquina: "metal", charco: "agua", telarana: "tela", nido: "planta", campana: "metal", huevo: "hueso", gato: "carne", perro: "carne", ave: "carne", caballo: "carne" };
export const materialDe = (t: TipoCosa): Material => MAT_DE[t] ?? "madera";
export function cosa(x: unknown): Omit<Cosa, "x" | "y" | "id"> | undefined {
  const o = obj(x), tipo = uno<TipoCosa | "no">(o.tipo ?? o.nombre, TIPOS_COSA, "no", SIN_COSA); if (tipo === "no") return undefined;
  const c: Omit<Cosa, "x" | "y" | "id"> = { tipo, nombre: txt(o.nombre, 40) || tipo, mat: uno(o.mat ?? o.material, MATERIALES, MAT_DE[tipo] ?? "madera"), desc: txt(o.desc, 220), est: {}, dentro: lista(o.dentro).map(item).filter((i): i is Item => !!i).slice(0, 3), oro: num(o.oro, 0, 40, 0) };
  if (["agua", "carne"].includes(MAT_DE[tipo] ?? "")) c.mat = MAT_DE[tipo]!;
  const s = txt(o.secreto, 200); if (s) c.secreto = s; const t = txt(o.texto, 420); if (t) c.texto = t; const col = colorDe(o.color); if (col) c.color = col;
  if (o.cerrado && ["cofre", "puerta", "reja", "trampilla", "jaula", "caja", "armero"].includes(tipo)) c.est.cerrado = num(o.cerrado === true ? 13 : o.cerrado, 9, 18, 13); if (o.trampa) c.est.trampa = num(o.trampa === true ? 6 : o.trampa, 2, 10, 6);
  for (const k of ["roto", "abierto", "quemado", "apagado", "helado"] as const) if (o[k] === true) c.est[k] = true;
  return c;
}
export const CRIATURAS: Clase[] = ["cascote", "ascua", "ahogado", "medusa", "cangrejo", "farolero", "limo", "trasgo", "huargo", "ronin", "kitsune", "oni", "esqueleto", "gargola", "acolito", "coloso", "reyCangrejo", "leviatan", "reyLimo", "shogun", "dragon"];
const SIN_BICHO: Record<string, Clase> = { goblin: "trasgo", duende: "trasgo", bandido: "trasgo", ladron: "trasgo", lobo: "huargo", perro: "huargo", bestia: "huargo", slime: "limo", baba: "limo", zombi: "ahogado", muerto: "ahogado", fantasma: "medusa", espectro: "medusa", espiritu: "kitsune", zorro: "kitsune", samurai: "ronin", guardia: "ronin", soldado: "ronin", caballero: "ronin", mercenario: "ronin", ogro: "oni", demonio: "oni", troll: "oni", golem: "cascote", piedra: "cascote", fuego: "ascua", elemental: "ascua", cultista: "acolito", brujo: "acolito", mago: "acolito", sacerdote: "acolito", arana: "cangrejo", insecto: "cangrejo", draco: "dragon", gigante: "coloso", serpiente: "leviatan", hueso: "esqueleto" };
const JEFES: Clase[] = ["coloso", "reyCangrejo", "leviatan", "reyLimo", "shogun", "dragon"];
export const bicho = (x: unknown): Clase => uno(x, CRIATURAS, "trasgo", SIN_BICHO);

export function persona(x: unknown): Omit<Persona, "x" | "y" | "id"> | undefined {
  const o = obj(x), nombre = txt(o.nombre, 34); if (!nombre) return undefined;
  const g = azar(semillaDe(nombre + txt(o.rol, 60))), cr = o.criatura ? uno<Clase | "no">(o.criatura, CRIATURAS, "no", SIN_BICHO) : "no";
  let cuerpo: Persona["cuerpo"];
  if (cr !== "no" && !JEFES.includes(cr)) cuerpo = { b: cr };
  else {
    const q = llano(o.raza), ra = RAZAS.find((k) => llano(k.id) === q || llano(k.nombre) === q || (q && llano(k.nombre).startsWith(q.slice(0, 5)))) ?? (g() > 0.55 ? RAZAS[Math.floor(g() * RAZAS.length)] : RAZAS[0]);
    const k = CLASES.find((c) => llano(c.id) === llano(o.clase)) ?? CLASES[Math.floor(g() * CLASES.length)], a = aspectoBase(ra, k, g), rol = llano(o.rol);
    a.ropa = uno(o.ropa, ROPAS, /guard|sold|capit|caball/.test(rol) ? "malla" : /rey|rein|noble|princ|conde|duqu|merca|comerc/.test(rol) ? "noble" : /mag|bruj|sacerd|monj|profe|sabi|alquim|biblio/.test(rol) ? "tunica" : /mendi|preso|ladr|huerf/.test(rol) ? "harapos" : /caza|explor|bandid|ladron/.test(rol) ? "cuero" : o.clase ? k.ropa : "campesino", { tunica: "tunica", armadura: "placas", kimono: "gi", vestido: "noble", traje: "noble", trapos: "harapos", piel: "pieles", delantal: "campesino" });
    if (!o.clase) { a.arma = /guard|sold|capit/.test(rol) ? "lanza" : /mag|bruj|sabi/.test(rol) ? "baston" : /herrer/.test(rol) ? "maza" : /bard|music/.test(rol) ? "laud" : /sacerd|biblio|escri/.test(rol) ? "libro" : "nada"; a.escudo = false; a.cabeza = /rey|rein/.test(rol) ? "corona" : g() > 0.75 ? (["capucha", "sombrero", "cinta", "diadema"] as const)[Math.floor(g() * 4)] : "nada"; a.capa = g() > 0.6; }
    a.c1 = colorDe(o.color) ?? ["#5a6a8a", "#7a5a3a", "#3f6a45", "#8a2a34", "#5a2a6a", "#8a7a5a", "#2d6f7d", "#c8963a"][Math.floor(g() * 8)]; if (/anci|viej|abuel/.test(rol + llano(o.desc))) a.tinte = "#d8d8e0";
    cuerpo = { p: a };
  }
  const p: Omit<Persona, "x" | "y" | "id"> = { nombre, rol: txt(o.rol, 50), desc: txt(o.desc, 220), cuerpo, actitud: num(o.actitud, -3, 3, 0), recuerda: [] };
  const qu = txt(o.quiere, 160), se = txt(o.secreto, 180); if (qu) p.quiere = qu; if (se) p.secreto = se;
  const ve = lista(o.vende).map(item).filter((i): i is Item => !!i).slice(0, 5); if (ve.length) p.vende = ve;
  return p;
}
const SIN_SITIO: Record<string, Sitio> = { posada: "taberna", cocina: "casa", habitacion: "casa", cabana: "casa", tienda: "casa", castillo: "salon", palacio: "salon", iglesia: "templo", santuario: "templo", catedral: "templo", laboratorio: "biblioteca", torre: "biblioteca", carcel: "mazmorra", cripta: "mazmorra", alcantarilla: "mazmorra", catacumba: "mazmorra", mina: "cueva", gruta: "cueva", aldea: "pueblo", mercado: "pueblo", plaza: "ciudad", calle: "ciudad", puerto: "costa", playa: "costa", selva: "bosque", jungla: "bosque", cienaga: "pantano", marisma: "pantano", pradera: "campo", granja: "campo", camino: "campo", llanura: "campo", glaciar: "nieve", tundra: "nieve", dunas: "desierto", oasis: "desierto", infierno: "volcan", lava: "volcan", nube: "cielo", isla: "costa", vacio: "abismo", sueno: "abismo", navio: "barco", nave: "barco", panteon: "cementerio" };
export function fondo(o: J): Fondo { return { sitio: uno(o.sitio, SITIOS, "bosque", SIN_SITIO), hora: "dia", clima: uno(o.clima, CLIMAS, "nada"), tinte: colorDe(o.tinte) }; }
export function lugarNuevo(x: unknown): LugarNuevo {
  const o = obj(x), cosas = lista(o.cosas).map(cosa).filter((c): c is NonNullable<typeof c> => !!c).slice(0, 12);
  const l: LugarNuevo = { nombre: txt(o.nombre, 44) || "Un lugar sin nombre", desc: txt(o.desc, 240), n: txt(o.n ?? o.desc, 800), fondo: fondo(o), peligro: num(o.peligro, 0, 3, 1),
    cosas: cosas.map((c) => ({ ...c, id: "", x: 0, y: 0 })), gente: lista(o.gente).map(persona).filter((p): p is NonNullable<typeof p> => !!p).slice(0, 4).map((p) => ({ ...p, id: "", x: 0, y: 0 })), salidas: salidas(o.salidas), opciones: opciones(o.op ?? o.opciones) };
  return l;
}
const salidas = (x: unknown): Salida[] => lista(x).map((s) => { const o = typeof s === "string" ? { nombre: s } : obj(s); return { id: "", nombre: txt(o.nombre, 44), pista: txt(o.pista, 140) }; }).filter((s) => s.nombre).slice(0, 4);
const opciones = (x: unknown): string[] => lista(x).map((t) => txt(t, 70)).filter(Boolean).slice(0, 3);

export function don(x: unknown, si = ""): Don {
  const o = obj(x), nombre = txt(o.nombre, 30) || si.slice(0, 26) || "Poder sin nombre", texto = txt(o.texto ?? o.desc, 150) || si, PODERES = ["torbellino", "seismo", "ejecutar", "rafaga", "sombra", "lluviaDagas", "pielPiedra", "embestida", "pactoSangre", "cadena", "bolaFuego", "vortice", "prisionHielo", "marea", "pilarLuz", "raices", "ordenar", "gritoGuerra", "canto"] as const;
  return { nombre, texto, de: uno<string>(o.de ?? o.base, PODERES, poderParecido(`${si} ${nombre} ${texto}`)) };
}
/** Un efecto. Lo que no esté en esta lista, no existe: la IA no puede tocar nada más. */
export function efecto(x: unknown): Efecto | undefined {
  const o = obj(x), ref = txt(o.ref ?? o.quien ?? o.que ?? o.nombre, 60);
  switch (llano(o.t)) {
    case "dar": { const i = item(o.item ?? o); return i && { t: "dar", item: i }; }
    case "quitar": return ref ? { t: "quitar", nombre: ref } : undefined;
    case "oro": return { t: "oro", n: num(o.n, -60, 40, 5) };
    case "vida": return { t: "vida", n: num(o.n, -12, 15, -4) };
    case "px": return { t: "px", n: num(o.n, 5, 40, 15) };
    case "cosa": { const est: J = {}; for (const k of ["roto", "abierto", "quemado", "apagado", "helado", "mojado"]) if (typeof o[k] === "boolean") est[k] = o[k]; if (o.ardiendo) est.ardiendo = 3; if (o.cerrado === false) est.cerrado = 0; return ref ? { t: "cosa", ref, est, desc: txt(o.desc, 200) || undefined } : undefined; }
    case "nueva": { const c = cosa(o.cosa ?? { ...o, tipo: o.tipo ?? o.nombre }); return c && { t: "nueva", cosa: c }; }
    case "borra": return ref ? { t: "borra", ref } : undefined;
    case "persona": { const p = persona(o.persona ?? o); return p && { t: "persona", persona: p }; }
    case "sevase": case "vase": case "seva": return ref ? { t: "vase", ref } : undefined;
    case "muere": return ref ? { t: "muere", ref } : undefined;
    case "actitud": return ref ? { t: "actitud", ref, n: num(o.n, -3, 2, 1) } : undefined;
    case "une": return ref ? { t: "une", ref } : undefined;
    case "combate": { let total = 0, jefe = false; const enemigos = lista(o.enemigos).map((q) => { const e = typeof q === "string" ? { tipo: q } : obj(q), clase = bicho(e.tipo ?? e.clase ?? e.nombre); let n = num(e.n, 1, 4, 1); if (JEFES.includes(clase)) { if (jefe) return undefined; jefe = true; n = 1; } n = Math.min(n, 6 - total); total += n; const nombre = txt(e.nombre, 26); return n > 0 ? { clase, n, nombre: nombre || undefined } : undefined; }).filter((e): e is NonNullable<typeof e> => !!e); return { t: "combate", enemigos: enemigos.length ? enemigos : [{ clase: "trasgo", n: 2 }], porque: txt(o.porque, 120) || "¡A las armas!" }; }
    case "salida": return ref ? { t: "salida", nombre: txt(ref, 44), pista: txt(o.pista, 140) } : undefined;
    case "mision": { const n = txt(o.nombre, 50); return n ? { t: "mision", nombre: n, desc: txt(o.desc, 180) } : undefined; }
    case "cumple": return ref ? { t: "cumple", ref, bien: o.bien !== false } : undefined;
    case "tiempo": return { t: "tiempo", min: num(o.min ?? o.n, 5, 720, 30) };
    case "clima": return { t: "clima", clima: uno(o.clima ?? o.n, CLIMAS, "nada") };
    case "ir": return ref ? { t: "ir", nombre: txt(ref, 60) } : undefined;
    case "animo": { const n = num(o.bono ?? o.n, -3, 3, 1); return n ? { t: "animo", nombre: txt(o.nombre, 30) || (n > 0 ? "Bendición" : "Maldición"), bono: n } : undefined; }
    case "poder": return { t: "poder", don: don(o) };
    case "inspira": return { t: "inspira" };
  }
  return undefined;
}
export function rama(x: unknown): Rama {
  const o = typeof x === "string" ? { n: x } : obj(x);
  return { n: txt(o.n ?? o.texto, 900), habla: lista(o.habla).map((h) => ({ quien: txt(obj(h).quien, 40), dice: txt(obj(h).dice, 360).replace(/^[«"“]|[»"”]$/g, "") })).filter((h) => h.quien && h.dice).slice(0, 3), ef: lista(o.ef ?? o.efectos).map(efecto).filter((e): e is Efecto => !!e).slice(0, 6) };
}
export function respuesta(x: unknown): Respuesta {
  const o = obj(x), t = obj(o.tirada), r: Respuesta = { ...rama(o), opciones: opciones(o.op ?? o.opciones), recuerda: lista(o.rec ?? o.recuerda).map((q) => txt(q, 160)).filter(Boolean).slice(0, 3) };
  if (t.per ?? t.habilidad) { const q = llano(t.per ?? t.habilidad), p = PERICIAS.find((k) => llano(k.id) === q || llano(k.nombre) === q) ?? PERICIAS.find((k) => llano(k.nombre).includes(q.slice(0, 6))) ?? PERICIAS[6]; r.tirada = { per: p.id, cd: num(t.cd, 6, 20, 12), por: txt(t.por, 80) }; r.exito = rama(o.exito); r.fallo = rama(o.fallo); if (!r.exito.n) r.exito.n = "Sale bien."; if (!r.fallo.n) r.fallo.n = "No sale."; }
  if (!r.n && !r.habla.length && !r.tirada) throw new Error("respuesta vacía");
  return r;
}
export function arranque(x: unknown): Arranque {
  const o = obj(x), mi = obj(o.mision), co = obj(o.companero);
  return { nombre: txt(o.nombre, 44) || "Tierra sin nombre", premisa: txt(o.premisa, 400), tono: txt(o.tono, 120), lugar: lugarNuevo(o.lugar), mision: txt(mi.nombre) ? { nombre: txt(mi.nombre, 50), desc: txt(mi.desc, 180) } : undefined, companero: txt(co.nombre) ? { nombre: txt(co.nombre, 30), desc: txt(co.desc, 200), clase: CLASES.find((k) => llano(k.id) === llano(co.clase))?.id ?? "picaro", raza: RAZAS.find((k) => llano(k.nombre) === llano(co.raza) || k.id === llano(co.raza))?.id ?? "humano" } : undefined };
}
/** Saca el JSON aunque venga con texto alrededor o cortado por el final. */
export function leeJson(t: string): unknown {
  const i = t.indexOf("{"); if (i < 0) throw new Error("sin JSON"); const s = t.slice(i);
  const todo = s.slice(0, s.lastIndexOf("}") + 1); for (const q of [todo, todo.replace(/,\s*([}\]])/g, "$1")]) try { return JSON.parse(q); } catch { /* se prueba sin comas de más y, si no, se cierra a mano */ }
  let pila = "", com = false, corte = 0, pc = ""; for (let k = 0; k < s.length; k++) { const c = s[k]; if (com) { if (c === "\\") k++; else if (c === '"') com = false; continue; } if (c === '"') com = true; else if (c === "{") pila = "}" + pila; else if (c === "[") pila = "]" + pila; else if (c === "}" || c === "]") { pila = pila.slice(1); corte = k + 1; pc = pila; } else if (c === "," ) { corte = k; pc = pila; } }
  return JSON.parse(s.slice(0, corte) + pc);
}
