"""Gera casos locais de paridade, usando o mesmo código da API e movimentos reais."""
import json
import sys
from pathlib import Path

import numpy as np
import torch

from export_browser import HERE, RUNS
from feedback import References, analyse, mirror
from serve import load_model, rank, judge


def generate():
    torch.set_num_threads(1)
    path = HERE / "artifacts/references.npz"
    references = References.load(path)
    models = [load_model(HERE / "artifacts" / name, "cpu") for name in RUNS]
    signs = json.loads((HERE / "app_signs.json").read_text())
    labels = {entry["id"]: entry.get("vlibrasil") for entry in signs}
    focus = [label for label in labels.values() if label]
    with np.load(path, allow_pickle=False) as data:
        clips = json.loads(str(data["meta"]))["clips"]
        for index, item in enumerate(clips):
            sign = item["sign"]
            original = data[f"x{index}"]
            anchors = data[f"a{index}"]
            shifted = original.copy()
            for offset in (0, 64):
                shifted[:, offset+1:offset+63:3] += shifted[:, offset+63:offset+64] * 0.8
            # Trocar o alvo testa dicas de forma, orientação, velocidade e número de mãos.
            other = next(entry["id"] for entry in signs[index % len(signs):] + signs if entry["id"] != sign)
            for kind, x, target in (("original", original, sign), ("mirror", mirror(original), sign),
                                    ("low", shifted, sign), ("other", original, other)):
                report = analyse(references, target, x, anchors)
                predictions = [rank(model, x, focus, labels[target]) for model in models]
                yield dict(sign=target, kind=kind, target=labels[target], focus=focus, frames=x.tolist(),
                           noses=anchors[:, 1].tolist(), models=predictions, verdict=judge(predictions[0], report),
                           issues=[issue["code"] for issue in report["issues"]], scores=report["scores"])


if __name__ == "__main__":
    with Path(sys.argv[1]).open("w") as output:
        for case in generate():
            output.write(json.dumps(case, ensure_ascii=False) + "\n")
