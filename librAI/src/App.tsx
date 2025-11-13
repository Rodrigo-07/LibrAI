import React, { useState } from "react";
import { TrailMap } from "@/pages/TrailMap";
import { TrailDetail } from "@/pages/TrailDetail";
import { StagePlayer } from "@/components/activities/StagePlayer";
import { TrailConfig, StageConfig } from "@/domain/trails/types";

type AppView = "map" | "trail-detail" | "playing";

function App() {
  const [view, setView] = useState<AppView>("map");
  const [selectedTrail, setSelectedTrail] = useState<TrailConfig | null>(null);
  const [selectedStage, setSelectedStage] = useState<StageConfig | null>(null);

  const handleSelectTrail = (trail: TrailConfig) => {
    setSelectedTrail(trail);
    setView("trail-detail");
  };

  const handleSelectStage = (stageId: string) => {
    if (!selectedTrail) return;
    const stage = selectedTrail.stages.find((s) => s.id === stageId);
    if (stage) {
      setSelectedStage(stage);
      setView("playing");
    }
  };

  const handleStageComplete = () => {
    console.log("🎉 Fase completa!");
    // Voltar para o mapa
    setView("map");
    setSelectedTrail(null);
    setSelectedStage(null);
    alert("Parabéns! Você completou todas as atividades! 🎉");
  };

  const handleBackToMap = () => {
    setView("map");
    setSelectedTrail(null);
    setSelectedStage(null);
  };

  const handleBackToTrailDetail = () => {
    setView("trail-detail");
    setSelectedStage(null);
  };

  // Renderizar a view apropriada
  if (view === "map") {
    return <TrailMap onSelectTrail={handleSelectTrail} />;
  }

  if (view === "trail-detail" && selectedTrail) {
    return (
      <TrailDetail
        trail={selectedTrail}
        onSelectStage={handleSelectStage}
        onBack={handleBackToMap}
      />
    );
  }

  if (view === "playing" && selectedStage) {
    return (
      <div className="relative">
        {/* Botão de voltar fixo */}
        <button
          onClick={handleBackToTrailDetail}
          className="fixed top-4 left-4 z-50 bg-white/90 backdrop-blur-sm hover:bg-white shadow-lg rounded-full px-4 py-2 flex items-center gap-2 transition-all duration-300 hover:scale-105"
        >
          <span className="text-xl">←</span>
          <span className="font-semibold text-gray-700">Voltar</span>
        </button>

        <StagePlayer stage={selectedStage} onFinishedStage={handleStageComplete} />
      </div>
    );
  }

  return <div>Carregando...</div>;
}

export default App;
