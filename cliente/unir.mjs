// Junta el juego entero en un solo archivo HTML, fácil de compartir.
//   npm run unir   ->  dist-unico/juego.html
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
const js = readdirSync("dist-unico/assets").find((f) => f.endsWith(".js"));
const codigo = readFileSync(`dist-unico/assets/${js}`, "utf8").replaceAll("</script", "<\\/script");
const html = readFileSync("dist-unico/index.html", "utf8")
  .replace(/\s*<script type="module"[^>]*><\/script>/, "")
  .replace("</title>", "</title>\n    <link rel=\"artifact-thumbnail\" href=\"thumb.png\" />")
  .replace("</body>", () => `<script type="module">${codigo}</script>\n  </body>`);
writeFileSync("dist-unico/juego.html", html);
console.log("dist-unico/juego.html", (html.length / 1e6).toFixed(1), "MB");
