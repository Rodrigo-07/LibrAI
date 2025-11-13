import React from "react";
import { ActivityConfig } from "../../domain/trails/types";
import ActivitySignLetter from "./ActivitySignLetter";
import { ActivityVideoIntro } from "./ActivityVideoIntro";
import { ActivityQuizRecognizeSign } from "./ActivityQuizRecognizeSign";
import { ActivityMatchImageLetter } from "./ActivityMatchImageLetter";
import { ActivitySpotError } from "./ActivitySpotError";
import { ActivitySelfReview } from "./ActivitySelfReview";
import { ActivitySpellWord } from "./ActivitySpellWord";
import { InesVideosActivity } from "./InesVideosActivity";

interface Props {
  activity: ActivityConfig;
  onComplete?: () => void;
}

export function ActivityPlayer({ activity, onComplete }: Props) {
  // Router de atividades - decide qual componente usar baseado no tipo
  switch (activity.type) {
    case "VIDEO_INTRO":
      return <ActivityVideoIntro onComplete={onComplete} />;
    
    case "INES_VIDEOS":
      return (
        <InesVideosActivity
          letters={activity.payload.letters}
          title={activity.payload.title}
          subtitle={activity.payload.subtitle}
          instructions={activity.payload.instructions}
          autoPlay={activity.payload.autoPlay}
          showControls={activity.payload.showControls}
          onComplete={onComplete}
        />
      );
    
    case "SIGN_LETTER":
      return <ActivitySignLetter config={activity} onComplete={onComplete} />;
    
    case "QUIZ_RECOGNIZE_SIGN":
      return (
        <ActivityQuizRecognizeSign
          letters={activity.payload.letters}
          questions={activity.payload.questions}
          onComplete={onComplete}
        />
      );
    
    case "MATCH_IMAGE_LETTER":
      return (
        <ActivityMatchImageLetter
          items={activity.payload.items}
          onComplete={onComplete}
        />
      );
    
    case "SPOT_ERROR":
      return (
        <ActivitySpotError
          challenges={activity.payload.challenges}
          onComplete={onComplete}
        />
      );
    
    case "SELF_REVIEW":
      return (
        <ActivitySelfReview
          letters={activity.payload.letters}
          instructions={activity.payload.instructions}
          criteria={activity.payload.criteria}
          onComplete={onComplete}
        />
      );
    
    case "SPELL_WORD":
      return (
        <ActivitySpellWord
          words={activity.payload.words}
          instructions={activity.payload.instructions}
          onComplete={onComplete}
        />
      );
    
    default:
      return (
        <div className="flex items-center justify-center h-screen">
          <div className="text-center">
            <h2 className="text-2xl font-bold mb-4">❓ Atividade desconhecida</h2>
            <p className="text-gray-600">Tipo: {activity.type}</p>
            <button 
              onClick={onComplete}
              className="px-6 py-3 bg-gray-500 text-white rounded-xl hover:bg-gray-600"
            >
              Pular atividade
            </button>
          </div>
        </div>
      );
  }
}
