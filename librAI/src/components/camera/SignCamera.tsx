import Webcam from "react-webcam";
import { useEffect, useRef } from "react";

interface Props {
  fps?: number;
  onFrame: (blob: Blob) => void;
}

export function SignCamera({ fps = 8, onFrame }: Props) {
  const webcamRef = useRef<Webcam>(null);
  const snapCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    // fps = 0: só espelho, sem enviar quadros.
    if (!fps) return;
    const interval = setInterval(() => {
      const videoEl = webcamRef.current?.video as HTMLVideoElement | null;
      if (!videoEl) return;

      const cvs = snapCanvasRef.current || document.createElement("canvas");
      snapCanvasRef.current = cvs;
      cvs.width = videoEl.videoWidth || 640;
      cvs.height = videoEl.videoHeight || 480;
      const ctx = cvs.getContext("2d");
      if (!ctx) return;

      ctx.drawImage(videoEl, 0, 0, cvs.width, cvs.height);
      cvs.toBlob(
        (blob) => {
          if (blob) onFrame(blob);
        },
        "image/jpeg",
        0.6
      );
    }, 1000 / fps);

    return () => clearInterval(interval);
  }, [fps, onFrame]);

  return (
    <Webcam
      ref={webcamRef}
      audio={false}
      mirrored
      className="absolute inset-0 w-full h-full object-cover"
      videoConstraints={{ width: 640, height: 480, facingMode: "user" }}
    />
  );
}
