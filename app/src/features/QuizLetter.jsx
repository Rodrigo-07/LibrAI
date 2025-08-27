import React, { useEffect } from 'react';
import Webcam from 'react-webcam';
import { useLibrasDetector } from '../engine/useLibrasDetector';

export default function QuizLetter({ letter }) {
  const {
    webcamRef,
    canvasRef,
    ready,
    match,
    confidence,
    error,
  } = useLibrasDetector(letter, {
    onMatch: (c) => console.log(`🎉 Acertou! conf=${c.toFixed(2)}`),
  });

  if (error) return <p>Erro: {String(error)}</p>;

  return (
    <div style={{ position: 'relative' }}>
      <Webcam ref={webcamRef} width={320} height={240} />
      <canvas
        ref={canvasRef}
        style={{ position: 'absolute', left: 0, top: 0 }}
      />
      <p>
        {ready ? (
          match ? '✅ Acertou!' : `Mostre a letra ${letter} em Libras`
        ) : (
          'Carregando modelo…'
        )}
      </p>
      {ready && <small>confiança {confidence.toFixed(2)}</small>}
    </div>
  );
}
