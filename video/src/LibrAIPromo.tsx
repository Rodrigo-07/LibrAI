import React from 'react';
import {AbsoluteFill, Sequence, staticFile} from 'remotion';
import {Audio} from '@remotion/media';
import {Captions} from './components/Captions';
import {IrisRing} from './components/IrisRing';
import {Reveal} from './components/Reveal';
import {Scene1Connection} from './scenes/Scene1Connection';
import {Scene2Reveal} from './scenes/Scene2Reveal';
import {Scene3Trails, S3_DWELL} from './scenes/Scene3Trails';
import {Scene4Activity} from './scenes/Scene4Activity';
import {Scene5AI, S5_STEPS, S5_SUCCESS} from './scenes/Scene5AI';
import {Scene6Science, S6_CARD_TIMES} from './scenes/Scene6Science';
import {Scene7Impact, S7_LINES} from './scenes/Scene7Impact';
import {Scene8Closing} from './scenes/Scene8Closing';
import {LAMP_POS} from './scenes/layout';
import {OVERLAP, T, easeInOut, sec} from './theme';

export type PromoProps = {narration: boolean; captions: boolean};

const SCENES = [
  {name: '1 · A conexão', from: T.s1, to: T.s2, C: Scene1Connection, reveal: 'none' as const},
  {name: '2 · Reveal LibrAI', from: T.s2, to: T.s3, C: Scene2Reveal, reveal: 'none' as const},
  {name: '3 · Aprendizagem gamificada', from: T.s3, to: T.s4, C: Scene3Trails, reveal: 'iris' as const, cx: LAMP_POS.x, cy: LAMP_POS.y},
  {name: '4 · Experiência de aprendizagem', from: T.s4, to: T.s5, C: Scene4Activity, reveal: 'fade' as const},
  {name: '5 · Inteligência artificial', from: T.s5, to: T.s6, C: Scene5AI, reveal: 'wipeUp' as const},
  {name: '6 · Ciência e educação', from: T.s6, to: T.s7, C: Scene6Science, reveal: 'wipeLeft' as const},
  {name: '7 · Impacto', from: T.s7, to: T.s8, C: Scene7Impact, reveal: 'iris' as const, cx: 960, cy: 560},
  {name: '8 · Encerramento', from: T.s8, to: T.end, C: Scene8Closing, reveal: 'iris' as const, cx: 960, cy: 260},
];

// efeitos sonoros: [segundo global, arquivo, volume]
const SFX: [number, string, number][] = [
  [T.s3, 'whoosh', 0.5], [T.s4, 'whoosh', 0.35], [T.s5, 'whoosh', 0.5], [T.s6, 'whoosh', 0.4], [T.s7, 'whoosh', 0.4],
  ...[0, 1, 2, 3, 4].map((i): [number, string, number] => [T.s3 + S3_DWELL(i) / 30 - 0.4, 'pop', 0.45]),
  [T.s4 + 142 / 30, 'pop', 0.5], [T.s4 + 214 / 30, 'pop', 0.5], [T.s4 + 286 / 30, 'pop', 0.5],
  ...Array.from({length: 7}, (_, i): [number, string, number] => [T.s5 + (54 + i * 6) / 30, 'tick', 0.35]),
  ...S5_STEPS.map((f): [number, string, number] => [T.s5 + f / 30, 'tick', 0.3]),
  [T.s5 + 100 / 30, 'scan', 0.4],
  [T.s5 + S5_SUCCESS / 30, 'success', 0.7],
  ...S6_CARD_TIMES.map((f): [number, string, number] => [T.s6 + f / 30, 'pop', 0.5]),
  ...S7_LINES.map((f): [number, string, number] => [T.s7 + f / 30, 'pop', 0.4]),
];

export const LibrAIPromo: React.FC<PromoProps> = ({narration, captions}) => {
  return (
    <AbsoluteFill style={{background: '#F5F1F1'}}>
      {SCENES.map((s, i) => {
        const last = i === SCENES.length - 1;
        const dur = sec(s.to - s.from) + (last ? 0 : OVERLAP);
        const Comp = s.C;
        return (
          <Sequence key={s.name} name={s.name} from={sec(s.from)} durationInFrames={dur}>
            <Reveal kind={s.reveal === 'none' ? 'none' : s.reveal} cx={'cx' in s ? s.cx : 960} cy={'cy' in s ? s.cy : 540}>
              <Comp />
            </Reveal>
          </Sequence>
        );
      })}
      {SCENES.filter((s) => s.reveal === 'iris').map((s) => (
        <Sequence key={'ring' + s.name} name={'anel ' + s.name} from={sec(s.from)} durationInFrames={OVERLAP + 2}>
          <IrisRing cx={'cx' in s ? s.cx : 960} cy={'cy' in s ? s.cy : 540} start={0} duration={OVERLAP} easing={easeInOut} />
        </Sequence>
      ))}
      {captions && narration && <Captions />}

      <Audio src={staticFile(narration ? 'audio/music.wav' : 'audio/music-full.wav')} volume={1} />
      {narration && <Audio src={staticFile('audio/narration.wav')} volume={1} />}
      {SFX.map(([t, f, v], i) => (
        <Sequence key={i} from={Math.round(t * 30)} durationInFrames={90} layout="none">
          <Audio src={staticFile(`audio/sfx/${f}.wav`)} volume={v} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
