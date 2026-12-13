"""Treina um encoder temporal a partir de um cache de landmarks já extraído."""
import argparse
import json
import random
from pathlib import Path

import numpy as np
import torch
from torch.nn.utils.rnn import pad_sequence
from torch.utils.data import DataLoader, Dataset

from data import FEATURES, FREQUENCY, SCHEMA, atomic_write, read_features, save_json, split_by_signer
from model import ClipEncoder


class Clips(Dataset):
    def __init__(self, cache, records, labels, max_steps):
        self.cache = cache
        self.records = records
        self.ids = {label: i for i, label in enumerate(labels)}
        self.max_steps = max_steps

    def __len__(self):
        return len(self.records)

    def __getitem__(self, index):
        row = self.records[index]
        x, times = read_features(self.cache / row["file"])
        if len(x) > self.max_steps:
            indices = np.linspace(0, len(x) - 1, self.max_steps, dtype=int)
            if not x[indices][:, [63, 127]].any():
                observed = np.flatnonzero(x[:, [63, 127]].any(axis=1))
                middle = observed[len(observed) // 2]
                indices[np.argmin(abs(indices - middle))] = middle
            x, times = x[indices], times[indices]
        return torch.from_numpy(x), torch.from_numpy(times), self.ids[row["label"]]


def collate(batch):
    seqs, times, targets = zip(*batch)
    lengths = torch.tensor([len(x) for x in seqs])
    x = pad_sequence(seqs, batch_first=True)
    valid = torch.arange(x.shape[1]) < lengths[:, None]
    return x, pad_sequence(times, batch_first=True), valid, torch.tensor(targets)


@torch.inference_mode()
def evaluate(model, loader, labels, device):
    model.eval()
    targets, guesses = [], []
    for x, times, valid, y in loader:
        logits = model(x.to(device), times.to(device), valid.to(device))
        guesses.extend(logits.topk(min(5, len(labels))).indices.cpu().tolist())
        targets.extend(y.tolist())
    y = np.asarray(targets)
    top = np.asarray(guesses)
    pred = top[:, 0]
    per_class = {}
    for i in np.unique(y):
        actual, predicted = y == i, pred == i
        per_class[labels[i]] = float(2 * (actual & predicted).sum() / (actual.sum() + predicted.sum()))
    return dict(top1=float((y == pred).mean()), top5=float((y[:, None] == top).any(axis=1).mean()),
                macro_f1=float(np.mean(list(per_class.values()))), f1_per_observed_class=per_class)


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("cache", type=Path)
    p.add_argument("output", type=Path, help="Nova pasta para esta execução")
    p.add_argument("--arch", choices=["transformer", "tcn"], default="transformer")
    p.add_argument("--val-signer", required=True)
    p.add_argument("--test-signer", required=True)
    p.add_argument("--epochs", type=int, default=50)
    p.add_argument("--patience", type=int, default=10)
    p.add_argument("--batch-size", type=int, default=16)
    p.add_argument("--max-steps", type=int, default=64)
    p.add_argument("--seed", type=int, default=42)
    p.add_argument("--device", choices=["cpu", "cuda", "mps"], default="cpu")
    args = p.parse_args()
    if min(args.epochs, args.patience, args.batch_size, args.max_steps) <= 0:
        p.error("epochs, patience, batch-size e max-steps devem ser positivos")
    random.seed(args.seed)
    np.random.seed(args.seed)
    torch.manual_seed(args.seed)
    manifest = json.loads((args.cache / "manifest.json").read_text())
    if (manifest["schema"], manifest["features"], manifest["frequency"]) != (SCHEMA, FEATURES, FREQUENCY):
        p.error("Cache incompatível com este encoder")
    groups, labels, omitted = split_by_signer(manifest["records"], args.val_signer, args.test_signer)
    if len(labels) < 2:
        p.error("O treino exige pelo menos duas classes")
    loaders = {name: DataLoader(Clips(args.cache, rows, labels, args.max_steps),
                                batch_size=args.batch_size, shuffle=name == "train", collate_fn=collate)
               for name, rows in groups.items()}
    model = ClipEncoder(args.arch, len(labels)).to(args.device)
    optimizer = torch.optim.AdamW(model.parameters(), lr=0.0003)
    args.output.mkdir(parents=True, exist_ok=False)
    settings = {**vars(args), "cache": str(args.cache), "output": str(args.output),
                "torch_version": str(torch.__version__), "schema": SCHEMA, "labels": labels,
                "width": 96, "depth": 2, "frequency": FREQUENCY}
    save_json(args.output / "split.json", dict(groups=groups, omitted_unseen_classes=omitted))
    save_json(args.output / "config.json", settings)
    checkpoint = args.output / "best.pt"
    best_score, best_epoch = -1, 0
    for epoch in range(1, args.epochs + 1):
        model.train()
        total_loss = 0
        for x, times, valid, y in loaders["train"]:
            optimizer.zero_grad(set_to_none=True)
            logits = model(x.to(args.device), times.to(args.device), valid.to(args.device))
            loss = torch.nn.functional.cross_entropy(logits, y.to(args.device))
            loss.backward()
            torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
            optimizer.step()
            total_loss += loss.item() * len(y)
        val = evaluate(model, loaders["val"], labels, args.device)
        log = dict(epoch=epoch, train_loss=total_loss / len(groups["train"]),
                   val_f1=val["macro_f1"], val_top1=val["top1"])
        with (args.output / "history.jsonl").open("a") as f:
            print(json.dumps(log), file=f)
        print(log, flush=True)
        if val["macro_f1"] > best_score:
            best_score, best_epoch = val["macro_f1"], epoch
            atomic_write(checkpoint, lambda f: torch.save(model.state_dict(), f))
        if epoch - best_epoch >= args.patience:
            break
    model.load_state_dict(torch.load(checkpoint, map_location=args.device, weights_only=True))
    metrics = evaluate(model, loaders["test"], labels, args.device)
    save_json(args.output / "test.json", dict(best_epoch=best_epoch, **metrics))
    print(f"Teste ({args.test_signer}): top1={metrics['top1']:.3f}, F1 macro={metrics['macro_f1']:.3f}")


if __name__ == "__main__":
    main()
