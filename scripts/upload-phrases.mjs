// Envia somente movimentos públicos já compactados, sem dados da aplicação.
import { parseEnv } from "node:util";
import { readFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { setTimeout as wait } from "node:timers/promises";
const config = parseEnv(readFileSync(".env", "utf8"));
const base = new URL("/storage/v1/", config.VITE_SUPABASE_URL);
if (!/^https:\/\/[a-z0-9]+\.supabase\.co\/$/.test(base.origin + "/"))
  throw Error("Projeto inválido");
const bucket = "librai-frases";
const dir = process.argv[2];
const files = readdirSync(dir).filter((name) =>
  /^[a-f0-9]{64}\.bin$/.test(name),
);
const request = (path, method = "GET", body, type = "application/json") =>
  fetch(new URL(path, base), {
    method,
    body,
    redirect: "error",
    signal: AbortSignal.timeout(60000),
    headers: { apikey: config.SUPABASE_SECRET_KEY, "Content-Type": type },
  });
const list = await request("bucket");
if (!list.ok) throw Error("Storage indisponível");
const existing = (await list.json()).find((b) => b.name === bucket);
if (!existing) {
  const r = await request(
    "bucket",
    "POST",
    JSON.stringify({
      name: bucket,
      id: bucket,
      public: true,
      allowed_mime_types: ["application/octet-stream"],
      file_size_limit: 5242880,
    }),
  );
  if (!r.ok) throw Error("Criação do bucket " + r.status);
} else if (!existing.public) throw Error("Bucket privado");
const hash = (data) => createHash("sha256").update(data).digest("hex") + ".bin";
let count = 0;
async function upload() {
  while (files.length) {
    const file = files.pop(),
      data = readFileSync(dir + "/" + file);
    if (hash(data) !== file) throw Error(file);
    const path = "object/" + bucket + "/" + file;
    for (let i = 0; i < 5; i++) {
      try {
        const r = await request(path, "POST", data, "application/octet-stream");
        if (r.ok) break;
        if (
          [400, 409].includes(r.status) &&
          hash(Buffer.from(await (await request(path)).arrayBuffer())) === file
        )
          break;
        throw Error("Storage " + r.status);
      } catch (err) {
        if (i === 4) throw err;
        await wait(1000 * (i + 1));
      }
    }
    if (++count % 50 === 0) console.log(count);
  }
}
await Promise.all(Array.from({ length: 6 }, upload));
console.log(count, "blocos");
