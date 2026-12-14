import { Sign, trails } from "@/domain/routine/trails";

// Nomes curtos dos ajustes medidos pela câmera (códigos de testeMP/temporal/feedback.py),
// para os resumos da família e da escola.
export const ISSUE_LABEL: Record<string, string> = {
  "hands.missing": "faltou a segunda mão",
  "hands.extra": "usou uma mão a mais",
  "hands.apart": "mãos longe uma da outra",
  "hands.together": "mãos juntas demais",
  "location.low": "mão abaixo do lugar do sinal",
  "location.high": "mão acima do lugar do sinal",
  "location.out": "mão longe do centro do corpo",
  "location.in": "mão perto demais do centro",
  "movement.small": "movimento pequeno",
  "movement.large": "movimento grande demais",
  "movement.direction": "direção do movimento",
  "movement.repeat": "faltou repetir o movimento",
  "movement.fast": "sinal rápido demais",
  "handshape.open": "mão mais fechada que no vídeo",
  "handshape.close": "mão mais aberta que no vídeo",
  "handshape.extend": "dedo dobrado que deveria esticar",
  "handshape.curl": "dedo esticado que deveria dobrar",
  "handshape.pinch": "polegar e indicador sem encostar",
  "orientation.fingers": "dedos apontando para outro lado",
  "orientation.palm": "palma virada para o outro lado",
};

export const allSigns: Sign[] = trails.flatMap(trail => trail.signs);
export const routineSigns: Sign[] = trails.filter(trail => trail.group === "rotina").flatMap(trail => trail.signs);
const byId = new Map(allSigns.map(sign => [sign.id, sign]));
export const signById = (id: string) => byId.get(id);
// "ESTOU COM FOME" vira "Estou com fome": a glosa em maiúsculas fica para o vídeo, o texto para ler.
export const pretty = (text: string) => text.length <= 1 ? text : text.charAt(0) + text.slice(1).toLocaleLowerCase("pt-BR");
export const signLabel = (id: string) => byId.get(id)?.label ?? id;
export const trailOf = (sign: Sign) => trails.find(trail => trail.signs.includes(sign));

export const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;
export const dayText = (iso: string | null) => iso
  ? new Date(iso).toLocaleDateString("pt-BR", {day: "numeric", month: "short"})
  : "ainda não praticou";
