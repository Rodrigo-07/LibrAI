import React, { useState } from "react";
import { alphabetTrails } from "@/domain/trails/alphabetTrails";
import { TrailConfig } from "@/domain/trails/types";

const BRAND = {
  blue: "#173a7a",
  blueLight: "#2d68c4",
  cream: "#fffaf2",
  yellow: "#f5be3a",
};

// Cores temáticas para cada trilha
const themeColors: Record<string, string> = {
  FARM: "#8b4513",    // Marrom
  FAIR: "#ff6347",    // Tomate
  CITY: "#4169e1",    // Azul real
  FOREST: "#228b22",  // Verde floresta
  SCHOOL: "#ffa500",  // Laranja
};

const themeEmojis: Record<string, string> = {
  FARM: "🐄",
  FAIR: "🍎",
  CITY: "🏙️",
  FOREST: "🌳",
  SCHOOL: "🦉",
};

interface Props {
  onSelectTrail: (trail: TrailConfig) => void;
}

export function TrailMap({ onSelectTrail }: Props) {
  const [hoveredTrailId, setHoveredTrailId] = useState<string | null>(null);

  return (
    <div
      className="min-h-screen w-full bg-gradient-to-br from-blue-50 via-purple-50 to-pink-50"
      style={{ fontFamily: "Poppins, system-ui, -apple-system, Segoe UI, Roboto" }}
    >
      {/* Header */}
      <header className="bg-white shadow-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img 
              src="/logo-librAI.png" 
              alt="LibrAI" 
              className="h-12 w-12 object-contain"
            />
            <div>
              <h1 className="text-2xl font-bold" style={{ color: BRAND.blue }}>
                LibrAI
              </h1>
              <p className="text-sm text-gray-600">Aprenda Libras brincando!</p>
            </div>
          </div>
          
          <div className="flex items-center gap-4">
            <div className="text-right">
              <div className="text-sm text-gray-600">Progresso</div>
              <div className="flex items-center gap-2">
                <div className="h-2 w-32 bg-gray-200 rounded-full overflow-hidden">
                  <div 
                    className="h-full rounded-full transition-all duration-500"
                    style={{ 
                      width: "20%", 
                      background: `linear-gradient(90deg, ${BRAND.yellow}, ${BRAND.blueLight})` 
                    }}
                  />
                </div>
                <span className="text-sm font-semibold" style={{ color: BRAND.blue }}>
                  1/5
                </span>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 py-8">
        {/* Título e Introdução */}
        <div className="text-center mb-12">
          <h2 className="text-4xl md:text-5xl font-bold mb-4" style={{ color: BRAND.blue }}>
            🗺️ Mapa de Trilhas do Alfabeto
          </h2>
          <p className="text-lg text-gray-700 max-w-2xl mx-auto">
            Escolha uma trilha para começar sua jornada de aprendizado em Libras! 
            Cada trilha ensina 5 letras através de temas divertidos.
          </p>
        </div>

        {/* Trilha Visual - Estilo Khan Kids */}
        <div className="relative">
          {/* Linha conectora */}
          <div className="absolute left-1/2 top-0 bottom-0 w-1 bg-gradient-to-b from-transparent via-gray-300 to-transparent transform -translate-x-1/2 hidden md:block" />

          {/* Cards das Trilhas */}
          <div className="space-y-8">
            {alphabetTrails.map((trail, index) => {
              const isEven = index % 2 === 0;
              const isHovered = hoveredTrailId === trail.id;
              const themeColor = themeColors[trail.theme] || BRAND.blue;
              const themeEmoji = themeEmojis[trail.theme] || "📚";

              return (
                <div
                  key={trail.id}
                  className={`flex items-center gap-8 ${
                    isEven ? "md:flex-row" : "md:flex-row-reverse"
                  } flex-col`}
                >
                  {/* Card da Trilha */}
                  <div
                    className="flex-1 relative"
                    onMouseEnter={() => setHoveredTrailId(trail.id)}
                    onMouseLeave={() => setHoveredTrailId(null)}
                  >
                    <button
                      onClick={() => onSelectTrail(trail)}
                      className={`w-full bg-white rounded-3xl shadow-lg hover:shadow-2xl transition-all duration-300 transform ${
                        isHovered ? "scale-105" : "scale-100"
                      } overflow-hidden border-4 group`}
                      style={{ 
                        borderColor: isHovered ? themeColor : "transparent",
                      }}
                    >
                      {/* Banner Superior */}
                      <div 
                        className="h-32 flex items-center justify-center relative overflow-hidden"
                        style={{ 
                          background: `linear-gradient(135deg, ${themeColor}dd, ${themeColor})` 
                        }}
                      >
                        <div className="absolute inset-0 bg-white/10 transform -skew-y-3" />
                        <div className="text-8xl opacity-20 absolute right-4 top-1/2 transform -translate-y-1/2">
                          {themeEmoji}
                        </div>
                        <div className="relative z-10 text-center">
                          <h3 className="text-3xl font-bold text-white mb-1">
                            {trail.name}
                          </h3>
                          <div className="flex items-center justify-center gap-2 text-white/90">
                            <span className="text-sm font-medium">
                              Letras: {trail.letters?.join(" · ")}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Conteúdo */}
                      <div className="p-6">
                        {/* Mascote e Info */}
                        <div className="flex items-start gap-4 mb-4">
                          <div 
                            className="w-16 h-16 rounded-full flex items-center justify-center text-4xl flex-shrink-0"
                            style={{ backgroundColor: `${themeColor}22` }}
                          >
                            {themeEmoji}
                          </div>
                          <div className="flex-1 text-left">
                            <div className="text-sm text-gray-600 mb-1">
                              Mascote: <span className="font-semibold">{trail.mascot.name}</span>
                            </div>
                            <div className="text-sm text-gray-500">
                              {trail.stages.length} fases • {trail.stages.reduce((acc, s) => acc + s.activities.length, 0)} atividades
                            </div>
                          </div>
                        </div>

                        {/* Fases */}
                        <div className="flex gap-2 mb-4">
                          {trail.stages.map((stage) => (
                            <div
                              key={stage.id}
                              className="flex-1 rounded-xl p-3 text-center"
                              style={{ backgroundColor: `${themeColor}11` }}
                            >
                              <div className="text-xs text-gray-600 mb-1">
                                {stage.mode === "EXPLORE" ? "🎥" : "🎮"} {stage.name}
                              </div>
                              <div className="text-xs font-semibold" style={{ color: themeColor }}>
                                {stage.activities.length} atividades
                              </div>
                            </div>
                          ))}
                        </div>

                        {/* Botão */}
                        <div 
                          className="rounded-xl py-3 px-6 font-bold text-white text-center transition-all duration-300 group-hover:scale-105"
                          style={{ backgroundColor: themeColor }}
                        >
                          ▶️ Começar Trilha
                        </div>
                      </div>
                    </button>

                    {/* Número da Fase */}
                    <div
                      className="absolute -left-4 top-1/2 transform -translate-y-1/2 w-12 h-12 rounded-full flex items-center justify-center text-2xl font-bold text-white shadow-lg hidden md:flex"
                      style={{ backgroundColor: themeColor }}
                    >
                      {index + 1}
                    </div>
                  </div>

                  {/* Espaçador para a linha do meio */}
                  <div className="hidden md:block w-8" />
                </div>
              );
            })}
          </div>
        </div>

        {/* Info sobre competências */}
        <div className="mt-16 bg-white rounded-3xl shadow-lg p-8 max-w-4xl mx-auto">
          <h3 className="text-2xl font-bold mb-4 text-center" style={{ color: BRAND.blue }}>
            🎯 O que você vai aprender?
          </h3>
          <div className="grid md:grid-cols-3 gap-6">
            <div className="text-center p-4">
              <div className="text-4xl mb-2">👁️</div>
              <div className="font-semibold mb-2" style={{ color: BRAND.blue }}>
                Percepção Visual
              </div>
              <div className="text-sm text-gray-600">
                Reconheça sinais e associe com letras
              </div>
            </div>
            <div className="text-center p-4">
              <div className="text-4xl mb-2">✋</div>
              <div className="font-semibold mb-2" style={{ color: BRAND.blue }}>
                Motricidade Fina
              </div>
              <div className="text-sm text-gray-600">
                Faça os sinais com precisão
              </div>
            </div>
            <div className="text-center p-4">
              <div className="text-4xl mb-2">🧠</div>
              <div className="font-semibold mb-2" style={{ color: BRAND.blue }}>
                Autonomia
              </div>
              <div className="text-sm text-gray-600">
                Avalie e crie suas próprias expressões
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="mt-16 pb-8 text-center text-gray-600">
        <p className="text-sm">
          Feito com 💛 por LibrAI • Aprendizado significativo baseado em Bloom
        </p>
      </footer>
    </div>
  );
}
