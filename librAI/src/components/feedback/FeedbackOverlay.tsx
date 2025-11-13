import React from "react";

const BRAND = {
  blue: "#173a7a",
  blueLight: "#2d68c4",
  cream: "#fffaf2",
  yellow: "#f5be3a",
};

interface Props {
  targetLetter: string;
  detectedLetter: string;
  match: boolean;
}

export function FeedbackOverlay({ targetLetter, detectedLetter, match }: Props) {
  return (
    <div className="absolute left-3 top-3 right-3 flex gap-3 items-start justify-between">
      {/* Alvo */}
      <div className="bg-white/95 rounded-2xl px-4 py-3 shadow-lg border">
        <div className="text-[11px] text-gray-600 leading-none mb-1 tracking-wide uppercase">Alvo</div>
        <div className="font-extrabold leading-none" style={{ color: BRAND.yellow, fontSize: "2.25rem", lineHeight: 1 }}>
          {targetLetter}
        </div>
      </div>

      {/* Você fez */}
      <div
        className="rounded-2xl px-4 py-3 shadow-lg border"
        style={{
          background: match ? "#22c55e" : BRAND.blue,
          borderColor: match ? "#16a34a" : "#1e3a8a",
        }}
      >
        <div className="text-[11px] text-white/90 leading-none mb-1 tracking-wide uppercase">Você fez</div>
        <div className="font-extrabold leading-none text-white" style={{ fontSize: "2.25rem", lineHeight: 1 }}>
          {detectedLetter || "–"}
        </div>
      </div>
    </div>
  );
}
