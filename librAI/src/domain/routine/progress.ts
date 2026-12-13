import { useSyncExternalStore } from "react";
import { Sign, Trail } from "./trails";

// Progresso guardado só neste navegador. Cada sinal registra as etapas de Bloom
// feitas na tela; a etapa Usar em casa vem da missão da família e da marcação
// do adulto em cada sinal.

export type FazerResult = "camera" | "adulto" | "pulou";

export interface SignProgress {
  ver?: boolean;
  reconhecer?: boolean;
  fazer?: FazerResult;
  casa?: boolean;        // o adulto marcou que já usaram o sinal no dia a dia
  album?: boolean;       // a criança já abriu a figurinha no álbum
}

export interface Mission {
  trailId: string;
  date: string;          // AAAA-MM-DD em que a missão foi entregue
  used: boolean | null;  // resposta da família no dia seguinte
}

interface State {
  signs: Record<string, SignProgress>;
  mission: Mission | null;
}

// Sem conta, o progresso fica numa chave única. Com conta, cada criança tem a sua
// e a conta copia cada mudança para o servidor (veja domain/account/session.ts).
const BASE_KEY = "librai.app.progress.v1";
let key = BASE_KEY;
const listeners = new Set<() => void>();
let onWrite: ((state: State) => void) | null = null;

const clean = (parsed: unknown): State => {
  const value = parsed && typeof parsed === "object" ? parsed as Partial<State> : {};
  return {signs: value.signs || {}, mission: value.mission || null};
};

function read(): State {
  try { return clean(JSON.parse(localStorage.getItem(key) || "null")); } catch { /* ignora dados corrompidos */ }
  return {signs: {}, mission: null};
}

let state: State = read();

function store(next: State) {
  state = next;
  try { localStorage.setItem(key, JSON.stringify(state)); } catch { /* modo privado: vale só nesta visita */ }
  listeners.forEach(listener => listener());
}

function write(next: State) {
  store(next);
  onWrite?.(state);
}

// Troca o perfil em uso: null volta ao progresso sem conta.
export function switchProfile(childId: number | null) {
  key = childId == null ? BASE_KEY : `${BASE_KEY}.child.${childId}`;
  state = read();
  listeners.forEach(listener => listener());
}

// Progresso que veio do servidor para o perfil em uso.
export function hydrate(saved: unknown) { store(clean(saved)); }
export const currentProgress = () => state;
export function onProgressWrite(listener: ((state: State) => void) | null) { onWrite = listener; }
export type ProgressState = State;

export function markStep(signId: string, step: "ver" | "reconhecer"): void;
export function markStep(signId: string, step: "fazer", value: FazerResult): void;
export function markStep(signId: string, step: keyof SignProgress, value: boolean | FazerResult = true) {
  write({...state, signs: {...state.signs, [signId]: {...state.signs[signId], [step]: value}}});
}

// Área da família: o adulto marca os sinais que já usaram em casa.
export function markHome(signId: string, used: boolean) {
  write({...state, signs: {...state.signs, [signId]: {...state.signs[signId], casa: used}}});
}

// Álbum: a figurinha deixa de ser "nova" quando a criança a abre.
export function markAlbumSeen(signId: string) {
  if (state.signs[signId]?.album) return;
  write({...state, signs: {...state.signs, [signId]: {...state.signs[signId], album: true}}});
}

export function giveMission(trailId: string) {
  write({...state, mission: {trailId, date: today(), used: null}});
}

export function answerMission(used: boolean | null) {
  if (!state.mission) return;
  write({...state, mission: {...state.mission, used}});
}

// Recomeçar uma trilha: apaga só o progresso dos sinais dela.
export function resetTrail(trail: Trail) {
  const signs = {...state.signs};
  for (const sign of trail.signs) delete signs[sign.id];
  write({...state, signs});
}

export function resetProgress() {
  write({signs: {}, mission: null});
}

export const today = () => new Date().toLocaleDateString("sv");
// Aprendeu: fez com a câmera ou com o adulto (pular não conta).
export const isLearned = (progress: State, sign: Sign) => {
  const fazer = progress.signs[sign.id]?.fazer;
  return fazer === "camera" || fazer === "adulto";
};
export const isDone = (progress: State, sign: Sign) => Boolean(progress.signs[sign.id]?.fazer);
export const doneCount = (progress: State, trail: Trail) => trail.signs.filter(sign => isDone(progress, sign)).length;

export function useProgress() {
  return useSyncExternalStore(
    listener => { listeners.add(listener); return () => listeners.delete(listener); },
    () => state,
  );
}
