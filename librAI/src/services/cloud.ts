import { createClient } from "@supabase/supabase-js";
import {
  ApiError,
  type BankPhrase,
  type Me,
  type Summary,
  type TutorReply,
  type ChatReply,
  type PhraseReply,
  type ServerApi,
} from "./api";
import {
  ISSUE_LABEL,
  routineSigns,
  signLabel,
} from "@/components/coach/labels";
import type { SignMotion } from "@/components/mascot/robot3d";

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
export const cloud =
  url &&
  key &&
  import.meta.env.VITE_RECOGNIZER === "browser" &&
  !import.meta.env.VITE_API_URL
    ? createClient(url, key, {
        auth: { storageKey: "librai.cloud.session", flowType: "pkce" },
      })
    : null;
// O e-mail serve apenas para derivar um login estável. Nenhuma caixa postal é verificada.
async function identifier(value: string) {
  const bytes = new TextEncoder().encode(value.trim().toLowerCase());
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  return (
    Array.from(digest.slice(0, 24), (n) =>
      n.toString(16).padStart(2, "0"),
    ).join("") + "@contas.librai.invalid"
  );
}
let signedIn = false;
export const hasSession = () => signedIn;
cloud?.auth.onAuthStateChange((_, session) => {
  signedIn = !!session;
});

function fail(code?: string): never {
  const messages: Record<string, string> = {
    invalid_credentials: "Confira o e-mail e a senha.",
    user_already_exists:
      "Este login já está em uso. Tente entrar ou escolha outro e-mail.",
    user_already_registered:
      "Este login já está em uso. Tente entrar ou escolha outro e-mail.",
    email_exists:
      "Este login já está em uso. Tente entrar ou escolha outro e-mail.",
    over_request_rate_limit: "Muitas tentativas. Aguarde alguns minutos.",
    weak_password: "Escolha uma senha mais forte.",

    over_email_send_rate_limit: "Aguarde alguns minutos para tentar de novo.",
    same_password: "Escolha uma senha diferente da anterior.",
    invalid_code: "Confira o código com a escola.",
    expired: "Entre na conta novamente.",
  };
  throw new ApiError(
    messages[code || ""] ||
      "Não foi possível concluir. Confira os dados e tente de novo.",
    code === "expired" ? 401 : 400,
  );
}

async function rpc<T>(op: string, data: object = {}): Promise<T> {
  const result = await cloud!.rpc("librai", { op, data });
  if (result.error)
    fail(result.status === 401 ? "expired" : result.error.message);
  return result.data;
}
async function profile(): Promise<Me> {
  const {
    data: { session },
  } = await cloud!.auth.getSession();
  if (!session) fail("expired");
  const details = session.user.user_metadata;
  // Esses campos são apenas a escolha inicial. O banco mantém o perfil e os vínculos.
  return rpc("start", {
    name: details.name || "Responsável",
    role: details.role,
    school_name: details.school_name,
  });
}

async function phrases<T>(params: object): Promise<T> {
  const { data, error } = await cloud!.rpc("librai_phrases", params);
  if (error || !data)
    throw new ApiError("Não foi possível consultar o acervo.", 503);
  return data;
}
async function motion(id: string): Promise<SignMotion> {
  const item = await phrases<
    BankPhrase & {
      fps: number;
      head: number;
      frames: number;
      block: string;
      start_byte: number;
    }
  >({ item: id });
  const { data, error } = await cloud!.storage
    .from("librai-frases")
    .download(item.block);
  if (error || !data) throw new ApiError("Movimento indisponível.", 503);
  const raw = await new Response(
    data.stream().pipeThrough(new DecompressionStream("gzip")),
  ).arrayBuffer();
  const view = new DataView(raw, item.start_byte, item.frames * 168);
  const frames: SignMotion["frames"] = [];
  function hand(offset: number) {
    if (view.getInt16(offset, true) === -32768) return null;
    const points: number[] = [];
    for (let i = 0; i < 84; i += 4)
      points.push(
        view.getInt16(offset + i, true),
        view.getInt16(offset + i + 2, true),
        0,
      );
    return points;
  }
  for (let i = 0; i < view.byteLength; i += 168)
    frames.push([hand(i), hand(i + 84), null]);
  for (let i = 0; i < 5; i++) frames.push([null, null, null]);
  return {
    id,
    label: item.text,
    fps: item.fps,
    start: 0,
    head: item.head,
    unit: 0.001,
    frames,
  };
}

export const aiEnabled = Boolean(import.meta.env.VITE_LIBRAI_AI === "1");
async function ask<T>(task: string, input: unknown): Promise<T | null> {
  if (!signedIn || !aiEnabled) return null;
  try {
    const { data, error } = await cloud!.functions.invoke("librai", {
      body: { task, input },
      signal: AbortSignal.timeout(14000),
    });
    return !error && data?.source === "gemini" ? data : null;
  } catch {
    return null;
  }
}
const search = (q: string, amount = 12) => phrases<BankPhrase[]>({ q, amount });
const normalize = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
export const cloudApi: ServerApi = {
  async register({ email, password, ...details }) {
    const { data, error } = await cloud!.auth.signUp({
      email: await identifier(email),
      password,
      options: { data: details },
    });
    if (error) fail(error.code);
    if (!data.session) fail();
    return { token: data.session.access_token, user: (await profile()).user };
  },
  async login(email, password) {
    const { data, error } = await cloud!.auth.signInWithPassword({
      email: await identifier(email),
      password,
    });
    if (error || !data.session) fail(error?.code);
    return { token: data.session.access_token, user: (await profile()).user };
  },
  async logout() {
    const { error } = await cloud!.auth.signOut({ scope: "local" });
    if (error)
      throw new ApiError("Confira a conexão e tente sair de novo.", 503);
    return { ok: true };
  },
  me: profile,
  addChild: (child) => rpc("add", child),
  removeChild: (child_id) => rpc("remove", { child_id }),
  linkSchool: (code) => rpc("link", { code }),
  unlinkSchool: async () => {
    await rpc("unlink");
    return { ok: true };
  },
  progress: (child_id) => rpc("get", { child_id }),
  saveProgress: (child_id, state) => rpc("save", { child_id, state }),
  attempt: (attempt) => rpc("attempt", attempt),
  childSummary: (child_id) => rpc("summary", { child_id }),
  mySummary: () => rpc("summary"),
  overview: () => rpc("overview"),
  async insights(child_id) {
    const s = await rpc<Summary>("summary", { child_id });
    const next = s.signs.find((x) => x.passed < x.attempts)?.sign_id ?? null;
    const issue = ISSUE_LABEL[s.issues[0]?.code];
    return {
      source: "regras",
      headline: s.attempts
        ? `Vocês praticaram ${s.signs.length} ${s.signs.length === 1 ? "sinal" : "sinais"} em ${s.days_active} ${s.days_active === 1 ? "dia" : "dias"}.`
        : "Escolham um sinal da rotina para começar.",
      strengths: s.signs
        .filter((x) => x.passed > 0)
        .slice(0, 3)
        .map((x) => "Já conseguiu fazer " + signLabel(x.sign_id)),
      focus: issue
        ? ["Observem juntos o ajuste mais frequente (" + issue + ")."]
        : [],
      next_sign: next,
    };
  },
  async coach(body) {
    const category = body.issues[0]?.code;
    return (
      (await ask<{ source: "gemini"; text: string }>("coach", {
        category,
        audience: body.audience,
      })) ?? {
        source: "regras",
        text:
          body.issues[0]?.text ||
          "Vejam o vídeo devagar e repitam o sinal juntos.",
      }
    );
  },
  async tutor(messages) {
    const suggestion = await ask<TutorReply>("tutor", messages.slice(-6));
    if (suggestion) return suggestion;
    const query = normalize(messages[messages.length - 1].text);
    const signs = routineSigns
      .filter((s) =>
        normalize(s.label)
          .split(" ")
          .some((w) => w.length > 2 && query.includes(w)),
      )
      .slice(0, 3)
      .map((s) => s.id);
    return {
      source: "regras",
      text: signs.length
        ? "Vejam a demonstração juntos e usem o sinal na próxima oportunidade da rotina."
        : "Escolham uma atividade da rotina e pratiquem um sinal de cada vez. Comecem pelo café da manhã.",
      signs,
      practice: signs[0] ?? "leite",
    };
  },
  chat: async (history) =>
    (await ask<ChatReply>("chat", history.slice(-6))) ?? { source: "regras" },
  phraseStatus: () => phrases({}),
  phraseSearch: search,
  phraseMotion: motion,
  async phraseChat(history): Promise<PhraseReply> {
    const guess = await ask<{ intent: string; replies: string[] }>(
      "phrase",
      history.slice(-4),
    );
    const text = history[history.length - 1].text;
    const matches = await search(guess?.intent || text);
    const phrase =
      matches.find((m) => !history.some((h) => h.id === m.id)) ??
      matches[0] ??
      null;
    return {
      phrase,
      source: guess ? "gemini" : "regras",
      intent: guess?.intent ?? null,
      close: false,
      replies: guess?.replies ?? [
        "Tudo bem?",
        "Eu gosto de Libras.",
        "Até logo!",
      ],
    };
  },
};
