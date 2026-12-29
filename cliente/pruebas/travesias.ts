// Mide la dificultad de la expedición con jugadores de mentira.
//   npx vite-node pruebas/travesias.ts [partidas] [facil|normal] [consejo|azar] [zona] [mejoras]
import type { Dificultad } from "../src/combate/encuentros";
import * as P from "../src/expedicion/partida";
import { jugar, rondas } from "./bot";

const REG = (process.env.REGION ?? "").split(",");
const [n, dif, modo, zona, mejoras] = [Number(process.argv[2] ?? 10), (process.argv[3] ?? "facil") as Dificultad, process.argv[4] ?? "consejo", Number(process.argv[5] ?? 0), Number(process.argv[6] ?? 0)];
if (process.argv[7]) { const [v, d, cv, cj, cd] = process.argv[7].split(",").map(Number); P.RETO[dif] = { vida: v, dano: d }; Object.assign(P.CRECE, { vida: cv, vidaJefe: cj, dano: cd }); }
const caidas: Record<string, number> = {}; let ganan = 0, lejos = 0, perlas = 0, combates = 0; const t = Date.now();
for (let s = 1; s <= n; s++) {
  const f = P.faroNuevo(); if (mejoras) f.mejoras = { frasco: 2, bolsa: 3, ojo: 1, herencia: 1, maestro: 1, brasa: 1 };
  const p = jugar(P.nuevaPartida(f, s * 7919 + 13, ["guerrera", "picaro", "mago", "clerigo"], dif, REG[zona] || zona), f, modo, caidas);
  ganan += p.fin === "victoria" ? 1 : 0; lejos += P.lejos(p); perlas += p.perlas; combates += p.combates;
}
console.log(`${process.argv[7] ?? ""} ${dif} ${modo} zona${zona} mejoras${mejoras}: gana ${Math.round(ganan / n * 100)}% lejos ${(lejos / n).toFixed(1)}/21 perlas ${(perlas / n).toFixed(0)} combates ${(combates / n).toFixed(1)}`, JSON.stringify(caidas), `${((Date.now() - t) / n / 1000).toFixed(1)}s/partida`);
console.log("rondas:", Object.entries(rondas).sort().map(([k, v]) => `${k} ${(v.reduce((a, b) => a + b, 0) / v.length).toFixed(1)} (max ${Math.max(...v)})`).join(", "));
