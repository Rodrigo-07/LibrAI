import cv2
import mediapipe as mp
import numpy as np

CAM_ID          = 0
SHOW_FPS        = 5 # frames, para não lagar e não poluir o terminal
WINDOW_VIDEO    = "Holistic vídeo"
WINDOW_POINTS   = "Holistic pontos"

mp_drawing  = mp.solutions.drawing_utils
mp_holistic = mp.solutions.holistic

cap = cv2.VideoCapture(CAM_ID)
cv2.namedWindow(WINDOW_VIDEO,  cv2.WINDOW_NORMAL)
cv2.namedWindow(WINDOW_POINTS, cv2.WINDOW_NORMAL)

with mp_holistic.Holistic(
        static_image_mode=False, # trata o video em tempo real e não imagem
        model_complexity=1, # 0 (rápido) 1 (padrão) 2 (preciso)
        refine_face_landmarks=False, # mais pontos faciais refinados
        enable_segmentation=False, # mascara de pessoas
        min_detection_confidence=0.5, # confiança mínima para detecção
        min_tracking_confidence=0.5) as holistic:

    frame_idx = 0
    
    while cap.isOpened():
        ok, frame = cap.read() # lê frame do vídeo
        if not ok:
            break

        h, w = frame.shape[:2]
        canvas = np.zeros_like(frame)

        img_rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        img_rgb.flags.writeable = False
        res = holistic.process(img_rgb)
        
        # desenhar na imagem do video
        mp_drawing.draw_landmarks(frame,  res.face_landmarks,
                                  mp_holistic.FACEMESH_CONTOURS)
        mp_drawing.draw_landmarks(frame,  res.left_hand_landmarks,
                                  mp_holistic.HAND_CONNECTIONS)
        mp_drawing.draw_landmarks(frame,  res.right_hand_landmarks,
                                  mp_holistic.HAND_CONNECTIONS)
        mp_drawing.draw_landmarks(frame,  res.pose_landmarks,
                                  mp_holistic.POSE_CONNECTIONS)

        # -------- desenho no canvas (só pontos/linhas) --------
        mp_drawing.draw_landmarks(canvas, res.face_landmarks,
                                  mp_holistic.FACEMESH_CONTOURS)
        mp_drawing.draw_landmarks(canvas, res.left_hand_landmarks,
                                  mp_holistic.HAND_CONNECTIONS)
        mp_drawing.draw_landmarks(canvas, res.right_hand_landmarks,
                                  mp_holistic.HAND_CONNECTIONS)
        mp_drawing.draw_landmarks(canvas, res.pose_landmarks,
                                  mp_holistic.POSE_CONNECTIONS)

        # -------- imprime coordenadas a cada N frames --------
        if frame_idx % SHOW_FPS == 0:
            def dump(name, lm_list):
                for i, lm in enumerate(lm_list):
                    print(f"{name:<5} {i:3d}  "
                          f"x={lm.x:.4f} y={lm.y:.4f} z={lm.z:.4f}")
            if res.pose_landmarks:      dump("pose",  res.pose_landmarks.landmark)
            if res.left_hand_landmarks: dump("left",  res.left_hand_landmarks.landmark)
            if res.right_hand_landmarks:dump("right", res.right_hand_landmarks.landmark)
            if res.face_landmarks:      dump("face",  res.face_landmarks.landmark)
            print("-" * 60)

        # -------- mostra janelas --------
        cv2.imshow(WINDOW_VIDEO,  cv2.flip(frame, 1))   # selfie-view
        cv2.imshow(WINDOW_POINTS, cv2.flip(canvas, 1))  # mesma rotação

        frame_idx += 1
        if cv2.waitKey(1) & 0xFF == 27:   # Esc  fecha
            break

cap.release()
cv2.destroyAllWindows()
