import React, { useRef, useEffect, useState } from 'react';
import * as tf from '@tensorflow/tfjs';

export default function CameraStep({ prompt, modelPath, onResult }) {
  const videoRef = useRef(null);
  const [model, setModel] = useState(null);

  useEffect(() => {
    // tf.loadGraphModel(modelPath).then(setModel).catch(console.error);
    navigator.mediaDevices.getUserMedia({ video: true })
      .then(stream => {
        if (videoRef.current) videoRef.current.srcObject = stream;
      });
  }, [modelPath]);

  const check = async () => {
    if (!model || !videoRef.current) return;
    const isOk = Math.random() > 0.5;
    onResult(isOk);
  };

  return (
    <div style={{ textAlign: 'center' }}>
      <p>{prompt}</p>
      <video ref={videoRef} autoPlay width="320" height="240" style={{ border: '1px solid black' }} />
      <div>
        <button onClick={check}>Verificar</button>
      </div>
    </div>
  );
}
