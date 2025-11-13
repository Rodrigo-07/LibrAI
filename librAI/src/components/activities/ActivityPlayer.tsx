import React from "react";
import { ActivityConfig } from "../../domain/trails/types";
import ActivitySignLetter from "./ActivitySignLetter";

interface Props {
  activity: ActivityConfig;
  onComplete?: () => void;
}

export function ActivityPlayer({ activity, onComplete }: Props) {
  // Router de atividades - decide qual componente usar baseado no tipo
  switch (activity.type) {
    case "SIGN_LETTER":
      return <ActivitySignLetter config={activity} onComplete={onComplete} />;
    
    case "QUIZ_RECOGNIZE_SIGN":
      // TODO: implementar
      return (
        <div className="flex items-center justify-center h-screen">
          <div className="text-center">
            <h2 className="text-2xl font-bold mb-4">🚧 Quiz de Reconhecimento</h2>
            <p className="text-gray-600 mb-4">Atividade em desenvolvimento...</p>
            <button 
              onClick={onComplete}
              className="px-6 py-3 bg-blue-500 text-white rounded-xl hover:bg-blue-600"
            >
              Pular atividade
            </button>
          </div>
        </div>
      );
    
    case "MATCH_IMAGE_LETTER":
      // TODO: implementar
      return (
        <div className="flex items-center justify-center h-screen">
          <div className="text-center">
            <h2 className="text-2xl font-bold mb-4">🚧 Associar Imagem-Letra</h2>
            <p className="text-gray-600 mb-4">Atividade em desenvolvimento...</p>
            <button 
              onClick={onComplete}
              className="px-6 py-3 bg-blue-500 text-white rounded-xl hover:bg-blue-600"
            >
              Pular atividade
            </button>
          </div>
        </div>
      );
    
    case "SPOT_ERROR":
      // TODO: implementar
      return (
        <div className="flex items-center justify-center h-screen">
          <div className="text-center">
            <h2 className="text-2xl font-bold mb-4">🚧 Identificar Erro</h2>
            <p className="text-gray-600 mb-4">Atividade em desenvolvimento...</p>
            <button 
              onClick={onComplete}
              className="px-6 py-3 bg-blue-500 text-white rounded-xl hover:bg-blue-600"
            >
              Pular atividade
            </button>
          </div>
        </div>
      );
    
    case "SELF_REVIEW":
      // TODO: implementar
      return (
        <div className="flex items-center justify-center h-screen">
          <div className="text-center">
            <h2 className="text-2xl font-bold mb-4">🚧 Auto-avaliação</h2>
            <p className="text-gray-600 mb-4">Atividade em desenvolvimento...</p>
            <button 
              onClick={onComplete}
              className="px-6 py-3 bg-blue-500 text-white rounded-xl hover:bg-blue-600"
            >
              Pular atividade
            </button>
          </div>
        </div>
      );
    
    case "SPELL_WORD":
      // TODO: implementar
      return (
        <div className="flex items-center justify-center h-screen">
          <div className="text-center">
            <h2 className="text-2xl font-bold mb-4">🚧 Soletrar Palavra</h2>
            <p className="text-gray-600 mb-4">Atividade em desenvolvimento...</p>
            <button 
              onClick={onComplete}
              className="px-6 py-3 bg-blue-500 text-white rounded-xl hover:bg-blue-600"
            >
              Pular atividade
            </button>
          </div>
        </div>
      );
    
    case "VIDEO_INTRO":
      // TODO: implementar
      return (
        <div className="flex items-center justify-center h-screen">
          <div className="text-center">
            <h2 className="text-2xl font-bold mb-4">🎥 Vídeo Introdutório</h2>
            <p className="text-gray-600 mb-4">Atividade em desenvolvimento...</p>
            <button 
              onClick={onComplete}
              className="px-6 py-3 bg-blue-500 text-white rounded-xl hover:bg-blue-600"
            >
              Pular atividade
            </button>
          </div>
        </div>
      );
    
    default:
      return (
        <div className="flex items-center justify-center h-screen">
          <div className="text-center">
            <h2 className="text-2xl font-bold mb-4">❓ Atividade desconhecida</h2>
            <p className="text-gray-600">Tipo: {activity.type}</p>
          </div>
        </div>
      );
  }
}
