// ============================================================
// LA TIRADA: el dado de veinte caras que se lanza tocándolo
// Quien llama pone los números; aquí solo se enseñan con emoción.
// ============================================================
import { sonido } from "../../combate/vista/sonido";
import { bot, h } from "./dom";

export interface Tirada { titulo: string; con: string; bono: number; cd: number; ayuda?: string; inspiracion: number; dado: () => number; gasta: () => void }
const LADO = 76, espera = (ms: number): Promise<void> => new Promise((si) => setTimeout(si, ms));
/** Un 20 siempre acierta y un 1 siempre falla, diga lo que diga la suma. */
export const sale = (n: number, bono: number, cd: number): boolean => n === 20 || (n !== 1 && n + bono >= cd);

export function tira(raiz: HTMLElement, hoja: CanvasImageSource, o: Tirada): Promise<{ ok: boolean; n: number }> {
  return new Promise((listo) => {
    const caras = Array.from({ length: o.ayuda ? 2 : 1 }, () => { const c = h("canvas"); c.width = c.height = LADO; c.className = "pix"; const s = h("span"); return { c, s, d: h("div", "d20 espera", c, s) }; });
    const pinta = (c: HTMLCanvasElement, f: number): void => { const g = c.getContext("2d")!; g.clearRect(0, 0, LADO, LADO); g.drawImage(hoja, f * LADO, 0, LADO, LADO, 0, 0, LADO, LADO); };
    caras.forEach((x) => pinta(x.c, 0));
    const falta = Math.max(2, Math.min(20, o.cd - o.bono)), res = h("div", "res", "Toca el dado"), pie = h("div", "fila"), signo = `${o.bono >= 0 ? "+" : "−"}${Math.abs(o.bono)}`;
    const caja = h("div", "tirada", h("h2", "", o.titulo), h("p", "nota", `${o.con} ${signo}. Necesitas un ${falta} o más.`), o.ayuda ? h("p", "pc", `${o.ayuda} te ayuda: tiras dos y vale el mejor.`) : undefined, h("div", "dos", ...caras.map((x) => x.d)), res, pie);
    caja.tabIndex = 0; caja.setAttribute("role", "button"); caja.setAttribute("aria-label", `Tirar el dado: ${o.titulo}`);
    const velo = h("div", "velo", caja); raiz.append(velo); caja.focus({ preventScroll: true });
    let fase: "espera" | "gira" | "fin" = "espera", ultimo = { ok: false, n: 0 };
    const acaba = (): void => { velo.remove(); listo(ultimo); };
    const lanza = async (): Promise<void> => {
      fase = "gira"; res.textContent = ""; res.style.color = ""; pie.replaceChildren(); caras.forEach((x) => { x.d.className = "d20"; x.s.textContent = ""; x.s.style.color = ""; }); sonido.dado();
      for (let v = 0; v < 11; v++) { caras.forEach((x, i) => { pinta(x.c, (v + i * 3) % 7); x.d.style.transform = `translateY(${-Math.abs(Math.sin((v / 11) * Math.PI * 1.5)) * 34}px)`; }); await espera(36 + v * 7); }
      const ns = caras.map(() => o.dado()), n = Math.max(...ns), mejor = ns.indexOf(n), ok = sale(n, o.bono, o.cd);
      caras.forEach((x, i) => { x.d.style.transform = ""; pinta(x.c, (ns[i] === 20 ? 16 : ns[i] === 1 ? 8 : 0) + 7); x.s.textContent = String(ns[i]); if (ns[i] === 1) x.s.style.color = "#ff9a8a"; if (i !== mejor) x.d.className = "d20 peor"; });
      ultimo = { ok, n }; if (n === 20) sonido.critico(); else if (ok) sonido.luz(); else sonido.fallo();
      res.textContent = n === 20 ? "¡Crítico!" : n === 1 ? "Pifia" : ok ? "Éxito" : "Fallo"; res.style.color = ok ? "#a8f098" : "#ff9a86";
      res.append(h("p", "nota", n === 20 || n === 1 ? "" : `${n} ${o.bono >= 0 ? "+" : "−"} ${Math.abs(o.bono)} = ${n + o.bono}, contra ${o.cd}`));
      if (!ok && o.inspiracion > 0) pie.append(bot("si", `Repetir (inspiración: ${o.inspiracion})`, () => { o.inspiracion--; o.gasta(); void lanza(); }));
      pie.append(bot("gordo", "Seguir", acaba)); fase = "fin";
      if (ok) { const id = setTimeout(() => { if (velo.isConnected) acaba(); }, 1500); velo.addEventListener("click", () => clearTimeout(id), { once: true }); }
    };
    velo.addEventListener("click", (e) => { if (fase === "espera") void lanza(); else if (fase === "fin" && !(e.target as HTMLElement).closest("button") && ultimo.ok) acaba(); });
    caja.addEventListener("keydown", (e) => { if ((e.key === "Enter" || e.key === " ") && e.target === caja) { e.preventDefault(); if (fase === "espera") void lanza(); else if (fase === "fin") acaba(); } });
  });
}
