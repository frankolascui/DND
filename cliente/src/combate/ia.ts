// ============================================================
// IA DE LOS ENEMIGOS (y de los héroes automáticos)
// No es un modelo de lenguaje: son reglas sencillas, siempre iguales.
// Cada llamada decide UNA acción. El motor la aplica y se vuelve a
// preguntar hasta que la respuesta es { t: "fin" }.
// ============================================================
import { alcanzables, cabe, clave, cobertura, cono, destinos, misma, ocupa, separacion, unidadEn } from "./mapa";
import { impedimento, objetivos, poder, poderesDe, potencia } from "./poderes";
import { balance, COSTE, enPie, IMPETU_MAX, inmuneLava, probabilidad, probParar, puedeParar, signo, tiene, vivos } from "./reglas";
import { actor, enUltimaAccion, objetivosAhora, parejas } from "./motor";
import type { Accion, Casilla, Combate, Unidad } from "./tipos";

const FIN: Accion = { t: "fin" };

/** ¿Es peligroso quedarse en `p`? (zona roja o lava) */
export function peligro(c: Combate, u: Unidad, p: Casilla): boolean {
  const roja = !!c.anuncio && c.anuncio.de !== u.id && ocupa(u, p).some((q) => c.anuncio!.casillas.some((z) => misma(z, q)));
  const lava = !inmuneLava(u) && c.lava.some((z) => misma(z, p));
  return roja || lava;
}

/** El destino con mejor nota, o undefined si lo mejor es quedarse quieto. */
function mejorCasilla(c: Combate, u: Unidad, nota: (p: Casilla, coste: number) => number): Casilla | undefined {
  let mejor: Casilla | undefined, max = nota(u, 0);
  for (const p of destinos(c, u)) {
    const n = nota(p, p.coste);
    if (n > max + 0.01) { max = n; mejor = { x: p.x, y: p.y }; }
  }
  return mejor;
}

/** Distancia real andando hasta quedar al alcance de `o` (esquivando columnas). */
function pasosHasta(c: Combate, u: Unidad, o: Unidad, alcance: number): Map<string, number> {
  const mapa = new Map<string, number>();
  const libres = [...alcanzables(c, o, 40).values()];
  for (const p of libres) mapa.set(clave(p), Math.max(0, p.coste - alcance));
  void u;
  return mapa;
}

export function decidirEnemigo(c: Combate, u: Unidad): Accion {
  const heroes = vivos(c, "heroes");
  if (!heroes.length || (u.turno.acciones < 1 && u.clase !== "kitsune")) return FIN;
  if (tiene(u, "encantado")) return u.turno.acciones < 1 ? FIN : traidor(c, u);
  switch (u.clase) {
    case "kitsune": if (u.turnosJugados % 2 === 0 && u.turno.adicional && !tiene(u, "invisible") && u.turno.acciones < 1) return { t: "poder", poder: "velo" }; return u.turno.acciones < 1 ? FIN : ascua(c, u, heroes);
    case "ascua": case "medusa": case "trasgo": return ascua(c, u, heroes);
    case "farolero": case "acolito": return farolero(c, u, heroes);
    case "coloso": case "reyCangrejo": case "leviatan": case "reyLimo": case "shogun": case "dragon": return coloso(c, u, heroes);
    default: return cascote(c, u, heroes);
  }
}

/** Un héroe automático (o un bot) para los golpes de media: ni perfecto ni tarde. */
export function conParada(c: Combate, a: Accion, ayuda = 2): Accion {
  const o = a.t === "poder" && a.objetivo ? c.unidades.find((x) => x.id === a.objetivo) : undefined, u = actor(c);
  return a.t === "poder" && a.poder === "golpe" && o && puedeParar(o) && probParar(u, o, ayuda) >= 0.4 ? { ...a, parar: ayuda } : a;
}

/** Encantado: ataca al compañero que tenga más cerca. */
function traidor(c: Combate, u: Unidad): Accion {
  const o = vivos(c, "enemigos").filter((x) => x.id !== u.id).sort((a, b) => separacion(u, a) - separacion(u, b))[0];
  if (!o) return FIN;
  const at = u.ataques[0];
  if (separacion(u, o) <= at.alcance) return { t: "poder", poder: "traicion", objetivo: o.id };
  return acercarse(c, u, o, at.alcance) ?? FIN;
}

/** Farolero: si hay un compañero herido lo cura; si no, dispara de lejos. */
function farolero(c: Combate, u: Unidad, heroes: Unidad[]): Accion {
  const h = vivos(c, "enemigos").filter((x) => x.id !== u.id && x.pg < x.pgMax * 0.6 && separacion(u, x) <= 8).sort((a, b) => a.pg / a.pgMax - b.pg / b.pgMax)[0];
  if (h && u.turnosJugados % 2 === 0) return { t: "poder", poder: "candil", objetivo: h.id };
  return ascua(c, u, heroes);
}

/** Cascote: va a por el más cercano y le pega. Respeta la marca de la Guerrera. */
function cascote(c: Combate, u: Unidad, heroes: Unidad[]): Accion {
  const marca = u.estados.find((e) => e.nombre === "marcado")?.fuente;
  const presa = [...heroes].sort((a, b) =>
    separacion(u, a) - (a.id === marca ? 3 : 0) - (separacion(u, b) - (b.id === marca ? 3 : 0)))[0];
  if (separacion(u, presa) <= 1) return { t: "poder", poder: "golpe", objetivo: presa.id };
  return acercarse(c, u, presa, 1) ?? golpearSiPuede(c, u, heroes);
}

function golpearSiPuede(c: Combate, u: Unidad, heroes: Unidad[]): Accion {
  const o = heroes.filter((h) => objetivos(c, u, poder("golpe")).ids.includes(h.id)).sort((a, b) => a.pg - b.pg)[0];
  return o ? { t: "poder", poder: "golpe", objetivo: o.id } : FIN;
}

function acercarse(c: Combate, u: Unidad, o: Unidad, alcance: number): Accion | undefined {
  if (u.turno.movimiento < 1) return undefined;
  const pasos = pasosHasta(c, u, o, alcance);
  const a = mejorCasilla(c, u, (p, coste) => {
    const cerca = Math.min(...ocupa(u, p).map((q) => pasos.get(clave(q)) ?? 60));
    return -cerca * 3 - coste * 0.1 - (peligro(c, u, p) ? 4 : 0);
  });
  return a ? { t: "mover", a } : undefined;
}

/** Ascua: dispara de lejos al que tenga menos armadura y huye si se acercan. */
function ascua(c: Combate, u: Unidad, heroes: Unidad[]): Accion {
  const at = u.ataques[0];
  const nota = (p: Casilla, coste: number) => {
    const copia = { ...u, x: p.x, y: p.y };
    const cerca = Math.min(...heroes.map((h) => separacion(copia, h)));
    const tiros = heroes.filter((h) => separacion(copia, h) <= at.alcance && cobertura(c, copia, h) === "ninguna").length;
    return (tiros ? 6 : 0) + Math.min(cerca, 5) - (cerca <= 1 ? 6 : 0) - coste * 0.05 - (peligro(c, u, p) ? 8 : 0);
  };
  if (u.turno.movimiento > 0 && !u.turno.seHaMovido) {
    const a = mejorCasilla(c, u, nota);
    if (a) return { t: "mover", a };
  }
  const o = heroes.filter((h) => objetivos(c, u, poder("golpe")).ids.includes(h.id)).sort((a, b) => a.ca - b.ca || a.pg - b.pg)[0];
  return o ? { t: "poder", poder: "golpe", objetivo: o.id } : acercarse(c, u, heroes[0], at.alcance) ?? FIN;
}

/** Coloso: un turno sí y otro no prepara su golpe grande. El resto, puñetazos. */
function coloso(c: Combate, u: Unidad, heroes: Unidad[]): Accion {
  const alcance = u.ataques[0].alcance;
  const marca = u.estados.find((e) => e.nombre === "marcado")?.fuente;
  const aMano = heroes.filter((h) => separacion(u, h) <= alcance);
  if (!aMano.length) {
    const cerca = [...heroes].sort((a, b) => separacion(u, a) - separacion(u, b))[0];
    const ir = acercarse(c, u, cerca, alcance);
    if (ir) return ir;
  }
  // El primer turno siempre anuncia: así se aprende la mecánica viéndola.
  if (u.turno.acciones === 1 && u.turnosJugados % 2 === 1 && !c.anuncio) return { t: "poder", poder: "anunciar" };
  if (!aMano.length) return u.turnosJugados % 2 === 1 && !c.anuncio ? { t: "poder", poder: "anunciar" } : FIN;
  const o = aMano.sort((a, b) => (b.id === marca ? 1 : 0) - (a.id === marca ? 1 : 0) || a.pg - b.pg)[0];
  return { t: "poder", poder: "golpe", objetivo: o.id };
}

// ============================================================
// HÉROE AUTOMÁTICO
// Lo usan las pruebas (cientos de combates seguidos) y el botón AUTO.
// Le pone nota a cada opción y elige la más alta.
// ============================================================
export function decidirHeroe(c: Combate, u: Unidad): Accion {
  const malos = vivos(c, "enemigos");
  const amigos = c.unidades.filter((x) => x.bando === "heroes" && !x.muerto);
  if (!malos.length) return FIN;
  if (enUltimaAccion(c)) return ultima(c, u, malos);

  // Golpe conjunto: contra el jefe, y mejor si interrumpe algo.
  if (c.impetu >= IMPETU_MAX && u.turno.acciones > 0) {
    const o = malos.find((m) => m.tam > 1) ?? malos[0];
    const b = parejas(c, u, o)[0];
    if (b) return { t: "conjunto", aliado: b.id, objetivo: o.id };
  }

  const puede = (id: string) => poderesDe(u).some((p) => p.id === id) && !impedimento(c, u, poder(id));
  const caido = amigos.find((a) => a.pg <= 0 && !a.muerte.estable);
  const herido = amigos.filter((a) => a.pg < a.pgMax * 0.4).sort((a, b) => a.pg - b.pg)[0];

  // 1. Curar: primero a los caídos.
  if (u.clase === "clerigo") {
    if ((caido || herido) && puede("canalizar") && amigos.filter((a) => a.pg < a.pgMax / 2).length >= 2) return { t: "poder", poder: "canalizar" };
    const quien = caido ?? herido;
    if (quien && puede("palabra") && objetivos(c, u, poder("palabra")).ids.includes(quien.id)) return { t: "poder", poder: "palabra", objetivo: quien.id };
    if (c.ronda <= 2 && puede("bendicion") && amigos.length > 2) return { t: "poder", poder: "bendicion" };
  }
  if (caido && separacion(u, caido) <= 1 && puede("pocion")) return { t: "poder", poder: "pocion", objetivo: caido.id };
  if (u.clase === "guerrera" && u.pg < u.pgMax * 0.6 && puede("segundoAliento")) return { t: "poder", poder: "segundoAliento" };

  // 2. Atacar si ya hay alguien a tiro.
  const ataque = mejorAtaque(c, u, malos);
  const enZona = peligro(c, u, u);
  if (ataque && !(enZona && u.turno.movimiento > 0 && u.turno.acciones > 0 && !u.ataques[0].distancia && u.clase === "mago")) return ataque;
  if (u.clase === "guerrera" && u.turno.haAtacado && puede("oleada") && malos.some((m) => separacion(u, m) <= 1)) return { t: "poder", poder: "oleada" };

  // 3. Moverse: salir del peligro y colocarse para atacar.
  if (u.turno.movimiento > 0) {
    const a = colocarse(c, u, malos);
    if (a) return { t: "mover", a };
  }
  if (u.turno.acciones > 0 && !ataque) {
    if (puede("escenario")) {
      const o = objetivos(c, u, poder("escenario")).casillas[0];
      const b = c.objetos.find((x) => misma(x, o))!;
      if (b.tipo === "brasero" && malos.some((m) => separacion(m, { ...m, x: b.x, y: b.y, tam: 1 }) <= 1)) return { t: "poder", poder: "escenario", casilla: o };
    }
    if (puede("esquivar")) return { t: "poder", poder: "esquivar" };
  }
  // 4. ¡Ahora!, si sobra Ímpetu y no estamos ahorrando para el golpe conjunto.
  if (c.conjuntos > 0 && c.impetu >= COSTE.ahora && c.impetu < 5) {
    for (const x of vivos(c, "heroes")) {
      const o = x.id !== u.id ? objetivosAhora(c, x)[0] : undefined;
      if (o) return { t: "ahora", aliado: x.id, objetivo: o.id };
    }
  }
  return FIN;
}

function mejorAtaque(c: Combate, u: Unidad, malos: Unidad[]): Accion | undefined {
  let mejor: Accion | undefined, max = 0;
  for (const p of poderesDe(u)) {
    if (p.valor) {
      if (p.apunta !== "enemigo" || impedimento(c, u, p)) continue;
      for (const id of objetivos(c, u, p).ids) {
        const n = p.valor(c, u, malos.find((m) => m.id === id)!) * potencia(u, p.id);
        if (n > max) { max = n; mejor = { t: "poder", poder: p.id, objetivo: id }; }
      }
      continue;
    }
    if (p.apunta === "cono") {
      if (impedimento(c, u, p)) continue;
      for (const q of objetivos(c, u, p).casillas) {
        const n = cono(c, u, q).reduce((s, z) => s + (unidadEn(c, z)?.bando === "enemigos" ? 1 : 0), 0);
        const distintos = Math.min(n, malos.length);
        if (distintos >= 2 && distintos * 7 > max) { max = distintos * 7; mejor = { t: "poder", poder: p.id, casilla: q }; }
      }
      continue;
    }
    if (p.apunta !== "enemigo" || ["empujar", "intimidar", "absorber"].includes(p.id) || impedimento(c, u, p)) continue;
    for (const id of objetivos(c, u, p).ids) {
      const o = malos.find((m) => m.id === id)!;
      const at = p.ataque?.(u);
      let n = 4.5;                                       // Llama sagrada, más o menos
      if (at) {
        n = probabilidad(c, u, o, at) * (at.dano[0] * (at.dano[1] + 1) / 2 + at.dano[2]);
        if (p.id === "abrasador") n *= 3;
        if (at.sutil && !u.turno.furtivoUsado && signo(balance(c, u, o, at)) >= 0
          && (signo(balance(c, u, o, at)) > 0 || c.unidades.some((x) => x.id !== u.id && x.bando === "heroes" && enPie(x) && separacion(x, o) <= 1))) n += 5;
        if (o.resiste.includes(at.tipo)) n /= 2;
        if (o.vulnerable.includes(at.tipo)) n *= 2;
      } else if (p.id === "proyectil") n = 10.5;
      if (p.espacio) n *= o.tam > 1 ? 1 : 0.6;           // los hechizos caros, para el jefe
      n += (1 - o.pg / o.pgMax) * 3 + (o.pg <= n ? 4 : 0) + (o.tam > 1 ? 1 : 0);
      if (n > max) { max = n; mejor = { t: "poder", poder: p.id, objetivo: id, heroico: false }; }
    }
  }
  return mejor;
}

function colocarse(c: Combate, u: Unidad, malos: Unidad[]): Casilla | undefined {
  const cuerpo = u.clase === "guerrera" || u.clase === "picaro";
  const presa = [...malos].sort((a, b) => separacion(u, a) - separacion(u, b))[0];
  const pasos = pasosHasta(c, u, presa, 1);
  const pegado = malos.some((m) => separacion(u, m) <= m.ataques[0].alcance && !m.ataques[0].distancia && m.reaccion);
  return mejorCasilla(c, u, (p, coste) => {
    if (!cabe(c, u, p)) return -999;
    const copia = { ...u, x: p.x, y: p.y };
    const cerca = Math.min(...malos.map((m) => separacion(copia, m)));
    let n = peligro(c, u, p) ? -12 : 0;
    // Alejarse de quien puede pegarte sin destrabarse cuesta un golpe.
    if (coste > 0 && pegado && !tiene(u, "destrabado") && cerca > 1) n -= 5;
    if (cuerpo) n -= (pasos.get(clave(p)) ?? 40) * (u.turno.acciones > 0 ? 2 : 0.5);
    else {
      const ve = malos.filter((m) => cobertura(c, copia, m) !== "total" && separacion(copia, m) <= 12).length;
      n += (ve ? 5 : 0) + Math.min(cerca, 5) * 1.2;
    }
    return n - coste * 0.05;
  });
}

/** Al caer: el golpe más fuerte que se pueda dar. */
function ultima(c: Combate, u: Unidad, malos: Unidad[]): Accion {
  const copia = { ...u, pg: 1, turno: { ...u.turno, acciones: 1, espacioUsado: false } };
  return mejorAtaque(c, copia, malos) ?? FIN;
}
