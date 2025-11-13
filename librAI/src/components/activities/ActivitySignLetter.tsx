import React, { useEffect, useMemo, useState } from "react";
import { ActivityConfig } from "../../domain/trails/types";
import { useWebSocketSign } from "../../hooks/useWebSocketSign";
import { SignCamera } from "../camera/SignCamera";
import { Confetti } from "../feedback/Confetti";
import { FeedbackOverlay } from "../feedback/FeedbackOverlay";
import { VictoryMessage } from "../feedback/VictoryMessage";
import { ConnectionStatus } from "../feedback/ConnectionStatus";

const BRAND = {
  blue: "#173a7a",
  blueLight: "#2d68c4",
  cream: "#fffaf2",
  yellow: "#f5be3a",
};

interface CardPayload {
  word: string;
  img: string;
}

interface Props {
  config: ActivityConfig;
  onComplete?: () => void;
}

function HighlightedWord({ word }: { word: string }) {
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

export default function ActivitySignLetter({ config, onComplete }: Props) {
  const cards = config.payload.cards as CardPayload[];
  const [idx, setIdx] = useState(0);
  const [showVictory, setShowVictory] = useState(false);
  const [previousMatch, setPreviousMatch] = useState(false);
  const [canAdvance, setCanAdvance] = useState(false);

  const currentCard = cards[idx];
  const targetLetter = useMemo(() => currentCard.word[0].toUpperCase(), [currentCard]);

  const { letter, latency, wsState, sendFrame } = useWebSocketSign(
    "ws://localhost:8000/ws/predict"
  );

  const match = (letter || "").toUpperCase() === targetLetter;

  // Detectar quando acerta a letra para mostrar animação
  useEffect(() => {
    if (match && !previousMatch) {
      setShowVictory(true);
      setCanAdvance(true);
    }
    setPreviousMatch(match);
  }, [match, previousMatch]);

  const nextCard = () => {
    if (!canAdvance) return;
    
    if (idx < cards.length - 1) {
      setIdx((i) => i + 1);
      setShowVictory(false);
      setCanAdvance(false);
      setPreviousMatch(false);
    } else {
      // Atividade completa!
      onComplete?.();
    }
  };

  return (
    <div
      className="w-full h-screen flex items-stretch justify-center bg-white"
      style={{ fontFamily: "Poppins, system-ui, -apple-system, Segoe UI, Roboto" }}
    >
      <div className="w-full h-full flex flex-col">
        <div className="w-full h-full rounded-none md:rounded-3xl shadow-xl flex flex-col p-0 md:p-5" style={{ background: BRAND.blue }}>
          <div className="w-full h-full rounded-none md:rounded-2xl overflow-hidden flex flex-col" style={{ background: BRAND.cream }}>
            {/* Barra superior */}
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
              <div className="ml-auto flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-white/65 block" />
                <span className="w-3 h-3 rounded-full bg-white/65 block" />
                <span className="w-3 h-3 rounded-full bg-white/65 block" />
              </div>
            </div>

            {/* Conteúdo principal */}
            <div className="flex-1 p-4 md:p-6 flex flex-col min-h-0">
              <div className="grid flex-1 min-h-0 grid-rows-[1fr_1fr] md:grid-rows-1 grid-cols-1 md:grid-cols-[2fr_1fr] gap-4 md:gap-6">
                {/* ESQUERDA: Ilustração */}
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

                {/* DIREITA: Câmera */}
                <section className="relative rounded-xl md:rounded-2xl shadow-md overflow-hidden border bg-white" style={{ borderColor: "#e5e7eb" }}>
                  <SignCamera onFrame={sendFrame} />
                  
                  <FeedbackOverlay 
                    targetLetter={targetLetter}
                    detectedLetter={letter}
                    match={match}
                  />

                  {showVictory && <Confetti />}
                  {showVictory && <VictoryMessage targetLetter={targetLetter} />}
                </section>
              </div>

              {/* Faixa inferior */}
              <div className="pt-4 md:pt-6 flex items-center justify-between">
                <ConnectionStatus latency={latency} wsState={wsState} />
                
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

          <div className="mx-auto mt-4 h-3 w-40 rounded-full hidden md:block" style={{ background: BRAND.blue }} />
        </div>
      </div>
    </div>
  );
}
