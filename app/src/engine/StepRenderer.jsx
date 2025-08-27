import React, { useState } from 'react';
import TalkingCard from '../features/TalkingCard';
import CameraStep from '../features/CameraStep';
import QuizLetter from '../features/QuizLetter';

export default function StepRenderer({ steps, onSuccess, onFail }) {
  const [idx, setIdx] = useState(0);
  const step = steps[idx];

  const next = () => {
    console.log('Próximo passo:', step);
    if (idx >= steps.length - 1) {
      onSuccess(step.successPhase || null);
    } else {
      setIdx(idx + 1);
    }
  };

  const handleResult = (ok) => {
    console.log('Resultado:', ok);
    if (ok) onSuccess(step.successPhase);
    else onFail(step.failPhase);
  };

  switch (step.layout) {
    case 'talkingHead+card':
      return (
        <TalkingCard
          speakerText={step.assets.speakerText}
          image={step.assets.image}
          onNext={next}
        />
      );
    case 'cameraFull':
      return (
        <CameraStep
          prompt={step.promptText}
          modelPath={step.cvModel}
          onResult={handleResult}
        />
      );
    case 'testLetter':
      return (
        <QuizLetter
          // letter={step.assets.letter}
          letter={'A'}
          onResult={handleResult}
        />
      )
    default:
      return <p>Layout não suportado: {step.layout}</p>;
  }
}
