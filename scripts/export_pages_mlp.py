"""Export the trained sklearn classifier for the static Fazenda demo."""
import json
from pathlib import Path

import joblib
import numpy as np

root = Path(__file__).resolve().parents[1]
source = root / "testeMP/testeComDataset/runs/20250909_100231/alphabet_MLP.joblib"
target = root / "pages/assets/mlp"
model = joblib.load(source)
assert model.activation == "relu" and model.out_activation_ == "softmax"
assert model.n_features_in_ == 63
target.mkdir(parents=True, exist_ok=True)
layers = []
with (target / "weights.bin").open("wb") as stream:
    for weights, bias in zip(model.coefs_, model.intercepts_, strict=True):
        layers.append(list(weights.shape))
        for values in (weights, bias):
            stream.write(np.asarray(values, dtype="<f4").tobytes())
(target / "model.json").write_text(json.dumps({"layers": layers, "labels": model.classes_.tolist()}) + "\n")
