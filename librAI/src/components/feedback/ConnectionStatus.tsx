import React from "react";

const BRAND = {
  blue: "#173a7a",
  yellow: "#f5be3a",
};

interface Props {
  latency: number | null;
  wsState: "DISCONNECTED" | "CONNECTED" | "ERROR";
}

export function ConnectionStatus({ latency, wsState }: Props) {
  return (
    <div className="flex items-center gap-4">
      {/* Indicador de latência */}
      {latency !== null && (
        <div className="bg-white/95 rounded-xl px-4 py-2 shadow-md border">
          <div className="text-xs text-gray-600 leading-none mb-1 tracking-wide uppercase">Latência</div>
          <div className="font-bold text-lg leading-none" style={{ color: latency < 100 ? "#22c55e" : latency < 300 ? BRAND.yellow : "#ef4444" }}>
            {latency}ms
          </div>
        </div>
      )}
      
      {/* Status de conexão */}
      <div className="bg-white/95 rounded-xl px-4 py-2 shadow-md border">
        <div className="text-xs text-gray-600 leading-none mb-1 tracking-wide uppercase">Conexão</div>
        <div className="flex items-center gap-2">
          <div 
            className="w-2 h-2 rounded-full"
            style={{ 
              backgroundColor: wsState === "CONNECTED" ? "#22c55e" : wsState === "DISCONNECTED" ? "#ef4444" : BRAND.yellow 
            }}
          />
          <div className="font-semibold text-sm" style={{ color: BRAND.blue }}>
            {wsState === "CONNECTED" ? "Online" : wsState === "DISCONNECTED" ? "Offline" : "Conectando"}
          </div>
        </div>
      </div>
    </div>
  );
}
