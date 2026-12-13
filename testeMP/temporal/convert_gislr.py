"""Converte os landmarks do GISLR (Kaggle asl-signs) para o cache lido por train.py."""
import argparse
import csv
import hashlib
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
import pyarrow as pa
import pyarrow.parquet as pq

from data import FEATURES, FREQUENCY, SCHEMA, atomic_write, read_features, save_json

PARTS = {"left_hand": 21, "right_hand": 21, "pose": 33}


def read_landmarks(path):
    """Quadros do clipe e, por parte do corpo, (quadros, pontos, 3) com NaN onde não houve detecção."""
    names = set(pq.read_schema(path).names)
    index = "landmark_index" if "landmark_index" in names else "landmark_idx"
    columns = ["frame", "type", index, "x", "y", "z"]
    if not set(columns) <= names:
        raise ValueError(f"Colunas inesperadas no Parquet: {sorted(names)}")
    table = pq.read_table(path, columns=columns, filters=[("type", "in", list(PARTS))])
    frames, row = np.unique(table["frame"].to_numpy(), return_inverse=True)
    if len(frames) == 0:
        raise ValueError("Clipe sem mãos nem pose")
    kind = np.asarray(table["type"].to_pylist())
    point = table[index].to_numpy()
    xyz = np.stack([table[axis].to_numpy() for axis in "xyz"], axis=1).astype(np.float32)
    parts = {}
    for name, count in PARTS.items():
        chosen = kind == name
        if chosen.any() and not 0 <= point[chosen].min() <= point[chosen].max() < count:
            raise ValueError(f"Índice de ponto fora do esperado em {name}")
        grid = np.full((len(frames), count, 3), np.nan, dtype=np.float32)
        grid[row[chosen], point[chosen]] = xyz[chosen]
        parts[name] = grid
    return frames, parts


def sequence(frames, parts, aspect, fps):
    """Aplica a normalização de extract.landmarks a até FREQUENCY instantes por segundo.

    O GISLR não traz a visibilidade dos ombros; um ombro sem coordenadas zera o instante.
    """
    times = (frames - frames[0]) / fps
    ticks = (times * FREQUENCY + 1e-6).astype(int)
    keep = np.flatnonzero(np.diff(ticks, prepend=-1) > 0)
    stretch = np.array([aspect, 1, aspect], dtype=np.float32)
    shoulders = parts["pose"][keep][:, 11:13, :2] * stretch[:2]
    scale = np.linalg.norm(shoulders[:, 0] - shoulders[:, 1], axis=1)
    center = shoulders.mean(axis=1)
    body = np.isfinite(scale) & (scale >= 0.04)
    x = np.zeros((len(keep), 2, 64), dtype=np.float32)
    for slot, name in enumerate(("left_hand", "right_hand")):
        hand = parts[name][keep] * stretch
        seen = body & np.isfinite(hand).all(axis=(1, 2))
        points = hand[seen]
        points[:, :, :2] -= center[seen][:, None]
        points[:, :, 2] -= points[:, :1, 2].copy()
        x[seen, slot, :63] = (points / scale[seen][:, None, None]).reshape(-1, 63)
        x[seen, slot, 63] = 1
    return x.reshape(len(keep), FEATURES), times[keep].astype(np.float32)


def convert(job):
    """Grava um clipe no cache. Devolve None ou o motivo da exclusão."""
    source, dest, aspect, fps = job
    try:
        if dest.exists():
            read_features(dest)
            return None
        x, times = sequence(*read_landmarks(source), aspect, fps)
        if not x[:, [63, 127]].any():
            raise ValueError("Nenhuma mão com referência corporal válida")
        atomic_write(dest, lambda f: np.savez_compressed(f, x=x, times=times))
    except (ValueError, OSError, pa.ArrowException) as exc:
        return str(exc)
    return None


def read_rows(dataset):
    with (dataset / "train.csv").open(encoding="utf-8-sig", newline="") as stream:
        reader = csv.DictReader(stream)
        if not {"path", "participant_id", "sign"} <= set(reader.fieldnames or []):
            raise ValueError("train.csv sem as colunas path, participant_id e sign")
        rows = list(reader)
    if len({row["path"] for row in rows}) != len(rows):
        raise ValueError("path duplicado em train.csv")
    root = dataset.resolve()
    for row in rows:
        inside = (root / row["path"]).resolve().is_relative_to(root)
        if not inside or not all(row[key].strip() for key in ("path", "participant_id", "sign")):
            raise ValueError(f"Linha inválida: {row}")
    return rows


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("dataset", type=Path, help="Pasta com train.csv e train_landmark_files/")
    parser.add_argument("cache", type=Path)
    parser.add_argument("--fps", type=float, default=30,
                        help="Quadros por segundo dos vídeos originais; o pacote não registra esse valor")
    parser.add_argument("--aspect", type=float, default=1,
                        help="Largura/altura dos vídeos originais; o pacote não registra esse valor")
    parser.add_argument("--workers", type=int, default=4)
    args = parser.parse_args(argv)
    if min(args.fps, args.aspect, args.workers) <= 0:
        parser.error("fps, aspect e workers devem ser positivos")
    args.cache.mkdir(parents=True, exist_ok=True)
    rows = read_rows(args.dataset)
    jobs, pending, skipped = [], [], []
    for row in rows:
        source = args.dataset / row["path"]
        if not source.is_file():
            skipped.append({"video": row["path"], "reason": "ausente"})
            continue
        stat = source.stat()
        key = (SCHEMA, FREQUENCY, "gislr", args.aspect, args.fps, row["path"], stat.st_size, stat.st_mtime_ns)
        filename = hashlib.sha256(repr(key).encode()).hexdigest() + ".npz"
        jobs.append((source, args.cache / filename, args.aspect, args.fps))
        pending.append(dict(video=row["path"], label=row["sign"], signer=row["participant_id"], file=filename))
    records = []
    with ProcessPoolExecutor(args.workers) if args.workers > 1 else _Serial() as pool:
        for index, (record, reason) in enumerate(zip(pending, pool.map(convert, jobs, chunksize=64)), 1):
            if reason is None:
                records.append(record)
            else:
                skipped.append({"video": record["video"], "reason": reason})
            if index % 2000 == 0:
                print(f"{index}/{len(jobs)}", flush=True)
    save_json(args.cache / "manifest.json", dict(
        schema=SCHEMA, frequency=FREQUENCY, features=FEATURES, source="gislr",
        fps=args.fps, aspect=args.aspect, records=records, skipped=skipped))
    print(f"{len(records)} clipes disponíveis; {len(skipped)} ignorados. Veja manifest.json.")
    if not records:
        raise SystemExit("Nenhuma sequência para treinar.")


class _Serial:
    """Mesmo contrato do executor para --workers 1, sem criar processos."""

    def __enter__(self):
        return self

    def __exit__(self, *exc):
        return False

    @staticmethod
    def map(function, jobs, chunksize=1):
        return map(function, jobs)


if __name__ == "__main__":
    main()
