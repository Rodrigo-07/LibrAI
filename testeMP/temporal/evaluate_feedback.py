"""Mede o feedback: alarmes falsos em sinais corretos e detecção de erros injetados.

Cada articulador do V-LIBRASIL faz o papel de aprendiz contra os outros dois. O clipe
correto não deveria gerar aviso; depois o mesmo clipe recebe um erro conhecido (mão
deslocada, movimento encolhido, mão trocada por punho, mão girada, uma mão a menos) e
o feedback deveria apontar o parâmetro alterado.

Com --runs (classificadores treinados sem o Articulador 1, 2 e 3), mede também:
- a verificação "isso foi o sinal pedido?" pelo classificador, pela distância às
  referências e pelos dois juntos, com os outros sinais da plataforma como impostores;
- o ganho contrafactual: quanto a confiança do classificador sobe quando um parâmetro
  do clipe alterado é trocado pelo da referência.
"""
import argparse
import json
from collections import Counter
from pathlib import Path

import numpy as np
import torch

from feedback import GROUPS, STEPS, References, analyse, calibrate, dominant, prepare
from transfer import SignClassifier, fixed_length, hand_features


def load_scorer(folder):
    config = json.loads((folder / "config.json").read_text())
    model = SignClassifier(len(config["labels"]), config["dim"])
    model.load_state_dict(torch.load(folder / "model.pt", map_location="cpu", weights_only=True))
    model.eval()
    ids = {label: i for i, label in enumerate(config["labels"])}

    def scorer(label, focus):
        columns = torch.tensor([ids[name] for name in focus])

        @torch.inference_mode()
        def score(clips):
            batch = torch.stack([fixed_length(torch.from_numpy(hand_features(clip))) for clip in clips])
            prob = model(batch).softmax(1)[:, columns]
            return (prob[:, focus.index(label)] / prob.sum(1)).numpy()
        return score
    return scorer


def hands_of(x):
    return x.reshape(len(x), 2, 64).copy()


def shift(x, slot, dx, dy):
    hands = hands_of(x)
    seen = hands[:, slot, 63] > 0
    hands[seen, slot, 0:63:3] += dx
    hands[seen, slot, 1:63:3] += dy
    return hands.reshape(len(x), 128)


def shrink(x, slot, factor):
    hands = hands_of(x)
    seen = hands[:, slot, 63] > 0
    points = hands[seen, slot, :63].reshape(-1, 21, 3)
    center = points[:, [0, 5, 9, 13, 17], :2].mean(axis=1)
    points[:, :, :2] += ((center - center.mean(axis=0)) * (factor - 1))[:, None]
    hands[seen, slot, :63] = points.reshape(-1, 63)
    return hands.reshape(len(x), 128)


def reshape_hand(x, slot, donor):
    """Troca a forma da mão pela de donor (21, 3), mantendo o pulso, o tamanho e a direção."""
    hands = hands_of(x)
    seen = hands[:, slot, 63] > 0
    points = hands[seen, slot, :63].reshape(-1, 21, 3)
    wrist = points[:, :1].copy()
    own = points[:, 9, :2] - points[:, 0, :2]
    shape = donor - donor[0]
    base = shape[9, :2]
    scale = np.linalg.norm(own, axis=1) / np.linalg.norm(base)
    angle = np.arctan2(own[:, 1], own[:, 0]) - np.arctan2(base[1], base[0])
    cos, sin = np.cos(angle)[:, None], np.sin(angle)[:, None]
    new = np.repeat(shape[None], len(points), axis=0) * scale[:, None, None]
    new[..., 0], new[..., 1] = cos * new[..., 0] - sin * new[..., 1], sin * new[..., 0] + cos * new[..., 1]
    hands[seen, slot, :63] = (wrist + new).reshape(-1, 63)
    return hands.reshape(len(x), 128)


def rotate(x, slot, degrees):
    hands = hands_of(x)
    seen = hands[:, slot, 63] > 0
    points = hands[seen, slot, :63].reshape(-1, 21, 3)
    shape = points - points[:, :1]
    cos, sin = np.cos(np.radians(degrees)), np.sin(np.radians(degrees))
    turned = shape.copy()
    turned[..., 0], turned[..., 1] = cos * shape[..., 0] - sin * shape[..., 1], sin * shape[..., 0] + cos * shape[..., 1]
    hands[seen, slot, :63] = (points[:, :1] + turned).reshape(-1, 63)
    return hands.reshape(len(x), 128)


def drop(x, slot):
    hands = hands_of(x)
    hands[:, slot] = 0
    return hands.reshape(len(x), 128)


def substitute(user, ref, pairs, group):
    """Clipe do usuário com um parâmetro trocado pelo da referência alinhada (formato do cache)."""
    out = user["x"].reshape(STEPS, 2, 64).copy()
    theirs = ref["x"].reshape(STEPS, 2, 64)
    match = np.zeros(STEPS, dtype=int)
    for i in range(STEPS):
        match[i] = int(np.round(pairs[pairs[:, 0] == i, 1].mean()))
    for slot in (0, 1):
        mine_seen, their_seen = user["seen"][:, slot], ref["seen"][match, slot]
        if group == "hands":
            out[:, slot] = np.where((their_seen & ~mine_seen)[:, None], theirs[match, slot], out[:, slot])
            if ref["seen"][:, slot].mean() < 0.1:
                out[:, slot] = 0
            continue
        both = mine_seen & their_seen
        if both.sum() < 4:
            continue
        points = out[:, slot, :63].reshape(STEPS, 21, 3)
        other = theirs[match, slot, :63].reshape(STEPS, 21, 3)
        mine_center, their_center = user["center"][:, slot], ref["center"][match, slot]
        if group == "location":
            points[both, :, :2] += (their_center[both].mean(axis=0) - mine_center[both].mean(axis=0))
        elif group == "movement":
            shift = (their_center - their_center[both].mean(axis=0)) - (mine_center - mine_center[both].mean(axis=0))
            points[both, :, :2] += shift[both, None]
        else:
            mine_dir, their_dir = user["direction"][:, slot], ref["direction"][match, slot]
            cos = (mine_dir * their_dir).sum(axis=1)
            sin = mine_dir[:, 0] * their_dir[:, 1] - mine_dir[:, 1] * their_dir[:, 0]   # gira do meu para o da referência
            if group == "handshape":
                # A forma da referência, girada para a direção em que a minha mão aponta.
                shape = (other - other[:, :1]) * (user["size"][:, slot] / ref["size"][match, slot])[:, None, None]
                sin = -sin
            else:
                shape = points - points[:, :1]
            turned = shape.copy()
            turned[..., 0] = cos[:, None] * shape[..., 0] - sin[:, None] * shape[..., 1]
            turned[..., 1] = sin[:, None] * shape[..., 0] + cos[:, None] * shape[..., 1]
            points[both] = (points[:, :1] + turned)[both]
        out[:, slot, :63] = points.reshape(STEPS, 63)
    return out.reshape(STEPS, 128)


def auc(positive, negative):
    """Probabilidade de um clipe do sinal certo pontuar acima de um impostor."""
    positive, negative = np.asarray(positive)[:, None], np.asarray(negative)[None]
    return float((positive > negative).mean() + 0.5 * (positive == negative).mean())


def accepted(positive, negative, false_rate):
    """Fração dos certos aceita quando o limiar deixa passar false_rate dos impostores."""
    return float((np.asarray(positive) > np.quantile(negative, 1 - false_rate)).mean())


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--references", type=Path, default=Path("artifacts/references.npz"))
    p.add_argument("--quantile", type=float, help="Recalibra as tolerâncias neste quantil antes de medir")
    p.add_argument("--runs", type=Path, nargs=3, help="Execuções treinadas sem o Articulador 1, 2 e 3, nesta ordem")
    args = p.parse_args()
    references = References.load(args.references)
    if args.quantile:
        references.tolerance = calibrate(references, args.quantile)
    with np.load(args.references, allow_pickle=False) as data:
        meta = json.loads(str(data["meta"]))["clips"]
        raw = {(entry["sign"], entry["name"]): (data[f"x{i}"], data[f"a{i}"]) for i, entry in enumerate(meta)}
    signs = json.loads(Path(__file__).with_name("app_signs.json").read_text(encoding="utf-8"))
    labels = {sign["id"]: sign["vlibrasil"] for sign in signs if "vlibrasil" in sign}
    focus = list(labels.values())
    scorers = [load_scorer(folder) for folder in args.runs] if args.runs else None

    # Formas de mão doadoras: o punho mais fechado e a mão mais aberta entre as referências.
    shapes = [(clip["extension"][t, s, 1:].mean(), clip["x"].reshape(-1, 2, 64)[t, s, :63].reshape(21, 3))
              for clips in references.signs.values() for clip in clips for s in (0, 1)
              for t in range(0, 32, 4) if clip["seen"][t, s]]
    fist, flat = min(shapes, key=lambda item: item[0])[1], max(shapes, key=lambda item: item[0])[1]

    clean, cases, gains = Counter(), {}, {}
    genuine, impostor = [], []          # (confiança do classificador, distância às referências, pior desvio)
    total = 0
    for sign, label in labels.items():
        for signer in (1, 2, 3):
            name = f"Articulador{signer}"
            x, anchors = raw[(sign, name)]
            rest = References({s: [c for c in clips if c["name"] != name] for s, clips in references.signs.items()},
                              references.tolerance)
            total += 1
            report = analyse(rest, sign, x, anchors)
            clean["qualquer"] += bool(report["issues"])
            clean.update(issue["code"] for issue in report["issues"])
            me = prepare(x, anchors)
            main_slot = dominant(me)
            if scorers:
                # Verificação: o mesmo clipe conferido contra o sinal certo e contra os outros 29.
                for other, other_label in labels.items():
                    checked = report if other == sign else analyse(rest, other, x, anchors)
                    confidence = float(scorers[signer - 1](other_label, focus)(me["x"][None])[0])
                    worst = max((issue["severity"] for issue in checked["issues"]), default=0)
                    (genuine if other == sign else impostor).append((confidence, checked["distance"], worst))
            # A mão fica mais fechada ou mais aberta que a do sinal, conforme o que for mais diferente.
            closed = me["extension"][me["seen"][:, main_slot], main_slot, 1:].mean() < 0.5
            injected = {
                "location (mão 0,7 abaixo)": ("location", shift(x, main_slot, 0, 0.7)),
                "location (mão 0,7 acima)": ("location", shift(x, main_slot, 0, -0.7)),
                "movement (trajeto × 0,25)": ("movement", shrink(x, main_slot, 0.25)),
                "handshape (punho ou mão aberta)": ("handshape", reshape_hand(x, main_slot, flat if closed else fist)),
                "orientation (mão girada 100°)": ("orientation", rotate(x, main_slot, 100)),
            }
            if me["seen"][:, 1 - main_slot].mean() >= 0.5:
                injected["hands (sem a outra mão)"] = ("hands", drop(x, 1 - main_slot))
            path = me["body"][me["seen"][:, main_slot], main_slot]
            if np.sqrt(((path - path.mean(0)) ** 2).sum(1).mean()) < 0.25:
                del injected["movement (trajeto × 0,25)"]  # sinal quase parado: não há movimento para encolher
            for title, (group, changed) in injected.items():
                report = analyse(rest, sign, changed, anchors)
                found = [issue["group"] for issue in report["issues"]] if report else []
                tally = cases.setdefault(title, Counter())
                tally["n"] += 1
                tally["detected"] += group in found
                tally["first"] += bool(found) and found[0] == group
                if scorers and report:
                    user = prepare(changed, anchors)
                    _, user, ref, pairs, _ = rest.closest(sign, user)
                    values = scorers[signer - 1](label, focus)(np.stack([user["x"]] + [substitute(user, ref, pairs, g) for g in GROUPS]))
                    gains.setdefault(title, []).append((values[0], *(values[1:] - values[0]), GROUPS[int(np.argmax(values[1:]))] == group))

    print(f"Clipes corretos: {total}. Com algum aviso: {clean['qualquer']} ({clean['qualquer'] / total:.0%})")
    for code, count in clean.most_common():
        if code != "qualquer":
            print(f"  {code}: {count}")
    print("\nErro injetado | casos | apontado | apontado em primeiro")
    for title, tally in cases.items():
        n = tally["n"]
        print(f"{title} | {n} | {tally['detected'] / n:.0%} | {tally['first'] / n:.0%}")
    print("\nTolerâncias:", references.tolerance)
    if not scorers:
        return

    print("\nErro injetado | confiança mediana do classificador | ganho mediano ao trocar " + ", ".join(GROUPS) + " | parâmetro certo tem o maior ganho")
    for title, rows in gains.items():
        rows = np.array(rows, dtype=float)
        print(f"{title} | {np.median(rows[:, 0]):.2f} | " + ", ".join(f"{np.median(rows[:, 1 + i]):+.2f}" for i in range(len(GROUPS)))
              + f" | {rows[:, -1].mean():.0%}")

    genuine, impostor = np.array(genuine), np.array(impostor)
    scale = np.median(impostor[:, 1])
    measures = {
        "classificador": (genuine[:, 0], impostor[:, 0]),
        "distância às referências": (-genuine[:, 1], -impostor[:, 1]),
        "classificador × proximidade": (genuine[:, 0] * np.exp(-genuine[:, 1] / scale), impostor[:, 0] * np.exp(-impostor[:, 1] / scale)),
    }
    print(f"\nVerificação com {len(genuine)} clipes certos e {len(impostor)} impostores")
    print("Medida | AUC | certos aceitos com 5% de impostores | com 1%")
    for name, (positive, negative) in measures.items():
        print(f"{name} | {auc(positive, negative):.3f} | {accepted(positive, negative, 0.05):.0%} | {accepted(positive, negative, 0.01):.0%}")
    for limit in (0.2, 0.3, 0.4):
        cut = np.quantile(-impostor[:, 1], 0.9)
        print(f"Regra: confiança ≥ {limit} e distância abaixo de 90% dos impostores: aceita {((genuine[:, 0] >= limit) & (-genuine[:, 1] > cut)).mean():.0%} "
              f"dos certos e {((impostor[:, 0] >= limit) & (-impostor[:, 1] > cut)).mean():.1%} dos impostores "
              f"(só a confiança: {(genuine[:, 0] >= limit).mean():.0%} e {(impostor[:, 0] >= limit).mean():.1%}); distância de corte {-cut:.3f}")


if __name__ == "__main__":
    main()
