import React, { useState } from 'react';
import StepRenderer from './StepRenderer';

export default function PhasePlayer({ phases }) {
  const [phaseIdx, setPhaseIdx] = useState(0);

  const currentPhase = phases[phaseIdx];

  const goto = (targetId) => {
    if (targetId) {
      const idx = phases.findIndex(p => p.id === targetId);
      if (idx !== -1) {
        setPhaseIdx(idx);
        return;
      }
    }
    setPhaseIdx(prev => Math.min(prev + 1, phases.length - 1));
  };

  return (
    <StepRenderer
      steps={currentPhase.steps}
      onSuccess={(id) => goto(id)}
      onFail={(id) => goto(id)}
    />
  );
}
