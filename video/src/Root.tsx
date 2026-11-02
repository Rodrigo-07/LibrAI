import React from 'react';
import {Composition} from 'remotion';
import {LibrAIPromo, PromoProps} from './LibrAIPromo';
import {FPS, H, W} from './theme';

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition id="LibrAIPromo" component={LibrAIPromo} durationInFrames={90 * FPS} fps={FPS} width={W} height={H} defaultProps={{narration: true, captions: true} satisfies PromoProps} />
      <Composition id="LibrAIPromoSemNarracao" component={LibrAIPromo} durationInFrames={90 * FPS} fps={FPS} width={W} height={H} defaultProps={{narration: false, captions: false} satisfies PromoProps} />
    </>
  );
};
