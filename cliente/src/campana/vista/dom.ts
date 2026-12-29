// ============================================================
// Ayudas para construir la interfaz de la campaña con HTML.
// Todo lo que escribe la IA entra como TEXTO, nunca como HTML,
// así no puede colar nada raro en la página.
// ============================================================
import boton from "../../arte/boton.png?url";
import panel from "../../arte/panel.png?url";
import letra from "../../arte/letras/AlegreyaSans-Medium.woff2?url";
import fuerte from "../../arte/letras/AlegreyaSans-ExtraBold.woff2?url";
import titulo from "../../arte/letras/Cinzel-Bold.woff2?url";
import css from "./estilo.css?inline";
import { sonido } from "../../combate/vista/sonido";

export type Hijo = Node | string | undefined | false | null;
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, clase = "", ...hijos: Hijo[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag); if (clase) e.className = clase;
  e.append(...hijos.filter((x): x is Node | string => !!x)); return e;
}
export function bot(clase: string, texto: Hijo, al: () => void, ...mas: Hijo[]): HTMLButtonElement {
  const b = h("button", clase.startsWith("chip") || clase.startsWith("ico") ? clase : `b ${clase}`, texto, ...mas); b.type = "button";
  b.addEventListener("click", () => { if (!b.disabled) { sonido.clic(); al(); } }); return b;
}
/** Un dibujo del juego puesto en un canvas, con los píxeles bien marcados. */
export function pinta(d: ImageData, zoom = 1, r?: { x: number; y: number; lado: number }): HTMLCanvasElement {
  const c = document.createElement("canvas"); c.width = r?.lado ?? d.width; c.height = r?.lado ?? d.height;
  c.getContext("2d")!.putImageData(d, -(r?.x ?? 0), -(r?.y ?? 0)); c.style.width = `${c.width * zoom}px`; c.style.height = `${c.height * zoom}px`; c.className = "pix"; return c;
}
export async function carga(url: string): Promise<HTMLImageElement> { const i = new Image(); i.src = url; await i.decode(); return i; }

let listo: Promise<void> | undefined;
/** Mete el estilo una sola vez. Los marcos son los mismos dibujos que usa el combate. */
export const estilo = (): Promise<void> => (listo ??= (async () => {
  const img = await carga(boton);
  const corta = (i: number): string => { const c = document.createElement("canvas"); c.width = 192; c.height = 128; c.getContext("2d")!.drawImage(img, -192 * i, 0); return c.toDataURL(); };
  const letras = [["Alegreya", 500, letra], ["Alegreya", 800, fuerte], ["Cinzel", 700, titulo]].map(([f, w, u]) => `@font-face{font-family:${f};font-weight:${w};src:url(${u}) format("woff2")}`).join("");
  document.head.append(h("style", "", letras + css.replace(/BOTON(\d)/g, (_, i) => corta(Number(i))).replace("PANEL", panel)));
  await Promise.all(["500 16px Alegreya", "800 16px Alegreya", "700 16px Cinzel"].map((f) => document.fonts.load(f))).catch(() => undefined);
})());

/** Una ventana encima de todo. Devuelve cómo cerrarla. */
export function ventana(raiz: HTMLElement, tit: string, cuerpo: Hijo[], o: { fija?: boolean; pie?: Hijo[]; al?: () => void } = {}): () => void {
  let viva = true; const cierra = (): void => { if (viva) { viva = false; v.remove(); o.al?.(); } };
  const x = bot("x", "✕", cierra); x.setAttribute("aria-label", "Cerrar");
  const v = h("div", "velo", h("div", "vent", h("div", "cab", h("h2", "", tit), !o.fija && x), h("div", "cuerpo", ...cuerpo), o.pie?.length ? h("div", "fila", ...o.pie) : undefined));
  v.setAttribute("role", "dialog"); v.setAttribute("aria-label", tit);
  if (!o.fija) v.addEventListener("click", (e) => { if (e.target === v) cierra(); });
  raiz.append(v); return cierra;
}
const TRAZOS: Record<string, string> = {
  bolsa: "M8 8V6a4 4 0 0 1 8 0v2M5 8h14l1 12H4zM9 12h6", ficha: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 4-6 8-6s8 2 8 6", diario: "M5 4h11l3 3v13H5zM8 9h8M8 13h8M8 17h5", mapa: "M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14", mas: "M4 7h16M4 12h16M4 17h16", ojo: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
};
export function icono(que: keyof typeof TRAZOS, nombre: string, al: () => void, clase = ""): HTMLButtonElement {
  const s = document.createElementNS("http://www.w3.org/2000/svg", "svg"), p = document.createElementNS("http://www.w3.org/2000/svg", "path");
  s.setAttribute("viewBox", "0 0 24 24"); p.setAttribute("d", TRAZOS[que]); s.append(p); const b = bot(`ico ${clase}`, s, al, nombre); b.setAttribute("aria-label", nombre || "Ver nombres"); return b;
}
