import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
const env = parseEnv(readFileSync(".env", "utf8"));
const project = new URL(env.VITE_SUPABASE_URL).hostname.split(".")[0];
const site = "https://rodrigo-07.github.io/LibrAI/plataforma/";
if (!/^[a-z]{20}$/.test(project) || !env.SUPABASE_ACCESS_TOKEN)
  throw Error("Confira o projeto e o token");
async function manage(path, method = "GET", body) {
  const multipart = body instanceof FormData;
  const r = await fetch(
    "https://api.supabase.com/v1/projects/" + project + "/" + path,
    {
      method,
      redirect: "error",
      headers: {
        Authorization: "Bearer " + env.SUPABASE_ACCESS_TOKEN,
        ...(multipart ? {} : { "Content-Type": "application/json" }),
      },
      body: multipart ? body : JSON.stringify(body),
    },
  );
  console.log(method, path, r.status);
  if (!r.ok) throw Error("Falha na API de gerenciamento");
  return r.json().catch(() => null);
}
const auth = await manage("config/auth");
if (process.argv.includes("--email-login")) {
  const hook = "pg-functions://postgres/librai/before_signup";
  if (
    auth.hook_before_user_created_enabled &&
    auth.hook_before_user_created_uri !== hook
  )
    throw Error("Já existe outra regra de cadastro");
  const res = await manage("config/auth", "PATCH", {
    site_url: site,
    hook_before_user_created_uri: hook,
    hook_before_user_created_enabled: true,
    password_min_length: Math.max(10, auth.password_min_length || 0),
    mailer_autoconfirm: true,
  });
  if (!res.hook_before_user_created_enabled || !res.mailer_autoconfirm)
    throw Error("Configuração incompleta");
  console.log("Cadastro com identificador interno");
}
if (process.argv.includes("--functions")) {
  if (!env.GEMINI_KEY) throw Error("Falta GEMINI_KEY");
  await manage("secrets", "POST", [
    { name: "LIBRAI_GEMINI_KEY", value: env.GEMINI_KEY },
  ]);
  const form = new FormData();
  form.append(
    "metadata",
    JSON.stringify({
      name: "librai",
      entrypoint_path: "index.ts",
      verify_jwt: false,
    }),
  );
  form.append(
    "file",
    new Blob([readFileSync("supabase/functions/librai/index.ts")], {
      type: "application/typescript",
    }),
    "index.ts",
  );
  const result = await manage("functions/deploy?slug=librai", "POST", form);
  console.log(result.status, result.version);
}
