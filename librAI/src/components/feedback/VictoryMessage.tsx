import React from "react";

const BRAND = {
  blue: "#173a7a",
  yellow: "#f5be3a",
};

interface Props {
  targetLetter: string;
}

export function VictoryMessage({ targetLetter }: Props) {
  return (
    <div className="absolute inset-0 flex items-center justify-center bg-black/20 backdrop-blur-sm">
      <div 
        className="bg-white rounded-3xl px-8 py-6 shadow-2xl border-4 animate-pulse"
        style={{ borderColor: BRAND.yellow }}
      >
        <div className="text-center">
          <div className="text-6xl mb-2">🎉</div>
          <div 
            className="text-3xl font-bold mb-2"
            style={{ color: BRAND.yellow }}
          >
            Parabéns!
          </div>
          <div className="text-lg text-gray-600">
            Você acertou a letra <span className="font-bold" style={{ color: BRAND.blue }}>{targetLetter}</span>!
          </div>
        </div>
      </div>
    </div>
  );
}
