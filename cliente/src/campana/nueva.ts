// Monta un mundo nuevo a partir de lo elegido en el creador y de la primera escena.
import { origen } from "./datos";
import { crearCompanero, crearFicha, type Eleccion } from "./ficha";
import { anota, creaLugar, nuevoId, registra, suerte } from "./mundo";
import type { Arranque, Mundo } from "./tipos";

export function mundoVacio(e: Eleccion, tono: string, semilla = Math.floor(Math.random() * 2 ** 31)): Mundo {
  const o = origen(e.origen), m: Mundo = {
    v: 1, semilla, cuenta: 0, nombre: "", premisa: "", tono, ficha: crearFicha(e), grupo: [], lugares: {}, aqui: "",
    bolsa: [], oro: o.oro, px: 0, hechos: [], misiones: [], diario: [], ultimo: [], opciones: [], minutos: 0, inspiracion: 1, pendientes: [], combates: 0,
  };
  m.bolsa.push({ ...o.item, id: nuevoId(m, "i") }, { id: nuevoId(m, "i"), nombre: "Pan de viaje", tipo: "comida", desc: "Duro, pero honrado.", cura: 5, valor: 2 });
  m.bolsa.forEach(registra); return m;
}
export function arranca(m: Mundo, a: Arranque, acompanado: boolean): void {
  m.nombre = a.nombre; m.premisa = a.premisa; if (a.tono) m.tono = a.tono;
  const l = creaLugar(m, a.lugar); m.aqui = l.id; m.opciones = a.lugar.opciones;
  anota(m, [{ q: "narra", t: a.lugar.n }]);
  if (a.companero && acompanado) {
    const c = a.companero; m.grupo.push(crearCompanero(nuevoId(m, "c"), c.nombre, c.desc, c.raza, c.clase, m.ficha.heroe.nivel, () => suerte(m)));
    anota(m, [{ q: "info", t: `${c.nombre} viaja contigo. ${c.desc}` }]);
  }
  if (a.mision) { m.misiones.push({ id: nuevoId(m, "q"), ...a.mision }); anota(m, [{ q: "info", t: `Misión: ${a.mision.nombre}` }]); }
}
