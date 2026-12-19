import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { stabilizeMotion } from "../src/components/mascot/stabilizeMotion.ts";

// Variação da velocidade das pontas dos dedos em relação ao pulso.
function jitter(hands) {
  let total = 0;
  for (const tip of [4, 8, 12, 16, 20]) {
    for (let c = 0; c < 3; c++) {
      const offsets = hands.map(h => h[tip * 3 + c] - h[c]);
      for (let i = 2; i < offsets.length; i++) {
        total += (offsets[i] - 2 * offsets[i - 1] + offsets[i - 2]) ** 2;
      }
    }
  }
  return Math.sqrt(total);
}

for (const id of ["fome", "agua", "mais", "por-favor", "obrigado", "acabar"]) {
  test(`Hora de comer — ${id}`, () => {
    const json = readFileSync(new URL(`../public/robo-sinais/${id}.json`, import.meta.url), "utf8");
    const source = JSON.parse(json);
    const result = stabilizeMotion(source);
    assert.deepEqual(source, JSON.parse(json));
    assert.equal(result.frames.length, source.frames.length);
    assert.equal(result.start, source.start);
    assert.equal(result.fps, source.fps);
    for (const slot of [0, 1]) {
      const before = source.frames.map(f => f[slot]);
      const after = result.frames.map(f => f[slot]);
      assert.ok(after.every(h => h.length === 63 && h.every(Number.isFinite)));
      assert.ok(jitter(after) < jitter(before) * 0.8);
      for (const c of [0, 1]) {
        const span = hands => Math.max(...hands.map(h => h[c])) - Math.min(...hands.map(h => h[c]));
        assert.ok((span(before) - span(after)) * source.unit < 0.09);
      }
    }
  });
}

test("Recupera uma perda isolada sem misturar mãos nem preencher pausas", () => {
  const hand = Array.from({length: 63}, (_, i) => i % 3 === 2 ? 0 : i);
  const frames = [hand, null, hand, null, null, hand].map(h => [h, null, null]);
  const out = stabilizeMotion({frames, fps: 15, unit: 0.001});
  assert.ok(out.frames[1][0].every((v, i) => Math.abs(v - hand[i]) < 1e-8));
  assert.ok(out.frames.every(f => f[1] === null));
  assert.deepEqual(out.frames.slice(3, 5), frames.slice(3, 5));
});
