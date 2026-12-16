import type { Results } from "@mediapipe/holistic";
import type { ModelResult, SignCard } from "../../hooks/useSignClip";

export type Frame = Float32Array;
export type Asset = { file: string; bytes: number; sha256: string };
export type Model = { name: string; labels: string[]; trim: boolean; asset: Asset };
export type Reference = { index: number; name: string; head: number; duration: number; card: SignCard };
export type Manifest = {
  signs: Record<string, Reference[]>;
  references: Asset;
  models: Model[];
  thresholds: Record<string, number>;
  tips: Record<string, string>;
  fingers: Record<string, string>;
  accept: number;
  veto: number;
  near: number;
};
export const visible = (frame: Frame) => Boolean(frame[63] || frame[127]);
export const sample = (frames: Frame[]) =>
  Array.from({ length: 32 }, (_, i) => frames[Math.round((i * (frames.length - 1)) / 31)]);

// Mesmas coordenadas de extract.py. A prévia é espelhada só na tela.
export function landmarks(result: Results, aspect: number) {
  const pose = result.poseLandmarks;
  const hands = [result.leftHandLandmarks, result.rightHandLandmarks];
  const live = { body: false, hands: hands.map((hand) => Boolean(hand?.length)) as [boolean, boolean] };
  const frame = new Float32Array(128);
  const output = { live, frame, nose: 0 };
  if (!pose?.length) return output;
  const [left, right] = pose.slice(11, 13);
  if (Math.min(left.visibility ?? 0, right.visibility ?? 0) < 0.5) return output;
  const scale = Math.hypot((left.x - right.x) * aspect, left.y - right.y);
  if (scale < 0.04) return output;
  live.body = true;
  const cx = (left.x + right.x) / 2,
    cy = (left.y + right.y) / 2;
  if ((pose[0].visibility ?? 0) >= 0.5) output.nose = (pose[0].y - cy) / scale;
  hands.forEach((hand, slot) => {
    if (hand?.length !== 21) return;
    hand.forEach((p, k) =>
      frame.set(
        [((p.x - cx) * aspect) / scale, (p.y - cy) / scale, ((p.z - hand[0].z) * aspect) / scale],
        slot * 64 + k * 3,
      ),
    );
    frame[slot * 64 + 63] = 1;
  });
  return output;
}

function trimRest(frames: Frame[]) {
  const moved = new Set<number>();
  for (const offset of [0, 64]) {
    const seen = frames.filter((row) => row[offset + 63]);
    if (!seen.length) continue;
    frames.forEach((row, i) => {
      const away = (other: Frame) =>
        Math.hypot(row[offset] - other[offset], row[offset + 1] - other[offset + 1]);
      if (row[offset + 63] && Math.min(away(seen[0]), away(seen[seen.length - 1])) > 0.25) moved.add(i);
    });
  }
  return moved.size < 4 ? frames : frames.slice(Math.max(0, Math.min(...moved) - 2), Math.max(...moved) + 3);
}

export function features(clip: Frame[], trim: boolean) {
  const seen = clip.filter(visible);
  const rows = trim ? trimRest(seen) : seen;
  if (rows.length < 4) return null;
  const input = new Float32Array(32 * 132);
  sample(rows).forEach((row, i) => {
    for (const slot of [0, 1]) {
      const start = slot * 64,
        dest = i * 132 + slot * 66;
      if (!row[start + 63]) continue;
      input[dest] = row[start];
      input[dest + 1] = row[start + 1];
      const size = Math.hypot(row[start + 27] - row[start], row[start + 28] - row[start + 1]) + 1e-6;
      for (let k = 0; k < 63; k++) {
        const relative = (row[start + k] - row[start + (k % 3)]) / size;
        input[dest + 2 + k] = Math.max(-3, Math.min(3, relative)) * 0.5;
      }
      input[dest + 65] = 1;
    }
  });
  return { input, used: rows.length };
}

export function rank(
  model: Model,
  logits: Float32Array,
  used: number,
  focus: string[],
  target?: string,
): ModelResult {
  const { labels, name } = model;
  const order = labels.map((_, i) => i).sort((a, b) => logits[b] - logits[a]);
  const allowed = new Set(focus);
  const subset = order.filter((i) => allowed.has(labels[i]));
  const weights = logits.map((value) => Math.exp(value - logits[order[0]]));
  const total = weights.reduce((sum, x) => sum + x, 0);
  const appTotal = Math.max(
    subset.reduce((sum, i) => sum + weights[i], 0),
    1e-12 * total,
  );
  const score = (i: number, sum: number) => Math.round((1e4 * weights[i]) / sum) / 1e4;
  const best = (indices: number[], sum: number) =>
    indices.slice(0, 5).map((i) => ({ label: labels[i], score: score(i, sum) }));
  const index = target ? labels.indexOf(target) : -1;
  const place = (indices: number[]) => indices.filter((i) => logits[i] > logits[index]).length + 1;
  return {
    name,
    used,
    all: best(order, total),
    app: best(subset, appTotal),
    target:
      index < 0
        ? undefined
        : {
            label: labels[index],
            score: score(index, total),
            rank: place(order),
            app_rank: subset.includes(index) ? place(subset) : null,
          },
  };
}
