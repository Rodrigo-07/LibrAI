import React from 'react';
import {Composition, getStaticFiles} from 'remotion';
import {LibrAIPromo, PromoProps} from './LibrAIPromo';
import {FPS, H, W} from './theme';

export const RemotionRoot: React.FC = () => {
  const hasNarration = getStaticFiles().some((file) => file.name === 'audio/narration.wav');
  return (
    <>
      <Composition id="LibrAIPromo" component={LibrAIPromo} durationInFrames={90 * FPS} fps={FPS} width={W} height={H} defaultProps={{narration: hasNarration, captions: true} satisfies PromoProps} />
      <Composition id="LibrAIPromoSemNarracao" component={LibrAIPromo} durationInFrames={90 * FPS} fps={FPS} width={W} height={H} defaultProps={{narration: false, captions: false} satisfies PromoProps} />
    </>
  );
};
