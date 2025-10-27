import React, { useEffect, useMemo, useRef, useState } from "react";
import Webcam from "react-webcam";

const BRAND = {
  blue: "#173a7a",
  blueLight: "#2d68c4",
  cream: "#fffaf2",
  yellow: "#f5be3a",
};
const STREAM_FPS = 8; // taxa de envio ao backend

// Componente de confetes
function Confetti() {
  const [confettiPieces, setConfettiPieces] = useState([]);

  useEffect(() => {
    // Criar confetes
    const pieces = [];
    for (let i = 0; i < 50; i++) {
      pieces.push({
        id: i,
        x: Math.random() * 100,
        y: -10,
        rotation: Math.random() * 360,
        color: ['#f5be3a', '#22c55e', '#3b82f6', '#ef4444', '#8b5cf6'][Math.floor(Math.random() * 5)],
        size: Math.random() * 10 + 5,
        speedX: (Math.random() - 0.5) * 4,
        speedY: Math.random() * 3 + 2,
      });
    }
    setConfettiPieces(pieces);
  }, []);

  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden">
      {confettiPieces.map((piece) => (
        <div
          key={piece.id}
          className="absolute animate-bounce"
          style={{
            left: `${piece.x}%`,
            top: `${piece.y}%`,
            backgroundColor: piece.color,
            width: `${piece.size}px`,
            height: `${piece.size}px`,
            transform: `rotate(${piece.rotation}deg)`,
            animation: `confetti-fall 3s ease-out forwards`,
          }}
        />
      ))}
      <style jsx>{`
        @keyframes confetti-fall {
          to {
            transform: translateY(100vh) rotate(720deg);
            opacity: 0;
          }
        }
      `}</style>
    </div>
  );
}

function HighlightedWord({ word }) {
  if (!word) return null;
  const first = word[0];
  const rest = word.slice(1);
  return (
    <h2 className="text-2xl md:text-3xl font-semibold">
      <span style={{ color: BRAND.yellow }} className="font-bold">{first}</span>
      <span className="text-gray-900">{rest}</span>
    </h2>
  );
}

const CARDS = [
  { word: "Banana", img: "https://storage.needpix.com/rsynced_images/banana-25339_1280.png" },
  { word: "Cavalo",   img: "https://i.pinimg.com/736x/05/d6/c4/05d6c4309429cb9cb320a26d072488dc.jpg" },
  { word: "Sapo",   img: "https://png.pngtree.com/png-vector/20231108/ourmid/pngtree-frog-cartoon-animal-png-image_10445170.png" },
  { word: "Avião",   img: "https://static.vecteezy.com/ti/vetor-gratis/p1/6458127-helice-aviao-cartoon-clipart-ilustracao-gratis-vetor.jpg" },
  { word: "Lápis",   img: "https://img.freepik.com/vetores-gratis/estilo-liso-redondo-do-lapis_78370-7571.jpg" },
];

export default function LibrAIPlayWS() {
  const webcamRef = useRef(null);
  const wsRef = useRef(null);
  const snapCanvasRef = useRef(null);
  const lastSentTimeRef = useRef(null); // Para rastrear o tempo de envio

  const [idx, setIdx] = useState(0);
  const [wsState, setWsState] = useState("DISCONNECTED");
  const [displayLetter, setDisplayLetter] = useState("");
  const [lastPredictionRaw, setLastPredictionRaw] = useState("");
  const [showVictory, setShowVictory] = useState(false);
  const [previousMatch, setPreviousMatch] = useState(false);
  const [latency, setLatency] = useState(null); // Estado para armazenar a latência

  const [canAdvance, setCanAdvance] = useState(false);

  const currentCard = CARDS[idx % CARDS.length];
  const targetLetter = useMemo(() => currentCard.word[0].toUpperCase(), [currentCard]);
  const match = (displayLetter || "").toUpperCase() === targetLetter;

  // Detectar quando acerta a letra para mostrar animação
  useEffect(() => {
    if (match && !previousMatch) {
      setShowVictory(true);
      setCanAdvance(true);
    }
    setPreviousMatch(match);
  }, [match, previousMatch]);

  // WebSocket
  useEffect(() => {
    const ws = new WebSocket("ws://localhost:8000/ws/predict");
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
        const letter = data.letter ?? "";
        setLastPredictionRaw(letter);
        if (letter) setDisplayLetter(letter);

        // Calcular a latência
        const now = Date.now();
        if (lastSentTimeRef.current) {
          const currentLatency = now - lastSentTimeRef.current;
          setLatency(currentLatency);
          
          // Log detalhado no console
          console.log(`📊 Predição recebida:`, {
            letra: letter,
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
  }, []);

  // Enviar frames continuamente (sem MediaPipe)
  useEffect(() => {
    let timer;
    function sendFrame() {
      const videoEl = webcamRef.current?.video;
      const ws = wsRef.current;
      if (!videoEl || !ws || ws.readyState !== WebSocket.OPEN) return;

      const cvs = snapCanvasRef.current || document.createElement("canvas");
      snapCanvasRef.current = cvs;
      cvs.width = videoEl.videoWidth || 640;
      cvs.height = videoEl.videoHeight || 480;
      const ctx = cvs.getContext("2d");

      // Envia o frame atual e registra o tempo
      ctx.drawImage(videoEl, 0, 0, cvs.width, cvs.height);
      cvs.toBlob((blob) => {
        if (blob && ws.readyState === WebSocket.OPEN) {
          lastSentTimeRef.current = Date.now(); // Registrar o tempo ANTES de enviar
          blob.arrayBuffer().then((ab) => {
            ws.send(ab);
            console.log(`📤 Frame enviado às ${new Date().toISOString()}`);
          });
        }
      }, "image/jpeg", 0.6);
    }

    timer = setInterval(sendFrame, 1000 / STREAM_FPS);
    return () => clearInterval(timer);
  }, []);

  const nextCard = () => {
    if (!canAdvance) return; // usa canAdvance ao invés de match
    setIdx((i) => i + 1);
    setDisplayLetter("");
    setLastPredictionRaw("");
    setShowVictory(false);
    setCanAdvance(false); // <-- desabilita novamente no próximo card
    setPreviousMatch(false); // saneia o detector de borda de acerto
  };

  return (
    <div
      className="w-full h-screen flex items-stretch justify-center bg-white"
      style={{ fontFamily: "Poppins, system-ui, -apple-system, Segoe UI, Roboto" }}
    >
      <div className="w-full h-full flex flex-col">
        {/* moldura azul ocupando a tela inteira */}
        <div className="w-full h-full rounded-none md:rounded-3xl shadow-xl flex flex-col p-0 md:p-5" style={{ background: BRAND.blue }}>
          <div className="w-full h-full rounded-none md:rounded-2xl overflow-hidden flex flex-col" style={{ background: BRAND.cream }}>
            {/* barra superior */}
            <div className="flex items-center px-4 py-3" style={{ background: BRAND.blueLight }}>
              <div className="flex items-center gap-2">
                <div className="w-12 h-12 rounded-md bg-white/10 flex items-center justify-center overflow-hidden">
                  <img 
                    src="/logo-librAI.png" 
                    alt="LibrAI Logo" 
                    className="w-full h-full object-contain"
                  />
                </div>
              </div>
              {/* <div className="ml-4 text-white/90 text-xs md:text-sm">
                {wsState}
              </div> */}
              <div className="ml-auto flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-white/65 block" />
                <span className="w-3 h-3 rounded-full bg-white/65 block" />
                <span className="w-3 h-3 rounded-full bg-white/65 block" />
              </div>
            </div>

            {/* conteúdo ocupa toda a área visível */}
            <div className="flex-1 p-4 md:p-6 flex flex-col min-h-0">
              <div
                className="
                  grid flex-1 min-h-0
                  grid-rows-[1fr_1fr] md:grid-rows-1
                  grid-cols-1 md:grid-cols-[2fr_1fr]
                  gap-4 md:gap-6
                "
              >
                {/* ESQUERDA: Ilustração (preenche) */}
                <section className="relative rounded-xl md:rounded-2xl shadow-md overflow-hidden border bg-white" style={{ borderColor: "#e5e7eb" }}>
                  <img
                    src={currentCard.img}
                    alt={currentCard.word}
                    className="absolute inset-0 w-full h-full object-contain"
                    draggable={false}
                  />
                  <div className="absolute left-0 right-0 bottom-0 bg-white/90 backdrop-blur-sm border-t border-white/60 px-4 py-3 flex justify-center">
                    <HighlightedWord word={currentCard.word} />
                  </div>
                  <div className="absolute inset-0 pointer-events-none rounded-xl md:rounded-2xl border" style={{ borderColor: "#eef2ff" }} />
                </section>

                {/* DIREITA: Câmera (preenche) */}
                <section className="relative rounded-xl md:rounded-2xl shadow-md overflow-hidden border bg-white" style={{ borderColor: "#e5e7eb" }}>
                  <Webcam
                    ref={webcamRef}
                    audio={false}
                    mirrored
                    className="absolute inset-0 w-full h-full"
                    videoConstraints={{ width: 640, height: 480, facingMode: "user" }}
                    style={{ objectFit: "cover" }}
                  />

                  {/* Destaques GRANDES: Alvo e Detectado */}
                  <div className="absolute left-3 top-3 right-3 flex gap-3 items-start justify-between">
                    {/* Alvo */}
                    <div className="bg-white/95 rounded-2xl px-4 py-3 shadow-lg border">
                      <div className="text-[11px] text-gray-600 leading-none mb-1 tracking-wide uppercase">Alvo</div>
                      <div className="font-extrabold leading-none" style={{ color: BRAND.yellow, fontSize: "2.25rem", lineHeight: 1 }}>
                        {targetLetter}
                      </div>
                    </div>

                    {/* Você fez */}
                    <div
                      className="rounded-2xl px-4 py-3 shadow-lg border"
                      style={{
                        background: match ? "#22c55e" : BRAND.blue,
                        borderColor: match ? "#16a34a" : "#1e3a8a",
                      }}
                    >
                      <div className="text-[11px] text-white/90 leading-none mb-1 tracking-wide uppercase">Você fez</div>
                      <div className="font-extrabold leading-none text-white" style={{ fontSize: "2.25rem", lineHeight: 1 }}>
                        {displayLetter || "–"}
                      </div>
                    </div>
                  </div>

                  {/* Confetes de vitória */}
                  {showVictory && <Confetti />}
                  
                  {/* Mensagem de parabéns */}
                  {showVictory && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/20 backdrop-blur-sm">
                      <div 
                        className="bg-white rounded-3xl px-8 py-6 shadow-2xl border-4 animate-pulse"
                        style={{ borderColor: BRAND.yellow }}
                      >
                        <div className="text-center">
                          <div className="text-6xl mb-2">🎉</div>
                          <div 
                            className="text-3xl font-bold mb-2"
                            style={{ color: BRAND.yellow }}
                          >
                            Parabéns!
                          </div>
                          <div className="text-lg text-gray-600">
                            Você acertou a letra <span className="font-bold" style={{ color: BRAND.blue }}>{targetLetter}</span>!
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </section>
              </div>

              {/* faixa inferior (sempre visível) */}
              <div className="pt-4 md:pt-6 flex items-center justify-between">
                <div className="flex items-center gap-4">
                  {/* Indicador de latência */}
                  {latency !== null && (
                    <div className="bg-white/95 rounded-xl px-4 py-2 shadow-md border">
                      <div className="text-xs text-gray-600 leading-none mb-1 tracking-wide uppercase">Latência</div>
                      <div className="font-bold text-lg leading-none" style={{ color: latency < 100 ? "#22c55e" : latency < 300 ? BRAND.yellow : "#ef4444" }}>
                        {latency}ms
                      </div>
                    </div>
                  )}
                  {/* Status de conexão */}
                  <div className="bg-white/95 rounded-xl px-4 py-2 shadow-md border">
                    <div className="text-xs text-gray-600 leading-none mb-1 tracking-wide uppercase">Conexão</div>
                    <div className="flex items-center gap-2">
                      <div 
                        className="w-2 h-2 rounded-full"
                        style={{ 
                          backgroundColor: wsState === "CONNECTED" ? "#22c55e" : wsState === "DISCONNECTED" ? "#ef4444" : BRAND.yellow 
                        }}
                      />
                      <div className="font-semibold text-sm" style={{ color: BRAND.blue }}>
                        {wsState === "CONNECTED" ? "Online" : wsState === "DISCONNECTED" ? "Offline" : "Conectando"}
                      </div>
                    </div>
                  </div>
                </div>
                  <button
                    onClick={nextCard}
                    disabled={!canAdvance}
                    title={canAdvance ? "Avançar" : "Mostre a letra correta para avançar"}
                    className={`px-6 py-3 rounded-xl font-semibold transition-all duration-300 shadow-md transform
                                ${canAdvance 
                                  ? "text-gray-900 hover:scale-105 hover:shadow-lg" 
                                  : "opacity-40 cursor-not-allowed text-gray-500"}`}
                    style={{ 
                      background: canAdvance ? BRAND.yellow : "#d1d5db",
                      boxShadow: canAdvance ? "0 4px 15px rgba(245, 190, 58, 0.3)" : "none"
                    }}
                    aria-disabled={!canAdvance}
                  >
                    {canAdvance ? "Próximo ✨" : "Próximo"}
                  </button>
              </div>
            </div>
          </div>

          {/* base decorativa; remova se quiser zero margem */}
          <div className="mx-auto mt-4 h-3 w-40 rounded-full hidden md:block" style={{ background: BRAND.blue }} />
        </div>
      </div>
    </div>
  );
}
