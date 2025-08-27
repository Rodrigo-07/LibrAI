#!/usr/bin/env python3
import os, glob, csv
import cv2
import numpy as np
import pandas as pd
import joblib
from sklearn.model_selection import train_test_split
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import classification_report, accuracy_score

import mediapipe as mp
mp_hands = mp.solutions.hands

# ===== CONFIG =====
DATASET_DIR = "/home/rosales/Repos/testeMP/Dataset"   # A/, B/, C/...
CSV_PATH    = "dataset_mediapipe.csv"
MODEL_PATH  = "alphabet_rf.joblib"
IMG_EXTS    = ("*.png","*.jpg","*.jpeg","*.bmp","*.webp","*.PNG","*.JPG","*.JPEG")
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

def iter_images(root):
    """Gera (path, label) a partir de subpastas (A, B, C, ...)."""
    for label in sorted(os.listdir(root)):
        d = os.path.join(root, label)
        if not os.path.isdir(d): 
            continue
        files = []
        for ext in IMG_EXTS:
            files += glob.glob(os.path.join(d, ext))
        for p in files:
            yield p, label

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

    # salva CSV
    header = ["label"] + [f"f{i}" for i in range(21*3)]
    with open(csv_path, "w", newline="") as f:
        w = csv.writer(f)
        w.writerow(header)
        w.writerows(rows)

    print(f"[OK] CSV salvo em {csv_path} | amostras: {len(rows)} | sem detecção: {skipped}")


def train_from_csv(csv_path, model_path):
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
    build_csv_from_images(DATASET_DIR, CSV_PATH)
    train_from_csv(CSV_PATH, MODEL_PATH)

if __name__ == "__main__":
    main()
