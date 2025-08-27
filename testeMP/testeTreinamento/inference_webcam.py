#!/usr/bin/env python3
import cv2, joblib, time
import numpy as np
import mediapipe as mp
from collections import deque

MODEL_PATH = "alphabet_rf.joblib"
SEQ_LEN    = 5
WIN        = "Inference"

mp_holistic = mp.solutions.holistic
mp_draw     = mp.solutions.drawing_utils
clf = joblib.load(MODEL_PATH)

def preprocess(hand_xyz: np.ndarray) -> np.ndarray:
    root   = hand_xyz[0]
    coords = hand_xyz - root
    span   = np.linalg.norm(coords[:, :2], axis=1).max() or 1
    coords /= span
    return coords.flatten()

buf           = deque(maxlen=SEQ_LEN)
last_letter   = ""           # mantém a predição exibida
last_change   = time.time()  # para opcional “timeout” da letra
DISPLAY_SECS  = 2            # apaga a letra após X segundos sem nova predição

start, frames = time.time(), 0
cap = cv2.VideoCapture(0)
cv2.namedWindow(WIN, cv2.WINDOW_NORMAL)

with mp_holistic.Holistic(min_detection_confidence=0.5,
                          min_tracking_confidence=0.5) as holo:
    while cap.isOpened():
        ok, frame = cap.read()
        if not ok:
            break

        img_rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        res = holo.process(img_rgb)

        hand_lms = res.right_hand_landmarks
        if hand_lms:
            mp_draw.draw_landmarks(frame, hand_lms, mp_holistic.HAND_CONNECTIONS)

            xyz = np.array([[lm.x, lm.y, lm.z] for lm in hand_lms.landmark])
            buf.append(preprocess(xyz))

            if len(buf) == SEQ_LEN:
                # usa a moda das 5 predições para maior estabilidade
                preds = clf.predict(np.array(buf))
                pred   = max(set(preds), key=list(preds).count)
                last_letter = pred
                last_change = time.time()
                buf.clear()

        # --------- escreve a última letra, se recente ----------
        if last_letter and (time.time() - last_change) < DISPLAY_SECS:
            cv2.putText(frame, f"Letra: {last_letter}", (10, 60),
                        cv2.FONT_HERSHEY_SIMPLEX, 2, (0, 255, 0), 3)

        # --------- FPS ----------------------------------------
        frames += 1
        if frames % 30 == 0:
            fps = frames / (time.time() - start)
            cv2.putText(frame, f"{fps:.1f} FPS", (10, 30),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.8, (255, 255, 0), 2)

        cv2.imshow(WIN, cv2.flip(frame, 1))
        if cv2.waitKey(1) & 0xFF == 27:  # Esc
            break

cap.release()
cv2.destroyAllWindows()
