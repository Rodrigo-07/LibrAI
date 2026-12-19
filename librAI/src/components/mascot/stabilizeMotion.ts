import type { SignMotion } from "./robot3d";

const cache = new WeakMap<SignMotion, SignMotion>();

// Filtra o clipe antes da reprodução. Uma janela simétrica mantém o tempo do
// vídeo, inclusive em câmera lenta. Cada mão tem suas próprias interrupções.
export function stabilizeMotion(source: SignMotion): SignMotion {
  const cached = cache.get(source);
  if (cached) return cached;
  const { fps, unit } = source;
  const frames = source.frames.map(([left, right, body]): SignMotion["frames"][number] => [left, right, body]);
  const radius = Math.max(1, Math.round(fps * 0.14));
  for (const slot of [0, 1] as const) {
    const hands = frames.map(frame => frame[slot]);
    // Uma falha isolada do rastreador não deve levar o braço ao repouso.
    for (let i = 1; i < hands.length - 1; i++) {
      const a = hands[i - 1], b = hands[i + 1];
      if (!hands[i] && a && b) hands[i] = a.map((v, k) => (v + b[k]) / 2);
    }
    hands.forEach((hand, i) => {
      if (!hand) return;
      const sum = hand.slice();
      let wristWeight = 1, shapeWeight = 1;
      for (const direction of [-1, 1]) {
        for (let step = 1; step <= radius; step++) {
          const other = hands[i + step * direction];
          if (!other) break;
          const time = step / fps;
          // O pulso percorre distâncias maiores que os dedos. Filtrar os dedos
          // em relação ao pulso preserva a abertura da mão durante o percurso.
          const distance = Math.hypot(other[0] - hand[0], other[1] - hand[1]) * unit;
          const wrist = Math.exp(-0.5 * ((time / 0.075) ** 2 + (distance / 0.16) ** 2));
          const shape = Math.exp(-0.5 * (time / 0.075) ** 2);
          wristWeight += wrist;
          shapeWeight += shape;
          for (let k = 0; k < sum.length; k++) {
            const c = k % 3;
            sum[k] += k < 3 ? other[k] * wrist : (other[k] - other[c] + hand[c]) * shape;
          }
        }
      }
      for (let c = 0; c < 3; c++) sum[c] /= wristWeight;
      for (let k = 3; k < sum.length; k++) sum[k] = sum[k] / shapeWeight - hand[k % 3] + sum[k % 3];
      frames[i][slot] = sum;
    });
  }
  const result = { ...source, frames };
  cache.set(source, result);
  return result;
}
