// ============================================================
// SUCESOS: pequeñas escenas con decisiones y dados
// Todo está inventado para la expedición. Cada opción puede pedir una
// tirada de d20; la hace el héroe con mejor atributo.
// ============================================================
import type { Atributo } from "../combate/tipos";
export interface Premio {
  ecos?: number; vida?: number;          // vida: tanto por uno de su máximo, para todos (puede ser negativa)
  objeto?: 1 | 2 | 3; frascos?: number; px?: number; peligro?: number; pacto?: boolean; carta?: boolean;
}
export interface Opcion {
  texto: string; prueba?: [Atributo, number]; cuesta?: number;
  bien: [string, Premio]; mal?: [string, Premio];
}
export interface Suceso { id: string; titulo: string; texto: string; opciones: Opcion[]; mar?: boolean }

export const SUCESOS: Suceso[] = [
  { id: "cofreBarnaclado", mar: true, titulo: "Un cofre que respira", texto: "Está cubierto de lapas y la tapa sube y baja muy despacio.", opciones: [
    { texto: "Forzarlo", prueba: ["fue", 14], bien: ["La cerradura salta. Dentro hay algo útil.", { objeto: 2 }], mal: ["¡Muerde! Era una criatura.", { vida: -0.2, ecos: 15 }] },
    { texto: "Abrirlo con maña", prueba: ["des", 13], bien: ["Un clic. Ni se ha enterado.", { objeto: 1, ecos: 20 }], mal: ["Una aguja te atraviesa el guante.", { vida: -0.12 }] },
    { texto: "Dejarlo en paz", bien: ["Mejor no tentar a la suerte.", {}] } ] },
  { id: "campana", mar: true, titulo: "La campana hundida", texto: "Suena sola bajo el agua. Con cada toque, algo se mueve en la oscuridad.", opciones: [
    { texto: "Tocarla", bien: ["El fondo entero responde. Ahora saben que estáis aquí, y vosotros sois más fuertes.", { px: 2, peligro: 1 }] },
    { texto: "Descifrar el toque", prueba: ["int", 14], bien: ["Es un código. Marca un escondite.", { ecos: 60 }], mal: ["El ruido os deja sangrando por los oídos.", { vida: -0.15 }] },
    { texto: "Taparos los oídos y seguir", bien: ["Seguís adelante sin mirar atrás.", {}] } ] },
  { id: "mercader", mar: true, titulo: "La barca sin remos", texto: "Una figura encapuchada ofrece un paquete cerrado. No dice qué contiene.", opciones: [
    { texto: "Comprarlo a ciegas", cuesta: 45, bien: ["Pesa más de lo que parece. Buen trato.", { objeto: 2 }] },
    { texto: "Regatear", prueba: ["car", 14], bien: ["Se ríe y os lo regala.", { objeto: 2 }], mal: ["Se ofende. La barca se aleja con parte de vuestros ecos.", { ecos: -25 }] },
    { texto: "Rechazarlo", bien: ["La barca se deshace en la niebla.", {}] } ] },
  { id: "manantial", titulo: "Agua dulce", texto: "Un hilo de agua limpia cae de la roca y brilla un poco.", opciones: [
    { texto: "Beber", bien: ["Sabe a lluvia. Os sentís mucho mejor.", { vida: 0.35 }] },
    { texto: "Llenar los frascos", bien: ["Un frasco más para cada uno.", { frascos: 1 }] },
    { texto: "Buscar de dónde sale", prueba: ["sab", 14], bien: ["Detrás hay un hueco con ofrendas.", { objeto: 1, vida: 0.2 }], mal: ["La roca cede y os golpea.", { vida: -0.12 }] } ] },
  { id: "estatua", titulo: "La estatua con las manos abiertas", texto: "Espera algo. En el pedestal hay marcas de sangre seca.", opciones: [
    { texto: "Darle sangre", bien: ["Las manos se cierran. Al abrirse, hay un regalo.", { vida: -0.25, objeto: 3 }] },
    { texto: "Darle ecos", cuesta: 60, bien: ["Os susurra un secreto a cada uno.", { px: 2 }] },
    { texto: "Empujarla al agua", prueba: ["fue", 16], bien: ["Debajo guardaba un tesoro.", { ecos: 90 }], mal: ["Os mira. Algo se ha enfadado.", { peligro: 1 }] } ] },
  { id: "puente", titulo: "El puente de cuerda", texto: "Le faltan la mitad de las tablas y el viento no ayuda. Al otro lado brilla algo.", opciones: [
    { texto: "Cruzar corriendo", prueba: ["des", 14], bien: ["Ni lo pensasteis. Funcionó.", { objeto: 2 }], mal: ["Una caída larga y fría.", { vida: -0.2 }] },
    { texto: "Sujetar la cuerda mientras cruza uno", prueba: ["con", 14], bien: ["Os queman las manos, pero aguantáis.", { objeto: 1, ecos: 25 }], mal: ["La cuerda se parte.", { vida: -0.15 }] },
    { texto: "Buscar otro camino", bien: ["Rodeáis. Se hace largo, pero llegáis.", {}] } ] },
  { id: "espejo", titulo: "Charco inmóvil", texto: "Tu reflejo sonríe un segundo después que tú.", opciones: [
    { texto: "Darle la mano", bien: ["Está helada. Te ofrece un pacto.", { pacto: true }] },
    { texto: "Romper el reflejo", prueba: ["sab", 13], bien: ["Se apaga con un suspiro. Lo que sabía ahora es vuestro.", { px: 1 }], mal: ["Se rompe por dentro de tu cabeza.", { vida: -0.15 }] },
    { texto: "Alejarse", bien: ["No miráis atrás. El reflejo, sí.", {}] } ] },
  { id: "canto", titulo: "Alguien canta", texto: "Una voz preciosa sale de una grieta demasiado estrecha para una persona.", opciones: [
    { texto: "Cantar con ella", prueba: ["car", 15], bien: ["La grieta se ensancha y os enseña algo que no existe en los libros.", { carta: true }], mal: ["Se ofende con vuestro tono.", { vida: -0.15 }] },
    { texto: "Escuchar en silencio", bien: ["La canción os cierra las heridas.", { vida: 0.25 }] },
    { texto: "Taponar la grieta", bien: ["Entre las piedras había unos ecos.", { ecos: 25 }] } ] },
  { id: "naufragio", mar: true, titulo: "Medio barco", texto: "La otra mitad no está. La bodega sigue cerrada y cruje.", opciones: [
    { texto: "Bucear hasta la bodega", prueba: ["con", 14], bien: ["Salís sin aire y con las manos llenas.", { ecos: 50, objeto: 1 }], mal: ["El aire no os llega. Casi no salís.", { vida: -0.25 }] },
    { texto: "Leer el diario del capitán", prueba: ["int", 13], bien: ["La última página explica cómo sobrevivir aquí.", { px: 1, ecos: 15 }], mal: ["Solo hay una frase repetida miles de veces.", { peligro: 1 }] },
    { texto: "Arrancar madera para el fuego", bien: ["Os calentáis un rato.", { vida: 0.15 }] } ] },
  { id: "dados", titulo: "Un jugador paciente", texto: "Un esqueleto sentado a una mesa agita un cubilete. Os mira y señala la silla vacía.", opciones: [
    { texto: "Apostar 40 ecos", cuesta: 40, prueba: ["car", 11], bien: ["¡Ganas! El esqueleto aplaude.", { ecos: 110 }], mal: ["Pierdes. El esqueleto se encoge de hombros.", {}] },
    { texto: "Hacer trampas", prueba: ["des", 15], bien: ["No se ha dado cuenta. O lo finge.", { ecos: 70 }], mal: ["Te agarra la muñeca. Aprieta.", { vida: -0.2 }] },
    { texto: "Saludar y seguir", bien: ["Os devuelve el saludo con el sombrero.", {}] } ] },
  { id: "nido", titulo: "Nido de luz", texto: "Cientos de huevos transparentes laten a la vez.", opciones: [
    { texto: "Llevarse uno", prueba: ["des", 13], bien: ["Late contra tu pecho. Da calor.", { objeto: 2 }], mal: ["Todos se rompen a la vez.", { vida: -0.18 }] },
    { texto: "Quemar el nido", bien: ["Un problema menos, aunque el humo se ve desde lejos.", { px: 2, vida: -0.1 }] },
    { texto: "Pasar de puntillas", bien: ["Ni uno se despierta.", {}] } ] },
  { id: "cadena", mar: true, titulo: "La cadena que baja", texto: "Cada eslabón es más grande que tú. Algo tira de ella desde abajo, con calma.", opciones: [
    { texto: "Tirar con todas las fuerzas", prueba: ["fue", 15], bien: ["Sube un ancla antigua, llena de cosas enganchadas.", { objeto: 2, ecos: 30 }], mal: ["Tira más fuerte que vosotros.", { vida: -0.2 }] },
    { texto: "Seguirla hacia abajo", bien: ["Un atajo peligroso. Aprendéis rápido.", { px: 2, peligro: 1 }] },
    { texto: "Soltarla", bien: ["Dejáis que tire de otros.", {}] } ] },
  // ---------- Solo en tierra ----------
  { id: "limito", mar: false, titulo: "Un limo muy pequeño", texto: "Cabe en una mano. Os sigue dando saltitos y copia todo lo que hacéis.", opciones: [
    { texto: "Darle de comer", cuesta: 25, bien: ["Escupe algo brillante que se había tragado.", { objeto: 2 }] },
    { texto: "Enseñarle un truco", prueba: ["int", 13], bien: ["Lo copia. Y os enseña uno suyo.", { carta: true }], mal: ["Se asusta y os salpica de ácido.", { vida: -0.12 }] },
    { texto: "Despedirse", bien: ["Os dice adiós con un bultito.", { vida: 0.1 }] } ] },
  { id: "duelo", mar: false, titulo: "Un duelo al amanecer", texto: "Una espadachina os corta el paso. Solo pide un golpe, el primero.", opciones: [
    { texto: "Desenvainar antes", prueba: ["des", 15], bien: ["Su espada cae partida en dos. Sonríe y os enseña su técnica.", { carta: true, px: 1 }], mal: ["Ni siquiera la habéis visto moverse.", { vida: -0.25 }] },
    { texto: "Aguantar el golpe", prueba: ["con", 14], bien: ["Seguís en pie. Ella se inclina y os deja su bolsa.", { ecos: 60 }], mal: ["Duele durante días.", { vida: -0.2 }] },
    { texto: "Inclinar la cabeza y pasar", bien: ["Se aparta. Respeta a quien sabe cuándo no pelear.", {}] } ] },
  { id: "feria", mar: false, titulo: "Un mercado de trasgos", texto: "Todo está a la venta y nada tiene dueño. Uno os tira de la manga.", opciones: [
    { texto: "Comprar la caja que gruñe", cuesta: 40, bien: ["Dentro había algo mejor que un gruñido.", { objeto: 2 }] },
    { texto: "Regatear hasta marearlos", prueba: ["car", 14], bien: ["Os pagan para que os vayáis.", { ecos: 65 }], mal: ["Salís con los bolsillos más ligeros.", { ecos: -30 }] },
    { texto: "Vigilar los bolsillos y salir", bien: ["Solo os falta un botón.", {}] } ] },
  { id: "espadaPiedra", mar: false, titulo: "La espada en la roca", texto: "Mil manos han pulido la empuñadura. Ninguna pudo con ella.", opciones: [
    { texto: "Tirar con todo", prueba: ["fue", 16], bien: ["La roca suelta un suspiro y la deja ir.", { objeto: 3 }], mal: ["La espada gana otra vez.", { vida: -0.15 }] },
    { texto: "Empujar en vez de tirar", prueba: ["int", 14], bien: ["Clic. Se abre un hueco secreto.", { objeto: 1, ecos: 35 }], mal: ["No pasa nada, y os sentís un poco tontos.", {}] },
    { texto: "Afilar las vuestras en la roca", bien: ["Un filo excelente. Aprendéis algo nuevo.", { px: 1 }] } ] },
  { id: "santuarioZorro", mar: false, titulo: "Un altar de zorros", texto: "Nueve estatuas de zorro os miran. Una acaba de parpadear.", opciones: [
    { texto: "Dejar una ofrenda", cuesta: 50, bien: ["Las nueve cierran los ojos a la vez. Os sentís mejores.", { px: 2 }] },
    { texto: "Devolverle el guiño", prueba: ["car", 13], bien: ["Se ríe con voz de persona y os regala algo.", { objeto: 2 }], mal: ["Os esconde las bolsas. Tardáis horas en encontrarlas.", { ecos: -20 }] },
    { texto: "Rezar y seguir", bien: ["Un calorcito os recorre la espalda.", { vida: 0.2 }] } ] },
  { id: "huevo", mar: false, titulo: "Un huevo caliente", texto: "Es negro, grande como un barril, y algo rasca por dentro.", opciones: [
    { texto: "Darle calor", prueba: ["sab", 14], bien: ["La cáscara se abre, algo os olfatea y sale volando. Deja un regalo.", { objeto: 3 }], mal: ["La madre vuelve antes de tiempo.", { vida: -0.3, peligro: 1 }] },
    { texto: "Vender la cáscara suelta", bien: ["Los trozos caídos valen mucho.", { ecos: 40 }] },
    { texto: "Irse sin hacer ruido", bien: ["Buena decisión. Una sombra enorme pasa por encima.", {}] } ] },
];
export const suceso = (id: string): Suceso => SUCESOS.find((s) => s.id === id) ?? SUCESOS[0];
