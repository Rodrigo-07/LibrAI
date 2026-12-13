"""Extrai e guarda uma sequência por clipe, sem modificar os vídeos."""
import argparse
import hashlib
from pathlib import Path

import cv2
import mediapipe as mp
import numpy as np

from data import FEATURES, FREQUENCY, SCHEMA, atomic_write, read_features, read_rows, save_json


def shoulders(result, aspect):
    """Centro e largura dos ombros, ou None sem referência corporal confiável."""
    if not result.pose_landmarks:
        return None
    left, right = result.pose_landmarks.landmark[11:13]
    if min(left.visibility, right.visibility) < 0.5:
        return None
    points = np.array([[p.x * aspect, p.y] for p in (left, right)])
    scale = np.linalg.norm(points[0] - points[1])
    return None if scale < 0.04 else (points.mean(axis=0), scale)


def detect(detector, image):
    """Rastreia um quadro BGR na largura usada pelo cache; devolve o resultado e a proporção."""
    h, w = image.shape[:2]
    resized = cv2.resize(image, (640, max(1, round(640*h/w))), interpolation=cv2.INTER_AREA)
    return detector.process(cv2.cvtColor(resized, cv2.COLOR_BGR2RGB)), w/h


def landmarks(result, aspect):
    output = np.zeros((2, 64), dtype=np.float32)
    body = shoulders(result, aspect)
    if body is None:
        return output.ravel()
    center, scale = body
    for slot, hand in enumerate((result.left_hand_landmarks, result.right_hand_landmarks)):
        if hand is None:
            continue
        wrist_z = hand.landmark[0].z
        points = np.array([[p.x * aspect - center[0], p.y - center[1], (p.z - wrist_z) * aspect]
                           for p in hand.landmark])
        output[slot, :63] = (points / scale).ravel()
        output[slot, 63] = 1
    return output.ravel()


def extract_clip(path):
    cap = cv2.VideoCapture(str(path))
    try:
        fps = cap.get(cv2.CAP_PROP_FPS)
        if not cap.isOpened() or not np.isfinite(fps) or fps <= 0:
            raise ValueError("Vídeo ilegível ou sem FPS válido")
        xs, times = [], []
        frame = 0
        next_tick = 0
        # Um rastreador por clipe evita transportar estado entre sinalizantes.
        with mp.solutions.holistic.Holistic(model_complexity=1) as detector:
            while cap.grab():
                timestamp = frame / fps
                frame += 1
                tick = int(timestamp * FREQUENCY + 1e-6)
                if tick < next_tick:
                    continue
                next_tick = tick + 1
                ok, image = cap.retrieve()
                if not ok:
                    raise ValueError(f"Falha ao decodificar o quadro {frame}")
                xs.append(landmarks(*detect(detector, image)))
                times.append(timestamp)
        if not xs or not np.asarray(xs)[:, [63, 127]].any():
            raise ValueError("Nenhuma mão rastreada com referência corporal válida")
        return np.stack(xs), np.asarray(times, dtype=np.float32)
    finally:
        cap.release()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("dataset", type=Path)
    parser.add_argument("cache", type=Path)
    args = parser.parse_args()
    args.cache.mkdir(parents=True, exist_ok=True)
    records, skipped = [], []
    rows = read_rows(args.dataset)
    for index, row in enumerate(rows, 1):
        name = row["video_name"]
        path = args.dataset / "videos" / name
        if not path.is_file():
            skipped.append({"video": name, "reason": "ausente"})
            continue
        stat = path.stat()
        key = (SCHEMA, FREQUENCY, mp.__version__, cv2.__version__, row["video_id"], stat.st_size, stat.st_mtime_ns)
        filename = hashlib.sha256(repr(key).encode()).hexdigest() + ".npz"
        dest = args.cache / filename
        if dest.exists():
            read_features(dest)
        else:
            try:
                x, times = extract_clip(path)
            except (ValueError, cv2.error) as exc:
                skipped.append({"video": name, "reason": str(exc)})
                continue
            atomic_write(dest, lambda f: np.savez_compressed(f, x=x, times=times))
        records.append(dict(video=name, label=row["class"], signer=row["user_id"], file=filename))
        if index % 25 == 0:
            print(f"{index}/{len(rows)}", flush=True)
    save_json(args.cache / "manifest.json", dict(schema=SCHEMA, frequency=FREQUENCY, features=FEATURES,
                                                records=records, skipped=skipped))
    print(f"{len(records)} clipes disponíveis; {len(skipped)} ignorados. Veja manifest.json.")
    if not records:
        raise SystemExit("Nenhuma sequência para treinar.")


if __name__ == "__main__":
    main()
