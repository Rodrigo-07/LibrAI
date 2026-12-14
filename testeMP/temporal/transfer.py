"""Pré-treina ou ajusta um encoder de convoluções e atenção sobre a forma das mãos.

O mesmo comando serve às duas etapas: sem --init treina do zero; com --init reaproveita
o encoder de outra execução e cria um classificador novo para as classes deste cache.
"""
import argparse
import json
import math
import random
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
import torch
from torch import nn

from data import FEATURES, SCHEMA, atomic_write, read_features, save_json

HAND = 66  # pulso (2) + forma (21 × 3) + presença (1)
STEPS = 32


def active_range(x, threshold=0.25):
    """Início e fim do trecho em que algum pulso se afastou de onde começou e terminou."""
    moved = np.zeros(len(x), dtype=bool)
    for offset in (0, 64):
        seen = x[:, offset + 63] > 0
        if not seen.any():
            continue
        wrist = x[:, offset:offset + 2]
        first, last = wrist[seen][0], wrist[seen][-1]
        away = np.minimum(np.linalg.norm(wrist - first, axis=1), np.linalg.norm(wrist - last, axis=1))
        moved |= seen & (away > threshold)
    index = np.flatnonzero(moved)
    return (0, len(x)) if len(index) < 4 else (max(index[0] - 2, 0), index[-1] + 3)


def active_span(x, threshold=0.25):
    """Corta o repouso do começo e do fim do clipe."""
    start, stop = active_range(x, threshold)
    return x[start:stop]


def hand_features(x, trim_rest=False):
    """Cache (instantes, 128) → (instantes com mão, 132): por mão, pulso, forma e presença.

    A forma é relativa ao pulso e dividida pelo tamanho da mão, para não depender
    da distância à câmera nem de onde a mão está no quadro.
    """
    x = x[x[:, [63, 127]].any(axis=1)]
    if trim_rest:
        x = active_span(x)
    parts = []
    for offset in (0, 64):
        points = x[:, offset:offset + 63].reshape(-1, 21, 3)
        seen = x[:, offset + 63:offset + 64]
        shape = points - points[:, :1]
        size = np.linalg.norm(shape[:, 9, :2], axis=1)[:, None, None] + 1e-6
        shape = np.clip(shape / size, -3, 3).reshape(len(x), 63)
        parts += [points[:, 0, :2] * seen, shape * seen * 0.5, seen]
    return np.concatenate(parts, axis=1).astype(np.float32)


def fixed_length(features, steps=STEPS, jitter=False):
    """Reamostra o clipe para um número fixo de instantes; jitter corta até 12% de cada ponta."""
    last = len(features) - 1
    start, end = 0.0, float(last)
    if jitter:
        start, end = random.uniform(0, 0.12) * last, last - random.uniform(0, 0.12) * last
    return features[torch.linspace(start, end, steps).round().long()]


def augment(x):
    """Espelho, rotação, escala, deslocamento e ruído em um lote (lote, instantes, 132)."""
    batch = x.shape[0]
    x = x.clone().view(batch, -1, 2, HAND)
    mirrored = torch.rand(batch) < 0.5
    x[mirrored] = x[mirrored].flip(2)
    wrist, shape, seen = x[..., :2], x[..., 2:65].unflatten(-1, (21, 3)), x[..., 65:]
    sign = torch.where(mirrored, -1.0, 1.0).view(batch, 1, 1)
    wrist[..., 0] *= sign
    shape[..., 0] *= sign[..., None]
    angle = (torch.rand(batch, 1, 1) - 0.5) * 2 * math.radians(15)
    scale = 1 + (torch.rand(batch, 1, 1) - 0.5) * 0.4
    cos, sin = angle.cos(), angle.sin()
    wx, wy = wrist[..., 0].clone(), wrist[..., 1].clone()
    wrist[..., 0], wrist[..., 1] = scale * (cos * wx - sin * wy), scale * (sin * wx + cos * wy)
    sx, sy = shape[..., 0].clone(), shape[..., 1].clone()
    shape[..., 0], shape[..., 1] = cos[..., None] * sx - sin[..., None] * sy, sin[..., None] * sx + cos[..., None] * sy
    wrist += torch.randn(batch, 1, 1, 2) * 0.08 * seen
    x[..., :65] += torch.randn_like(x[..., :65]) * 0.01 * seen
    return x.view(batch, -1, 2 * HAND)


class Norm(nn.Module):
    """BatchNorm sobre (lote, instantes, canais)."""

    def __init__(self, dim):
        super().__init__()
        self.bn = nn.BatchNorm1d(dim, momentum=0.05)

    def forward(self, x):
        return self.bn(x.transpose(1, 2)).transpose(1, 2)


def drop_path(x, rate, training):
    if not training or rate == 0:
        return x
    keep = torch.rand(x.shape[0], 1, 1, device=x.device) >= rate
    return x * keep / (1 - rate)


class ConvBlock(nn.Module):
    """Expande, convolução separável no tempo, atenção por canal e projeção, com residual."""

    def __init__(self, dim, kernel, drop):
        super().__init__()
        self.expand = nn.Linear(dim, dim * 2)
        self.conv = nn.Conv1d(dim * 2, dim * 2, kernel, padding=kernel // 2, groups=dim * 2, bias=False)
        self.bn = nn.BatchNorm1d(dim * 2, momentum=0.05)
        self.gate = nn.Conv1d(1, 1, 5, padding=2, bias=False)
        self.project = nn.Linear(dim * 2, dim)
        self.drop = drop

    def forward(self, x):
        h = self.bn(self.conv(nn.functional.silu(self.expand(x)).transpose(1, 2)))
        h = h * torch.sigmoid(self.gate(h.mean(2)[:, None]))[:, 0, :, None]
        return x + drop_path(self.project(h.transpose(1, 2)), self.drop, self.training)


class AttentionBlock(nn.Module):
    def __init__(self, dim, drop):
        super().__init__()
        self.norm1, self.norm2 = Norm(dim), Norm(dim)
        self.attention = nn.MultiheadAttention(dim, 4, dropout=0.2, batch_first=True)
        self.mlp = nn.Sequential(nn.Linear(dim, dim * 2, bias=False), nn.SiLU(), nn.Linear(dim * 2, dim, bias=False))
        self.drop = drop

    def forward(self, x):
        h = self.norm1(x)
        x = x + drop_path(self.attention(h, h, h, need_weights=False)[0], self.drop, self.training)
        return x + drop_path(self.mlp(self.norm2(x)), self.drop, self.training)


class HandEncoder(nn.Module):
    """Duas repetições de três blocos de convolução e um de atenção; devolve um vetor por clipe."""

    def __init__(self, dim=192, kernel=7, drop=0.2):
        super().__init__()
        self.stem = nn.Sequential(nn.Linear(2 * HAND, dim, bias=False), Norm(dim))
        self.blocks = nn.Sequential(*[
            AttentionBlock(dim, drop) if position == 3 else ConvBlock(dim, kernel, drop)
            for _ in range(2) for position in range(4)])
        self.top = nn.Linear(dim, dim * 2)

    def forward(self, x):
        return self.top(self.blocks(self.stem(x))).mean(1)


class SignClassifier(nn.Module):
    def __init__(self, classes, dim=192, dropout=0.4):
        super().__init__()
        self.encoder = HandEncoder(dim)
        self.dropout = nn.Dropout(dropout)
        self.head = nn.Linear(dim * 2, classes)

    def forward(self, x):
        return self.head(self.dropout(self.encoder(x)))


def load_clips(cache, trim_rest):
    manifest = json.loads((cache / "manifest.json").read_text())
    if (manifest["schema"], manifest["features"]) != (SCHEMA, FEATURES):
        raise SystemExit("Cache incompatível com este encoder")

    def one(row):
        x, _ = read_features(cache / row["file"])
        return dict(label=row["label"], signer=row["signer"], x=torch.from_numpy(hand_features(x, trim_rest)))

    with ThreadPoolExecutor(8) as pool:
        return list(pool.map(one, manifest["records"]))


def batches(clips, ids, size, train):
    order = np.random.permutation(len(clips)) if train else np.arange(len(clips))
    for start in range(0, len(order), size):
        chosen = [clips[i] for i in order[start:start + size]]
        x = torch.stack([fixed_length(clip["x"], jitter=train) for clip in chosen])
        yield (augment(x) if train else x), torch.tensor([ids[clip["label"]] for clip in chosen])


@torch.inference_mode()
def outputs(model, clips, ids, device):
    model.eval()
    logits, vectors, targets = [], [], []
    for x, y in batches(clips, ids, 512, train=False):
        vector = model.encoder(x.to(device))
        logits.append(model.head(vector).cpu())
        vectors.append(nn.functional.normalize(vector, dim=1).cpu())
        targets.append(y)
    return torch.cat(logits), torch.cat(vectors), torch.cat(targets)


def evaluate(model, clips, gallery, labels, focus, device):
    """Classificador e vizinho mais próximo (galeria = treino) nos mesmos clipes."""
    ids = {label: i for i, label in enumerate(labels)}
    logits, vectors, y = outputs(model, clips, ids, device)
    top = logits.topk(min(5, len(labels))).indices
    pred = top[:, 0]
    f1 = [2 * ((y == c) & (pred == c)).sum().item() / ((y == c).sum().item() + (pred == c).sum().item())
          for c in y.unique().tolist()]
    _, gallery_vectors, gallery_y = outputs(model, gallery, ids, device)
    nearest = gallery_y[(vectors @ gallery_vectors.T).argmax(1)]
    metrics = dict(clips=len(y), top1=(pred == y).float().mean().item(),
                   top5=(top == y[:, None]).any(1).float().mean().item(), macro_f1=float(np.mean(f1)),
                   nearest_top1=(nearest == y).float().mean().item())
    columns = torch.tensor([ids[label] for label in focus if label in ids], dtype=torch.long)
    chosen = torch.isin(y, columns)
    if chosen.any():
        rank = (logits[chosen][:, columns] > logits[chosen].gather(1, y[chosen, None])).sum(1)
        metrics.update(focus_clips=int(chosen.sum()), focus_top1=(rank == 0).float().mean().item(),
                       focus_top3=(rank < 3).float().mean().item(),
                       focus_nearest_top1=(nearest[chosen] == y[chosen]).float().mean().item())
    return metrics


def main(argv=None):
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("cache", type=Path)
    p.add_argument("output", type=Path, help="Nova pasta para esta execução")
    p.add_argument("--test-signer", required=True)
    p.add_argument("--val-signer", help="Sem validação, vale o encoder da última época")
    p.add_argument("--init", type=Path, help="encoder.pt de outra execução")
    p.add_argument("--trim-rest", action="store_true", help="Corta o repouso do início e do fim (V-Librasil)")
    p.add_argument("--focus", type=Path, help="Arquivo com um rótulo por linha para métricas à parte")
    p.add_argument("--epochs", type=int, default=120, help="0 só avalia o encoder de --init por vizinho mais próximo")
    p.add_argument("--batch-size", type=int, default=64)
    p.add_argument("--lr", type=float, default=1e-3)
    p.add_argument("--dim", type=int, default=192)
    p.add_argument("--seed", type=int, default=42)
    p.add_argument("--device", choices=["cpu", "cuda", "mps"], default="cpu")
    args = p.parse_args(argv)
    if args.epochs < 0 or min(args.batch_size, args.dim) <= 0 or args.lr <= 0:
        p.error("epochs, batch-size, dim e lr devem ser positivos")
    if args.val_signer == args.test_signer:
        p.error("Validação e teste exigem sinalizantes diferentes")
    random.seed(args.seed)
    np.random.seed(args.seed)
    torch.manual_seed(args.seed)

    clips = load_clips(args.cache, args.trim_rest)
    held = {args.test_signer, args.val_signer}
    train = [clip for clip in clips if clip["signer"] not in held]
    labels = sorted({clip["label"] for clip in train})
    ids = {label: i for i, label in enumerate(labels)}
    groups = {name: [clip for clip in clips if clip["signer"] == signer and clip["label"] in ids]
              for name, signer in (("val", args.val_signer), ("test", args.test_signer)) if signer}
    if not train or not all(groups.values()):
        p.error("Uma partição ficou vazia. Confira os IDs dos sinalizantes.")
    focus = args.focus.read_text(encoding="utf-8").split("\n") if args.focus else []

    model = SignClassifier(len(labels), args.dim)
    if args.init:
        model.encoder.load_state_dict(torch.load(args.init, map_location="cpu", weights_only=True))
    model.to(args.device)
    args.output.mkdir(parents=True, exist_ok=False)
    save_json(args.output / "config.json", {
        **{key: str(value) if isinstance(value, Path) else value for key, value in vars(args).items()},
        "steps": STEPS, "torch_version": str(torch.__version__), "train_clips": len(train), "labels": labels})

    steps = args.epochs * math.ceil(len(train) / args.batch_size)
    optimizer = torch.optim.AdamW(model.parameters(), lr=args.lr, weight_decay=0.05)
    schedule = torch.optim.lr_scheduler.OneCycleLR(optimizer, args.lr, total_steps=steps, pct_start=0.1) if steps else None
    encoder_file = args.output / "encoder.pt"
    save = lambda: atomic_write(encoder_file, lambda f: torch.save(model.encoder.state_dict(), f))
    save()
    best = -1.0
    for epoch in range(1, args.epochs + 1):
        model.train()
        total = 0.0
        for x, y in batches(train, ids, args.batch_size, train=True):
            loss = nn.functional.cross_entropy(model(x.to(args.device)), y.to(args.device), label_smoothing=0.1)
            optimizer.zero_grad(set_to_none=True)
            loss.backward()
            nn.utils.clip_grad_norm_(model.parameters(), 1.0)
            optimizer.step()
            schedule.step()
            total += loss.item() * len(y)
        log = dict(epoch=epoch, train_loss=total / len(train))
        if "val" in groups:
            log["val_top1"] = evaluate(model, groups["val"], train[:1], labels, [], args.device)["top1"]
        if log.get("val_top1", best + 1) > best:
            best = log.get("val_top1", best)
            log["saved"] = True
            save()
            atomic_write(args.output / "model.pt", lambda f: torch.save(model.state_dict(), f))
        with (args.output / "history.jsonl").open("a") as stream:
            print(json.dumps(log), file=stream)
        print(log, flush=True)
    if args.epochs:
        model.load_state_dict(torch.load(args.output / "model.pt", map_location=args.device, weights_only=True))
    metrics = evaluate(model, groups["test"], train, labels, focus, args.device)
    save_json(args.output / "test.json", metrics)
    print(f"Teste ({args.test_signer}): " + ", ".join(
        f"{key}={value:.3f}" if isinstance(value, float) else f"{key}={value}" for key, value in metrics.items()))


if __name__ == "__main__":
    main()
