import cv2
import mediapipe as mp
from pathlib import Path

VIDEO = Path(__file__).resolve().parent / "videos/videoLibras.mp4"
WINDOW = "Holistic"              # ← nome fixo e simples

mp_drawing  = mp.solutions.drawing_utils
mp_holistic = mp.solutions.holistic

cap = cv2.VideoCapture(str(VIDEO))
cv2.namedWindow(WINDOW, cv2.WINDOW_NORMAL)   # cria só uma vez

with mp_holistic.Holistic(
        static_image_mode=False,
        model_complexity=1,
        refine_face_landmarks=True,
        min_detection_confidence=0.5,
        min_tracking_confidence=0.5) as holistic:

    while cap.isOpened():
        ok, frame = cap.read()
        if not ok:                              # fim do vídeo
            break

        img_rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        img_rgb.flags.writeable = False
        res = holistic.process(img_rgb)

        mp_drawing.draw_landmarks(frame, res.face_landmarks,
                                  mp_holistic.FACEMESH_CONTOURS)
        mp_drawing.draw_landmarks(frame, res.left_hand_landmarks,
                                  mp_holistic.HAND_CONNECTIONS)
        mp_drawing.draw_landmarks(frame, res.right_hand_landmarks,
                                  mp_holistic.HAND_CONNECTIONS)
        mp_drawing.draw_landmarks(frame, res.pose_landmarks,
                                  mp_holistic.POSE_CONNECTIONS)

        cv2.imshow(WINDOW, frame)               # usa SEMPRE o mesmo título
        if cv2.waitKey(30) & 0xFF == 27:        # 30 ms ≈ 33 fps
            break

cap.release()
cv2.destroyWindow(WINDOW)
