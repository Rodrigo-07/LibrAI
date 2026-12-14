import type { ReactNode } from "react";
import { equip, useProgress } from "@/domain/routine/progress";
import { ACCESSORIES, Reward, THEMES, useCollection } from "@/domain/routine/rewards";
import { ArrowLeftIcon, BarButton, Mascot } from "@/components/flow/ui";
import { LockedChest } from "@/components/flow/Rewards";

// Meu robô: a criança veste o mascote com os enfeites ganhos e escolhe o fundo.
// O que ainda não saiu das caixas aparece como caixa fechada.
export function RobotPage({ onBack }: { onBack: () => void }) {
  const progress = useProgress();
  const boxes = useCollection();
  const {accessory, theme} = progress.rewards;
  const owned = new Set([...boxes.unlocked, ...boxes.themes].map(reward => reward.id));
  const accessories = ACCESSORIES;
  const themes = THEMES;

  function Choice({ reward, selected, onPick, children }: { reward?: Reward; selected: boolean; onPick: () => void; children: ReactNode }) {
    if (reward && !owned.has(reward.id)) {
      return (
        <li className="rounded-3xl bg-white/60 border-4 border-dashed border-[#c6d7ea] aspect-square grid place-items-center" aria-label={reward.kind === "tema" ? "Fundo liberado ao terminar uma trilha" : "Enfeite ainda na caixa"}>
          {reward.kind === "tema"
            ? <span className="text-4xl opacity-50" aria-hidden="true">🏁</span>
            : <LockedChest locks={3} open={0} className="w-2/3 grayscale opacity-50" />}
        </li>
      );
    }
    return (
      <li>
        <button type="button" onClick={onPick} aria-pressed={selected} aria-label={reward ? reward.name : "Sem enfeite"}
          className={`w-full aspect-square rounded-3xl border-4 overflow-hidden grid place-items-center transition
            ${selected ? "border-[#468159] shadow-[0_0_0_4px_#cfe8d4]" : "border-white bg-white hover:border-[#9cb1cd]"}`}>
          {children}
        </button>
      </li>
    );
  }

  return (
    <div className="theme-bg min-h-screen bg-paper">
      <header className="max-w-5xl mx-auto px-4 pt-3 flex items-center gap-3">
        <BarButton label="Voltar para as trilhas" onClick={onBack}><ArrowLeftIcon /></BarButton>
        <h1 className="font-head text-3xl md:text-4xl m-0">Meu robô</h1>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-6 grid md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-8 items-start">
        <section className="flex flex-col items-center gap-4 md:sticky md:top-6">
          <Mascot className="w-48 md:w-64" />
          <p className="m-0 text-sm text-slate-600 text-center max-w-xs rounded-2xl bg-white/90 px-3 py-2">
            <strong className="text-brand">Para o adulto · </strong>Em cada trilha o robô tem caixas trancadas. Cada sinal aprendido abre um cadeado; quando a caixa abre, sai um enfeite novo. Cada trilha concluída libera um fundo.
          </p>
        </section>

        <div className="flex flex-col gap-8">
          <section aria-labelledby="enfeites">
            <h2 id="enfeites" className="font-head text-2xl mt-0 mb-3">Enfeites</h2>
            <ul className="grid grid-cols-3 sm:grid-cols-4 gap-3 m-0 p-0 list-none">
              <Choice selected={!accessory} onPick={() => equip("acessorio", null)}>
                <Mascot accessory={null} still className="w-3/4" />
              </Choice>
              {accessories.map(reward => (
                <Choice key={reward.id} reward={reward} selected={accessory === reward.id} onPick={() => equip("acessorio", reward.id)}>
                  <Mascot accessory={reward.id} still className="w-3/4" />
                </Choice>
              ))}
            </ul>
          </section>

          <section aria-labelledby="fundos">
            <h2 id="fundos" className="font-head text-2xl mt-0 mb-3">Fundos</h2>
            <ul className="grid grid-cols-3 sm:grid-cols-4 gap-3 m-0 p-0 list-none">
              <Choice selected={!theme} onPick={() => equip("tema", null)}>
                <span className="w-full h-full bg-paper grid place-items-center text-4xl" aria-hidden="true">🏠</span>
              </Choice>
              {themes.map(reward => (
                <Choice key={reward.id} reward={reward} selected={theme === reward.id} onPick={() => equip("tema", reward.id)}>
                  <span data-theme={reward.id} className="theme-bg theme-swatch w-full h-full grid place-items-center text-4xl" aria-hidden="true">{reward.icon}</span>
                </Choice>
              ))}
            </ul>
          </section>
        </div>
      </main>
    </div>
  );
}
