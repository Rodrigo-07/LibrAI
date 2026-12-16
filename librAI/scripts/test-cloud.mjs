import { createClient } from "@supabase/supabase-js";
import { createRequire } from "node:module";
import { parseEnv } from "node:util";
import { readFileSync } from "node:fs";
import { randomUUID, createHash } from "node:crypto";
import assert from "node:assert/strict";
const puppeteer = createRequire(
  new URL("../../video/package.json", import.meta.url),
)("puppeteer-core");
const env = parseEnv(
  readFileSync(new URL("../../.env", import.meta.url), "utf8"),
);
const endpoint = env.VITE_SUPABASE_URL,
  root = process.env.LIBRAI_URL || "http://127.0.0.1:5194/plataforma/";
assert(/^https:\/\/[a-z0-9]+\.supabase\.co\/?$/.test(endpoint));
assert(
  [
    "http://127.0.0.1:5194/plataforma/",
    "https://rodrigo-07.github.io/LibrAI/plataforma/",
  ].includes(root),
);
const options = {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false,
  },
};
const admin = createClient(endpoint, env.SUPABASE_SECRET_KEY, options).auth
  .admin;
const ids = [];
const browser = await puppeteer.launch({
  executablePath:
    process.env.CHROME ||
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const check = ({ data, error }) => {
  if (error) throw Error(error.code || "API");
  return data;
};
async function account(role) {
  const email = "librai-" + randomUUID() + "@example.com";
  const password = randomUUID() + "A!";
  const context = await browser.createBrowserContext(),
    page = await context.newPage();
  page.setDefaultTimeout(18000);
  page.on("pageerror", (e) => console.log(e.message.slice(0, 100)));
  page.on("response", (r) => {
    if (r.status() >= 400) console.log(new URL(r.url()).pathname, r.status());
  });
  page.on("dialog", (d) => d.accept());
  if (role === "family") await page.emulate(puppeteer.KnownDevices["Pixel 5"]);
  await page.goto(root + "#conta");
  const click = async (label) => {
    const btn = await page.waitForFunction(
      (t) =>
        [...document.querySelectorAll("button")].find(
          (x) => x.innerText.trim() === t && !x.disabled,
        ),
      {},
      label,
    );
    await btn.asElement().click();
  };
  const see = (text) =>
    page.waitForFunction((t) => document.body.innerText.includes(t), {}, text);
  await page.waitForSelector("input[type=email]");
  if (role === "school") {
    await page.click("fieldset button:nth-of-type(2)");
    await page.type('input[maxlength="120"]', "Escola teste");
  }
  await page.type('input[autocomplete="name"]', "Teste");
  await page.type("input[type=email]", email);
  await page.type("input[type=password]", password);
  const signup = page.waitForResponse(
    (r) =>
      r.url().includes("/auth/v1/signup") && r.request().method() === "POST",
  );
  await page.click("form button[type=submit]");
  const res = await signup;
  const info = await res.json();
  if (!res.ok) throw Error("Cadastro " + res.status + " " + info.error_code);
  const user = info.user ?? info;
  assert.equal(
    user.email,
    createHash("sha256").update(email).digest("hex").slice(0, 48) +
      "@contas.librai.invalid",
  );
  ids.push(user.id);
  await see("Olá, Teste");
  await click("Sair da conta");
  await see("Já tenho conta");
  await click("Já tenho conta");
  await page.type("input[type=email]", email);
  await page.type("input[type=password]", password);
  await click("Entrar");
  await see("Olá, Teste");
  const api = async (op, data = {}) =>
    page.evaluate(
      async (endpoint, key, op, data) => {
        const token = JSON.parse(
          localStorage.getItem("librai.cloud.session"),
        ).access_token;
        const r = await fetch(endpoint + "/rest/v1/rpc/librai", {
          method: "POST",
          headers: {
            apikey: key,
            Authorization: "Bearer " + token,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ op, data }),
        });
        return { status: r.status, body: await r.json() };
      },
      endpoint,
      env.VITE_SUPABASE_PUBLISHABLE_KEY,
      op,
      data,
    );
  return { page, click, see, api };
}
try {
  const school = await account("school"),
    family = await account("family");
  console.log("Login família e escola");
  const code = (await school.api("me")).body.school.code;
  assert(code?.length === 12);
  const { page, click, see, api } = family;
  await page.type("input:not([type])", "Lua");
  await click("Adicionar");
  await see("Lua");
  const child_id = (await api("me")).body.children[0].id;
  const state = { signs: { leite: { fazer: "camera" } } };
  assert.equal((await api("save", { child_id, state })).status, 200);
  const attempt = {
    mode: "learn",
    passed: true,
    issues: [],
    score: 92,
    source: "camera",
  };
  for (const target of [
    { child_id, sign_id: "leite" },
    { child_id: null, sign_id: "adulto" },
  ])
    assert.equal((await api("attempt", { ...attempt, ...target })).status, 200);
  await page.reload();
  await see("Lua");
  assert.deepEqual((await api("get", { child_id })).body.state, state);
  assert((await school.api("get", { child_id })).status >= 400);
  await page.type('input[aria-label="Código da escola"]', code);
  await click("Vincular");
  await see("Parar de compartilhar");
  const result = (await school.api("overview")).body.families[0].children[0]
    .summary;
  assert.equal(result.attempts, 1);
  assert.equal(result.recent[0].sign_id, "leite");
  await school.page.goto(root);
  await school.page.reload();
  await school.see("Família de Teste");
  await click("Parar de compartilhar");
  await see("Vincular");
  assert.equal((await school.api("overview")).body.families.length, 0);
  console.log("Progresso, isolamento, painel, vínculo e revogação");
  const checks = await page.evaluate(
    async (endpoint, key) => {
      async function ask(task, input, authenticated = true) {
        const jwt = JSON.parse(
          localStorage.getItem("librai.cloud.session"),
        ).access_token;
        const r = await fetch(endpoint + "/functions/v1/librai", {
          method: "POST",
          headers: {
            apikey: key,
            ...(authenticated ? { Authorization: "Bearer " + jwt } : {}),
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ task, input }),
        });
        return [task, r.status, (await r.json()).source];
      }
      return [
        await ask("coach", {}, false),
        await ask("coach", { category: "location.low", audience: "family" }),
        await ask("chat", [{ who: "crianca", signs: ["leite"] }]),
        await ask("tutor", [{ role: "user", text: "Como praticar leite?" }]),
        await ask("phrase", [{ who: "pessoa", text: "Como vai?" }]),
      ];
    },
    endpoint,
    env.VITE_SUPABASE_PUBLISHABLE_KEY,
  );
  console.log(checks);
  assert.equal(checks[0][1], 401);
  assert(checks.slice(1).every((row) => row[1] === 200));
  await click("Sair da conta");
  await see("Já tenho conta");
  const block = page.waitForResponse(
    (r) =>
      r.url().includes("/storage/v1/object/") &&
      r.url().includes("librai-frases") &&
      r.status() === 200,
  );
  await page.goto(root + "#conversa-frases");
  await see("42.330");
  await see("Legenda do trecho");
  await block;
  await page.waitForFunction(
    () =>
      (document.body.innerText.includes("O robô está sinalizando") ||
        document.body.innerText.includes("Sua vez de escrever")) &&
      document.querySelector("#robot-says"),
  );
  assert(
    !(await page.evaluate(() =>
      document.body.innerText.includes("Não foi possível carregar"),
    )),
  );
  console.log("Saída e conversa com frases");
} finally {
  for (const id of ids) check(await admin.deleteUser(id));
  console.log("Contas de teste removidas", ids.length);
  await browser.close();
}
