# DND

RPG web en pixel art donde cada acción se resuelve tirando dados con reglas de D&D 5.ª edición, con progresión por talentos y un mapa que se vuelve más peligroso con la profundidad.

- Juego publicado: https://frankolascui.github.io/dnd/
- Guía del código: [cliente/GUIA.md](cliente/GUIA.md)

## Arrancar en local

En dos terminales:

```bash
cd servidor && npm install && npm run dev   # servidor multijugador (ws://localhost:2567)
cd cliente && npm install && npm run dev    # juego (http://localhost:5173)
```

Tests del combate: `cd cliente && npm test`.

Sin servidor, el juego funciona en modo solo (así se publica en GitHub Pages).

## Estructura

- `cliente/`: el juego en el navegador (Phaser 3 + TypeScript + Vite).
  - `src/combate/`: el combate táctico por turnos (reglas puras, sin pantalla) y `vista/`, que lo dibuja.
  - `src/campana/`: la campaña sin guion. La IA propone la historia y las reglas deciden. Si no hay IA, improvisa con tablas.
  - `src/dibujo/`: dibuja en el navegador personajes, objetos y escenarios de la campaña.
  - `src/expedicion/`: regiones, rutas, linajes, talentos, botín, subida de nivel y guardado entre combates.
- `arte/`: programas en Python que dibujan las imágenes del combate y del mundo. Al terminar, `ligero.py` reduce su peso.
- `servidor/`: servidor multijugador (Node + Colyseus). Tira los dados y guarda el estado del mundo.

## Licencias de terceros

- Reglas: This work includes material from the System Reference Document 5.2.1 ("SRD 5.2.1") by Wizards of the Coast LLC, available at https://www.dndbeyond.com/srd. The SRD 5.2.1 is licensed under the Creative Commons Attribution 4.0 International License, available at https://creativecommons.org/licenses/by/4.0/legalcode.
- Letras: Cinzel y Alegreya Sans, con licencia SIL Open Font License 1.1 (textos en `arte/ttf/`).
