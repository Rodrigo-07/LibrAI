// src/engine/useLibrasDetector.js
import { useRef, useState, useEffect, useCallback } from 'react';
import * as handpose from '@tensorflow-models/handpose';
import * as fp from 'fingerpose';
import Handsigns from '../../../model/src/handsigns';
import { drawHand } from '../../../model/src/components/handposeutil';
import '@tensorflow/tfjs-backend-webgl';

/* ────── mapa letra → nome do gesto em Handsigns ────── */
const letterToGesture = {
  A: 'aSign', B: 'bSign', C: 'cSign', D: 'dSign', E: 'eSign',
  F: 'fSign', G: 'gSign', H: 'hSign', I: 'iSign', J: 'jSign',
  K: 'kSign', L: 'lSign', M: 'mSign', N: 'nSign', O: 'oSign',
  P: 'pSign', Q: 'qSign', R: 'rSign', S: 'sSign', T: 'tSign',
  U: 'uSign', V: 'vSign', W: 'wSign', X: 'xSign', Y: 'ySign',
  Z: 'zSign',
};

/* ────── mapa inverso gesto → letra ────── */
const gestureToLetter = Object.fromEntries(
  Object.entries(letterToGesture).map(([letter, gesture]) => [gesture, letter])
);

/* ───────────────────────────────────────── */
export function useLibrasDetector(
  targetLetter,
  {
    threshold = 4.5,   // menos rígido que 6.5
    interval  = 100,   // ms entre leituras
    onMatch   = () => {}
  } = {}
) {
  /* refs para webcam & canvas */
  const webcamRef = useRef(null);
  const canvasRef = useRef(null);

  /* estados visíveis */
  const [ready,      setReady] = useState(false);
  const [match,      setMatch] = useState(false);
  const [confidence, setConf]  = useState(0);
  const [error,      setErr]   = useState(null);

  /* refs internas */
  const netRef  = useRef(null);
  const loopRef = useRef(null);

  /* ──────────────── CARREGA MODELO ──────────────── */
  useEffect(() => {
    handpose.load()
      .then(net => {
        netRef.current = net;
        setReady(true);
        console.log('[LibrasDetector] ✅ Modelo handpose carregado');
      })
      .catch(err => {
        console.error('[LibrasDetector] ❌ Erro ao carregar modelo:', err);
        setErr(err);
      });
    return stop; // limpa intervalo ao desmontar
  }, []);

  /* ──────────────── REINICIA QUANDO A LETRA MUDA ──────────────── */
  useEffect(() => {
    if (!ready) return;
    stop();
    start();
    console.log(`[LibrasDetector] ▶️ Loop para letra “${targetLetter}”`);
    return stop;
  }, [ready, targetLetter]);

  const start = useCallback(() => {
    loopRef.current = setInterval(detect, interval);
  }, [interval]);

  const stop = useCallback(() => {
    if (loopRef.current) clearInterval(loopRef.current);
    loopRef.current = null;
    console.log('[LibrasDetector] ⏹️ Loop pausado');
  }, []);

  /* ────── util para pegar confiança (score ou confidence) ────── */
  function getConf(g) {
    if (typeof g.confidence === 'number') return g.confidence;
    if (typeof g.score      === 'number') return g.score;
    return 0;
  }

  /* ──────────────── LOOP PRINCIPAL ──────────────── */
  const detect = async () => {
    const videoEl = webcamRef.current?.video;
    if (!videoEl || videoEl.readyState !== 4) return;

    /* ajusta tamanhos */
    const { videoWidth: w, videoHeight: h } = videoEl;
    videoEl.width  = w;
    videoEl.height = h;
    if (canvasRef.current) {
      canvasRef.current.width  = w;
      canvasRef.current.height = h;
    }

    /* estima mão */
    const hand = await netRef.current.estimateHands(videoEl);
    if (!hand.length) { draw(hand); return; }

    /* estima gestos */
    const GE = new fp.GestureEstimator([
      fp.Gestures.ThumbsUpGesture,
      ...Object.values(Handsigns)
    ]);
    const est = await GE.estimate(hand[0].landmarks, threshold);
    draw(hand);

    if (est.gestures && est.gestures.length > 0) {
      /* gesto com maior confiança */
      const best = est.gestures.reduce(
        (prev, g) => (getConf(g) > getConf(prev) ? g : prev),
        est.gestures[0]
      );

      const conf            = getConf(best);
      const expectedGesture = letterToGesture[targetLetter.toUpperCase()];
      const expectedLetter  = targetLetter.toUpperCase();
      const detectedGesture = best.name;
      const detectedLetter  = gestureToLetter[detectedGesture];
      const ok              = detectedGesture === expectedGesture;

      setConf(conf);
      setMatch(ok);

      console.log(
        `[LibrasDetector] gesto=${detectedGesture} → letra=${detectedLetter} `
      + `(${conf.toFixed(2)}) | esperado=${expectedLetter} | `
      + (ok ? '✅ MATCH' : '❌')
      );

      if (ok) onMatch(conf);
    } else {
      console.log('[LibrasDetector] Nenhum gesto acima do threshold');
      setMatch(false);
      setConf(0);
    }
  };

  /* ────── desenha esqueleto da mão ────── */
  function draw(hand) {
    if (!canvasRef.current) return;
    const ctx = canvasRef.current.getContext('2d');
    drawHand(hand, ctx);
  }

  /* valores expostos para o componente que usa o hook */
  return {
    webcamRef,
    canvasRef,
    ready,
    match,
    confidence,
    error,
    start,
    stop
  };
}
