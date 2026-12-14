"""Converte frases de Libras do SignVerse-2M para o robô 3D, para testar sinalização contínua.

O SignVerse-2M (https://huggingface.co/datasets/SignerX/SignVerse-2M, CC BY-NC 4.0) traz, por
vídeo público, os pontos do DWPose a 24 quadros por segundo (corpo, mãos e rosto, em 2D) e as
legendas com o tempo de cada trecho. Cada trecho de legenda vira uma frase no formato de
export_robot_signs.py: 21 pontos de cada mão em larguras de ombro a partir do centro dos
ombros. O conjunto não tem profundidade, então z fica em zero.

Os arquivos saem em librAI/public/robo-frases, que fica fora do Git: são pontos de pessoas
reais, de uso não comercial. Baixe um arquivo .tar de dataset/, extraia em uma pasta e rode:

    .venv/bin/python convert_signverse.py pasta/com/os/videos
"""
import argparse
import io
import json
import pickle
import re
import zipfile
from pathlib import Path

import numpy as np
from numpy.lib import format as npy_format

from export_robot_signs import GAP, fill

HERE = Path(__file__).resolve().parent
OUT_FPS = 12
MIN_SCORE = 0.5         # confiança média dos 21 pontos para a mão contar como vista
# O pickle dos quadros só pode reconstruir arrays do numpy; qualquer outra classe é recusada.
ALLOWED = {("numpy.core.multiarray", "_reconstruct"), ("numpy._core.multiarray", "_reconstruct"), ("numpy", "ndarray"), ("numpy", "dtype")}
TIME = re.compile(r"(\d+):(\d\d):(\d\d)[.,](\d{3})\s+-->\s+(\d+):(\d\d):(\d\d)[.,](\d{3})")


class ArraysOnly(pickle.Unpickler):
    def find_class(self, module, name):
        if (module, name) not in ALLOWED:
            raise pickle.UnpicklingError(f"classe não permitida no arquivo de pontos: {module}.{name}")
        return super().find_class(module, name)


def read_frames(source):
    """Quadros do poses.npz (caminho ou arquivo em memória), lidos sem executar código do arquivo."""
    with zipfile.ZipFile(source) as archive:
        fps = float(np.load(io.BytesIO(archive.read("fps.npy")), allow_pickle=False))
        stream = io.BytesIO(archive.read("frame_payloads.npy"))
    version = npy_format.read_magic(stream)
    (npy_format.read_array_header_1_0 if version == (1, 0) else npy_format.read_array_header_2_0)(stream)
    return list(ArraysOnly(stream).load()), fps


def parse_captions(text):
    """Trechos de uma legenda .vtt: (início, fim, texto), em segundos."""
    segments, current = [], None
    for line in text.lstrip("\ufeff").splitlines():
        match = TIME.search(line)
        if match:
            h1, m1, s1, ms1, h2, m2, s2, ms2 = map(int, match.groups())
            current = [h1 * 3600 + m1 * 60 + s1 + ms1 / 1000, h2 * 3600 + m2 * 60 + s2 + ms2 / 1000, []]
            segments.append(current)
        elif current is not None and line.strip():
            current[2].append(re.sub(r"<[^>]+>", "", line).replace("\ufeff", "").strip())
        elif not line.strip():
            current = None
    return [(start, end, " ".join(text)) for start, end, text in segments if text and end > start]


def track(frames):
    """Mãos (T, 2, 21, 2) em pixels, se cada mão foi vista, ombros e nariz por quadro."""
    T = len(frames)
    hands, seen = np.zeros((T, 2, 21, 2)), np.zeros((T, 2), dtype=bool)
    shoulders, nose, body_ok = np.zeros((T, 2, 2)), np.zeros((T, 2)), np.zeros(T, dtype=bool)
    for t, frame in enumerate(frames):
        if "person_000_body_keypoints" not in frame:
            continue
        size = np.array([float(frame["frame_width"]), float(frame["frame_height"])])
        body = np.asarray(frame["person_000_body_keypoints"]) * size
        # No corpo do DWPose, 0 é o nariz, 2 o ombro direito e 5 o esquerdo; pontos ausentes vêm negativos.
        if (body[[0, 2, 5]] > 0).all():
            shoulders[t], nose[t], body_ok[t] = body[[2, 5]], body[0], True
        for slot, side in enumerate(("left", "right")):       # mesma ordem do exportador: esquerda da pessoa primeiro
            if float(np.mean(frame[f"person_000_{side}_hand_scores"])) >= MIN_SCORE:
                hands[t, slot], seen[t, slot] = np.asarray(frame[f"person_000_{side}_hand_keypoints"]) * size, True
    return hands, seen, shoulders, nose, body_ok


def phrase(hands, seen, shoulders, nose, body_ok, first, last, step):
    """Um trecho no formato do robô, ou None se o corpo ou as mãos quase não aparecem."""
    window = slice(first, last + 1)
    if body_ok[window].mean() < 0.6 or seen[window].any(axis=1).mean() < 0.5:
        return None
    pair = shoulders[window][body_ok[window]]
    center, scale = np.median(pair.mean(axis=1), axis=0), float(np.median(np.linalg.norm(pair[:, 0] - pair[:, 1], axis=1)))
    if scale < 20:
        return None
    head = float(np.median((center[1] - nose[window][body_ok[window]][:, 1]) / scale))
    frames = []
    for t in range(first, last + 1, step):
        entry = []
        for slot in (0, 1):
            if not seen[t, slot]:
                entry.append(None)
                continue
            points = np.zeros((21, 3))
            points[:, :2] = (hands[t, slot] - center) / scale
            entry.append([int(round(value * 1000)) for value in points.ravel()])
        frames.append(entry + [None])
    return frames, round(head, 3), float(seen[window].any(axis=1).mean())


def video_phrases(frames, fps, segments, seconds=(1.5, 10.0)):
    """Frases aproveitáveis de um vídeo.

    Devolve a lista de (fração dos quadros com mão, número do trecho, texto, quadros, altura do rosto),
    a taxa dos quadros gravados e se a legenda acompanha os sinais ("manual") ou foi dividida por igual."""
    hands, seen, shoulders, nose, body_ok = track(frames)
    limit = max(2, round(GAP * fps))
    for slot in (0, 1):
        hands[:, slot], seen[:, slot] = fill(hands[:, slot], seen[:, slot], limit)
    # Legendas emendadas, com trechos quase do mesmo tamanho, foram divididas por igual e não pelo tempo do sinal.
    lengths = np.array([end - start for start, end, _ in segments])
    joined = np.mean([abs(b[0] - a[1]) < 0.02 for a, b in zip(segments, segments[1:])]) if len(segments) > 1 else 0
    timing = "uniforme" if len(lengths) > 3 and joined > 0.9 and lengths.std() / lengths.mean() < 0.2 else "manual"
    step, kept = max(1, round(fps / OUT_FPS)), []
    for number, (start, end, text) in enumerate(segments):
        if not seconds[0] <= end - start <= seconds[1]:
            continue
        first, last = round(start * fps), min(len(frames) - 1, round(end * fps))
        built = phrase(hands, seen, shoulders, nose, body_ok, first, last, step) if last > first else None
        if built:
            kept.append((built[2], number, text, built[0], built[1]))
    return kept, fps / step, timing


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("sample", type=Path, help="Pasta com um diretório por vídeo (captions/ e npz/poses.npz)")
    parser.add_argument("--out", type=Path, default=HERE.parents[1] / "librAI" / "public" / "robo-frases")
    parser.add_argument("--per-video", type=int, default=8, help="Máximo de frases por vídeo")
    parser.add_argument("--seconds", type=float, nargs=2, default=(1.5, 10.0), metavar=("MIN", "MAX"), help="Duração aceita de cada frase")
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    index = []
    for folder in sorted(path for path in args.sample.iterdir() if (path / "npz" / "poses.npz").exists()):
        captions = sorted((folder / "captions").glob("*.vtt"))
        if not captions:
            print(f"{folder.name}: sem legenda, ignorado")
            continue
        segments = parse_captions(captions[0].read_text(encoding="utf-8"))
        frames, fps = read_frames(folder / "npz" / "poses.npz")
        kept, out_fps, timing = video_phrases(frames, fps, segments, args.seconds)
        # Fica com as frases em que as mãos mais aparecem, na ordem do vídeo.
        for _, number, text, motion, head in sorted(sorted(kept, key=lambda item: item[:2], reverse=True)[: args.per_video], key=lambda item: item[1]):
            name = f"{folder.name}-{number:03d}"
            data = dict(id=name, label=text, source="SignVerse-2M (CC BY-NC 4.0)", fps=round(out_fps, 3), start=0, head=head,
                        lead=0, tail=0, unit=0.001, frames=motion)
            (args.out / f"{name}.json").write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")))
            index.append(dict(id=name, text=text, seconds=round(len(motion) / data["fps"], 2), timing=timing))
        print(f"{folder.name}: {len(segments)} trechos de legenda ({timing}), {len(kept)} aproveitáveis, {min(len(kept), args.per_video)} gravados")
    (args.out / "index.json").write_text(json.dumps(index, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
