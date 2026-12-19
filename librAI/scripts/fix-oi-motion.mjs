// Após export_robot_signs.py, restaura as poses do clipe específico de Oi.
// Os quadros-chave são da própria gravação, em coordenadas relativas ao pulso.
import { readFileSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";

const file = new URL("../public/robo-sinais/oi.json", import.meta.url);
const clip = JSON.parse(readFileSync(file, "utf8"));
assert.equal(clip.video, "Oi_Articulador1.mp4");
assert.equal(clip.frames.length, 60);
assert.equal(clip.fps, 14.985);

const hands = clip.frames.map(frame => frame[1]);
const shape = hands.map(hand => hand.map((value, k) => value - hand[k % 3]));
// Repouso, subida, primeira configuração, abertura do mindinho e retorno.
// Cada intervalo mantém a pose enquanto o pulso segue o percurso gravado.
const poses = [[0, 2, 0], [6, 6, 6], [11, 18, 12], [30, 42, 36], [47, 47, 47], [54, 59, 56]];
const resting = clip.frames[36][0];
clip.frames.forEach((frame, i) => {
  frame[0] = resting;
  const next = poses.findIndex(([, end]) => i <= end);
  const [start, , to] = poses[next];
  const [, end, from] = poses[Math.max(0, next - 1)];
  const t = i >= start ? 1 : (i - end) / (start - end);
  const blend = t * t * (3 - 2 * t);
  const anchor = i >= 35 && i <= 40 ? hands[36] : hands[i];
  frame[1] = shape[from].map((v, k) => anchor[k % 3] + Math.round(v + (shape[to][k] - v) * blend));
});
writeFileSync(file, JSON.stringify(clip));
