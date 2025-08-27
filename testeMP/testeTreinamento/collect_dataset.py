#!/usr/bin/env python3
import cv2, csv
import mediapipe as mp
import numpy as np
from collections import deque

LETTERS = list("ABCDEFGHIJKLMNOPQRSTUVWXYZ")   # muda aqui se quiser pular J/Z
FRAMES_PER_CAPTURE = 5
CSV_PATH = "dataset.csv"
WINDOW = "Coleta"

mp_holistic = mp.solutions.holistic
mp_drawing  = mp.solutions.drawing_utils

def preprocess(hand_xyz: np.ndarray) -> np.ndarray:
    root = hand_xyz[0]                          # WRIST
    coords = hand_xyz - root
    span = np.linalg.norm(coords[:, :2], axis=1).max() or 1
    coords /= span
    return coords.flatten()                     # (63,)

def main():
    cap = cv2.VideoCapture(0)
    cv2.namedWindow(WINDOW, cv2.WINDOW_NORMAL)
    with open(CSV_PATH, "w", newline="") as f, \
         mp_holistic.Holistic(min_detection_confidence=0.5,
                              min_tracking_confidence=0.5) as holo:
        writer = csv.writer(f)
        writer.writerow(["label"] + [f"f{i}" for i in range(63)])

        for letter in LETTERS:
            print(f"\nLetra [{letter}] — posicione a mão e pressione <ESPAÇO> "
                  f"para capturar {FRAMES_PER_CAPTURE} quadros "
                  f"(Esc para abortar, r para refazer).")
            buffer = deque(maxlen=FRAMES_PER_CAPTURE)

            while True:
                ok, frame = cap.read()
                if not ok:
                    print("⚠️  Falha de câmera."); return

                frame = cv2.flip(frame, 1)          # efeito espelho
                img_rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
                res = holo.process(img_rgb)
    
                # feedback em tempo real
                if res.left_hand_landmarks:
                    mp_drawing.draw_landmarks(
                        frame, res.left_hand_landmarks,
                        mp_holistic.HAND_CONNECTIONS)
                cv2.putText(frame, f"Letra: {letter}",
                            (10, 30), cv2.FONT_HERSHEY_SIMPLEX,
                            1, (0, 255, 0), 2)
                cv2.imshow(WINDOW, frame)

                key = cv2.waitKey(1) & 0xFF
                if key == ord(' '):                # barra de espaço
                    if res.left_hand_landmarks:
                        hand = np.array([[lm.x, lm.y, lm.z]
                                         for lm in res.left_hand_landmarks.landmark])
                        buffer.append(hand)
                        print(f"  • quadro {len(buffer)}/{FRAMES_PER_CAPTURE} capturado")
                    else:
                        print("  ✖ mão direita não detectada; tente novamente.")

                    if len(buffer) == FRAMES_PER_CAPTURE:
                        for hand in buffer:
                            writer.writerow([letter] + preprocess(hand).tolist())
                        print(f"  ✔ {FRAMES_PER_CAPTURE} quadros gravados para [{letter}]")
                        break

                elif key == ord('r'):              # refazer
                    buffer.clear()
                    print("  ↺ buffer limpo, tente novamente.")

                elif key == 27:                    # Esc
                    cap.release()
                    cv2.destroyAllWindows()
                    return

    cap.release()
    cv2.destroyAllWindows()
    print(f"\nDataset salvo em {CSV_PATH}")

if __name__ == "__main__":
    main()
