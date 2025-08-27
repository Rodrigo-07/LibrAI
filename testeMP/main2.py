#!/usr/bin/env python3
"""
holistic_image.py

Processa UMA imagem com MediaPipe Holistic, imprime todos os landmarks
(pose, mãos, rosto) e exibe a foto anotada.  A janela pode ser fechada
tanto com Esc/q quanto com Ctrl-C no terminal – sem travar.
"""

import cv2
import mediapipe as mp
from pathlib import Path
import sys
import signal

# ─────────────────────────────────────────────────────────────────────────────
# 1. Caminho da imagem (argumento CLI ou fallback para arquivo local)
#    Ex.:  python holistic_image.py /caminho/para/foto.jpg
# ─────────────────────────────────────────────────────────────────────────────
IMG = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(
    "/home/rosales/Repos/testeMP/images/image.png"
)

mp_holistic = mp.solutions.holistic
mp_drawing  = mp.solutions.drawing_utils

image_bgr = cv2.imread(str(IMG))
if image_bgr is None:
    raise FileNotFoundError(f"Não achei {IMG}")

image_rgb = cv2.cvtColor(image_bgr, cv2.COLOR_BGR2RGB)

# ─────────────────────────────────────────────────────────────────────────────
# 2. Processa a imagem em modo estático
# ─────────────────────────────────────────────────────────────────────────────
with mp_holistic.Holistic(
        static_image_mode=True,
        model_complexity=1,
        refine_face_landmarks=True) as holistic:
    res = holistic.process(image_rgb)

# ─────────────────────────────────────────────────────────────────────────────
# 3. Imprime pontos (parte, id, x, y, z) se existirem
# ─────────────────────────────────────────────────────────────────────────────
def dump(part_name, lm_list):
    for idx, lm in enumerate(lm_list):
        print(f"{part_name:<6}  {idx:3d}  "
              f"x={lm.x:.5f}  y={lm.y:.5f}  z={lm.z:.5f}")

if res.pose_landmarks:      dump("pose",  res.pose_landmarks.landmark)
if res.left_hand_landmarks: dump("left",  res.left_hand_landmarks.landmark)
if res.right_hand_landmarks:dump("right", res.right_hand_landmarks.landmark)
if res.face_landmarks:      dump("face",  res.face_landmarks.landmark)

# ─────────────────────────────────────────────────────────────────────────────
# 4. Desenha landmarks e exibe sem bloquear (permite Ctrl-C)
# ─────────────────────────────────────────────────────────────────────────────
mp_drawing.draw_landmarks(image_bgr, res.face_landmarks,
                          mp_holistic.FACEMESH_CONTOURS)
mp_drawing.draw_landmarks(image_bgr, res.left_hand_landmarks,
                          mp_holistic.HAND_CONNECTIONS)
mp_drawing.draw_landmarks(image_bgr, res.right_hand_landmarks,
                          mp_holistic.HAND_CONNECTIONS)
mp_drawing.draw_landmarks(image_bgr, res.pose_landmarks,
                          mp_holistic.POSE_CONNECTIONS)

WINDOW = "Landmarks"
cv2.namedWindow(WINDOW, cv2.WINDOW_NORMAL)

# Trata Ctrl-C
def sigint_handler(sig, frame):
    cv2.destroyAllWindows()
    sys.exit(0)

signal.signal(signal.SIGINT, sigint_handler)

# Loop de exibição não-bloqueante
while True:
    cv2.imshow(WINDOW, image_bgr)
    key = cv2.waitKey(1) & 0xFF          # volta ao Python a cada 1 ms
    if key in (27, ord('q')):            # Esc ou q fecham
        break

cv2.destroyAllWindows()
