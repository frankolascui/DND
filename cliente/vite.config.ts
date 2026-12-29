import { defineConfig } from "vite";

// base "./" hace que las rutas sean relativas. Así el juego funciona
// tanto en local como en GitHub Pages (que lo sirve en /dnd/).
// Con `npm run unir` las imágenes van dentro del propio código.
export default defineConfig(({ mode }) => ({
  base: "./",
  build: mode === "unico"
    ? { outDir: "dist-unico", assetsInlineLimit: 100_000_000, chunkSizeWarningLimit: 9000 }
    : { chunkSizeWarningLimit: 2000 },
}));
