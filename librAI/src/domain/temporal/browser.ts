import type { Holistic, Results } from "@mediapipe/holistic";
import { landmarks, type Frame, type Manifest } from "./features";
import type { ClipResult, Live } from "../../hooks/useSignClip";

const base = new URL(import.meta.env.BASE_URL + "temporal/", document.baseURI).href;
const directory = base + "holistic/";
let script: Promise<void> | undefined;
async function detector() {
  if (!script) {
    script = new Promise<void>((resolve, reject) => {
      const tag = document.createElement("script");
      tag.src = directory + "holistic.js";
      tag.onload = () => resolve();
      tag.onerror = () => {
        script = undefined;
        reject(Error("Falha ao carregar o detector."));
      };
      document.head.append(tag);
    });
  }
  await script;
  const Constructor = (window as unknown as { Holistic: typeof Holistic }).Holistic;
  const instance = new Constructor({ locateFile: (file) => directory + file });
  instance.setOptions({ modelComplexity: 1, selfieMode: false, smoothLandmarks: true });
  return instance;
}

type Handlers = {
  ready: (manifest: Manifest) => void;
  live: (state: Live) => void;
  result: (result: ClipResult) => void;
  error: () => void;
};

export function browserSession(compare: boolean, handlers: Handlers) {
  const worker = new Worker(new URL("./inference.worker.ts", import.meta.url), { type: "module" });
  const abort = new AbortController();
  let active = true;
  let tracker: Promise<Holistic> | undefined;
  let processing: Promise<void> | undefined;
  let recording: { frames: Frame[]; noses: number[] } | null = null;
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d")!;
  function close() {
    if (!active) return;
    active = false;
    recording = null;
    abort.abort();
    worker.terminate();
    void Promise.resolve(processing)
      .catch(() => {})
      .then(async () => {
        const model = await tracker;
        await model?.close();
      })
      .catch(() => {});
  }
  function fail(error: unknown) {
    if (!active) return;
    console.warn("Reconhecimento indisponível", error);
    close();
    handlers.error();
  }
  worker.onerror = fail;
  worker.onmessageerror = fail;
  async function init() {
    const response = await fetch(base + "manifest.json", { signal: abort.signal, cache: "no-cache" });
    if (!response.ok) throw Error("Modelos indisponíveis");
    const manifest: Manifest = await response.json();
    if (!active) return;
    if (!compare) manifest.models = manifest.models.slice(0, 1);
    worker.onmessage = ({ data }) => {
      if (!active) return;
      if (data.type === "ready") handlers.ready(manifest);
      else if (data.type === "result") handlers.result(data.result);
      else fail(data.type);
    };
    worker.postMessage({
      type: "init",
      manifest,
      base,
      gpu: new URLSearchParams(location.search).get("webgpu") === "1",
    });
  }
  void init().catch(fail);

  async function process(blob: Blob, clip: typeof recording) {
    tracker ??= detector();
    const model = await tracker;
    if (!active) return;
    const image = await createImageBitmap(blob);
    const aspect = image.width / image.height;
    if (canvas.width !== 640) canvas.width = 640;
    const height = Math.round(640 / aspect);
    if (canvas.height !== height) canvas.height = height;
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    image.close();
    if (!active) return;
    model.onResults((result: Results) => {
      if (!active) return;
      const { live, frame, nose } = landmarks(result, aspect);
      if (clip && clip.frames.length < 240) {
        clip.frames.push(frame);
        clip.noses.push(nose);
      }
      handlers.live(live);
    });
    await model.send({ image: canvas });
  }

  return {
    close,
    frame(blob: Blob) {
      // Em aparelhos lentos jamais acumule uma fila de vídeo na memória.
      if (!active || processing) return;
      processing = process(blob, recording)
        .catch(fail)
        .finally(() => {
          processing = undefined;
        });
    },
    start() {
      recording = { frames: [], noses: [] };
    },
    cancel() {
      recording = null;
    },
    async finish(target: string | undefined, focus: string[], sign?: string) {
      const clip = recording;
      recording = null;
      await processing;
      if (!active) return;
      if (!clip) {
        handlers.error();
        return;
      }
      worker.postMessage(
        { type: "analyse", ...clip, target, focus, sign },
        clip.frames.map((f) => f.buffer),
      );
    },
  };
}
