"""Contratos do conversor do SignVerse-2M e do banco de frases que a API lê."""
import io
import json
import pathlib
import pickle
import sys
import tempfile
import unittest
import zipfile

import numpy as np

import build_phrase_bank
import convert_signverse

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[2] / "back"))
import phrases  # noqa: E402  (back/phrases.py: o leitor do banco)


def saved(array, allow_pickle=False):
    stream = io.BytesIO()
    np.save(stream, array, allow_pickle=allow_pickle)
    return stream.getvalue()


def poses(frames, fps=24.0):
    """Um poses.npz como os do conjunto: a taxa e os quadros, estes em pickle."""
    payload = np.empty(len(frames), dtype=object)
    payload[:] = frames
    stream = io.BytesIO()
    with zipfile.ZipFile(stream, "w") as archive:
        archive.writestr("fps.npy", saved(np.array(fps)))
        archive.writestr("frame_payloads.npy", saved(payload, allow_pickle=True))
    return stream.getvalue()


def frame():
    """Pessoa parada em um quadro de 640x480, com a mão esquerda à vista e a direita não."""
    body = np.full((18, 2), 0.1)
    body[0], body[2], body[5] = (0.5, 0.3), (0.4, 0.5), (0.6, 0.5)      # nariz, ombro direito, ombro esquerdo
    return dict(num_persons=1, frame_width=640, frame_height=480, person_000_body_keypoints=body,
                person_000_left_hand_keypoints=np.full((21, 2), (0.5, 0.6)), person_000_left_hand_scores=np.full(21, 0.9),
                person_000_right_hand_keypoints=np.zeros((21, 2)), person_000_right_hand_scores=np.full(21, 0.1))


CAPTIONS = """WEBVTT

00:00:00.500 --> 00:00:02.500
<c>Bom dia!</c>

00:00:02.600 --> 00:00:02.800
curta demais
""".encode()


class SignVerseContracts(unittest.TestCase):
    def test_captions_keep_time_and_text(self):
        self.assertEqual(convert_signverse.parse_captions(CAPTIONS.decode()), [(0.5, 2.5, "Bom dia!"), (2.6, 2.8, "curta demais")])

    def test_frames_file_cannot_bring_other_classes(self):
        frames, fps = convert_signverse.read_frames(io.BytesIO(poses([frame()])))
        self.assertEqual((len(frames), fps, frames[0]["frame_width"]), (1, 24.0, 640))
        with self.assertRaises(pickle.UnpicklingError):
            convert_signverse.read_frames(io.BytesIO(poses([dict(path=pathlib.PurePosixPath("/tmp"))])))

    def test_bank_written_by_the_converter_is_read_by_the_api(self):
        with tempfile.TemporaryDirectory() as folder:
            out = pathlib.Path(folder)
            rows = build_phrase_bank.convert_video("vid", CAPTIONS, poses([frame() for _ in range(72)]), out, (1.5, 10.0))
            self.assertEqual([(row["id"], row["text"], row["timing"], row["fps"], row["count"], row["head"]) for row in rows],
                             [("vid-000", "Bom dia!", "manual", 12.0, 25, 0.75)])
            (out / "index.jsonl").write_text("".join(json.dumps(row) + "\n" for row in rows), encoding="utf-8")
            bank = phrases.PhraseBank(out)
            self.assertEqual([row["id"] for row in bank.search("bom dia")], ["vid-000"])
            motion = bank.motion("vid-000")
        left, right, _ = motion["frames"][0]
        # Meio do peito na origem, largura dos ombros como unidade: a mão está 0,375 abaixo dos ombros.
        self.assertEqual((left[:3], len(left), right), ([0, 375, 0], 63, None))
        self.assertEqual((len(motion["frames"]), motion["frames"][-1]), (30, [None, None, None]))


if __name__ == "__main__":
    unittest.main()
