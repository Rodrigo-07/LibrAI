// Cliente da API de contas, resultados e tutor (back/api.py).
// Duas perguntas diferentes:
// - HAS_SIGN_SERVER: o servidor de sinais roda neste computador (ws://localhost:8001) e a
//   câmera confere as palavras. Só no protótipo local; no Pages o reconhecimento é no navegador.
// - HAS_SERVER: há uma API de contas e tutor. No protótipo local é a de localhost:8000; no
//   Pages, só quando o build recebe VITE_API_URL com o endereço de uma API publicada.
import type { SignMotion } from "@/components/mascot/robot3d";

export const HAS_SIGN_SERVER = import.meta.env.VITE_RECOGNIZER !== "browser";
export const LOCAL_SIGNS = Boolean(import.meta.env.VITE_TEMPORAL_BROWSER);
export const CAN_RECOGNIZE = HAS_SIGN_SERVER || LOCAL_SIGNS;
export const HAS_SERVER = HAS_SIGN_SERVER || Boolean(import.meta.env.VITE_API_URL);
const API_URL: string = (import.meta.env.VITE_API_URL || "http://localhost:8000").replace(/\/$/, "");
const TOKEN_KEY = "librai.app.token";

export type Role = "family" | "school";
export interface User { id: number; name: string; email: string; role: Role }
export interface Child { id: number; name: string; birth_year: number | null; avatar: string }
export interface School { id: number; name: string; code?: string }
export interface Me { user: User; children: Child[]; school: School | null }

export interface SignSummary { sign_id: string; attempts: number; passed: number; last_at: string | null; best_score: number | null; issues: Record<string, number> }
export interface AttemptRow { sign_id: string; passed: boolean; score: number | null; at: string; mode: string; source: string; issues: string[] }
export interface Summary {
  attempts: number; passed: number; days_active: number; last_at: string | null;
  signs: SignSummary[];
  issues: { code: string; count: number }[];
  recent: AttemptRow[];
  by_day: { date: string; attempts: number; passed: number }[];
  learned: string[];
}
export interface Insights { headline: string; strengths: string[]; focus: string[]; next_sign: string | null; source: "gemini" | "regras" }
export interface Overview {
  school: School;
  families: { id: number; name: string; linked_at: string; children: (Child & { summary: Summary })[] }[];
}
export interface Attempt {
  child_id: number | null; sign_id: string; mode: "practice" | "challenge" | "learn";
  passed: boolean; score: number | null; issues: string[]; source: "camera" | "adult";
}
export interface TutorMessage { role: "user" | "bot"; text: string }
export interface TutorReply { text: string; signs: string[]; practice: string | null; source: "gemini" | "regras" }
// Conversa em Libras com o robô: só ids de sinais vão ao servidor. source "regras" pede o roteiro local.
export interface ChatExchange { who: "robo" | "crianca"; signs: string[] }
export type ChatReply = { source: "gemini"; sentences: { signs: string[]; text: string }[]; replies: string[] } | { source: "regras" };
// Banco de frases reais (SignVerse-2M) servido pela API local: busca, movimento para o robô e conversa.
export interface BankPhrase { id: string; text: string; seconds: number; timing: "manual" | "uniforme" }
export interface PhraseBankStatus { available: boolean; phrases: number; videos: number; hours: number }
export interface PhraseTurn { who: "robo" | "pessoa"; text: string; id?: string }
export interface PhraseReply { phrase: BankPhrase | null; intent: string | null; close: boolean; replies: string[]; source: "gemini" | "regras" }
export interface CoachRequest {
  sign_id: string; audience: "family" | "adult"; verdict: "ok" | "quase" | "tentar" | null;
  issues: { code: string; group: string; text: string }[]; scores: Record<string, number>; child_id: number | null;
}

export class ApiError extends Error {
  constructor(message: string, public status: number) { super(message); }
}

export const getToken = () => { try { return localStorage.getItem(TOKEN_KEY); } catch { return null; } };
export function setToken(token: string | null) {
  try { token ? localStorage.setItem(TOKEN_KEY, token) : localStorage.removeItem(TOKEN_KEY); } catch { /* modo privado */ }
}

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  const token = getToken();
  let response: Response;
  try {
    response = await fetch(`${API_URL}/api${path}`, {
      method,
      headers: {...(body === undefined ? {} : {"Content-Type": "application/json"}), ...(token ? {Authorization: `Bearer ${token}`} : {})},
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError("Não foi possível falar com o servidor da LibrAI. Confira se ele está ligado.", 0);
  }
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new ApiError(typeof data?.detail === "string" ? data.detail : "Algo deu errado. Tente de novo.", response.status);
  return data as T;
}

export const api = {
  register: (body: { name: string; email: string; password: string; role: Role; school_name?: string }) =>
    call<{ token: string; user: User }>("POST", "/auth/register", body),
  login: (email: string, password: string) => call<{ token: string; user: User }>("POST", "/auth/login", {email, password}),
  logout: () => call<{ ok: boolean }>("POST", "/auth/logout"),
  me: () => call<Me>("GET", "/me"),
  addChild: (child: { name: string; birth_year: number | null; avatar: string }) => call<Child>("POST", "/children", child),
  removeChild: (id: number) => call<{ ok: boolean }>("DELETE", `/children/${id}`),
  linkSchool: (code: string) => call<{ school: School }>("POST", "/family/school", {code}),
  unlinkSchool: () => call<{ ok: boolean }>("DELETE", "/family/school"),
  progress: (childId: number) => call<{ state: unknown; updated_at: string | null }>("GET", `/children/${childId}/progress`),
  saveProgress: (childId: number, state: unknown) => call<{ updated_at: string }>("PUT", `/children/${childId}/progress`, {state}),
  attempt: (attempt: Attempt) => call<{ id: number }>("POST", "/attempts", attempt),
  childSummary: (childId: number) => call<Summary>("GET", `/children/${childId}/summary`),
  mySummary: () => call<Summary>("GET", "/me/summary"),
  insights: (childId: number) => call<Insights>("GET", `/children/${childId}/insights`),
  overview: () => call<Overview>("GET", "/school/overview"),
  coach: (body: CoachRequest) => call<{ text: string; source: "gemini" | "regras" }>("POST", "/coach", body),
  tutor: (messages: TutorMessage[]) => call<TutorReply>("POST", "/tutor", {messages}),
  chat: (history: ChatExchange[]) => call<ChatReply>("POST", "/conversa", {history}),
  phraseStatus: () => call<PhraseBankStatus>("GET", "/frases/status"),
  phraseSearch: (query: string, limit = 12) => call<BankPhrase[]>("GET", `/frases?q=${encodeURIComponent(query)}&limit=${limit}`),
  phraseMotion: (id: string) => call<SignMotion>("GET", `/frases/${encodeURIComponent(id)}`),
  phraseChat: (history: PhraseTurn[]) => call<PhraseReply>("POST", "/frases/conversa", {history}),
};
