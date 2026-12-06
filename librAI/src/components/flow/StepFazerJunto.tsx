import { useEffect, useState } from "react";
import { isRecognized, Sign } from "@/domain/routine/trails";
import { FazerResult } from "@/domain/routine/progress";
import { SignMedia } from "./SignMedia";
import { CameraStage, Panel, PillButton } from "./practice";
import { hasScene, Scene } from "./scenes/Scenes";
import { SignName } from "./SignBits";
import { ScreenTitle, SkipLink } from "./ui";

interface Props {
  sign: Sign;
  onTip: (text: string) => void;
  onCelebrate: () => void;
  onDone: (result: FazerResult) => void;
}

// 3. Praticar (Aplicar): dois painéis lado a lado. À esquerda, o vídeo do
// sinal; à direita, a vez da criança, com a câmera. Letras estáticas são
// conferidas pelo modelo; nos outros sinais, a câmera é um espelho e o adulto
// confirma com 👍.
export function StepFazerJunto({ sign, onTip, onCelebrate, onDone }: Props) {
  const [cameraOn, setCameraOn] = useState(true);
  const judged = isRecognized(sign);

  useEffect(() => {
    onTip(judged
      ? "Ligue a câmera 📷: o balão mostra o que ajustar e a tela avança quando a câmera reconhece a letra. Sem câmera, façam juntos e toquem em 👍."
      : `Façam juntos o sinal de ${sign.label}, olhando o vídeo. Com a câmera ligada, a criança se vê como num espelho. A câmera ainda não confere ${sign.kind === "word" ? "palavras" : "letras com movimento"}: quando conseguirem, toquem em 👍.`);
  }, [sign, judged, onTip]);

  // Conseguiu: segue direto para a comemoração do sinal.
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
          <SignMedia sign={sign} size="panel" side />
        </Panel>
        <Panel>
          <CameraStage sign={sign} on={cameraOn} onToggle={() => setCameraOn(on => !on)} done={false}
            onMatch={() => finish("camera")} onTip={onTip} placeholder={placeholder} />
          {judged && <p className="m-0 text-sm text-slate-600">A câmera confere a forma da mão.</p>}
        </Panel>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-6">
        <PillButton icon="👍" label="Conseguimos!" onClick={() => finish("adulto")} />
        <SkipLink onClick={() => finish("pulou")}>⏭ Pular</SkipLink>
      </div>
    </>
  );
}
