#!/usr/bin/env python3
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
import uvicorn, numpy as np, joblib, cv2, base64, json, os, time
from collections import deque

import mediapipe as mp
mp_holistic = mp.solutions.holistic

from store import Store
from api import create_router
from llm import Gemini

MODEL_PATH = os.getenv("MODEL_PATH", "alphabet_rf.joblib")
SEQ_LEN    = int(os.getenv("SEQ_LEN", "5"))

# Carrega modelo .joblib
clf = joblib.load(MODEL_PATH)

app = FastAPI()
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], allow_credentials=True,
    allow_methods=["*"], allow_headers=["*"],
)
# Contas, crianças, vínculo com a escola, resultados salvos e tutor em /api
app.include_router(create_router(Store(), Gemini()))

def preprocess(hand_xyz: np.ndarray) -> np.ndarray:
    """
    Igual ao seu: centraliza no WRIST(0), normaliza pela maior norma 2D (x,y),
    divide por 'span' e achata para (63,).
    """
    root   = hand_xyz[0]
    coords = hand_xyz - root
    span   = np.linalg.norm(coords[:, :2], axis=1).max() or 1.0
    coords /= span
    return coords.flatten()

@app.websocket("/ws/predict")
async def ws_predict(ws: WebSocket):
    """
    Recebe frames:
      - binário (bytes JPEG)  OU
      - texto JSON: {"image_b64":"data:image/jpeg;base64,...."}.
    Envia JSON: {"letter":"A", "hand": true} (letter fica "" até acumular SEQ_LEN;
    hand informa se a mão direita apareceu no quadro).
    """
    await ws.accept()
    buf = deque(maxlen=SEQ_LEN)  # igual ao seu base
    last_letter = ""
    last_change = time.time()
    DISPLAY_SECS = 2

    # Mantemos um contexto Holistic por conexão (performance e consistência)
    with mp_holistic.Holistic(min_detection_confidence=0.5,
                              min_tracking_confidence=0.5) as holo:
        try:
            while True:
                msg = await ws.receive()
                if msg["type"] == "websocket.disconnect":
                    return

                # -------- 1) Obter bytes JPEG --------
                frame_bytes = None
                if "bytes" in msg and msg["bytes"] is not None:
                    frame_bytes = msg["bytes"]
                elif "text" in msg and msg["text"] is not None:
                    try:
                        payload = json.loads(msg["text"])
                        data_url = payload.get("image_b64", "")
                        b64 = data_url.split(",", 1)[1] if "," in data_url else data_url
                        frame_bytes = base64.b64decode(b64)
                    except Exception:
                        await ws.send_json({"letter": ""})
                        continue
                else:
                    await ws.send_json({"letter": ""})
                    continue

                # -------- 2) Decodificar e processar --------
                npbuf   = np.frombuffer(frame_bytes, dtype=np.uint8)
                img_bgr = cv2.imdecode(npbuf, cv2.IMREAD_COLOR)
                if img_bgr is None:
                    await ws.send_json({"letter": ""})
                    continue

                img_rgb = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2RGB)
                res     = holo.process(img_rgb)

                # Usar a mesma fonte de landmarks do seu base: right_hand_landmarks
                hand_lms = res.right_hand_landmarks
                if hand_lms:
                    xyz  = np.array([[lm.x, lm.y, lm.z] for lm in hand_lms.landmark], dtype=np.float32)  # (21,3)
                    feat = preprocess(xyz)
                    buf.append(feat)

                    if len(buf) == SEQ_LEN:
                        X = np.stack(buf, axis=0)  # (SEQ_LEN, 63)
                        preds = clf.predict(X)     # ex: ['A','A','B','A','A']
                        # moda
                        values, counts = np.unique(preds, return_counts=True)
                        pred = values[np.argmax(counts)]
                        last_letter = str(pred)
                        last_change = time.time()
                        buf.clear()

                        await ws.send_json({"letter": last_letter, "hand": True})
                    else:
                        # ainda enchendo o buffer
                        await ws.send_json({"letter": "", "hand": True})
                else:
                    # sem mão detectada
                    # opcional: "timeout" para limpar exibição após DISPLAY_SECS, igual ao seu
                    if last_letter and (time.time() - last_change) > DISPLAY_SECS:
                        last_letter = ""
                    await ws.send_json({"letter": last_letter, "hand": False})
        except WebSocketDisconnect:
            return

@app.get("/health")
def health():
    return {"ok": True, "model": MODEL_PATH, "seq_len": SEQ_LEN}

if __name__ == "__main__":
    port = int(os.getenv("PORT", "8000"))
    uvicorn.run(app, host="0.0.0.0", port=port)
