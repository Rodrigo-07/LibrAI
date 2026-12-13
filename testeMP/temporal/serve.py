"""Servidor de teste: recebe quadros da webcam por WebSocket e classifica o clipe gravado.

Serve à tela de teste da plataforma (#teste-sinais). Cada pasta é uma execução de
transfer.py com config.json e model.pt; todas classificam o mesmo clipe, lado a lado.

Mensagens do cliente: bytes de um JPEG (um quadro), {"action": "start"} para começar
a gravar e {"action": "end", "target": rótulo, "focus": [rótulos]} para classificar.
"""
import argparse
import asyncio
import json
import re
from pathlib import Path

import cv2
import mediapipe as mp
import numpy as np
import torch
from websockets.asyncio.server import serve

from data import FEATURES
from extract import detect, landmarks, shoulders
from transfer import SignClassifier, fixed_length, hand_features

MIN_INSTANTS = 4    # menos que isso com mão não forma um sinal
MAX_INSTANTS = 240  # 20 segundos a 12 quadros por segundo
LOCAL = re.compile(r"https?://(localhost|127\.0\.0\.1|\[::1\])(:\d+)?")


def load_model(folder, device):
    config = json.loads((folder / "config.json").read_text())
    labels = config["labels"]
    model = SignClassifier(len(labels), config["dim"])
    model.load_state_dict(torch.load(folder / "model.pt", map_location="cpu", weights_only=True))
    return dict(name=folder.name, labels=labels, ids={label: i for i, label in enumerate(labels)},
                trim_rest=config["trim_rest"], model=model.to(device).eval(), device=device)


@torch.inference_mode()
def rank(entry, clip, focus, target):
    """Palpites de um modelo para um clipe (instantes, 128) no formato do cache.

    app: os cinco mais prováveis só entre os rótulos de focus, com o escore redistribuído
    entre eles. all: os cinco mais prováveis entre todas as classes. target: escore e
    posição do sinal pedido nas duas listas.
    """
    features = hand_features(clip, entry["trim_rest"])
    if len(features) < MIN_INSTANTS:
        return dict(name=entry["name"], error="Poucos instantes com mão para formar um sinal.")
    x = fixed_length(torch.from_numpy(features))[None].to(entry["device"])
    prob = entry["model"](x)[0].float().cpu().softmax(0)
    labels, ids = entry["labels"], entry["ids"]
    columns = torch.tensor([ids[label] for label in focus if label in ids], dtype=torch.long)
    among = prob[columns] / prob[columns].sum().clamp_min(1e-12)

    def best(scores, index):
        top = scores.topk(min(5, len(scores)))
        return [dict(label=labels[index(i)], score=round(s, 4)) for s, i in zip(top.values.tolist(), top.indices.tolist())]

    output = dict(name=entry["name"], used=len(features), all=best(prob, lambda i: i),
                  app=best(among, lambda i: columns[i]) if len(columns) else [])
    if target in ids:
        score = prob[ids[target]]
        output["target"] = dict(label=target, score=round(score.item(), 4), rank=int((prob > score).sum()) + 1,
                                app_rank=int((prob[columns] > score).sum()) + 1 if ids[target] in columns else None)
    return output


class Session:
    """Uma conexão: acompanha cada quadro e guarda os que chegam durante a gravação."""

    def __init__(self, models, detector):
        self.models, self.detector = models, detector
        self.clip = None

    def frame(self, jpeg):
        image = cv2.imdecode(np.frombuffer(jpeg, dtype=np.uint8), cv2.IMREAD_COLOR)
        if image is None:
            return dict(type="error", error="Quadro ilegível")
        result, aspect = detect(self.detector, image)
        if self.clip is not None and len(self.clip) < MAX_INSTANTS:
            self.clip.append(landmarks(result, aspect))
        return dict(type="frame", body=shoulders(result, aspect) is not None,
                    hands=[result.left_hand_landmarks is not None, result.right_hand_landmarks is not None],
                    recorded=len(self.clip or ()))

    def command(self, message):
        if message.get("action") == "start":
            self.clip = []
            return dict(type="started")
        if message.get("action") == "end" and self.clip is not None:
            clip = np.stack(self.clip) if self.clip else np.zeros((0, FEATURES), dtype=np.float32)
            self.clip = None
            seen = clip[:, [63, 127]] > 0
            focus = [label for label in message.get("focus") or [] if isinstance(label, str)]
            # Em cada instante: 0 sem mão, 1 esquerda, 2 direita, 3 as duas.
            return dict(type="result", instants=len(clip), with_hands=int(seen.any(1).sum()),
                        timeline=(seen[:, 0] + 2 * seen[:, 1]).tolist(),
                        models=[rank(entry, clip, focus, message.get("target")) for entry in self.models])
        return dict(type="error", error="Ação desconhecida")


def ready(models):
    known = set(models[0]["labels"]).intersection(*(entry["labels"] for entry in models[1:]))
    return dict(type="ready", models=[dict(name=entry["name"], classes=len(entry["labels"])) for entry in models],
                labels=sorted(known))


async def handle(socket, models):
    await socket.send(json.dumps(ready(models)))
    # Um rastreador por conexão, como um por clipe na extração.
    with mp.solutions.holistic.Holistic(model_complexity=1) as detector:
        session = Session(models, detector)
        async for message in socket:
            if isinstance(message, bytes):
                reply = session.frame(message)
            else:
                try:
                    reply = session.command(json.loads(message))
                except (ValueError, AttributeError, TypeError):
                    reply = dict(type="error", error="Mensagem inválida")
            await socket.send(json.dumps(reply))


async def run(models, host, port):
    # Só páginas abertas neste computador (ou clientes sem Origin, como scripts) conectam.
    async with serve(lambda socket: handle(socket, models), host, port, origins=[LOCAL, None], max_size=4 << 20):
        print(f"Pronto em ws://{host}:{port} com {', '.join(entry['name'] for entry in models)}", flush=True)
        await asyncio.get_running_loop().create_future()


def main(argv=None):
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("runs", type=Path, nargs="+", help="Pastas de execuções de transfer.py")
    p.add_argument("--host", default="127.0.0.1")
    p.add_argument("--port", type=int, default=8001)
    p.add_argument("--device", choices=["cpu", "cuda", "mps"], default="cpu")
    args = p.parse_args(argv)
    models = [load_model(folder, args.device) for folder in args.runs]
    try:
        asyncio.run(run(models, args.host, args.port))
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
