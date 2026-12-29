// Mide la dificultad con dos jugadores de mentira:
//   consejo: siempre hace caso a la primera carta
//   azar:    toca una carta cualquiera y un enemigo cualquiera
//   npx vite-node pruebas/novato.ts [partidas]
import { cartasDe, turnoGastado } from "../src/combate/cartas";
import { crearCombate, ENCUENTROS, type Dificultad } from "../src/combate/encuentros";
import { decidirEnemigo } from "../src/combate/ia";
import { actor, aplicar, empezar } from "../src/combate/motor";
import { enPie } from "../src/combate/reglas";
const N = Number(process.argv[2] ?? 60);
for (const e of ENCUENTROS) for (const d of ["facil", "normal"] as Dificultad[]) for (const modo of ["consejo", "azar"]) {
  let ganan = 0, rondas = 0, caidas = 0, muertos = 0, juntos = 0, toques = 0, turnos = 0;
  for (let s = 1; s <= N; s++) {
    const c = crearCombate(e.id, s * 7919, d); empezar(c);
    let n = 0;
    while (!c.fin && n++ < 2000) {
      const u = actor(c);
      if (u.bando === "enemigos") { aplicar(c, decidirEnemigo(c, u)); continue; }
      turnos++;
      const cs = cartasDe(c, u);
      if (!cs.length || turnoGastado(c, u)) { aplicar(c, { t: "fin" }); continue; }
      const k = modo === "azar" ? cs[Math.floor(Math.random() * cs.length)] : cs[0];
      const b = modo === "azar" ? k.blancos[Math.floor(Math.random() * k.blancos.length)] : k.blancos[0];
      toques += k.blancos.length > 1 ? 2 : 1;
      for (const a of b.pasos) { if (c.fin || actor(c) !== u || (b.pasos.length > 1 && a !== b.pasos[0] && !enPie(u))) break;
        try { caidas += aplicar(c, a).filter((x) => x.t === "caer").length; } catch (x) { console.log("ERROR", e.id, s, k.id, JSON.stringify(b.pasos), (x as Error).message); process.exit(1); } }
      if (!c.fin && actor(c) === u && turnoGastado(c, u)) aplicar(c, { t: "fin" });
    }
    if (!c.fin) console.log("BLOQUEO", e.id, d, modo, s);
    ganan += c.fin === "heroes" ? 1 : 0; rondas += c.ronda; juntos += c.conjuntos;
    muertos += c.unidades.filter((x) => x.bando === "heroes" && x.muerto).length;
  }
  console.log(e.id.padEnd(14), d.padEnd(7), modo.padEnd(8), `gana ${Math.round(ganan / N * 100)}%`, `rondas ${(rondas / N).toFixed(1)}`, `muertos ${(muertos / N).toFixed(2)}`, `juntos ${(juntos / N).toFixed(2)}`);
}
