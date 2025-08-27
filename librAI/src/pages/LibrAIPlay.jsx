import React, { useEffect, useMemo, useRef, useState } from "react";
import Webcam from "react-webcam";

const BRAND = {
  blue: "#173a7a",
  blueLight: "#2d68c4",
  cream: "#fffaf2",
  yellow: "#f5be3a",
};
const STREAM_FPS = 8; // taxa de envio ao backend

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
  { word: "Banana", img: "https://st2.depositphotos.com/2485347/7287/v/950/depositphotos_72872485-stock-illustration-cartoon-bunch-of-bananas.jpg" },
  { word: "Gato",   img: "https://img.freepik.com/vetores-gratis/pequeno-personagem-de-desenho-animado-de-gato-bonito_1308-153750.jpg" },
  { word: "Flor",   img: "https://img.freepik.com/vetores-premium/um-desenho-de-flores-coloridas-com-as-cores-do-arco-iris_761413-3871.jpg?semt=ais_hybrid&w=740" },
];

export default function LibrAIPlayWS() {
  const webcamRef = useRef(null);
  const wsRef = useRef(null);
  const snapCanvasRef = useRef(null);

  const [idx, setIdx] = useState(0);
  const [wsState, setWsState] = useState("DISCONNECTED");
  const [displayLetter, setDisplayLetter] = useState("");
  const [lastPredictionRaw, setLastPredictionRaw] = useState("");

  const currentCard = CARDS[idx % CARDS.length];
  const targetLetter = useMemo(() => currentCard.word[0].toUpperCase(), [currentCard]);
  const match = (displayLetter || "").toUpperCase() === targetLetter;

  // WebSocket
  useEffect(() => {
    const ws = new WebSocket("ws://localhost:8000/ws/predict");
    wsRef.current = ws;
    ws.onopen = () => setWsState("CONNECTED");
    ws.onclose = () => setWsState("DISCONNECTED");
    ws.onerror = () => setWsState("ERROR");
    ws.onmessage = (ev) => {
      try {
        const data = JSON.parse(ev.data);
        const letter = data.letter ?? "";
        setLastPredictionRaw(letter);
        if (letter) setDisplayLetter(letter);
      } catch {}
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

      // Envia o frame atual
      ctx.drawImage(videoEl, 0, 0, cvs.width, cvs.height);
      cvs.toBlob((blob) => {
        if (blob && ws.readyState === WebSocket.OPEN) {
          blob.arrayBuffer().then((ab) => ws.send(ab));
        }
      }, "image/jpeg", 0.6);
    }

    timer = setInterval(sendFrame, 1000 / STREAM_FPS);
    return () => clearInterval(timer);
  }, []);

  const nextCard = () => {
    if (!match) return; // só avança se acertar
    setIdx((i) => i + 1);
    setDisplayLetter("");
    setLastPredictionRaw("");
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
                <div className="w-7 h-7 rounded-md bg-white/15 flex items-center justify-center">
                  <span className="text-white text-lg">🤖</span>
                </div>
                <div className="text-white text-xl md:text-2xl font-bold" style={{ fontFamily: "Fredoka, Poppins, sans-serif" }}>
                  LibrAI
                </div>
              </div>
              <div className="ml-4 text-white/90 text-xs md:text-sm">
                {wsState}
              </div>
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
                <section
                  className="relative rounded-xl md:rounded-2xl shadow-md overflow-hidden border bg-white"
                  style={{ borderColor: "#e5e7eb" }}
                >
                  <img
                    src={currentCard.img}
                    alt={currentCard.word}
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                  {/* faixa com nome da palavra (primeira letra destacada) */}
                  <div className="absolute left-0 right-0 bottom-0 bg-white/90 backdrop-blur-sm border-t border-white/60 px-4 py-3">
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
                </section>
              </div>

              {/* faixa inferior (sempre visível) */}
              <div className="pt-4 md:pt-6 flex items-center justify-between">
                <div>
                  <p className="uppercase tracking-wide text-[11px] md:text-xs text-gray-500 mb-1">
                    Diga a letra em Libras
                  </p>
                  {/* Pode manter vazio aqui pois o nome já aparece na faixa da imagem */}
                </div>
                <button
                  onClick={nextCard}
                  disabled={!match}
                  title={match ? "Avançar" : "Mostre a letra correta para avançar"}
                  className={`px-6 py-3 rounded-xl font-semibold transition shadow-md
                              ${match ? "text-gray-900" : "opacity-60 cursor-not-allowed"}`}
                  style={{ background: BRAND.yellow }}
                  aria-disabled={!match}
                >
                  Próximo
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
