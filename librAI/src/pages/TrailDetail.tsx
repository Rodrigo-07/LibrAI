import React from "react";
import { TrailConfig } from "@/domain/trails/types";

const BRAND = {
  blue: "#173a7a",
  blueLight: "#2d68c4",
  cream: "#fffaf2",
  yellow: "#f5be3a",
};

interface Props {
  trail: TrailConfig;
  onSelectStage: (stageId: string) => void;
  onBack: () => void;
}

export function TrailDetail({ trail, onSelectStage, onBack }: Props) {
  const themeColor = trail.mascot.color;

  return (
    <div
      className="min-h-screen w-full bg-gradient-to-br from-blue-50 via-purple-50 to-pink-50"
      style={{ fontFamily: "Poppins, system-ui, -apple-system, Segoe UI, Roboto" }}
    >
      {/* Header */}
      <header className="bg-white shadow-md">
        <div className="max-w-7xl mx-auto px-4 py-4 flex items-center justify-between">
          <button
            onClick={onBack}
            className="flex items-center gap-2 text-gray-600 hover:text-gray-900 transition-colors"
          >
            <span className="text-2xl">←</span>
            <span className="font-semibold">Voltar ao Mapa</span>
          </button>
          
          <div className="flex items-center gap-3">
            <div className="text-right">
              <div className="text-sm text-gray-600">{trail.name}</div>
              <div className="text-xs text-gray-500">
                {trail.letters?.join(" · ")}
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <div 
        className="py-16 relative overflow-hidden"
        style={{ background: `linear-gradient(135deg, ${themeColor}dd, ${themeColor})` }}
      >
        <div className="absolute inset-0 bg-white/10 transform -skew-y-3" />
        <div className="max-w-4xl mx-auto px-4 relative z-10 text-center text-white">
          <div className="text-8xl mb-4">
            {trail.theme === "FARM" ? "🐄" : 
             trail.theme === "FAIR" ? "🍎" :
             trail.theme === "CITY" ? "🏙️" :
             trail.theme === "FOREST" ? "🌳" : "🦉"}
          </div>
          <h1 className="text-5xl font-bold mb-4">{trail.name}</h1>
          <p className="text-xl mb-2">
            Mascote: {trail.mascot.name}
          </p>
          <p className="text-lg opacity-90">
            Aprenda as letras {trail.letters?.join(", ")} através de {
              trail.theme === "FARM" ? "animais da fazenda" :
              trail.theme === "FAIR" ? "frutas e alimentos da feira" :
              trail.theme === "CITY" ? "elementos da cidade" :
              trail.theme === "FOREST" ? "animais e plantas da floresta" :
              "objetos da escola"
            }
          </p>
        </div>
      </div>

      {/* Escolher Fase */}
      <main className="max-w-5xl mx-auto px-4 py-12">
        <h2 className="text-3xl font-bold text-center mb-8" style={{ color: BRAND.blue }}>
          Escolha como quer começar:
        </h2>

        <div className="grid md:grid-cols-2 gap-8">
          {trail.stages.map((stage) => (
            <button
              key={stage.id}
              onClick={() => onSelectStage(stage.id)}
              className="bg-white rounded-3xl shadow-lg hover:shadow-2xl transition-all duration-300 transform hover:scale-105 overflow-hidden group border-4 border-transparent hover:border-opacity-100"
              style={{ 
                borderColor: themeColor 
              }}
            >
              {/* Header */}
              <div 
                className="p-8 text-center relative overflow-hidden"
                style={{ backgroundColor: `${themeColor}22` }}
              >
                <div className="text-6xl mb-4">
                  {stage.mode === "EXPLORE" ? "🎥" : "🎮"}
                </div>
                <h3 className="text-3xl font-bold mb-2" style={{ color: themeColor }}>
                  {stage.name}
                </h3>
                <p className="text-gray-600">
                  {stage.mode === "EXPLORE" 
                    ? "Assista aos vídeos e conheça as letras"
                    : "Pratique com atividades interativas"
                  }
                </p>
              </div>

              {/* Atividades */}
              <div className="p-6">
                <div className="mb-4">
                  <div className="text-sm text-gray-600 mb-2">
                    {stage.activities.length} atividades incluídas:
                  </div>
                  <div className="space-y-2">
                    {stage.activities.map((activity, idx) => (
                      <div
                        key={activity.id}
                        className="flex items-center gap-3 p-3 rounded-xl"
                        style={{ backgroundColor: `${themeColor}11` }}
                      >
                        <div 
                          className="w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold text-white flex-shrink-0"
                          style={{ backgroundColor: themeColor }}
                        >
                          {idx + 1}
                        </div>
                        <div className="flex-1 text-left">
                          <div className="text-sm font-semibold text-gray-800">
                            {activity.title}
                          </div>
                          <div className="text-xs text-gray-500">
                            {activity.description}
                          </div>
                        </div>
                        <div className="text-xs px-2 py-1 rounded-full bg-white text-gray-600">
                          {activity.bloomLevel === "REMEMBER" ? "Lembrar" :
                           activity.bloomLevel === "UNDERSTAND" ? "Compreender" :
                           activity.bloomLevel === "APPLY" ? "Aplicar" :
                           activity.bloomLevel === "ANALYZE" ? "Analisar" :
                           activity.bloomLevel === "EVALUATE" ? "Avaliar" : "Criar"}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Botão */}
                <div 
                  className="rounded-xl py-4 px-6 font-bold text-white text-center transition-all duration-300 group-hover:scale-105"
                  style={{ backgroundColor: themeColor }}
                >
                  ▶️ Começar {stage.name}
                </div>
              </div>
            </button>
          ))}
        </div>

        {/* Dica pedagógica */}
        <div className="mt-12 bg-yellow-50 border-2 border-yellow-200 rounded-2xl p-6 max-w-2xl mx-auto">
          <div className="flex items-start gap-4">
            <div className="text-3xl">💡</div>
            <div>
              <h4 className="font-bold text-yellow-900 mb-2">Dica Pedagógica</h4>
              <p className="text-sm text-yellow-800">
                Recomendamos começar pelo <strong>Explorar</strong> para ter o primeiro contato 
                com as letras através de vídeos. Depois, vá para o <strong>Treinar</strong> para 
                praticar com atividades interativas que seguem a Taxonomia de Bloom.
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
