import { readFileSync, existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

// Somente os arquivos necessários ao Holistic de complexidade 1.
const root = fileURLToPath(new URL("../", import.meta.url));
const input = join(root, ".temporal");
const holistic = join(root, "node_modules/@mediapipe/holistic");
export const hasModels = existsSync(join(input, "manifest.json"));

export function temporalAssets() {
  const manifest = JSON.parse(readFileSync(join(input, "manifest.json"), "utf8"));
  const files = new Map();
  for (const name of [
    "manifest.json",
    manifest.references.file,
    ...manifest.models.map((model) => model.asset.file),
  ]) {
    files.set("temporal/" + name, join(input, name));
  }
  for (const name of readdirSync(holistic)) {
    if (name.startsWith("holistic") || name === "pose_landmark_full.tflite") {
      files.set("temporal/holistic/" + name, join(holistic, name));
    }
  }
  return {
    name: "librai-temporal",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const name = req.url.split("?")[0].slice(1);
        const path = files.get(name);
        if (!path) return next();
        const type = name.endsWith(".js")
          ? "text/javascript"
          : name.endsWith(".wasm")
            ? "application/wasm"
            : "application/octet-stream";
        res.setHeader("Content-Type", type);
        res.end(readFileSync(path));
      });
    },
    generateBundle() {
      for (const [fileName, path] of files) {
        this.emitFile({ type: "asset", fileName, source: readFileSync(path) });
      }
    },
  };
}
