// Gera os SVGs da landing (pages/assets/arte/) a partir dos desenhos da plataforma.
// Uso, em librAI/: npm run art:landing
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = path.resolve(root, "../pages/assets/arte");
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
const vite = await createServer({ root, configFile: path.join(root, "vite.config.js"), server: { middlewareMode: true }, appType: "custom", logLevel: "error" });
const req = createRequire(path.join(root, "package.json"));
const React = req("react");
const { renderToStaticMarkup } = req("react-dom/server");
const { TrailArt } = await vite.ssrLoadModule("/src/components/flow/TrailArt.tsx");
const { Scene } = await vite.ssrLoadModule("/src/components/flow/scenes/Scenes.tsx");
const { Mascot } = await vite.ssrLoadModule("/src/components/flow/Robot.tsx");
const h = React.createElement;
const clean = s => s.replace(/ class="[^"]*"/g, "").replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg"');
const write = (name, el) => fs.writeFileSync(path.join(out, name + ".svg"), clean(renderToStaticMarkup(el)));
for (const id of ["acordar", "jantar", "sentir", "dormir", "familia", "escola"]) write("trilha-" + id, h(TrailArt, { trailId: id }));
for (const id of ["agua", "dormir", "mae", "fome", "mais", "obrigado", "bom-dia", "beijo"]) {
  try { write("cena-" + id, h(Scene, { signId: id, single: true })); } catch (e) { console.log("sem cena", id); }
}
write("historia-por-favor", h(Scene, { signId: "por-favor" }));
write("mascote", h(Mascot, { still: true }));
await vite.close();
console.log(fs.readdirSync(out).join(" "));
