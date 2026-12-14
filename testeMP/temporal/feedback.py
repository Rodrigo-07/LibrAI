"""Compara um clipe com as referências do sinal pedido e aponta o que ajustar.

A comparação segue os parâmetros da Libras: quantas mãos, onde o sinal é feito, como a
mão se move, a forma da mão e a orientação. O clipe é alinhado no tempo com a referência
mais parecida e cada diferença é medida contra a variação natural entre sinalizantes.
"""
import json
from pathlib import Path

import numpy as np

from data import FREQUENCY

STEPS = 32
CHAINS = np.array([[1, 2, 3, 4], [5, 6, 7, 8], [9, 10, 11, 12], [13, 14, 15, 16], [17, 18, 19, 20]])
FINGERS = ("thumb", "index", "middle", "ring", "pinky")
GROUPS = ("hands", "location", "movement", "handshape", "orientation")
STILL = 0.08        # raio do trajeto, em larguras de ombro, abaixo do qual a mão está parada
HEAD = 0.62         # altura do nariz acima dos ombros quando o rosto não foi rastreado
MARGIN = 1.15       # folga sobre a variação entre as referências

FINGER_NAMES = dict(thumb="o polegar", index="o indicador", middle="o dedo médio", ring="o anelar", pinky="o mindinho")
TIPS = {
    "hands.missing": "Este sinal usa as duas mãos. Tragam a outra mão para a frente do corpo.",
    "hands.extra": "Este sinal usa uma mão só. A outra pode descansar.",
    "hands.apart": "Aproximem as duas mãos uma da outra.",
    "hands.together": "Afastem um pouco as duas mãos.",
    "location.low": "Subam a mão: o sinal é feito {zone}.",
    "location.high": "Desçam a mão: o sinal é feito {zone}.",
    "location.out": "Tragam a mão para mais perto do centro do corpo, {zone}.",
    "location.in": "Levem a mão um pouco mais para o lado, {zone}.",
    "movement.small": "Façam o movimento maior, bem visível.",
    "movement.large": "Façam o movimento menor e mais contido.",
    "movement.direction": "Mudem a direção do movimento: no vídeo a mão vai {axis}.",
    "movement.repeat": "Repitam o movimento: no vídeo ele acontece mais de uma vez.",
    "movement.fast": "Façam o sinal mais devagar, sem pressa.",
    "handshape.open": "Abram mais a mão, com os dedos esticados.",
    "handshape.close": "Fechem mais a mão, com os dedos dobrados.",
    "handshape.extend": "Estiquem {finger}.",
    "handshape.curl": "Dobrem {finger}.",
    "handshape.pinch": "Encostem a ponta do polegar na ponta do indicador.",
    "orientation.fingers": "Girem a mão: no vídeo os dedos apontam {direction}.",
    "orientation.palm": "Virem a palma da mão para o outro lado.",
}


def face_anchors(result, aspect, body):
    """Nariz e centro da boca em relação aos ombros; zeros sem rosto ou sem ombros."""
    if body is None or not result.pose_landmarks:
        return np.zeros(4, dtype=np.float32)
    center, scale = body
    marks = result.pose_landmarks.landmark
    if marks[0].visibility < 0.5:
        return np.zeros(4, dtype=np.float32)
    nose = np.array([marks[0].x * aspect, marks[0].y])
    mouth = np.array([[marks[i].x * aspect, marks[i].y] for i in (9, 10)]).mean(axis=0)
    return (np.concatenate([nose - center, mouth - center]) / scale).astype(np.float32)


def mirror(x):
    """O mesmo clipe feito com a outra mão dominante: troca as mãos e inverte o eixo x."""
    hands = x.reshape(len(x), 2, 64)[:, ::-1].copy()
    hands[:, :, 0:63:3] *= -1
    return hands.reshape(len(x), 128)


def segment(x, fraction=0.65):
    """Recorta o trecho em que o sinal acontece e apaga a mão que só descansa.

    O repouso de cada mão é onde ela fica nos instantes mais baixos. O sinal é o trecho
    em que a mão que mais se afasta do repouso está a pelo menos 65% dessa distância; a
    outra mão só conta se, nesse trecho, também saiu do repouso. Percentis, e não
    máximos, porque o rastreador às vezes troca uma mão pela outra por um instante.
    """
    away, reach = [], []
    for offset in (0, 64):
        seen = x[:, offset + 63] > 0
        wrist = x[:, offset:offset + 2]
        if seen.sum() < 4:
            away.append(np.zeros(len(x)))
            reach.append(0.0)
            continue
        low = wrist[seen][np.argsort(wrist[seen][:, 1])[-max(2, seen.sum() // 5):]]
        away.append(np.where(seen, np.linalg.norm(wrist - np.median(low, axis=0), axis=1), 0))
        reach.append(float(np.quantile(away[-1][seen], 0.9)) * min(1.0, seen.mean() / 0.3))
    main = int(reach[1] >= reach[0])
    index = np.flatnonzero(away[main] >= fraction * reach[main])
    if reach[main] < 0.25 or len(index) < 3:
        return x                               # sinal parado: vale o clipe inteiro, com as mãos que aparecem
    x = x[index[0]:index[-1] + 1].copy()
    other = (1 - main) * 64
    seen = x[:, other + 63] > 0
    if seen.mean() < 0.5 or np.median(away[1 - main][index[0]:index[-1] + 1][seen]) < 0.3:
        x[:, other:other + 64] = 0
    return x[x[:, [63, 127]].any(axis=1)]


def prepare(x, anchors=None):
    """Clipe do cache → trecho do sinal reamostrado em STEPS instantes, com as medidas por instante."""
    x = x[x[:, [63, 127]].any(axis=1)]
    if len(x) < 4:
        return None
    head = HEAD
    if anchors is not None:
        nose = anchors[:, 1][anchors[:, 1] < -0.2]
        if len(nose) >= 3:
            head = float(np.clip(-np.median(nose), 0.4, 1.0))
    x = segment(x)
    if len(x) < 2:
        return None
    index = np.linspace(0, len(x) - 1, STEPS).round().astype(int)
    return measure(x[index], head, len(x) / FREQUENCY)


def measure(x, head, duration):
    hands = x.reshape(len(x), 2, 64)
    points = hands[:, :, :63].reshape(len(x), 2, 21, 3)
    seen = hands[:, :, 63] > 0
    center = points[..., :2].mean(axis=2)                           # centro da mão inteira
    size = np.linalg.norm(points[:, :, 9] - points[:, :, 0], axis=-1) + 1e-6
    joints = points[:, :, CHAINS]                                  # (instantes, mãos, dedos, 4, 3)
    bones = np.linalg.norm(np.diff(joints, axis=3), axis=-1).sum(axis=-1) + 1e-6
    reach = np.linalg.norm(joints[:, :, :, 3] - joints[:, :, :, 0], axis=-1) / bones
    extension = np.clip((reach - 0.45) / 0.5, 0, 1)                # 0 dobrado, 1 esticado
    # O polegar quase não encurta ao dobrar: conta se a ponta está longe da base do indicador.
    extension[:, :, 0] = np.clip((np.linalg.norm(points[:, :, 4] - points[:, :, 5], axis=-1) / size - 0.45) / 0.4, 0, 1)
    pinch = np.linalg.norm(points[:, :, 4] - points[:, :, 8], axis=-1) / size
    toward = points[:, :, 9, :2] - points[:, :, 0, :2]
    direction = toward / (np.linalg.norm(toward, axis=-1, keepdims=True) + 1e-6)
    a, b = points[:, :, 5] - points[:, :, 0], points[:, :, 17] - points[:, :, 0]
    normal = np.cross(a, b)
    # O sinal muda com a mão para que a medida valha igual no espelho.
    facing = normal[..., 2] / (np.linalg.norm(normal, axis=-1) + 1e-6) * np.array([-1, 1])
    body = center.copy()
    body[..., 1] = np.where(body[..., 1] < 0, body[..., 1] / head, body[..., 1])
    return dict(x=x, seen=seen, center=center, body=body, extension=extension, pinch=pinch,
                direction=direction, facing=facing, size=size, head=head, duration=duration)


def dominant(clip):
    """Mão principal: a que mais aparece e mais se move; a direita em caso de empate."""
    score = [clip["seen"][:, s].mean() + (extent(clip, s) if clip["seen"][:, s].sum() > 3 else 0) for s in (0, 1)]
    return 0 if score[0] > score[1] + 0.05 else 1


def extent(clip, slot):
    path = clip["body"][clip["seen"][:, slot], slot]
    return float(np.sqrt(((path - path.mean(axis=0)) ** 2).sum(axis=1).mean())) if len(path) else 0.0


def align(user, ref):
    """Alinhamento elástico no tempo: custo médio e os pares (instante do clipe, instante da referência)."""
    both = user["seen"][:, None] & ref["seen"][None]                       # (i, j, mão)
    either = user["seen"][:, None] | ref["seen"][None]
    place = np.linalg.norm(user["body"][:, None] - ref["body"][None], axis=-1)
    shape = np.abs(user["extension"][:, None] - ref["extension"][None]).mean(axis=-1)
    cost = (np.where(both, place + 0.5 * shape, 0) + np.where(either & ~both, 1.0, 0)).sum(axis=-1)
    n, m = cost.shape
    total = np.full((n + 1, m + 1), np.inf)
    total[0, 0] = 0
    for i in range(1, n + 1):
        for j in range(max(1, i - 10), min(m, i + 10) + 1):
            total[i, j] = cost[i - 1, j - 1] + min(total[i - 1, j], total[i, j - 1], total[i - 1, j - 1])
    i, j, pairs = n, m, []
    while i > 0 and j > 0:
        pairs.append((i - 1, j - 1))
        step = np.argmin([total[i - 1, j - 1], total[i - 1, j], total[i, j - 1]])
        i, j = (i - 1, j - 1) if step == 0 else (i - 1, j) if step == 1 else (i, j - 1)
    pairs = np.array(pairs[::-1])
    return float(total[n, m] / len(pairs)), pairs


def axis_of(path):
    """Direção principal do trajeto e o quanto ele é alongado (0,5 redondo; 1 em linha)."""
    centered = path - path.mean(axis=0)
    values, vectors = np.linalg.eigh(centered.T @ centered / len(path))
    return vectors[:, 1], float(values[1] / (values.sum() + 1e-9))


def reversals(path, axis):
    """Quantas vezes a mão inverte o sentido ao longo da direção principal."""
    along = np.convolve((path - path.mean(axis=0)) @ axis, np.ones(3) / 3, mode="valid")
    floor = 0.25 * (along.max() - along.min())
    count, anchor, sense = 0, along[0], 0
    for value in along[1:]:
        if sense >= 0 and value < anchor - floor:
            count, sense, anchor = count + (sense > 0), -1, value
        elif sense <= 0 and value > anchor + floor:
            count, sense, anchor = count + (sense < 0), 1, value
        elif (sense >= 0 and value > anchor) or (sense <= 0 and value < anchor):
            anchor = value
    return count


def zone(x, v):
    """Região do corpo onde fica o centro da mão: v em alturas de cabeça acima dos ombros, larguras de ombro abaixo."""
    height = ("acima da cabeça" if v < -1.7 else "na altura do rosto" if v < -0.6 else "na altura do queixo e do pescoço" if v < 0
              else "na altura do peito" if v < 0.65 else "na altura da barriga")
    return height + (", ao lado do corpo" if abs(x) > 0.75 else "")


def compare(user, ref, pairs):
    """Diferenças brutas entre o clipe e a referência alinhada, por parâmetro."""
    main = dominant(ref)
    other = 1 - main
    two = ref["seen"][:, other].mean() >= 0.4
    ui, rj = pairs[:, 0], pairs[:, 1]
    found = {}

    def add(code, group, raw, key, **detail):
        found[code] = dict(code=code, group=group, raw=float(raw), key=key, detail=detail)

    share_user, share_ref = user["seen"].mean(axis=0), ref["seen"].mean(axis=0)
    for slot in (main, other):
        if share_ref[slot] >= 0.5 and share_user[slot] < 0.2:
            add("hands.missing", "hands", 2.0, "fixed")
        elif share_ref[slot] < 0.1 and share_user[slot] >= 0.6:
            add("hands.extra", "hands", 1.0, "fixed")

    for slot in ((main, other) if two else (main,)):
        both = user["seen"][ui, slot] & ref["seen"][rj, slot]
        if both.sum() < 4:
            continue
        hand = "main" if slot == main else "other"
        mine, theirs = user["body"][ui, slot][both], ref["body"][rj, slot][both]
        dx, dv = (mine - theirs).mean(axis=0)
        target = theirs.mean(axis=0)
        if abs(dv) >= abs(dx):
            code = "location.low" if dv > 0 else "location.high"
        else:
            code = "location.out" if abs(mine[:, 0].mean()) > abs(target[0]) else "location.in"
        if code not in found or np.hypot(dx, dv) > found[code]["raw"]:
            add(code, "location", np.hypot(dx, dv), "location", hand=hand, zone=zone(*target), dx=float(dx), dv=float(dv))

        # Forma da mão: diferença média de cada dedo ao longo do sinal (positivo: mais esticado que a referência).
        delta = (user["extension"][ui, slot][both] - ref["extension"][rj, slot][both]).mean(axis=0)
        found.setdefault("_shape", []).append(dict(hand=hand, delta=delta,
                         pinch=(float(user["pinch"][ui, slot][both].mean()), float(ref["pinch"][rj, slot][both].mean()),
                                float((ref["pinch"][rj, slot][both] < 0.35).mean()))))

        visible = both & (np.linalg.norm(ref["x"].reshape(-1, 2, 64)[rj, slot, 27:29] - ref["x"].reshape(-1, 2, 64)[rj, slot, 0:2], axis=1)
                          > 0.6 * ref["size"][rj, slot])
        if visible.sum() >= 4:
            mine_dir, their_dir = user["direction"][ui, slot][visible].mean(axis=0), ref["direction"][rj, slot][visible].mean(axis=0)
            if np.linalg.norm(their_dir) > 0.5 and np.linalg.norm(mine_dir) > 0.3:
                angle = np.degrees(np.arccos(np.clip(mine_dir @ their_dir / (np.linalg.norm(mine_dir) * np.linalg.norm(their_dir)), -1, 1)))
                name = ("para cima" if their_dir[1] < -0.6 else "para baixo" if their_dir[1] > 0.6 else "para o lado")
                if "orientation.fingers" not in found or angle > found["orientation.fingers"]["raw"]:
                    add("orientation.fingers", "orientation", angle, "direction", hand=hand, direction=name)
        mine_face, their_face = user["facing"][ui, slot][both].mean(), ref["facing"][rj, slot][both].mean()
        if abs(their_face) > 0.35 and abs(mine_face) > 0.35 and mine_face * their_face < 0:
            add("orientation.palm", "orientation", abs(mine_face - their_face), "facing", hand=hand)

    shapes = found.pop("_shape", [])
    for shape in shapes:
        delta, hand = shape["delta"], shape["hand"]
        curled, straight = int((delta[1:] < 0).sum()), int((delta[1:] > 0).sum())
        whole = float(np.abs(delta[1:]).mean())
        if curled == 4 or straight == 4:
            code = "handshape.open" if curled == 4 else "handshape.close"
            if code not in found or whole > found[code]["raw"]:
                add(code, "handshape", whole, "handshape", hand=hand)
        worst = int(np.abs(delta).argmax())
        code = f"handshape.{'extend' if delta[worst] < 0 else 'curl'}"
        if code not in found or abs(delta[worst]) > found[code]["raw"]:
            add(code, "handshape", abs(delta[worst]), "finger", hand=hand, finger=FINGER_NAMES[FINGERS[worst]], which=FINGERS[worst])
        mine_pinch, their_pinch, closed = shape["pinch"]
        if closed >= 0.5 and "handshape.pinch" not in found:
            add("handshape.pinch", "handshape", max(mine_pinch - their_pinch, 0), "pinch", hand=hand)

    # Movimento da mão principal, cada clipe no próprio tempo.
    mine, theirs = user["body"][user["seen"][:, main], main], ref["body"][ref["seen"][:, main], main]
    if len(mine) >= 6 and len(theirs) >= 6:
        size_user, size_ref = max(extent(user, main), STILL), max(extent(ref, main), STILL)
        add("movement.small" if size_user < size_ref else "movement.large", "movement", abs(np.log(size_user / size_ref)), "extent")
        axis_user, long_user = axis_of(mine)
        axis_ref, long_ref = axis_of(theirs)
        if size_ref > 1.5 * STILL and size_user > 1.5 * STILL and long_ref > 0.75:
            angle = np.degrees(np.arccos(np.clip(abs(axis_user @ axis_ref), 0, 1))) if long_user > 0.6 else 60.0
            name = "para cima e para baixo" if abs(axis_ref[1]) > 0.8 else "de um lado para o outro" if abs(axis_ref[0]) > 0.8 else "na diagonal"
            add("movement.direction", "movement", angle, "axis", axis=name)
        if size_ref > 1.5 * STILL:
            turns_user, turns_ref = reversals(mine, axis_user), reversals(theirs, axis_ref)
            if turns_ref >= 2:
                add("movement.repeat", "movement", max(turns_ref - turns_user, 0), "turns")
        add("movement.fast", "movement", max(np.log(ref["duration"] / user["duration"]), 0), "speed")

    if two and (user["seen"].all(axis=1)).sum() >= 4:
        gap_user = np.linalg.norm(user["center"][:, 0] - user["center"][:, 1], axis=1)[user["seen"].all(axis=1)].mean()
        gap_ref = np.linalg.norm(ref["center"][:, 0] - ref["center"][:, 1], axis=1)[ref["seen"].all(axis=1)].mean()
        ratio = np.log(max(gap_user, 0.15) / max(gap_ref, 0.15))
        add("hands.apart" if ratio > 0 else "hands.together", "hands", abs(ratio), "gap")
    return found


def describe(ref):
    """Ficha do sinal medida na referência: mãos, lugar, movimento e dedos esticados."""
    main = dominant(ref)
    seen = ref["seen"][:, main]
    place = ref["body"][seen, main].mean(axis=0)
    size = extent(ref, main)
    card = dict(hands=2 if ref["seen"][:, 1 - main].mean() >= 0.4 else 1, zone=zone(*place), movement="parado")
    if size > 1.5 * STILL:
        axis, long = axis_of(ref["body"][seen, main])
        card["movement"] = ("circular ou em curva" if long < 0.75 else "para cima e para baixo" if abs(axis[1]) > 0.8
                            else "de um lado para o outro" if abs(axis[0]) > 0.8 else "na diagonal")
        card["repeated"] = reversals(ref["body"][seen, main], axis) >= 2
    straight = ref["extension"][seen, main].mean(axis=0) > 0.6
    card["fingers"] = [FINGERS[i] for i in range(5) if straight[i]]
    return card


class References:
    """Referências de cada sinal da plataforma e as tolerâncias medidas entre elas."""

    def __init__(self, signs, tolerance):
        self.signs, self.tolerance = signs, tolerance

    @classmethod
    def load(cls, path):
        with np.load(path, allow_pickle=False) as data:
            meta = json.loads(str(data["meta"]))
            signs = {}
            for i, entry in enumerate(meta["clips"]):
                clip = prepare(data[f"x{i}"], data[f"a{i}"])
                if clip is not None:
                    signs.setdefault(entry["sign"], []).append(dict(clip, name=entry["name"]))
        return cls(signs, meta.get("tolerance") or {})

    def closest(self, sign, user, skip=None):
        """Referência mais parecida, testando também o clipe espelhado (canhotos)."""
        best = None
        flipped = measure(mirror(user["x"]), user["head"], user["duration"])
        for ref in self.signs.get(sign, ()):
            if ref["name"] == skip:
                continue
            for candidate, mirrored in ((user, False), (flipped, True)):
                cost, pairs = align(candidate, ref)
                if best is None or cost < best[0]:
                    best = (cost, candidate, ref, pairs, mirrored)
        return best


def calibrate(references, quantile=0.9):
    """Tolerância de cada medida: variação entre sinalizantes que fazem o mesmo sinal."""
    samples = {}
    for sign, clips in references.signs.items():
        if len(clips) < 2:
            continue
        for clip in clips:
            _, user, ref, pairs, _ = references.closest(sign, clip, skip=clip["name"])
            for item in compare(user, ref, pairs).values():
                if item["key"] != "fixed":
                    samples.setdefault(item["key"], []).append(item["raw"])
    return {key: round(float(np.quantile(values, quantile)) * MARGIN, 4) for key, values in samples.items()}


FLOOR = dict(location=0.25, extent=0.5, axis=40, turns=1.5, speed=0.7, handshape=0.25, finger=0.3, pinch=0.25,
             direction=45, facing=0.9, gap=0.5)


def analyse(references, sign, x, anchors=None):
    """Análise de um clipe gravado para o sinal pedido: avisos em ordem, nota por parâmetro e replay."""
    user = prepare(x, anchors)
    if user is None or sign not in references.signs:
        return None
    cost, user, ref, pairs, mirrored = references.closest(sign, user)
    issues, worst = [], dict.fromkeys(GROUPS, 0.0)
    for item in compare(user, ref, pairs).values():
        limit = 1.0 if item["key"] == "fixed" else max(references.tolerance.get(item["key"], 0), FLOOR[item["key"]])
        severity = item["raw"] / limit
        worst[item["group"]] = max(worst[item["group"]], severity)
        if severity >= 1:
            text = TIPS[item["code"]].format(**item["detail"]) if item["detail"] else TIPS[item["code"]]
            issues.append(dict(code=item["code"], group=item["group"], severity=round(severity, 2), text=text,
                               detail={k: v for k, v in item["detail"].items() if isinstance(v, str)}))
    # Faltar uma mão vem primeiro; depois, o desvio mais forte de cada parâmetro.
    issues.sort(key=lambda issue: (issue["code"] != "hands.missing", -issue["severity"]))
    kept, groups = [], set()
    for issue in issues:
        if issue["group"] not in groups:
            kept.append(issue)
            groups.add(issue["group"])
    scores = {group: round(100 / (1 + 0.43 * worst[group] ** 2)) for group in GROUPS}
    return dict(sign=sign, reference=ref["name"], mirrored=mirrored, distance=round(cost, 4), issues=kept[:3], scores=scores,
                overall=round(float(np.mean(list(scores.values())))), card=describe(ref),
                replay=replay(user, ref, pairs, mirrored))


def replay(user, ref, pairs, mirrored):
    """Os dois esqueletos lado a lado no tempo alinhado, para a tela desenhar o replay."""
    def frames(clip, index, flip):
        hands = clip["x"].reshape(STEPS, 2, 64)[index]
        points = hands[:, :, :63].reshape(len(index), 2, 21, 3)[..., :2].copy()
        if flip:
            # Devolve o clipe ao lado em que a pessoa realmente fez o sinal.
            points = points[:, ::-1].copy()
            points[..., 0] *= -1
            seen = clip["seen"][index][:, ::-1]
        else:
            seen = clip["seen"][index]
        return [[np.round(points[t, s], 3).tolist() if seen[t, s] else None for s in (0, 1)] for t in range(len(index))]

    return dict(user=frames(user, pairs[:, 0], mirrored), reference=frames(ref, pairs[:, 1], mirrored),
                head=dict(user=round(user["head"], 3), reference=round(ref["head"], 3)))


def save_references(path, clips, tolerance=None):
    """clips: lista de dict(sign, name, x, anchors)."""
    arrays = {}
    for i, clip in enumerate(clips):
        arrays[f"x{i}"], arrays[f"a{i}"] = clip["x"].astype(np.float32), clip["anchors"].astype(np.float32)
    meta = dict(clips=[dict(sign=clip["sign"], name=clip["name"]) for clip in clips], tolerance=tolerance or {})
    np.savez_compressed(Path(path), meta=np.array(json.dumps(meta, ensure_ascii=False)), **arrays)
