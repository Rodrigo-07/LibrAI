"""Exporta o classificador e as referências da prática para o navegador (onnx 1.17.0)."""
import hashlib
import json
from pathlib import Path
import tempfile

import numpy as np
import onnx
import torch

from feedback import References, describe, TIPS, FLOOR, FINGER_NAMES
from serve import load_model, ACCEPT, VETO, NEAR
from transfer import STEPS, HAND

HERE = Path(__file__).resolve().parent
OUTPUT = HERE.parents[1] / "librAI/.temporal"
RUNS = ("app-test-extras", "vl-pre40", "vl-scratch")


def save_asset(name, data):
    digest = hashlib.sha256(data).hexdigest()
    path = OUTPUT / f"{digest[:16]}-{name}"
    path.write_bytes(data)
    return dict(file=path.name, sha256=digest, bytes=len(data))


def export_model(name):
    entry = load_model(HERE / "artifacts" / name, "cpu")
    with tempfile.TemporaryDirectory() as work:
        path = Path(work) / "model.onnx"
        torch.onnx.export(entry["model"], torch.zeros(1, STEPS, 2 * HAND), path,
                          input_names=["clip"], output_names=["logits"], opset_version=17,
                          dynamo=False, external_data=False)
        onnx.checker.check_model(str(path))
        asset = save_asset(name + ".onnx", path.read_bytes())
    return dict(name=name, labels=entry["labels"], trim=entry["trim_rest"], asset=asset)


def main():
    OUTPUT.mkdir(parents=True, exist_ok=True)
    torch.backends.mha.set_fastpath_enabled(False)
    models = [export_model(name) for name in RUNS]
    refs = References.load(HERE / "artifacts/references.npz")
    frames, signs = [], {}
    for sign, clips in refs.signs.items():
        signs[sign] = []
        for clip in clips:
            signs[sign].append(dict(index=len(frames), name=clip["name"], head=clip["head"],
                                    duration=clip["duration"], card=describe(clip)))
            frames.append(clip["x"])
    asset = save_asset("references.bin", np.stack(frames).astype("<f4").tobytes())
    manifest = dict(models=models, signs=signs, references=asset, tips=TIPS, fingers=FINGER_NAMES,
                    thresholds={key: max(value, refs.tolerance.get(key, 0)) for key, value in FLOOR.items()},
                    accept=ACCEPT, veto=VETO, near=NEAR)
    (OUTPUT / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, allow_nan=False))
    print(len(models), "modelos,", len(signs), "sinais,", len(frames), "referências")


if __name__ == "__main__":
    main()
