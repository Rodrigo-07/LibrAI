import React from "react";
import { useState } from "react";
import { StageConfig } from "../../domain/trails/types";
import { ActivityPlayer } from "./ActivityPlayer";

interface Props {
  stage: StageConfig;
  onFinishedStage?: () => void;
}

export function StagePlayer({ stage, onFinishedStage }: Props) {
  const [idx, setIdx] = useState(0);
  const activity = stage.activities[idx];

  const handleComplete = () => {
    if (idx < stage.activities.length - 1) {
      // Próxima atividade
      setIdx((i) => i + 1);
    } else {
      // Terminou todas as atividades da fase
      onFinishedStage?.();
    }
  };

  if (!activity) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-center">
          <h2 className="text-2xl font-bold mb-4">✅ Fase completa!</h2>
          <p className="text-gray-600 mb-4">Você completou todas as atividades desta fase.</p>
          <button 
            onClick={onFinishedStage}
            className="px-6 py-3 bg-green-500 text-white rounded-xl hover:bg-green-600"
          >
            Continuar
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full h-full">
      {/* Indicador de progresso */}
      <div className="fixed top-4 left-1/2 transform -translate-x-1/2 z-50">
        <div className="bg-white/95 rounded-full px-6 py-2 shadow-lg border">
          <div className="text-sm font-semibold text-gray-700">
            Atividade {idx + 1} de {stage.activities.length}
          </div>
        </div>
      </div>

      <ActivityPlayer activity={activity} onComplete={handleComplete} />
    </div>
  );
}
