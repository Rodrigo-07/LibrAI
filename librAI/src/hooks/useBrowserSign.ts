import { useCallback, useEffect, useRef, useState } from "react";

// Reconhecimento no próprio navegador, usado na versão publicada no Pages, onde
// não há API. Usa o MediaPipe Hands e o MLP servidos pelo site em ../assets/
// (os mesmos da trilha Fazenda). Os quadros não saem do dispositivo.
// Devolve o mesmo formato de useWebSocketSign.

const ASSETS: string = (import.meta as any).env?.VITE_SIGN_ASSETS || "../assets/";
const MIN_SCORE = 0.65;   // escore mínimo de uma previsão
const STABLE = 3;         // previsões iguais seguidas para mostrar a letra

type Point = { x: number; y: number; z: number };
type Classifier = (features: number[]) => { letter: string; score: number };

function makeClassifier({ layers, labels }: { layers: [number, number][]; labels: string[] }, weights: Float32Array): Classifier {
  let offset = 0;
  const network = layers.map(([inputs, outputs]) => {
    const matrix = weights.subarray(offset, offset + inputs * outputs);
    offset += inputs * outputs;
    const bias = weights.subarray(offset, offset + outputs);
    offset += outputs;
    return { inputs, outputs, matrix, bias };
  });
  if (offset !== weights.length) throw new Error("Pesos incompletos");
  return features => {
    let values: ArrayLike<number> = features;
    network.forEach((layer, index) => {
      const sums = Float64Array.from(layer.bias);
      for (let i = 0; i < layer.inputs; i++)
        for (let j = 0; j < layer.outputs; j++) sums[j] += values[i] * layer.matrix[i * layer.outputs + j];
      if (index < network.length - 1) for (let j = 0; j < sums.length; j++) sums[j] = Math.max(0, sums[j]);
      values = sums;
    });
    const logits = Array.from(values);
    const max = Math.max(...logits);
    const total = logits.reduce((sum, logit) => sum + Math.exp(logit - max), 0);
    return { letter: labels[logits.indexOf(max)], score: 1 / total };
  };
}

// Centraliza no pulso e normaliza pela maior distância ao pulso no plano da imagem.
function normalizeHand(points: Point[]) {
  const wrist = points[0];
  const centered = points.map(p => [p.x - wrist.x, p.y - wrist.y, p.z - wrist.z]);
  const span = Math.max(...centered.map(([x, y]) => Math.hypot(x, y))) || 1;
  return centered.flat().map(v => v / span);
}

// Carrega o detector e o modelo uma vez por visita.
let ready: Promise<{ hands: any; classify: Classifier }> | null = null;

function loadScript(src: string) {
  return new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = src;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Falha ao carregar " + src));
    document.head.appendChild(script);
  });
}

function load() {
  ready ??= (async () => {
    const base = new URL(ASSETS, document.baseURI);
    const handsBase = new URL("hands/", base);
    const [model, weights] = await Promise.all([
      fetch(new URL("mlp/model.json", base)).then(r => r.json()),
      fetch(new URL("mlp/weights.bin", base)).then(r => r.arrayBuffer()),
      (window as any).Hands ? Promise.resolve() : loadScript(new URL("hands.js", handsBase).href),
    ]);
    const classify = makeClassifier(model, new Float32Array(weights));
    const hands = new (window as any).Hands({ locateFile: (file: string) => new URL(file, handsBase).href });
    hands.setOptions({ maxNumHands: 1, modelComplexity: 1, selfieMode: false, minDetectionConfidence: 0.5, minTrackingConfidence: 0.5 });
    await hands.initialize();
    return { hands, classify };
  })();
  ready.catch(() => { ready = null; });
  return ready;
}

export function useBrowserSign() {
  const [letter, setLetter] = useState("");
  const [hand, setHand] = useState<boolean | null>(null);
  const [received, setReceived] = useState(false);
  const [wsState, setWsState] = useState<"DISCONNECTED" | "CONNECTED" | "ERROR">("DISCONNECTED");
  const engine = useRef<{ hands: any; classify: Classifier } | null>(null);
  const busy = useRef(false);
  const streak = useRef<{ letter: string | null; count: number }>({ letter: null, count: 0 });

  useEffect(() => {
    let alive = true;
    load().then(loaded => {
      if (!alive) return;
      engine.current = loaded;
      loaded.hands.onResults((result: any) => {
        if (!alive) return;
        const points: Point[] | undefined = result.multiHandLandmarks?.[0];
        const prediction = points ? loaded.classify(normalizeHand(points)) : null;
        const guess = prediction && prediction.score >= MIN_SCORE ? prediction.letter : null;
        const s = streak.current;
        s.count = guess && guess === s.letter ? s.count + 1 : 1;
        s.letter = guess;
        setReceived(true);
        setHand(Boolean(points));
        setLetter(guess && s.count >= STABLE ? guess : "");
      });
      setWsState("CONNECTED");
    }).catch(error => {
      console.error("Reconhecimento no navegador indisponível:", error);
      if (alive) setWsState("ERROR");
    });
    return () => { alive = false; };
  }, []);

  const sendFrame = useCallback((blob: Blob) => {
    const loaded = engine.current;
    if (!loaded || busy.current) return;
    busy.current = true;
    createImageBitmap(blob)
      .then(image => Promise.resolve(loaded.hands.send({ image })).finally(() => image.close()))
      .catch(() => {})
      .finally(() => { busy.current = false; });
  }, []);

  return { letter, hand, received, latency: null as number | null, wsState, sendFrame };
}
