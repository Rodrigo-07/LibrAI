import { useCallback, useEffect, useRef, useState } from "react";

// Endereço padrão da API local. Pode ser trocado com VITE_SIGN_WS_URL.
export const SIGN_WS_URL: string =
  (import.meta as any).env?.VITE_SIGN_WS_URL || "ws://localhost:8000/ws/predict";

export function useWebSocketSign(url: string = SIGN_WS_URL) {
  const wsRef = useRef<WebSocket | null>(null);
  const lastSentTimeRef = useRef<number | null>(null);
  const [letter, setLetter] = useState<string>("");
  // A API informa se viu uma mão no último quadro. Versões antigas não enviam o campo.
  const [hand, setHand] = useState<boolean | null>(null);
  const [received, setReceived] = useState(false);
  const [latency, setLatency] = useState<number | null>(null);
  const [wsState, setWsState] = useState<"DISCONNECTED" | "CONNECTED" | "ERROR">("DISCONNECTED");

  useEffect(() => {
    const ws = new WebSocket(url);
    wsRef.current = ws;
    ws.onopen = () => setWsState("CONNECTED");
    ws.onclose = () => setWsState(state => state === "ERROR" ? state : "DISCONNECTED");
    ws.onerror = () => setWsState("ERROR");
    ws.onmessage = (ev) => {
      try {
        const data = JSON.parse(ev.data);
        setReceived(true);
        setLetter(data.letter ?? "");
        setHand(typeof data.hand === "boolean" ? data.hand : null);
        if (lastSentTimeRef.current) setLatency(Date.now() - lastSentTimeRef.current);
      } catch (error) {
        console.error("Erro ao processar resposta do WebSocket:", error);
      }
    };
    return () => ws.close();
  }, [url]);

  const sendFrame = useCallback((blob: Blob) => {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    lastSentTimeRef.current = Date.now();
    blob.arrayBuffer().then((ab) => ws.send(ab));
  }, []);

  return { letter, hand, received, latency, wsState, sendFrame };
}
