// Execute após build:pages e browser_cases.py. O servidor estático serve somente pages/.
import { createRequire } from "node:module";
import { readFileSync, readdirSync } from "node:fs";
import assert from "node:assert/strict";
const requireVideo = createRequire(new URL("../../video/package.json", import.meta.url));
const puppeteer = requireVideo("puppeteer-core");
const root = new URL("../../pages/plataforma/assets/", import.meta.url);
const name = readdirSync(root).find((file) => file.startsWith("inference.worker-"));
assert(name, "Gere o build com os modelos exportados.");
const lines = readFileSync(process.argv[2], "utf8").trim().split("\n");
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
});
try {
  const page = await browser.newPage();
  await page.goto(process.env.LIBRAI_URL || "http://127.0.0.1:5194/plataforma/");
  const backend = await page.evaluate(async (name) => {
    const base = new URL("temporal/", document.baseURI).href;
    const manifest = await (await fetch(base + "manifest.json")).json();
    const worker = new Worker("assets/" + name, { type: "module" });
    window.ask = (data) =>
      new Promise((resolve, reject) => {
        const timeout = setTimeout(() => reject(Error("Sem resposta do worker")), 30000);
        worker.onmessage = (e) => {
          clearTimeout(timeout);
          if (e.data.type === "error") reject(Error("Erro de inferência"));
          else resolve(e.data);
        };
        worker.onerror = (e) => reject(Error(e.message));
        worker.postMessage(data);
      });
    return (await window.ask({ type: "init", manifest, base, gpu: location.search.includes("webgpu=1") }))
      .backend;
  }, name);
  console.log(backend);
  const counters = { ranking: 0, target: 0, verdict: 0, issues: 0, scores: 0 };
  const times = [];
  let maxError = 0;
  for (const line of lines) {
    const sample = JSON.parse(line);
    const { models, verdict, issues, scores, ...input } = sample;
    const { result, ms } = await page.evaluate(async (data) => {
      const start = performance.now();
      const { result } = await window.ask({
        ...data,
        type: "analyse",
        frames: data.frames.map((row) => new Float32Array(row)),
      });
      delete result.feedback?.replay;
      return { result, ms: performance.now() - start };
    }, input);
    times.push(ms);
    assert.equal(result.models.length, models.length);
    models.forEach((expected, i) => {
      const actual = result.models[i];
      assert.equal(actual.name, expected.name);
      assert.equal(actual.used, expected.used);
      for (const group of ["app", "all"]) {
        if (actual[group][0].label !== expected[group][0].label) counters.ranking++;
        maxError = Math.max(maxError, Math.abs(actual[group][0].score - expected[group][0].score));
      }
      if (
        actual.target?.app_rank !== expected.target?.app_rank ||
        actual.target?.rank !== expected.target?.rank
      )
        counters.target++;
    });
    if (result.verdict !== verdict) counters.verdict++;
    if (result.feedback.issues.map((x) => x.code).join() !== issues.join()) counters.issues++;
    if (Object.keys(scores).some((key) => result.feedback.scores[key] !== scores[key])) counters.scores++;
  }
  console.log({
    samples: lines.length,
    counters,
    maxError,
    medianMs: times.sort((a, b) => a - b)[Math.floor(times.length / 2)],
  });
  assert(lines.length > 0 && maxError <= 0.00011);
  assert.deepEqual(Object.values(counters), [0, 0, 0, 0, 0]);
} finally {
  await browser.close();
}
