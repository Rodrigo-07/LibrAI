"""Exporta o movimento das mãos dos vídeos de referência para o robô 3D repetir os sinais.

Para cada sinal, rastreia o vídeo que a plataforma mostra (Articulador1 do V-LIBRASIL) na
taxa do vídeo, até 30 quadros por segundo, e grava a 15 por segundo os 21 pontos de cada
mão e os cotovelos em larguras de ombro a partir do centro dos ombros (x para a direita da
imagem, y para baixo, z do MediaPipe em relação ao pulso). O robô desenha a mão sobre esses
pontos. Além dos sinais das rotinas (app_signs.json), exporta as palavras que o robô usa
na conversa (robot_vocab.json).

    .venv/bin/python export_robot_signs.py --videos ../../../Vlibras/v-librasil/videos
"""
import argparse
import json
from pathlib import Path

import cv2
import mediapipe as mp
import numpy as np

from extract import detect, shoulders

HERE = Path(__file__).resolve().parent
MAX_FPS = 30    # taxa do rastreio
OUT_FPS = 15    # taxa gravada: o robô interpola entre os quadros
GAP = 0.3       # segundos: falhas de rastreio mais curtas que isso são preenchidas
PAD = 0.45      # segundos mantidos antes e depois do trecho com as mãos levantadas


def track(path):
    """Pontos brutos por quadro: centro e largura dos ombros, mãos, cotovelos e nariz."""
    cap = cv2.VideoCapture(str(path))
    fps = cap.get(cv2.CAP_PROP_FPS)
    if not cap.isOpened() or not np.isfinite(fps) or fps <= 0:
        raise ValueError(f"Vídeo ilegível: {path.name}")
    step = max(1, round(fps / MAX_FPS))
    frames, index = [], 0
    with mp.solutions.holistic.Holistic(model_complexity=1) as detector:
        while True:
            ok, image = cap.read()
            if not ok:
                break
            index += 1
            if (index - 1) % step:
                continue
            result, aspect = detect(detector, image)
            body = shoulders(result, aspect)
            hands = []
            for hand in (result.left_hand_landmarks, result.right_hand_landmarks):
                if hand is None:
                    hands.append(None)
                    continue
                wrist = hand.landmark[0].z
                hands.append(np.array([[p.x * aspect, p.y, (p.z - wrist) * aspect] for p in hand.landmark]))
            pose = result.pose_landmarks.landmark if result.pose_landmarks else None
            elbows = np.array([[pose[i].x * aspect, pose[i].y] for i in (13, 14)]) if pose else None
            nose = np.array([pose[0].x * aspect, pose[0].y]) if pose else None
            frames.append(dict(time=(index - 1) / fps, body=body, hands=hands, elbows=elbows, nose=nose))
    cap.release()
    return frames, fps / step


def fill(track_, seen, limit):
    """Preenche falhas curtas por interpolação e suaviza no tempo. track_: (T, ...)."""
    out, seen = track_.copy(), seen.copy()
    idx = np.flatnonzero(seen)
    for a, b in zip(idx[:-1], idx[1:]):
        if 1 < b - a <= limit:
            for t in range(a + 1, b):
                w = (t - a) / (b - a)
                out[t] = out[a] * (1 - w) + out[b] * w
                seen[t] = True
    smooth = out.copy()
    for t in range(len(out)):
        if not seen[t]:
            continue
        total, weight = out[t] * 2.0, 2.0
        for n in (t - 1, t + 1):
            if 0 <= n < len(out) and seen[n]:
                total, weight = total + out[n], weight + 1
        smooth[t] = total / weight
    return smooth, seen


def export(sign, videos):
    path = videos / f"{sign['vlibrasil']}_Articulador1.mp4"
    frames, fps = track(path)
    bodies = [f["body"] for f in frames if f["body"] is not None]
    if not bodies:
        raise ValueError(f"Sem ombros visíveis: {path.name}")
    # A pessoa fica parada: um corpo só para o clipe inteiro deixa as mãos sem tremor do tronco.
    center = np.median([b[0] for b in bodies], axis=0)
    scale = float(np.median([b[1] for b in bodies]))
    T = len(frames)
    hands = np.zeros((T, 2, 21, 3))
    seen = np.zeros((T, 2), dtype=bool)
    elbows = np.zeros((T, 2, 2))
    has_elbow = np.zeros(T, dtype=bool)
    noses = []
    for t, f in enumerate(frames):
        for s, hand in enumerate(f["hands"]):
            if hand is not None:
                hands[t, s] = (hand - [center[0], center[1], 0]) / scale
                seen[t, s] = True
        if f["elbows"] is not None:
            elbows[t] = (f["elbows"] - center) / scale
            has_elbow[t] = True
        if f["nose"] is not None:
            noses.append((center[1] - f["nose"][1]) / scale)
    limit = max(2, round(GAP * fps))
    for s in (0, 1):
        hands[:, s], seen[:, s] = fill(hands[:, s], seen[:, s], limit)
    elbows, has_elbow = fill(elbows, has_elbow, limit)

    # Trecho do sinal: do primeiro ao último quadro em que alguma mão sobe além do repouso.
    wrist_y = np.where(seen, hands[:, :, 0, 1], np.inf)
    rest = max(float(np.median(col[np.isfinite(col)][: max(3, round(0.3 * fps))])) if np.isfinite(col).any() else -np.inf
               for col in wrist_y.T)
    active = np.flatnonzero((wrist_y < rest - 0.12).any(axis=1)) if np.isfinite(rest) else np.arange(T)
    if len(active) == 0:
        active = np.flatnonzero(seen.any(axis=1))
    pad = round(PAD * fps)
    first, last = max(0, active[0] - pad), min(T - 1, active[-1] + pad)

    milli = lambda values: [int(round(v * 1000)) for v in np.asarray(values).ravel()]
    out, keep = [], max(1, round(fps / OUT_FPS))
    for t in range(first, last + 1, keep):
        out.append([milli(hands[t, 0]) if seen[t, 0] else None, milli(hands[t, 1]) if seen[t, 1] else None,
                    milli(elbows[t]) if has_elbow[t] else None])
    return dict(id=sign["id"], label=sign["label"], video=path.name, fps=round(fps / keep, 3), start=round(frames[first]["time"], 3),
                head=round(float(np.median(noses)), 3) if noses else 0.62,
                # segundos de repouso antes e depois do sinal, para a conversa emendar um sinal no outro
                lead=round(float(active[0] - first) / fps, 3), tail=round(float(last - active[-1]) / fps, 3), unit=0.001, frames=out)


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--videos", type=Path, required=True, help="Pasta com os vídeos do V-LIBRASIL")
    parser.add_argument("--out", type=Path, default=HERE.parents[1] / "librAI" / "public" / "robo-sinais")
    parser.add_argument("--signs", nargs="*", help="Ids dos sinais; sem a opção, todos os que têm vídeo do V-LIBRASIL")
    args = parser.parse_args()
    catalog = {sign["id"]: sign for name in ("app_signs.json", "robot_vocab.json") for sign in json.loads((HERE / name).read_text())}
    names = args.signs or [name for name, sign in catalog.items() if sign.get("vlibrasil")]
    args.out.mkdir(parents=True, exist_ok=True)
    listing = args.out / "index.json"
    index = json.loads(listing.read_text()) if listing.exists() else []
    for name in names:
        sign = catalog.get(name)
        if not sign or not sign.get("vlibrasil"):
            print(f"{name}: sem vídeo do V-LIBRASIL, ignorado")
            continue
        try:
            data = export(sign, args.videos)
        except ValueError as error:
            print(f"{name}: {error}, ignorado")
            continue
        (args.out / f"{name}.json").write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")))
        both = sum(1 for left, right, _ in data["frames"] if left and right)
        any_ = sum(1 for left, right, _ in data["frames"] if left or right)
        # "class" é o rótulo do sinal no reconhecedor; os sinais só da conversa trazem um emoji no lugar da figura.
        entry = {"id": name, "label": sign["label"], "seconds": round(len(data["frames"]) / data["fps"], 2), "class": sign["vlibrasil"]}
        if sign.get("emoji"):
            entry["emoji"] = sign["emoji"]
        index = [entry if item["id"] == name else item for item in index] if any(item["id"] == name for item in index) else index + [entry]
        print(f"{name}: {len(data['frames'])} quadros a {data['fps']} fps, mão em {any_}, duas mãos em {both}")
    listing.write_text(json.dumps(index, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
