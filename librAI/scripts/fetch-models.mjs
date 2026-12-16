import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const { base, digest } = JSON.parse(await readFile(new URL("./models.json", import.meta.url)));
const output = fileURLToPath(new URL("../.temporal/", import.meta.url));
async function download(file, sha256, bytes) {
  if (!/^[a-z0-9.-]+$/.test(file) || file.startsWith(".")) throw Error("Nome de arquivo inválido");
  const response = await fetch(base + file, { redirect: "error", signal: AbortSignal.timeout(90000) });
  if (!response.ok) throw Error(file + " HTTP " + response.status);
  const data = Buffer.from(await response.arrayBuffer());
  if ((bytes && data.length !== bytes) || createHash("sha256").update(data).digest("hex") !== sha256)
    throw Error("Falha de integridade em " + file);
  return data;
}

const manifest = await download("manifest.json", digest);
const { models, references } = JSON.parse(manifest);
if (models.length !== 3) throw Error("Esperados três modelos");
await mkdir(output, { recursive: true });
for (const { file, sha256, bytes } of [references, ...models.map((m) => m.asset)]) {
  await writeFile(join(output, file), await download(file, sha256, bytes));
  console.log("Verificado", file);
}
await writeFile(join(output, "manifest.json"), manifest);
