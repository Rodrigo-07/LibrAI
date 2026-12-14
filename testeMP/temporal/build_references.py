"""Monta as referências do feedback: os vídeos de cada sinal da plataforma, com mãos e rosto.

Para os sinais do V-LIBRASIL entram os três articuladores; para os do INES, o vídeo
mostrado na plataforma (sinais em duas partes, como BOM DIA, são emendados).
"""
import argparse
import json
from pathlib import Path

import cv2
import mediapipe as mp
import numpy as np

from data import FREQUENCY
from extract import detect, landmarks, shoulders
from feedback import References, calibrate, face_anchors, save_references
from transfer import active_range


def extract(path):
    """Mãos (formato do cache) e rosto de um vídeo, na frequência do cache."""
    cap = cv2.VideoCapture(str(path))
    fps = cap.get(cv2.CAP_PROP_FPS)
    if not cap.isOpened() or not fps > 0:
        raise ValueError(f"Vídeo ilegível: {path}")
    xs, anchors, frame, next_tick = [], [], 0, 0
    with mp.solutions.holistic.Holistic(model_complexity=1) as detector:
        while cap.grab():
            tick = int(frame / fps * FREQUENCY + 1e-6)
            frame += 1
            if tick < next_tick:
                continue
            next_tick = tick + 1
            ok, image = cap.retrieve()
            if not ok:
                break
            result, aspect = detect(detector, image)
            xs.append(landmarks(result, aspect))
            anchors.append(face_anchors(result, aspect, shoulders(result, aspect)))
    cap.release()
    return np.stack(xs), np.stack(anchors)


def stroke(x, anchors):
    """Só o trecho do sinal, para emendar as partes de um sinal composto."""
    keep = x[:, [63, 127]].any(axis=1)
    x, anchors = x[keep], anchors[keep]
    start, stop = active_range(x)
    return x[start:stop], anchors[start:stop]


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("vlibrasil", type=Path, help="Pasta videos/ do V-LIBRASIL")
    p.add_argument("ines", type=Path, help="Pasta com os vídeos do Dicionário do INES")
    p.add_argument("-o", "--output", type=Path, default=Path("artifacts/references.npz"))
    p.add_argument("--calibrate-only", action="store_true", help="Reaproveita os clipes já extraídos e só refaz as tolerâncias")
    args = p.parse_args()
    clips = []
    if args.calibrate_only:
        with np.load(args.output, allow_pickle=False) as data:
            clips = [dict(entry, x=data[f"x{i}"], anchors=data[f"a{i}"]) for i, entry in enumerate(json.loads(str(data["meta"]))["clips"])]
        save_references(args.output, clips, calibrate(References.load(args.output)))
        return
    for sign in json.loads(Path(__file__).with_name("app_signs.json").read_text(encoding="utf-8")):
        if "vlibrasil" in sign:
            for signer in (1, 2, 3):
                path = args.vlibrasil / f"{sign['vlibrasil']}_Articulador{signer}.mp4"
                if path.is_file():
                    x, anchors = extract(path)
                    clips.append(dict(sign=sign["id"], name=f"Articulador{signer}", x=x, anchors=anchors))
        else:
            parts = [stroke(*extract(args.ines / f"{name}Sm_Prog001.mp4")) for name in sign["ines"]]
            clips.append(dict(sign=sign["id"], name="INES", x=np.concatenate([x for x, _ in parts]),
                              anchors=np.concatenate([a for _, a in parts])))
        print(sign["id"], len([c for c in clips if c["sign"] == sign["id"]]), flush=True)
    save_references(args.output, clips)
    tolerance = calibrate(References.load(args.output))
    save_references(args.output, clips, tolerance)
    print("Tolerâncias:", tolerance)


if __name__ == "__main__":
    main()
