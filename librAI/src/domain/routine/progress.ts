import { useSyncExternalStore } from "react";
import { Sign, Trail } from "./trails";

// Cópia local do progresso. Cada sinal registra as etapas de Bloom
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

// Caixas surpresa: quantas a criança já abriu e o que está usando agora.
export interface Rewards {
  boxes?: string[];          // caixas do robô já abertas, como "acordar:0"
  earned?: string[];         // enfeites que o robô já ganhou (ficam mesmo se a trilha recomeçar)
  finished?: string[];       // trilhas que a criança levou até o fim
  themes?: string[];         // fundos que a criança escolheu nas caixas
  accessory: string | null;  // enfeite do mascote
  theme: string | null;      // fundo das telas da criança
  themesSeen?: number;       // fundos liberados que a criança já viu aparecer
}

// Parte do adulto na missão de cada rotina: o que ele já reviu e se praticaram juntos.
// Os sinais usados em casa continuam em signs[id].casa.
export interface FamilyPractice {
  reviewed: string[];    // sinais que o adulto reviu ou treinou com a câmera
  together: boolean;     // adulto e criança praticaram juntos fora da trilha
}

interface State {
  signs: Record<string, SignProgress>;
  mission: Mission | null;
  rewards: Rewards;
  family: Record<string, FamilyPractice>;   // por trilha
}

// Sem conta, o progresso fica numa chave única. Com conta, cada criança tem a sua
// e a conta copia cada mudança para o servidor (veja domain/account/session.ts).
const BASE_KEY = "librai.app.progress.v1";
const PROFILE_KEY = import.meta.env.VITE_SUPABASE_URL && !import.meta.env.VITE_API_URL ? BASE_KEY + ".cloud" : BASE_KEY;
let key = BASE_KEY;
const NO_REWARDS: Rewards = {boxes: [], earned: [], finished: [], accessory: null, theme: null};
const listeners = new Set<() => void>();
let onWrite: ((state: State) => void) | null = null;

// Vale para o que vem do navegador e do servidor: progresso antigo não tem as caixas do robô.
const clean = (parsed: unknown): State => {
  const value = parsed && typeof parsed === "object" ? parsed as Partial<State> : {};
  return {signs: value.signs || {}, mission: value.mission || null, rewards: {...NO_REWARDS, ...value.rewards}, family: value.family || {}};
};

function read(): State {
  try { return clean(JSON.parse(localStorage.getItem(key) || "null")); } catch { /* ignora dados corrompidos */ }
  return clean(null);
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
  key = childId == null ? BASE_KEY : `${PROFILE_KEY}.child.${childId}`;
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

const NO_PRACTICE: FamilyPractice = {reviewed: [], together: false};
export const familyPractice = (progress: State, trailId: string): FamilyPractice => ({...NO_PRACTICE, ...progress.family[trailId]});

// Painel da família: o adulto marca o sinal que reviu. O treino com a câmera no
// espaço do adulto marca sozinho quando o modelo reconhece o sinal.
export function markReviewed(trailId: string, signId: string, reviewed = true) {
  const current = familyPractice(state, trailId);
  if (current.reviewed.includes(signId) === reviewed) return;
  const list = reviewed ? [...current.reviewed, signId] : current.reviewed.filter(id => id !== signId);
  write({...state, family: {...state.family, [trailId]: {...current, reviewed: list}}});
}

export function markTogether(trailId: string, together: boolean) {
  write({...state, family: {...state.family, [trailId]: {...familyPractice(state, trailId), together}}});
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
  // As caixas da trilha voltam a ficar trancadas; os enfeites ganhos continuam.
  const boxes = (state.rewards.boxes ?? []).filter(key => !key.startsWith(`${trail.id}:`));
  write({...state, signs, rewards: {...state.rewards, boxes}});
}

export function resetProgress() {
  write({signs: {}, mission: null, rewards: NO_REWARDS, family: {}});
}

// Abrir a caixa já veste o enfeite no robô: a mudança aparece na hora.
export function openBox(key: string, accessoryId: string | null) {
  const boxes = state.rewards.boxes ?? [];
  if (boxes.includes(key)) return;
  const earned = state.rewards.earned ?? [];
  write({...state, rewards: {
    ...state.rewards, boxes: [...boxes, key],
    earned: accessoryId && !earned.includes(accessoryId) ? [...earned, accessoryId] : earned,
    accessory: accessoryId ?? state.rewards.accessory,
  }});
}

// Segunda caixa da trilha: a criança escolhe o fundo, que já fica em uso.
export function chooseTheme(key: string, themeId: string) {
  const boxes = state.rewards.boxes ?? [];
  const themes = state.rewards.themes ?? [];
  write({...state, rewards: {...state.rewards,
    boxes: boxes.includes(key) ? boxes : [...boxes, key],
    themes: themes.includes(themeId) ? themes : [...themes, themeId],
    theme: themeId}});
}

// Repetir uma trilha já concluída: as caixas dela trancam de novo (os prêmios ficam).
export function relockBoxes(trailId: string) {
  const boxes = state.rewards.boxes ?? [];
  if (!boxes.some(key => key.startsWith(`${trailId}:`))) return;
  write({...state, rewards: {...state.rewards, boxes: boxes.filter(key => !key.startsWith(`${trailId}:`))}});
}

export function equip(kind: "acessorio" | "tema", id: string | null) {
  write({...state, rewards: kind === "tema" ? {...state.rewards, theme: id} : {...state.rewards, accessory: id}});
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
