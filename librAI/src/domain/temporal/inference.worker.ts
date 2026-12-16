import { features, rank, type Asset, type Frame, type Manifest } from "./features";
import { analyse, judge } from "./feedback";
import type { ClipResult, ModelResult } from "../../hooks/useSignClip";
import type { InferenceSession } from "onnxruntime-web";
import wasmUrl from "onnxruntime-web/ort-wasm-simd-threaded.wasm?url";
import gpuUrl from "onnxruntime-web/ort-wasm-simd-threaded.asyncify.wasm?url";

type Init = { type: "init"; base: string; manifest: Manifest; gpu: boolean };
type Attempt = {
  type: "analyse";
  frames: Frame[];
  noses: number[];
  focus: string[];
  target?: string;
  sign?: string;
};
let config: Manifest;
let base: string;
let backend: "wasm" | "webgpu";
let ort: typeof import("onnxruntime-web");
let references: Float32Array;
const sessions: InferenceSession[] = [];

// A chave contém o hash do conteúdo. Um cache sem espaço não impede a prática.
async function asset(info: Asset) {
  const url = new URL(info.file, base).href;
  const cache = await self.caches?.open("librai-temporal-v1").catch(() => undefined);
  const saved = await cache?.match(url).catch(() => undefined);
  async function read(response: Response) {
    if (!response.ok) return null;
    const bytes = await response.arrayBuffer();
    if (bytes.byteLength !== info.bytes) return null;
    const hash = await crypto.subtle.digest("SHA-256", bytes);
    const hex = Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, "0")).join("");
    return hex === info.sha256 ? bytes : null;
  }
  const cached = saved && (await read(saved));
  if (cached) return cached;
  const bytes = await read(await fetch(url, { cache: "reload" }));
  if (!bytes) throw Error("Arquivo de reconhecimento incompleto.");
  await cache?.put(url, new Response(bytes)).catch(() => undefined);
  return bytes;
}

async function initialize(request: Init) {
  base = request.base;
  config = request.manifest;
  const gpu = request.gpu && "gpu" in navigator;
  ort = gpu ? await import("onnxruntime-web/webgpu") : await import("onnxruntime-web/wasm");
  ort.env.wasm.numThreads = 1;
  ort.env.wasm.wasmPaths = { wasm: new URL(gpu ? gpuUrl : wasmUrl, self.location.href).href };
  backend = gpu ? "webgpu" : "wasm";
  references = new Float32Array(await asset(config.references));
  for (const model of config.models) {
    const bytes = await asset(model.asset);
    const create = () =>
      ort.InferenceSession.create(bytes, {
        executionProviders: backend === "webgpu" ? ["webgpu", "wasm"] : ["wasm"],
      });
    try {
      sessions.push(await create());
    } catch (error) {
      if (backend === "wasm") throw error;
      backend = "wasm";
      sessions.push(await create());
    }
  }
  self.postMessage({ type: "ready", backend });
}
async function analyseClip(request: Attempt) {
  const { frames, focus, sign, target, noses } = request;
  const timeline = frames.map((row) => row[63] + 2 * row[127]);
  const models: ModelResult[] = [];
  const inputs = new Map<boolean, ReturnType<typeof features>>();
  for (const [index, model] of config.models.entries()) {
    if (!inputs.has(model.trim)) inputs.set(model.trim, features(frames, model.trim));
    const prepared = inputs.get(model.trim);
    if (!prepared) {
      models.push({ name: model.name, error: "Poucos instantes com mão para formar um sinal." });
      continue;
    }
    const clip = new ort.Tensor("float32", prepared.input, [1, 32, 132]);
    const { logits } = await sessions[index].run({ clip });
    models.push(rank(model, logits.data as Float32Array, prepared.used, focus, target));
    logits.dispose();
    clip.dispose();
  }
  const result: ClipResult = {
    instants: frames.length,
    with_hands: timeline.filter(Boolean).length,
    timeline,
    models,
  };
  if (sign && config.signs[sign]) {
    result.feedback = analyse(config, references, sign, frames, noses);
    result.verdict = judge(models[0], result.feedback, config);
  }
  self.postMessage({ type: "result", result });
}
self.onmessage = async ({ data }: MessageEvent<Init | Attempt>) => {
  try {
    if (data.type === "init") await initialize(data);
    else await analyseClip(data);
  } catch (error) {
    console.error("Reconhecimento local", error);
    self.postMessage({ type: "error" });
  }
};
