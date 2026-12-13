"""Contratos do pipeline em dados sintéticos. Nenhum teste ajusta pesos."""
import json
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace

import cv2
import numpy as np
import pyarrow as pa
import pyarrow.parquet as pq
import torch

from convert_gislr import main as convert_gislr, read_landmarks, sequence
from data import FEATURES, read_features, split_by_signer
from extract import landmarks
from model import ClipEncoder
from serve import Session
from train import collate
from transfer import SignClassifier, augment, fixed_length, hand_features


class TemporalContracts(unittest.TestCase):
    def test_split_isolates_people_and_keeps_phrase_label(self):
        rows = [dict(label="Abrir a porta", signer=s, video=s) for s in ("A", "B", "C")]
        rows.append(dict(label="Outra", signer="B", video="extra"))
        groups, labels, omitted = split_by_signer(rows, "B", "C")
        self.assertEqual(labels, ["Abrir a porta"])
        self.assertEqual([group[0]["signer"] for group in groups.values()], ["A", "B", "C"])
        self.assertEqual(omitted["val"], ["extra"])
        with self.assertRaises(ValueError):
            split_by_signer(rows, "B", "B")

    def test_body_relative_position_and_missing_hand(self):
        point = lambda x, y: SimpleNamespace(x=x, y=y, z=0.0, visibility=1.0)
        pose = [point(0, 0) for _ in range(33)]
        pose[11:13] = [point(0.25, 0.5), point(0.75, 0.5)]
        result = SimpleNamespace(pose_landmarks=SimpleNamespace(landmark=pose),
                                 left_hand_landmarks=SimpleNamespace(landmark=[point(0.75, 0.5)] * 21),
                                 right_hand_landmarks=None)
        vec = landmarks(result, 2.0)
        np.testing.assert_allclose(vec[:3], [0.5, 0, 0])
        self.assertEqual(vec[63], 1)
        self.assertFalse(vec[64:].any())

    def test_cache_rejects_no_observation(self):
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp) / "clip.npz"
            np.savez(path, x=np.zeros((2, FEATURES)), times=[0.0, 0.1])
            with self.assertRaises(ValueError):
                read_features(path)

    @torch.inference_mode()
    def test_padding_does_not_change_either_prediction(self):
        torch.manual_seed(5)
        short = (torch.randn(3, FEATURES), torch.arange(3) / 12, 0)
        long = (torch.randn(9, FEATURES), torch.arange(9) / 12, 1)
        for name in ("transformer", "tcn"):
            with self.subTest(architecture=name):
                net = ClipEncoder(name, 5).eval()
                alone = net(*collate([short])[:3])
                batch = net(*collate([short, long])[:3])
                torch.testing.assert_close(alone[0], batch[0], rtol=1e-4, atol=1e-5)

    def test_hand_features_ignore_position_and_size_of_the_hand(self):
        rng = np.random.default_rng(1)
        hand = rng.normal(size=(21, 3)).astype(np.float32)
        x = np.zeros((3, FEATURES), dtype=np.float32)
        x[0, :63], x[0, 63] = hand.ravel(), 1
        x[2, :63], x[2, 63] = (hand * 2 + 5).ravel(), 1
        features = hand_features(x)
        self.assertEqual(features.shape, (2, 132))
        np.testing.assert_allclose(features[0, 2:65], features[1, 2:65], rtol=1e-4, atol=1e-5)
        self.assertFalse(features[:, 66:].any())

    def test_augmentation_keeps_an_absent_hand_empty(self):
        torch.manual_seed(2)
        x = torch.zeros(8, 5, 132)
        x[:, :, :65], x[:, :, 65] = torch.randn(8, 5, 65), 1
        out = augment(x).view(8, 5, 2, 66)
        self.assertEqual(out.shape, (8, 5, 2, 66))
        present = out[..., 65] == 1
        self.assertTrue((present.sum(-1) == 1).all())
        self.assertFalse(out[~present].any())
        self.assertTrue(present[:, 0, 1].any() and present[:, 0, 0].any())

    @torch.inference_mode()
    def test_pretrained_encoder_moves_to_a_new_vocabulary(self):
        torch.manual_seed(4)
        source, target = SignClassifier(250, dim=32).eval(), SignClassifier(7, dim=32).eval()
        target.encoder.load_state_dict(source.encoder.state_dict())
        x = torch.stack([fixed_length(torch.randn(n, 132)) for n in (1, 9, 80)])
        self.assertEqual(target(x).shape, (3, 7))
        torch.testing.assert_close(source.encoder(x), target.encoder(x))

    def test_gislr_uses_the_video_extractor_normalization(self):
        rng = np.random.default_rng(3)
        pose = rng.uniform(0.2, 0.8, (33, 3)).astype(np.float32)
        left, right = rng.uniform(0.1, 0.9, (2, 21, 3)).astype(np.float32)
        group = lambda points: SimpleNamespace(landmark=[
            SimpleNamespace(x=float(x), y=float(y), z=float(z), visibility=1.0) for x, y, z in points])
        expected = landmarks(SimpleNamespace(pose_landmarks=group(pose), left_hand_landmarks=group(left),
                                             right_hand_landmarks=group(right)), 0.75)
        parts = dict(pose=pose[None], left_hand=left[None], right_hand=right[None])
        x, times = sequence(np.array([7]), parts, aspect=0.75, fps=30)
        np.testing.assert_allclose(x[0], expected, rtol=1e-4, atol=1e-5)
        self.assertEqual(times.tolist(), [0.0])

    def test_gislr_keeps_twelve_instants_per_second_and_marks_gaps(self):
        frames = np.arange(60)
        pose = np.zeros((60, 33, 3), dtype=np.float32)
        pose[:, 11, :2], pose[:, 12, :2] = (0.25, 0.5), (0.75, 0.5)
        pose[0] = np.nan
        parts = dict(pose=pose, left_hand=np.full((60, 21, 3), 0.5, dtype=np.float32),
                     right_hand=np.full((60, 21, 3), np.nan, dtype=np.float32))
        x, times = sequence(frames, parts, aspect=1, fps=30)
        self.assertEqual(x.shape, (24, FEATURES))
        self.assertTrue((np.diff(times) > 0).all())
        self.assertFalse(x[0].any())
        self.assertTrue((x[1:, 63] == 1).all())
        self.assertFalse(x[:, 64:].any())

    def test_gislr_folder_becomes_a_training_cache(self):
        def clip(path, hand):
            rows = [(frame, kind, point, 0.3 + 0.01 * point + 0.2 * (kind == "pose" and point == 12), 0.5, 0.0)
                    for frame in range(5)
                    for kind, count in (("face", 4), ("left_hand", 21), ("pose", 33), ("right_hand", 21))
                    for point in range(count)]
            frame, kind, point, x, y, z = map(list, zip(*rows))
            x = [value if name != hand else None for value, name in zip(x, kind)]
            path.parent.mkdir(parents=True, exist_ok=True)
            pq.write_table(pa.table(dict(frame=pa.array(frame, pa.int16()), type=kind,
                                         landmark_index=pa.array(point, pa.int16()), x=x, y=y, z=z)), path)

        with tempfile.TemporaryDirectory() as temp:
            root, cache = Path(temp) / "asl-signs", Path(temp) / "cache"
            clip(root / "train_landmark_files/1/10.parquet", "right_hand")
            clip(root / "train_landmark_files/2/20.parquet", "left_hand")
            (root / "train.csv").write_text(
                "path,participant_id,sequence_id,sign\n"
                "train_landmark_files/1/10.parquet,1,10,mom\n"
                "train_landmark_files/2/20.parquet,2,20,dad\n"
                "train_landmark_files/3/30.parquet,3,30,milk\n")
            frames, parts = read_landmarks(root / "train_landmark_files/1/10.parquet")
            self.assertEqual(frames.tolist(), [0, 1, 2, 3, 4])
            self.assertEqual({name: grid.shape for name, grid in parts.items()},
                             dict(left_hand=(5, 21, 3), right_hand=(5, 21, 3), pose=(5, 33, 3)))
            self.assertTrue(np.isnan(parts["right_hand"][..., 0]).all())
            convert_gislr(["--workers", "1", str(root), str(cache)])
            manifest = json.loads((cache / "manifest.json").read_text())
            self.assertEqual([(r["label"], r["signer"]) for r in manifest["records"]], [("mom", "1"), ("dad", "2")])
            self.assertEqual(manifest["skipped"], [{"video": "train_landmark_files/3/30.parquet", "reason": "ausente"}])
            x, _ = read_features(cache / manifest["records"][1]["file"])
            self.assertEqual((x[:, 63].any(), x[:, 127].all()), (False, True))


    def test_webcam_session_ranks_only_the_recorded_frames(self):
        torch.manual_seed(2)
        labels = ["Água", "Bola", "Casa", "Dormir"]
        entry = dict(name="teste", labels=labels, ids={label: i for i, label in enumerate(labels)}, trim_rest=False,
                     model=SignClassifier(len(labels), dim=16).eval(), device="cpu")
        point = lambda x, y: SimpleNamespace(x=x, y=y, z=0.0, visibility=1.0)
        pose = [point(0, 0) for _ in range(33)]
        pose[11:13] = [point(0.4, 0.5), point(0.6, 0.5)]
        hand = SimpleNamespace(landmark=[point(0.5 + i / 100, 0.6 + i / 200) for i in range(21)])
        signing = SimpleNamespace(pose_landmarks=SimpleNamespace(landmark=pose), left_hand_landmarks=None,
                                  right_hand_landmarks=hand)
        nobody = SimpleNamespace(pose_landmarks=None, left_hand_landmarks=None, right_hand_landmarks=None)
        results = iter([signing] * 7 + [nobody])
        session = Session([entry], SimpleNamespace(process=lambda image: next(results)))
        jpeg = cv2.imencode(".jpg", np.zeros((48, 64, 3), np.uint8))[1].tobytes()

        self.assertEqual(session.frame(jpeg), dict(type="frame", body=True, hands=[False, True], recorded=0))
        session.command({"action": "start"})
        replies = [session.frame(jpeg) for _ in range(7)]
        self.assertEqual(replies[-1], dict(type="frame", body=False, hands=[False, False], recorded=7))
        result = session.command({"action": "end", "target": "Bola", "focus": ["Água", "Bola", "Fora do modelo"]})
        self.assertEqual((result["instants"], result["with_hands"], result["timeline"]), (7, 6, [2] * 6 + [0]))
        ranked = result["models"][0]
        order = [row["label"] for row in ranked["app"]]
        self.assertEqual(set(order), {"Água", "Bola"})
        self.assertAlmostEqual(sum(row["score"] for row in ranked["app"]), 1, places=3)
        self.assertEqual(ranked["target"]["app_rank"], order.index("Bola") + 1)
        self.assertEqual(ranked["target"]["rank"], [row["label"] for row in ranked["all"]].index("Bola") + 1)

        session.command({"action": "start"})
        self.assertIn("error", session.command({"action": "end"})["models"][0])
        self.assertEqual(session.command({"action": "end"})["type"], "error")


if __name__ == "__main__":
    unittest.main()
