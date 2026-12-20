# LibrAI — Vídeo de lançamento (90 s)

Projeto Remotion (React + TypeScript) do vídeo oficial de apresentação da LibrAI. 1920×1080 · 30 fps · 90 s · MP4 H.264.

## Entregáveis

| Arquivo | O que é |
|---|---|
| `out/librAI-promo.mp4` | Vídeo com trilha, efeitos, legendas e locução opcional |
| `out/librAI-promo-sem-narracao.mp4` | Mesma edição sem locução e sem legendas (música em volume cheio) |
| `out/librAI-promo.srt` | Legendas em português (também em `public/captions-pt-BR.srt`) |
| `STORYBOARD.md` | Storyboard cena a cena, com tempos |
| `ROTEIRO-NARRACAO.md` | Roteiro de locução com marcação de tempo |
| `RELATORIO.md` | O que é real, o que é ilustrativo, decisões e pendências |

## Como rodar

A locução fica fora do Git. A composição principal mantém as legendas e usa a trilha em volume cheio quando não encontra `public/audio/narration.wav`. Para incluir uma voz autorizada, prepare esse arquivo localmente antes de iniciar o Studio ou renderizar.

```bash
cd video
npm install
npm run dev                # Remotion Studio (http://localhost:3000, ou a próxima porta livre)
npm run render             # out/librAI-promo.mp4
npm run render:sem-narracao
npm run lint               # eslint + tsc
```

Composições: `LibrAIPromo` (com locução e legendas) e `LibrAIPromoSemNarracao`.

## Estrutura

```
src/
  Root.tsx, LibrAIPromo.tsx      composições, sequência das 8 cenas, áudio e SFX
  theme.ts                       cores, fontes (Fredoka/Poppins), easings, marcos de tempo
  config.ts                      HAS_REAL_DEMO: liga a gravação real na Cena 5
  components/                    Mascot (camadas animadas), Background, Headline, BrowserMock, HandSkeleton, Captions...
  scenes/Scene1..Scene8*.tsx     uma cena por arquivo
public/
  brand/    assets extraídos do manual (PDF)
  real/     capturas REAIS da interface (frontend em librAI/)
  audio/    locução, música original, SFX
scripts/    extração de marca, captura da UI, locução, música, quadros de teste
```

## Regenerar os insumos

Requer Python 3 com `pymupdf pillow numpy faster-whisper` (venv) e macOS (`afconvert`).

```bash
python scripts/extract_brand.py      # recorta logo, mascote em camadas, lâmpadas, mãos, mockup a partir de ../LibrAI.pdf
# subir o frontend:  cd ../librAI && npm i && npx vite --port 5199
npm run capture                      # screenshots da interface real em public/real/ (usa o Google Chrome do sistema)
python scripts/fit_narration.py ../ElevenLabs_....mp3   # encaixa a locução do ElevenLabs (faster-whisper alinha ao roteiro), gera SRT e src/captions.generated.ts
# (alternativa sem ElevenLabs: python scripts/gen_narration.py usa a voz do macOS)
python scripts/gen_music.py          # trilha original e SFX sintetizados (numpy); rode DEPOIS da locução (aplica ducking sob a voz)
node scripts/stills.mjs 60 600 1800  # quadros PNG em out/stills para inspeção
```

## Inserir a gravação real do reconhecimento (Cena 5)

1. Grave a tela do LibrAI (atividade "Mostre o sinal!") com a webcam, backend rodando e uma pessoa fazendo o sinal, em proporção ~5:4 (painel de 800×640).
2. Salve em `public/captures/ai-demo.mp4`.
3. Em `src/config.ts` troque `HAS_REAL_DEMO` para `true`. A visualização ilustrativa dá lugar à gravação e o aviso passa a "Gravação real do sistema." Ajuste `S5_SUCCESS` (frame do acerto) em `src/scenes/Scene5AI.tsx` para casar com a gravação.

## Identidade visual aplicada

- Azul institucional `#1D458D`, amarelo `#F5BE3A`, off-white `#F5F1F1` (amostrado das páginas do PDF).
- **Azul claro: `#1C77C3`.** O PDF lista `#1d458d` também para o "Azul claro", mas o swatch e o fundo das páginas 1 e 3 são visivelmente mais claros; o tom foi amostrado desses pixels.
- Títulos em Fredoka, texto em Poppins (Google Fonts via `@remotion/google-fonts`).
- Mascote, wordmark, lâmpadas e mãos são os assets originais do PDF; o mascote foi separado em camadas (corpo, lâmpada apagada/acesa, raios, mão) para animar aceno, piscada, balanço e acendimento da lâmpada.
