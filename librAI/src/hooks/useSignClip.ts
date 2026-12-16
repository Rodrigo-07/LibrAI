import { useCallback, useEffect, useRef, useState } from "react";
import type { browserSession } from "@/domain/temporal/browser";
import { HAS_SIGN_SERVER, CAN_RECOGNIZE, LOCAL_SIGNS } from "@/services/api";

// Conexão com o servidor de teste dos modelos de sinais (testeMP/temporal/serve.py).
// A página envia os quadros da webcam; o servidor diz o que viu em cada quadro e,
// ao fim de uma gravação, devolve os palpites de cada modelo para o clipe.
// O endereço pode ser trocado com VITE_SIGN_LAB_WS_URL.
export const SIGN_LAB_WS_URL: string = import.meta.env.VITE_SIGN_LAB_WS_URL || "ws://localhost:8001";

export interface Guess { label: string; score: number }
export interface ModelResult {
  name: string;
  error?: string;
  used?: number;            // instantes com mão depois de cortar o repouso
  app?: Guess[];            // só entre os sinais da plataforma
  all?: Guess[];            // entre todas as classes do modelo
  target?: { label: string; score: number; rank: number; app_rank: number | null };
}
// Feedback do sinal pedido (testeMP/temporal/feedback.py): o que ajustar, a nota de
// cada parâmetro e os dois esqueletos alinhados no tempo para o replay.
export type IssueGroup = "hands" | "location" | "movement" | "handshape" | "orientation";
export interface Issue { code: string; group: IssueGroup; severity: number; text: string; detail: Record<string, string> }
export type HandPoints = [number, number][] | null;            // 21 pontos, em larguras de ombro a partir do centro dos ombros
export interface Replay {
  user: [HandPoints, HandPoints][];
  reference: [HandPoints, HandPoints][];
  head: { user: number; reference: number };
}
export interface SignCard { hands: 1 | 2; zone: string; movement: string; repeated?: boolean; fingers: string[] }
export interface Feedback {
  sign: string;
  reference: string;
  mirrored: boolean;
  distance: number;
  issues: Issue[];
  scores: Record<IssueGroup, number>;
  overall: number;
  card: SignCard;
  replay: Replay;
}
export type Verdict = "ok" | "quase" | "tentar";
export interface ClipResult {
  instants: number;
  with_hands: number;
  timeline: number[];       // por instante: 0 sem mão, 1 esquerda, 2 direita, 3 as duas
  models: ModelResult[];
  feedback?: Feedback | null;
  verdict?: Verdict | null;
}
export interface Live { body: boolean; hands: [boolean, boolean] }
export interface LabModel { name: string; classes: number }

const RETRY_MS = 3000;

export function useSignClip(url: string = SIGN_LAB_WS_URL, compare = false) {
  const local = useRef<ReturnType<typeof browserSession> | null>(null);
  const socket = useRef<WebSocket | null>(null);
  const recording = useRef(false);
  const waitingReply = useRef(false);
  const pending = useRef<{ resolve: (result: ClipResult) => void; reject: (error: Error) => void } | null>(null);
  const [status, setStatus] = useState<"CONNECTING" | "CONNECTED" | "OFFLINE">(CAN_RECOGNIZE ? "CONNECTING" : "OFFLINE");
  const [models, setModels] = useState<LabModel[]>([]);
  const [labels, setLabels] = useState<Set<string>>(new Set());
  const [cards, setCards] = useState<Record<string, SignCard>>({});
  const [live, setLive] = useState<Live | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (LOCAL_SIGNS) {
      let disposed = false;
      function unavailable() {
        if (disposed) return;
        local.current?.close();
        local.current = null;
        setStatus("OFFLINE");
        setLive(null);
        pending.current?.reject(new Error("Não foi possível analisar neste dispositivo."));
        pending.current = null;
      }
      import("@/domain/temporal/browser").then(({browserSession}) => {
        if (disposed) return;
        local.current = browserSession(compare, {
          ready(manifest) {
            setModels(manifest.models.map(m => ({name: m.name, classes: m.labels.length})));
            setLabels(new Set(manifest.models[0].labels.filter(label => manifest.models.every(m => m.labels.includes(label)))));
            setCards(Object.fromEntries(Object.entries(manifest.signs).map(([id, refs]) => [id, refs[0].card])));
            setStatus("CONNECTED");
          },
          live: state => setLive(last => last && last.body === state.body && last.hands[0] === state.hands[0] && last.hands[1] === state.hands[1] ? last : state),
          result(data) {
            pending.current?.resolve(data);
            pending.current = null;
          },
          error: unavailable,
        });
      }).catch(unavailable);
      return () => {
        disposed = true;
        local.current?.close();
        local.current = null;
        pending.current?.reject(new Error("Gravação cancelada."));
        pending.current = null;
      };
    }
    if (!HAS_SIGN_SERVER) return;
    let alive = true;
    let retry: number | undefined;
    const ws = new WebSocket(url);
    socket.current = ws;
    ws.onmessage = event => {
      if (!alive) return;
      let data: any;
      try { data = JSON.parse(event.data); } catch { return; }
      if (data.type === "ready") {
        setModels(data.models);
        setLabels(new Set<string>(data.labels));
        setCards(data.feedback && !Array.isArray(data.feedback) ? data.feedback : {});
        setStatus("CONNECTED");
      } else if (data.type === "frame") {
        waitingReply.current = false;
        setLive(now => now && now.body === data.body && now.hands[0] === data.hands[0] && now.hands[1] === data.hands[1]
          ? now : {body: data.body, hands: data.hands});
      } else if (data.type === "result") {
        pending.current?.resolve(data);
        pending.current = null;
      } else if (data.type === "error") {
        waitingReply.current = false;
      }
    };
    ws.onclose = () => {
      if (!alive) return;
      recording.current = false;
      waitingReply.current = false;
      pending.current?.reject(new Error("O servidor de teste desconectou."));
      pending.current = null;
      setLive(null);
      setStatus("OFFLINE");
      retry = window.setTimeout(() => setAttempt(n => n + 1), RETRY_MS);
    };
    return () => {
      alive = false;
      clearTimeout(retry);
      pending.current?.reject(new Error("Gravação cancelada."));
      pending.current = null;
      ws.close();
    };
  }, [url, attempt, compare]);

  const send = useCallback((message: string | ArrayBuffer) => {
    const ws = socket.current;
    if (ws?.readyState === WebSocket.OPEN) ws.send(message);
  }, []);

  // Fora da gravação, só envia outro quadro depois da resposta do anterior,
  // para não acumular fila. Durante a gravação, todos os quadros seguem.
  const sendFrame = useCallback((blob: Blob) => {
    if (LOCAL_SIGNS) return local.current?.frame(blob);
    if (socket.current?.readyState !== WebSocket.OPEN) return;
    if (!recording.current && waitingReply.current) return;
    waitingReply.current = true;
    blob.arrayBuffer().then(send);
  }, [send]);

  const start = useCallback(() => {
    if (LOCAL_SIGNS) return local.current?.start();
    recording.current = true;
    send(JSON.stringify({action: "start"}));
  }, [send]);

  // Encerra a gravação e espera os palpites para o sinal pedido.
  // sign é o id do sinal na plataforma: com ele, a resposta traz o veredito e o feedback.
  const finish = useCallback((target: string | undefined, focus: string[], sign?: string) => new Promise<ClipResult>((resolve, reject) => {
    recording.current = false;
    if (LOCAL_SIGNS) {
      if (!local.current) return reject(new Error("Os modelos ainda estão carregando."));
      pending.current = {resolve, reject};
      void local.current.finish(target, focus, sign);
      return;
    }
    if (socket.current?.readyState !== WebSocket.OPEN) return reject(new Error("O servidor de teste desconectou."));
    pending.current = {resolve, reject};
    send(JSON.stringify({action: "end", target, focus, sign}));
  }), [send]);

  const cancel = useCallback(() => { local.current?.cancel(); recording.current = false; }, []);

  return { warming: LOCAL_SIGNS && !live, status, models, labels, cards, live, sendFrame, start, finish, cancel };
}
