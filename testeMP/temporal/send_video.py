"""Envia um vídeo ao servidor de teste como se fosse a webcam e mostra a resposta.

Serve para conferir o servidor sem câmera: os quadros vão a 12 por segundo, como na
tela da plataforma. --mirror inverte o vídeo, como faria uma pessoa canhota.
"""
import argparse
import asyncio
import json
from pathlib import Path

import cv2
from websockets.asyncio.client import connect

from data import FREQUENCY


async def send(args):
    cap = cv2.VideoCapture(str(args.video))
    fps = cap.get(cv2.CAP_PROP_FPS) or 30
    async with connect(args.url, max_size=8 << 20) as socket:
        ready = json.loads(await socket.recv())
        await socket.send(json.dumps(dict(action="start")))
        await socket.recv()
        frame, next_tick = 0, 0
        while True:
            ok, image = cap.read()
            if not ok:
                break
            tick = int(frame / fps * FREQUENCY + 1e-6)
            frame += 1
            if tick < next_tick:
                continue
            next_tick = tick + 1
            if args.mirror:
                image = cv2.flip(image, 1)
            await socket.send(cv2.imencode(".jpg", image, [cv2.IMWRITE_JPEG_QUALITY, 60])[1].tobytes())
            await socket.recv()
        await socket.send(json.dumps(dict(action="end", target=args.target, focus=args.focus or ready["labels"], sign=args.sign)))
        return json.loads(await socket.recv())


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("video", type=Path)
    p.add_argument("--url", default="ws://127.0.0.1:8001")
    p.add_argument("--target", help="Rótulo do sinal no modelo, como Água")
    p.add_argument("--sign", help="Id do sinal na plataforma, como agua, para receber o feedback")
    p.add_argument("--focus", nargs="*", help="Rótulos entre os quais o palpite é dado (padrão: todos)")
    p.add_argument("--mirror", action="store_true")
    args = p.parse_args()
    result = asyncio.run(send(args))
    feedback = result.get("feedback") or {}
    feedback.pop("replay", None)
    print(json.dumps({k: v for k, v in result.items() if k != "timeline"}, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
