import { useEffect, useState, type ReactNode } from "react";
import { isRecognized, Sign } from "@/domain/routine/trails";
import { FazerResult } from "@/domain/routine/progress";
import { SignMedia } from "./SignMedia";
import { CameraStage, Panel, PillButton } from "./practice";
import { hasScene, Scene } from "./scenes/Scenes";
import { SignName } from "./SignBits";
import { ScreenTitle, SkipLink } from "./ui";
import { CAN_RECOGNIZE } from "@/services/api";
import { useSignClip } from "@/hooks/useSignClip";
import { canCoach, CoachPractice } from "@/components/coach/CoachPractice";

interface Props {
  sign: Sign;
  onTip: (text: string) => void;
  onCelebrate: () => void;
  onDone: (result: FazerResult) => void;
}

// 3. Praticar (Aplicar): dois painéis lado a lado. À esquerda, o vídeo do
// sinal; à direita, a vez da criança, com a câmera. Letras estáticas são
// conferidas pelo modelo; nos outros sinais, a câmera é um espelho e o adulto
// confirma com 👍. Com o servidor de sinais ligado, as palavras das rotinas são
// praticadas com o robô, que confere o clipe e mostra o que ajustar.
export function StepFazerJunto({ sign, onTip, onCelebrate, onDone }: Props) {
  const [cameraOn, setCameraOn] = useState(true);
  const [coached, setCoached] = useState(false);
  const [replays, setReplays] = useState(0);
  const [matched, setMatched] = useState(false);
  const judged = isRecognized(sign);

  useEffect(() => {
    if (coached) {
      onTip(`Vejam o vídeo de ${sign.label} e toquem em 🎬. O robô conta 3, 2, 1 nos dedos, olha o sinal e mostra no replay o que ajustar. Vale fazer junto com a criança; se preferirem, toquem em 👍.`);
      return;
    }
    onTip(judged
      ? "Ligue a câmera 📷: o balão mostra o que ajustar e o botão Avançar aparece quando a câmera reconhece a letra. Sem câmera, façam juntos e toquem em 👍."
      : `Façam juntos o sinal de ${sign.label}, olhando o vídeo. Com a câmera ligada, a criança se vê como num espelho. A câmera ainda não confere ${sign.kind === "word" ? "palavras" : "letras com movimento"}: quando conseguirem, toquem em 👍.`);
  }, [sign, judged, coached, onTip]);

  // A câmera reconheceu a letra: o robô comemora e a tela espera o botão Avançar.
  function match() {
    setMatched(true);
    onCelebrate();
    onTip(`A câmera reconheceu a letra ${sign.label}! Quando quiserem, toquem em Avançar.`);
  }

  // Segue para a comemoração do sinal.
  function finish(how: FazerResult) {
    setCameraOn(false);
    onDone(how);
  }

  const placeholder = hasScene(sign.id)
    ? <Scene signId={sign.id} className="h-full w-full object-cover" />
    : <span className="h-full grid place-items-center text-[8rem]" aria-hidden="true">{sign.icon}</span>;

  return (
    <>
      <ScreenTitle>Praticar: faça o sinal {sign.label}</ScreenTitle>
      <p className="m-0 font-head text-3xl md:text-4xl leading-tight text-deep tracking-wide"><SignName sign={sign} /></p>
      <div className="grid w-full max-w-6xl grid-cols-1 md:grid-cols-2 gap-8 md:gap-5 items-stretch">
        <Panel className="justify-center">
          <SignMedia key={replays} sign={sign} size="panel" side />
        </Panel>
        <Panel>
          {CAN_RECOGNIZE && sign.kind === "word" && cameraOn
            ? <WordPractice sign={sign} video={false} onTip={onTip} onPassed={() => finish("camera")} onMiss={() => setReplays(n => n + 1)} onCoached={setCoached}
                fallback={<CameraStage sign={sign} on={cameraOn} onToggle={() => setCameraOn(on => !on)} done={matched}
                  onMatch={match} onTip={onTip} placeholder={placeholder} />} />
            : <CameraStage sign={sign} on={cameraOn} onToggle={() => setCameraOn(on => !on)} done={matched}
                onMatch={match} onTip={onTip} placeholder={placeholder} />}
          {judged && <p className="m-0 text-sm text-slate-600">A câmera confere a forma da mão.</p>}
        </Panel>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-6">
        {matched
          ? <PillButton icon="▶" label="Avançar" onClick={() => finish("camera")} />
          : <>
              <PillButton icon="👍" label="Conseguimos!" onClick={() => finish("adulto")} />
              <SkipLink onClick={() => finish("pulou")}>⏭ Pular</SkipLink>
            </>}
      </div>
    </>
  );
}

// Palavras das rotinas com o servidor de sinais ligado: prática com o robô.
// Sem servidor ou sem referência para o sinal, fica o espelho de sempre.
export function WordPractice({ sign, onTip, onPassed, onMiss, onCoached, onRecognized, fallback, video = true }: {
  sign: Sign; onTip: (text: string) => void; onPassed: () => void; onMiss: () => void;
  onCoached: (on: boolean) => void; onRecognized?: () => void; fallback: ReactNode; video?: boolean;
}) {
  const clip = useSignClip();
  const ready = canCoach(clip, sign);
  useEffect(() => { onCoached(ready); return () => onCoached(false); }, [ready, onCoached]);
  if (!ready) return <>{fallback}</>;
  // Depois do acerto, é o botão Avançar que chama onPassed.
  return <CoachPractice key={sign.id} sign={sign} clip={clip} audience="family" onPassed={onRecognized} onNext={onPassed} onMiss={onMiss} onTip={onTip} video={video} />;
}
