import { useState } from "react";
import { Mascot3D, Mood } from "@/components/mascot/Mascot3D";

const MOODS: Mood[] = ["idle", "wave", "point-left", "point-right", "count3", "count2", "count1", "watch", "think", "cheer", "encourage", "sad"];

// Tela de desenvolvimento (#mascote): todos os estados do robô 3D.
export default function MascotLab() {
  const [mood, setMood] = useState<Mood>("wave");
  return (
    <div className="min-h-screen bg-paper p-6 flex flex-col items-center gap-4">
      <h1 className="font-head text-3xl m-0">Robô 3D</h1>
      <div className="flex flex-wrap justify-center gap-2">
        {MOODS.map(item => (
          <button key={item} type="button" onClick={() => setMood(item)} aria-pressed={mood === item}
            className={`rounded-full px-4 py-2 font-head border-2 ${mood === item ? "bg-brand text-white border-brand" : "bg-white border-[#9cb1cd]"}`}>{item}</button>
        ))}
      </div>
      <Mascot3D mood={mood} className="w-[min(90vw,420px)] h-[min(90vw,440px)] rounded-3xl bg-sky" label={`Robô: ${mood}`} />
    </div>
  );
}
