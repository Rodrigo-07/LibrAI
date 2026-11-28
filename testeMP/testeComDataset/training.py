#!/usr/bin/env python3
import argparse
import csv
from pathlib import Path
import subprocess
import cv2
import numpy as np
import joblib
from sklearn.model_selection import train_test_split
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import classification_report, accuracy_score

import mediapipe as mp
mp_hands = mp.solutions.hands

# ===== CONFIG =====
DATASET_REPO = "rodrigo-07/LibraAIdata"
DATASET_REVISION = "60fa09d7229aca70f28055befc64fbec81b4bf61"
CSV_PATH    = "dataset_mediapipe.csv"
MODEL_PATH  = "alphabet_rf2.joblib"
IMG_EXTS    = {".png", ".jpg", ".jpeg", ".bmp", ".webp"}
MIN_DET_CONF= 0.5
TEST_SIZE   = 0.2
RANDOM_STATE= 42
N_ESTIMATORS= 600
# ===================

def preprocess(hand_xyz: np.ndarray) -> np.ndarray:
    """centraliza no pulso (WRIST=0) e normaliza escala 2D; retorna vetor (63,)"""
    root   = hand_xyz[0]  # WRIST
    coords = hand_xyz - root
    span   = np.linalg.norm(coords[:, :2], axis=1).max() or 1.0
    coords = coords / span
    return coords.flatten()

def download_dataset(revision):
    try:
        path = subprocess.check_output([
            "hf", "download", DATASET_REPO, "--repo-type", "dataset",
            "--revision", revision, "--quiet",
        ], text=True)
    except FileNotFoundError:
        raise SystemExit("Instale a CLI hf para baixar o dataset.") from None
    except subprocess.CalledProcessError:
        raise SystemExit("Falha no download. Verifique a conexão, a revisão e o acesso ao dataset com hf auth login ou HF_TOKEN.") from None
    return Path(path.strip())


def iter_images(root):
    for folder in sorted(Path(root).iterdir()):
        if folder.is_dir() and len(folder.name) == 1 and folder.name.isalpha():
            for path in sorted(folder.iterdir()):
                if path.suffix.lower() in IMG_EXTS and path.is_file():
                    yield str(path), folder.name


def extract_hand_landmarks(img_bgr, hands):
    """Retorna np.array shape (21,3) dos landmarks da 1ª mão detectada, ou None."""
    img_rgb = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2RGB)
    res = hands.process(img_rgb)
    if not res.multi_hand_landmarks:
        return None
    # pega a primeira mão detectada
    lm = res.multi_hand_landmarks[0].landmark
    pts = np.array([[p.x, p.y, p.z] for p in lm], dtype=np.float32)  # (21,3)
    return pts

def build_csv_from_images(dataset_dir, csv_path):
    rows, skipped = [], 0
    # Hands em modo estático (re-detecta a cada imagem)
    with mp_hands.Hands(static_image_mode=True,
                        max_num_hands=1,
                        min_detection_confidence=MIN_DET_CONF) as hands:
        for path, label in iter_images(dataset_dir):
            # LOG: mostrar em qual letra está
            if len(rows) % 50 == 0:  # a cada 50 amostras loga o progresso
                print(f"[INFO] Processando letra [{label}] | total atual: {len(rows)}")

            img = cv2.imread(path)
            if img is None:
                print(f"[WARN] não consegui ler: {path}")
                skipped += 1
                continue

            pts = extract_hand_landmarks(img, hands)
            if pts is None:
                # tente espelhar (algumas imagens podem estar com orientação diferente)
                img_flip = cv2.flip(img, 1)
                pts = extract_hand_landmarks(img_flip, hands)

            if pts is None:
                skipped += 1
                if skipped <= 20:
                    print(f"[WARN] sem mão detectada em [{label}], pulando: {path}")
                continue

            feats = preprocess(pts)
            rows.append([label] + feats.tolist())

    if not rows:
        raise ValueError("Nenhuma mão detectada no dataset. Confira a revisão e as imagens.")

    # salva CSV
    header = ["label"] + [f"f{i}" for i in range(21*3)]
    with open(csv_path, "w", newline="") as f:
        w = csv.writer(f)
        w.writerow(header)
        w.writerows(rows)

    print(f"[OK] CSV salvo em {csv_path} | amostras: {len(rows)} | sem detecção: {skipped}")


def train_from_csv(csv_path, model_path):
    import pandas as pd

    df = pd.read_csv(csv_path)
    X = df.drop(columns=["label"]).values
    y = df["label"].values

    Xtr, Xte, ytr, yte = train_test_split(
        X, y, test_size=TEST_SIZE, stratify=y, random_state=RANDOM_STATE)

    clf = RandomForestClassifier(
        n_estimators=N_ESTIMATORS, max_depth=None, n_jobs=-1, random_state=RANDOM_STATE)
    clf.fit(Xtr, ytr)

    ypred = clf.predict(Xte)
    print("Acurácia:", accuracy_score(yte, ypred))
    print(classification_report(yte, ypred))

    joblib.dump(clf, model_path)
    print(f"[OK] Modelo salvo em {model_path}")

def main():
    parser = argparse.ArgumentParser(description="Treina o modelo de Libras.")
    parser.add_argument("--revision", default=DATASET_REVISION, help="Commit, tag ou branch do dataset.")
    parser.add_argument("--reuse-csv", action="store_true", help="Usa o CSV existente e pula o download e a extração.")
    args = parser.parse_args()
    if not args.reuse_csv:
        build_csv_from_images(download_dataset(args.revision), CSV_PATH)
    train_from_csv(CSV_PATH, MODEL_PATH)
    
# Acurácia: 0.9592476489028213
#               precision    recall  f1-score   support

#            A       0.94      1.00      0.97        16
#            B       1.00      1.00      1.00        19
#            C       0.92      0.92      0.92        13
#            D       1.00      0.75      0.86         4
#            E       1.00      0.95      0.97        19
#            F       1.00      0.89      0.94        19
#            G       0.95      1.00      0.98        20
#            I       1.00      1.00      1.00        13
#            K       1.00      1.00      1.00        15
#            L       1.00      1.00      1.00        15
#            M       1.00      1.00      1.00        11
#            N       0.94      0.94      0.94        16
#            O       0.92      1.00      0.96        12
#            P       0.94      0.94      0.94        18
#            Q       1.00      1.00      1.00        19
#            R       0.94      1.00      0.97        15
#            S       0.92      0.92      0.92        12
#            T       0.90      1.00      0.95        18
#            U       1.00      0.75      0.86        16
#            V       0.83      0.94      0.88        16
#            W       1.00      1.00      1.00        13

#     accuracy                           0.96       319
#    macro avg       0.96      0.95      0.96       319
# weighted avg       0.96      0.96      0.96       319

if __name__ == "__main__":
    main()
