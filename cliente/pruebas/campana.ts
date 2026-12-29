// Mide lo difíciles que son los combates de la campaña según cuántos sois y vuestro nivel.
//   npx vite-node pruebas/campana.ts <consejo|azar> <cuántos héroes, de 1 a 4>
import { CLASES, RAZAS } from "../src/campana/datos";
import { combateDeCampana } from "../src/campana/combates";
import { crearCompanero } from "../src/campana/ficha";
import { azar } from "../src/dibujo/motor";
import { BICHOS } from "../src/campana/mundo";
import { vidaMax } from "../src/expedicion/heroe";
import { pelear } from "./bot";
import { mundoDePrueba } from "./mundo";
const modo = process.argv[2] ?? "consejo", N = Number(process.argv[3] ?? 2), t0 = Date.now(), r: Record<string, { n: number; gana: number; vida: number }> = {};
for (let s = 1; Date.now() - t0 < 14000; s++) for (const nivel of [3, 6, 9]) {
  const g = azar(s * 97 + nivel), m = mundoDePrueba(s * 13 + nivel, CLASES[s % CLASES.length].id, RAZAS[s % RAZAS.length].id), H = m.ficha.heroe;
  H.nivel = nivel; H.atributos[CLASES[s % CLASES.length].atr] += Math.floor((nivel - 3) * 1.4); H.pg = vidaMax(H);
  m.grupo = Array.from({ length: N - 1 }, (_, i) => crearCompanero(`c${i}`, `C${i}`, "", RAZAS[Math.floor(g() * 13)].id, CLASES[Math.floor(g() * 12)].id, nivel, g));
  const sitios = Object.values(BICHOS), b = sitios[Math.floor(g() * sitios.length)], c = combateDeCampana(m, [{ clase: b[Math.floor(g() * b.length)], n: N }, ...(s % 2 ? [{ clase: b[0], n: 1 }] : [])]);
  pelear(c, modo); const k = `nivel ${nivel - 2}`, x = (r[k] ??= { n: 0, gana: 0, vida: 0 }), hs = c.unidades.filter((u) => u.bando === "heroes"); x.n++; if (c.fin === "heroes") { x.gana++; x.vida += hs.reduce((t, u) => t + Math.max(0, u.pg) / u.pgMax, 0) / hs.length; }
}
console.log(modo, N, "héroes:", Object.entries(r).map(([k, x]) => `${k}: gana ${Math.round((x.gana / x.n) * 100)} % (vida ${Math.round((x.vida / Math.max(1, x.gana)) * 100)} %, ${x.n})`).join(" · "));
