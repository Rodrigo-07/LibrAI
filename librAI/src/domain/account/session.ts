import { useSyncExternalStore } from "react";
import { api, ApiError, Attempt, Child, getToken, HAS_SERVER, Me, Role, setToken } from "@/services/api";
import { currentProgress, hydrate, onProgressWrite, switchProfile } from "@/domain/routine/progress";

// Conta em uso neste navegador: quem entrou, as crianças da família e qual delas
// está brincando. O progresso da criança ativa é carregado do servidor e cada
// mudança volta para lá; sem conta, tudo continua só no navegador.

export interface Session {
  status: "guest" | "loading" | "ready";
  me: Me | null;
  childId: number | null;     // criança que está brincando (contas de família)
}

const CHILD_KEY = "librai.app.child";
const listeners = new Set<() => void>();
let session: Session = {status: HAS_SERVER && getToken() ? "loading" : "guest", me: null, childId: null};

function set(next: Partial<Session>) {
  session = {...session, ...next};
  listeners.forEach(listener => listener());
}

export function useSession() {
  return useSyncExternalStore(
    listener => { listeners.add(listener); return () => listeners.delete(listener); },
    () => session,
  );
}

export const activeChild = (current: Session = session): Child | null =>
  current.me?.children.find(child => child.id === current.childId) ?? null;

let saveTimer: number | undefined;
function watchProgress(childId: number | null) {
  clearTimeout(saveTimer);
  onProgressWrite(childId == null ? null : state => {
    clearTimeout(saveTimer);
    // Junta as marcações de uma mesma tela num envio só.
    saveTimer = window.setTimeout(() => { api.saveProgress(childId, state).catch(() => {}); }, 600);
  });
}

// Põe uma criança para brincar: o progresso dela vem do servidor. Na primeira
// vez, o que já foi feito neste navegador sem conta passa a ser dela.
export async function selectChild(childId: number | null) {
  watchProgress(null);
  if (childId == null) {
    switchProfile(null);
    try { localStorage.removeItem(CHILD_KEY); } catch { /* modo privado */ }
    set({childId: null});
    return;
  }
  const local = currentProgress();
  const guestHadProgress = session.childId == null && Object.keys(local.signs).length > 0;
  switchProfile(childId);
  try { localStorage.setItem(CHILD_KEY, String(childId)); } catch { /* modo privado */ }
  set({childId});
  try {
    const saved = await api.progress(childId);
    if (session.childId !== childId) return;
    if (saved.state) hydrate(saved.state);
    else if (guestHadProgress && session.me?.children.length === 1) {
      hydrate(local);
      await api.saveProgress(childId, local);
    }
  } catch { /* sem rede: vale a cópia deste navegador */ }
  watchProgress(childId);
}

async function load() {
  const me = await api.me();
  set({status: "ready", me});
  if (me.user.role !== "family") return;
  let remembered: number | null = null;
  try { remembered = Number(localStorage.getItem(CHILD_KEY)) || null; } catch { /* modo privado */ }
  const child = me.children.find(item => item.id === remembered) ?? (me.children.length === 1 ? me.children[0] : null);
  if (child) await selectChild(child.id);
}

function leave() {
  setToken(null);
  watchProgress(null);
  switchProfile(null);
  try { localStorage.removeItem(CHILD_KEY); } catch { /* modo privado */ }
  set({status: "guest", me: null, childId: null});
}

// Ao abrir a página com uma sessão guardada.
if (session.status === "loading") {
  load().catch(error => {
    if (error instanceof ApiError && error.status === 401) leave();
    else set({status: "guest"});          // servidor desligado: segue sem conta, mantendo a sessão para depois
  });
}

export async function register(body: { name: string; email: string; password: string; role: Role; school_name?: string }) {
  const { token } = await api.register(body);
  setToken(token);
  await load();
}

export async function login(email: string, password: string) {
  const { token } = await api.login(email, password);
  setToken(token);
  await load();
}

export async function logout() {
  await api.logout().catch(() => {});
  leave();
}

export async function refresh() {
  set({me: await api.me()});
}

export async function addChild(child: { name: string; birth_year: number | null; avatar: string }) {
  const created = await api.addChild(child);
  await refresh();
  await selectChild(created.id);
}

export async function removeChild(childId: number) {
  await api.removeChild(childId);
  if (session.childId === childId) await selectChild(null);
  await refresh();
}

export async function linkSchool(code: string) {
  await api.linkSchool(code);
  await refresh();
}

export async function unlinkSchool() {
  await api.unlinkSchool();
  await refresh();
}

// Guarda uma tentativa de sinal de quem está brincando (ou do adulto, com child nulo).
// Sem conta, não guarda nada.
export function saveAttempt(attempt: Omit<Attempt, "child_id">, asAdult = false) {
  if (session.status !== "ready" || !session.me) return;
  if (!asAdult && session.childId == null) return;
  api.attempt({...attempt, child_id: asAdult ? null : session.childId}).catch(() => {});
}
