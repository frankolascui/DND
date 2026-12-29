// Un mundo listo para probar, sin pantalla y sin IA.
import { aspectoBase, clase, raza } from "../src/campana/datos";
import { improvisaInicio } from "../src/campana/improvisa";
import { arranca, mundoVacio } from "../src/campana/nueva";
import type { Mundo } from "../src/campana/tipos";
import { arranque } from "../src/campana/validar";
export function mundoDePrueba(semilla: number, k = "mago", r = "elfo"): Mundo {
  const c = clase(k), m = mundoVacio({ nombre: "Prueba", raza: r, clase: k, origen: "soldado", virtud: "Curioso", defecto: "Bocazas", historia: "", atributos: { ...c.atributos }, poder: c.poderes[0], pericias: [...c.pericias], aspecto: aspectoBase(raza(r), c, () => 0.5) }, "oscura", semilla);
  arranca(m, arranque(improvisaInicio(m, "")), true); return m;
}
