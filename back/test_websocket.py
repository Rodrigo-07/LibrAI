"""Teste integrado do detector de letras com uma imagem sem pessoas."""
import base64

import cv2
import numpy as np
from fastapi.testclient import TestClient


def test_health_and_camera_disconnect(monkeypatch, tmp_path):
    monkeypatch.setenv("LIBRAI_DB", str(tmp_path / "test.db"))
    from main import app

    ok, jpeg = cv2.imencode(".jpg", np.zeros((240, 320, 3), dtype=np.uint8))
    assert ok
    with TestClient(app) as client:
        assert client.get("/health").json()["ok"] is True
        with client.websocket_connect("/ws/predict") as ws:
            ws.send_bytes(jpeg.tobytes())
            assert ws.receive_json() == {"letter": "", "hand": False}
            ws.send_json({"image_b64": base64.b64encode(jpeg).decode("ascii")})
            assert ws.receive_json() == {"letter": "", "hand": False}
        # Ao sair do contexto, a desconexão deve encerrar o laço sem outra leitura.
