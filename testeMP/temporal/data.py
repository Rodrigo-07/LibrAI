"""Contrato do cache: 2 mãos × (21 pontos XYZ + indicador de presença)."""
import csv
import json
import os
from pathlib import Path
from tempfile import NamedTemporaryFile

import numpy as np

SCHEMA = 1
FEATURES = 128
FREQUENCY = 12


def atomic_write(path, writer):
    with NamedTemporaryFile(dir=path.parent, delete=False) as tmp:
        name = tmp.name
    try:
        with open(name, "wb") as stream:
            writer(stream)
        os.replace(name, path)
    finally:
        Path(name).unlink(missing_ok=True)


def save_json(path, obj):
    atomic_write(path, lambda f: f.write(json.dumps(obj, ensure_ascii=False, indent=2).encode()))


def read_rows(dataset):
    with (dataset / "annotations.csv").open(encoding="utf-8-sig", newline="") as stream:
        reader = csv.DictReader(stream)
        if not {"video_name", "video_id", "class", "user_id"} <= set(reader.fieldnames or []):
            raise ValueError("annotations.csv sem as colunas obrigatórias")
        rows = list(reader)
    for key in ("video_name", "video_id"):
        if len({r[key] for r in rows}) != len(rows):
            raise ValueError(f"{key} duplicado no CSV; revise antes de dividir os dados.")
    for row in rows:
        if (not all(row[k].strip() for k in ("class", "user_id", "video_name", "video_id"))
                or Path(row["video_name"]).name != row["video_name"]):
            raise ValueError(f"Linha inválida: {row}")
    return rows


def split_by_signer(records, validation, test):
    if validation == test:
        raise ValueError("Validação e teste exigem sinalizantes diferentes.")
    groups = {"train": [], "val": [], "test": []}
    for row in records:
        signer = row["signer"]
        split = "val" if signer == validation else "test" if signer == test else "train"
        groups[split].append(row)
    if not all(groups.values()):
        raise ValueError("Uma partição ficou vazia. Confira os IDs dos sinalizantes.")
    labels = sorted({row["label"] for row in groups["train"]})
    omitted = {}
    for split in ("val", "test"):
        omitted[split] = [r["video"] for r in groups[split] if r["label"] not in labels]
        groups[split] = [r for r in groups[split] if r["label"] in labels]
        if not groups[split]:
            raise ValueError(f"Nenhuma classe conhecida em {split}")
    return groups, labels, omitted


def read_features(path):
    with np.load(path, allow_pickle=False) as data:
        x, times = data["x"], data["times"]
    if (x.ndim != 2 or x.shape[1] != FEATURES or len(x) == 0 or times.shape != (len(x),)
            or not np.isfinite(x).all() or not np.isfinite(times).all()
            or not (np.diff(times) > 0).all() or not x[:, [63, 127]].any()):
        raise ValueError(f"Características inválidas: {path}")
    return x, times
