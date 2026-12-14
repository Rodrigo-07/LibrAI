import { createMascot, Mascot, Mood } from "./robot3d";

// Retratos do robô 3D para as telas que antes usavam o desenho plano: um único canvas WebGL,
// fora da página, desenha cada pose uma vez e a imagem fica guardada. Assim dezenas de robôs
// na mesma tela não abrem dezenas de contextos WebGL.
export type Face = "smile" | "happy" | "sleep" | "ouch" | "think" | "sad";
export type Arm = "wave" | "down" | "up" | "hold" | "reach";
export interface Look { face: Face; right: Arm; left: "down" | "up"; lamp: boolean }

// Tamanho do retrato, na proporção do desenho antigo (210 × 250).
export const SHOT: [number, number] = [420, 500];

const FACES: Record<Face, Record<string, number>> = {
  smile: {mouth: 0},
  happy: {mouth: 1},
  think: {mouth: 2},
  sad: {mouth: 3, headX: 0.16, eyeY: -0.04},
  sleep: {mouth: 2, eyeOpen: 0.1, headZ: 0.12},
  ouch: {mouth: 3, eyeOpen: 0.4},
};
const FINGERS_OPEN = {F0: 0, F1: 0, F2: 0, F3: 0, Thumb: 0.2};
const open = (side: "r" | "l") => Object.fromEntries(Object.entries(FINGERS_OPEN).map(([key, value]) => [`${side}${key}`, value]));
const RIGHT: Record<Arm, Record<string, number>> = {
  wave: {rUp: 2.05, rBend: 0.6, rFront: 0.45, ...open("r")},
  down: {},
  up: {rUp: 2.45, rBend: 0.35, rFront: 0.4, ...open("r")},
  reach: {rUp: 1.25, rBend: 0.15, rFront: 0.9, ...open("r")},
  hold: {rUp: 0.55, rFront: 0.9, rCurl: 1.5, lUp: 0.55, lFront: 0.9, lCurl: 1.5},
};

let mascot: Mascot | null | undefined;
const cache = new Map<string, string | null>();

export function robotImage(look: Look): string | null {
  const key = `${look.face}|${look.right}|${look.left}|${look.lamp}`;
  if (cache.has(key)) return cache.get(key)!;
  if (mascot === undefined) {
    try {
      const canvas = document.createElement("canvas");
      [canvas.width, canvas.height] = SHOT;
      mascot = createMascot(canvas, true, {size: SHOT});
    } catch {
      mascot = null;
    }
  }
  if (!mascot) { cache.set(key, null); return null; }
  const mood: Mood = look.face === "think" ? "think" : "idle";
  const extra = {
    // Triste não acena: com o braço padrão, os dois ficam abaixados.
    ...(look.face === "think" || (look.face === "sad" && look.right === "wave") ? {} : RIGHT[look.right]),
    ...(look.left === "up" ? {lUp: 2.45, lBend: 0.35, lFront: 0.4, ...open("l")} : {}),
    ...FACES[look.face],
    lamp: look.lamp ? 1 : 0,
  };
  const src = mascot.snapshot(mood, extra);
  cache.set(key, src);
  return src;
}
