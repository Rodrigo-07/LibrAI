import type { SignMotion } from "@/components/mascot/robot3d";

// Frases do robô. Cada sinal tem o movimento das mãos exportado de um vídeo de referência
// (public/robo-sinais, por testeMP/temporal/export_robot_signs.py). Aqui os sinais de uma
// frase viram um movimento só: o repouso entre eles é cortado, uma passagem curta liga o
// fim de um ao começo do outro e as mãos descem entre as frases.

const DATA = `${import.meta.env.BASE_URL}robo-sinais/`;

// class é o rótulo do sinal no reconhecedor; emoji aparece nos sinais sem figura na plataforma.
export interface VocabEntry { id: string; label: string; seconds: number; class?: string; emoji?: string }
type Frame = SignMotion["frames"][number];
// lead e tail: segundos de repouso antes e depois do sinal no clipe exportado.
interface Motion extends SignMotion { lead?: number; tail?: number }
export interface Mark { id: string; from: number; to: number }
export interface Phrase { motion: SignMotion; marks: Mark[]; seconds: number }

const FPS = 15;
const HEAD = 0.54;       // altura do nariz comum a todos os sinais, em larguras de ombro
const UNIT = 0.001;
const JOIN = 0.1;        // repouso mantido de cada lado ao emendar dois sinais
const BRIDGE = 0.2;      // passagem entre dois sinais
const PAUSE = 0.45;      // mãos abaixadas entre duas frases
const EMPTY: Frame = [null, null, null];

// Robô parado no enquadramento de sinais, com as mãos abaixadas.
export const REST: SignMotion = { id: "repouso", label: "", fps: FPS, start: 0, head: HEAD, unit: UNIT, frames: [EMPTY] };

async function read<T>(file: string): Promise<T> {
  const response = await fetch(`${DATA}${file}`);
  if (!response.ok) throw new Error(`Arquivo indisponível: ${file}`);
  return response.json();
}

// Uma busca por arquivo; uma falha não fica guardada, para a próxima tentativa buscar de novo.
const cache = new Map<string, Promise<unknown>>();
function once<T>(file: string): Promise<T> {
  let request = cache.get(file) as Promise<T> | undefined;
  if (!request) {
    request = read<T>(file);
    cache.set(file, request);
    request.catch(() => cache.delete(file));
  }
  return request;
}

export const loadVocab = () => once<VocabEntry[]>("index.json");
export const loadMotion = (id: string) => once<Motion>(`${id}.json`);

// Quadros de um sinal na taxa da frase, com o repouso cortado e a altura do rosto alinhada.
function piece(motion: Motion, first: boolean, last: boolean): Frame[] {
  const count = motion.frames.length, length = count / motion.fps;
  const from = Math.max(0, (motion.lead ?? 0) - (first ? 0.25 : JOIN));
  const to = length - Math.max(0, (motion.tail ?? 0) - (last ? 0.3 : JOIN));
  const lift = (motion.head - HEAD) / motion.unit, scale = motion.unit / UNIT;
  const frames: Frame[] = [];
  for (let time = from; time < to; time += 1 / FPS) {
    const source = motion.frames[Math.min(count - 1, Math.round(time * motion.fps))];
    const hand = (points: number[] | null) => points && points.map((value, k) => Math.round((k % 3 === 1 ? value + lift : value) * scale));
    frames.push([hand(source[0]), hand(source[1]), null]);
  }
  return frames;
}

function bridge(a: Frame, b: Frame, steps: number): Frame[] {
  return Array.from({ length: steps }, (_, step) => {
    const weight = (step + 1) / (steps + 1);
    const hand = (p: number[] | null, q: number[] | null) => p && q ? p.map((value, k) => Math.round(value + (q[k] - value) * weight)) : weight < 0.5 ? p : q;
    return [hand(a[0], b[0]), hand(a[1], b[1]), null];
  });
}

// sentences: os sinais de cada frase, em ordem. Devolve o movimento e o trecho de cada sinal.
export async function buildPhrase(sentences: string[][]): Promise<Phrase> {
  const loaded = await Promise.all(sentences.map(signs => Promise.all(signs.map(async id => ({ id, motion: await loadMotion(id) })))));
  const frames: Frame[] = [EMPTY], marks: Mark[] = [];
  loaded.forEach((sentence, index) => {
    if (index) for (let n = Math.round(PAUSE * FPS); n > 0; n--) frames.push(EMPTY);
    sentence.forEach((item, position) => {
      const part = piece(item.motion, position === 0, position === sentence.length - 1);
      if (!part.length) return;
      if (position) frames.push(...bridge(frames[frames.length - 1], part[0], Math.round(BRIDGE * FPS)));
      const from = frames.length / FPS;
      frames.push(...part);
      marks.push({ id: item.id, from, to: frames.length / FPS });
    });
  });
  for (let n = Math.round(0.4 * FPS); n > 0; n--) frames.push(EMPTY);
  return { motion: { id: "frase", label: "", fps: FPS, start: 0, head: HEAD, unit: UNIT, frames }, marks, seconds: frames.length / FPS };
}
