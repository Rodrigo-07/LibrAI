import { useEffect, useRef, useState } from "react";

export function useWebSocketSign(url: string) {
  const wsRef = useRef<WebSocket | null>(null);
  const lastSentTimeRef = useRef<number | null>(null);
  const [letter, setLetter] = useState<string>("");
  const [latency, setLatency] = useState<number | null>(null);
  const [wsState, setWsState] = useState<"DISCONNECTED" | "CONNECTED" | "ERROR">("DISCONNECTED");

  useEffect(() => {
    const ws = new WebSocket(url);
    wsRef.current = ws;

    ws.onopen = () => {
      setWsState("CONNECTED");
      console.log("🔗 WebSocket conectado");
    };

    ws.onclose = () => {
      setWsState("DISCONNECTED");
      console.log("❌ WebSocket desconectado");
    };

    ws.onerror = () => {
      setWsState("ERROR");
      console.log("⚠️ Erro no WebSocket");
    };

    ws.onmessage = (ev) => {
      try {
        const data = JSON.parse(ev.data);
        const l = data.letter ?? "";
        setLetter(l);

        const now = Date.now();
        if (lastSentTimeRef.current) {
          const currentLatency = now - lastSentTimeRef.current;
          setLatency(currentLatency);
          
          console.log(`📊 Predição recebida:`, {
            letra: l,
            latencia: `${currentLatency}ms`,
            timestamp: new Date().toISOString(),
            performance: currentLatency < 100 ? '🟢 Excelente' : 
                        currentLatency < 300 ? '🟡 Boa' : '🔴 Lenta'
          });
        }
      } catch (error) {
        console.error("❌ Erro ao processar resposta do WebSocket:", error);
      }
    };

    return () => ws.close();
  }, [url]);

  const sendFrame = (blob: Blob) => {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    lastSentTimeRef.current = Date.now();
    blob.arrayBuffer().then((ab) => {
      ws.send(ab);
      console.log(`📤 Frame enviado às ${new Date().toISOString()}`);
    });
  };

  return {
    letter,
    latency,
    wsState,
    sendFrame,
  };
}
