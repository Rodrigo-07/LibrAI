#!/usr/bin/env python3
# treino_apenas.py
import argparse, json, datetime
from pathlib import Path

import numpy as np
import pandas as pd
import joblib
import matplotlib.pyplot as plt

from sklearn.model_selection import train_test_split, StratifiedKFold, cross_val_score
from sklearn.metrics import (
    classification_report, accuracy_score, f1_score,
    confusion_matrix, ConfusionMatrixDisplay
)
from sklearn.ensemble import RandomForestClassifier
from sklearn.svm import SVC, LinearSVC
from sklearn.neural_network import MLPClassifier
from sklearn.neighbors import KNeighborsClassifier


# ========== Utils de I/O ==========
def ensure_run_dir(base="runs"):
    ts = datetime.datetime.now().strftime("%Y%m%d_%H%M%S")
    out = Path(base) / ts
    out.mkdir(parents=True, exist_ok=True)
    return out

def load_dataset(csv_path: Path):
    df = pd.read_csv(csv_path)
    if "label" not in df.columns:
        raise ValueError("CSV precisa ter coluna 'label'.")
    X = df.drop(columns=["label"]).values
    y = df["label"].values
    return X, y


# ========== Plots / relatórios ==========
def save_conf_matrix(y_true, y_pred, labels, out_png: Path, normalize=None):
    cm = confusion_matrix(y_true, y_pred, labels=labels, normalize=normalize)
    # também salvar CSV da matriz
    pd.DataFrame(cm, index=labels, columns=labels).to_csv(out_png.with_suffix(".csv"))
    disp = ConfusionMatrixDisplay(confusion_matrix=cm, display_labels=labels)
    fig, ax = plt.subplots(figsize=(8, 8))
    disp.plot(ax=ax, xticks_rotation=45, colorbar=True)
    plt.tight_layout()
    fig.savefig(out_png, dpi=200)
    plt.close(fig)


# ========== Treino/Avaliação ==========
def evaluate_model(name, model, Xtr, ytr, Xte, yte, out_dir: Path):
    print(f"\n[TRAIN] {name}")
    model.fit(Xtr, ytr)
    ypred = model.predict(Xte)

    acc = accuracy_score(yte, ypred)
    f1m = f1_score(yte, ypred, average="macro")
    print(f"Acurácia: {acc:.4f} | F1-macro: {f1m:.4f}")
    print(classification_report(yte, ypred, zero_division=0))

    # relatório detalhado por classe
    rep = classification_report(yte, ypred, output_dict=True, zero_division=0)
    rep_df = pd.DataFrame(rep).transpose()
    rep_path = out_dir / f"report_{name}.csv"
    rep_df.to_csv(rep_path)

    # matrizes de confusão
    labels_sorted = sorted(np.unique(np.concatenate([ytr, yte])))
    save_conf_matrix(yte, ypred, labels_sorted, out_dir / f"cm_{name}.png", normalize=None)
    save_conf_matrix(yte, ypred, labels_sorted, out_dir / f"cm_{name}_norm.png", normalize="true")

    # salvar modelo individual
    model_path = out_dir / f"alphabet_{name}.joblib"
    joblib.dump(model, model_path)

    return {
        "name": name,
        "accuracy": float(acc),
        "f1_macro": float(f1m),
        "model_path": str(model_path),
        "report_path": str(rep_path),
        "cm_png": str(out_dir / f"cm_{name}.png"),
        "cm_norm_png": str(out_dir / f"cm_{name}_norm.png")
    }


def crossval_summary(models: dict, X, y, seed: int, k: int = 5):
    """Opcional: CV para referência (não salva modelo)."""
    skf = StratifiedKFold(n_splits=k, shuffle=True, random_state=seed)
    rows = []
    for name, model in models.items():
        f1_scores = cross_val_score(model, X, y, cv=skf, scoring="f1_macro", n_jobs=-1)
        acc_scores = cross_val_score(model, X, y, cv=skf, scoring="accuracy", n_jobs=-1)
        rows.append({
            "name": name,
            "cv_f1_macro_mean": float(f1_scores.mean()),
            "cv_f1_macro_std": float(f1_scores.std()),
            "cv_acc_mean": float(acc_scores.mean()),
            "cv_acc_std": float(acc_scores.std()),
            "folds": k
        })
    return pd.DataFrame(rows)


def train_only(csv_path: Path, test_size: float, seed: int, do_cv: bool, cv_folds: int):
    out_dir = ensure_run_dir()

    # carregar dados
    X, y = load_dataset(csv_path)
    Xtr, Xte, ytr, yte = train_test_split(
        X, y, test_size=test_size, stratify=y, random_state=seed
    )

    # modelos a comparar
    models = {
        "RF": RandomForestClassifier(
            n_estimators=600, max_depth=None, n_jobs=-1, random_state=seed
        ),
        "SVM_RBF": SVC(kernel="rbf", C=3.0, gamma="scale", probability=False, random_state=seed),
        "LinearSVC": LinearSVC(C=1.0, random_state=seed),
        "MLP": MLPClassifier(hidden_layer_sizes=(256, 128),
                             activation="relu", batch_size=64, max_iter=1000, random_state=seed),
        "KNN": KNeighborsClassifier(n_neighbors=5, weights="distance")
    }

    # (opcional) cross-val agregado
    if do_cv:
        cv_df = crossval_summary(models, X, y, seed, k=cv_folds)
        cv_df.to_csv(out_dir / "crossval_summary.csv", index=False)
        print("\n=== Cross-validation (resumo) ===")
        print(cv_df)

    # treino + avaliação no hold-out
    results = []
    for name, model in models.items():
        res = evaluate_model(name, model, Xtr, ytr, Xte, yte, out_dir)
        results.append(res)

    # resumo e melhor modelo
    summary_df = pd.DataFrame(results).sort_values(by="f1_macro", ascending=False)
    summary_df.to_csv(out_dir / "summary_results.csv", index=False)

    best = summary_df.iloc[0]
    best_src = Path(best["model_path"])
    best_dst = out_dir / "alphabet_BEST.joblib"
    if best_src.exists():
        best_dst.write_bytes(best_src.read_bytes())

    with open(out_dir / "best_model.json", "w") as f:
        json.dump(best.to_dict(), f, indent=2)

    print("\n=== RESUMO (hold-out) ===")
    print(summary_df[["name", "accuracy", "f1_macro"]])
    print(f"\n[OK] Melhor: {best['name']} | F1-macro: {best['f1_macro']:.4f}")
    print(f"[OK] Artefatos: {out_dir.resolve()}")


# ========== CLI ==========
def parse_args():
    p = argparse.ArgumentParser(description="Treino de classificadores para sinais (CSV já pronto).")
    p.add_argument("--csv", type=Path, default=Path("dataset_mediapipe.csv"),
                   help="Caminho do CSV (padrão: dataset_mediapipe.csv)")
    p.add_argument("--test-size", type=float, default=0.20,
                   help="Proporção de teste (padrão: 0.20)")
    p.add_argument("--seed", type=int, default=42,
                   help="Random state (padrão: 42)")
    p.add_argument("--cv", action="store_true",
                   help="Também roda validação cruzada k-fold para resumo.")
    p.add_argument("--cv-folds", type=int, default=5,
                   help="Número de folds da cross-val (padrão: 5)")
    return p.parse_args()


def main():
    args = parse_args()
    train_only(args.csv, args.test_size, args.seed, args.cv, args.cv_folds)


if __name__ == "__main__":
    main()
