// Mesmas unidades, recorte, alinhamento e critérios de testeMP/temporal/feedback.py.
import { sample, visible, type Frame, type Manifest, type Reference } from "./features";
import type { Feedback, Issue, IssueGroup, ModelResult, Replay, Verdict } from "../../hooks/useSignClip";

type Point = [number, number];
type Pair = [number, number];
const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
const mean = (values: number[]) => sum(values) / values.length;
const center = (path: Point[]): Point => [mean(path.map((p) => p[0])), mean(path.map((p) => p[1]))];
const length = (p: Point) => Math.hypot(...p);
const distance = (p: Point, q: Point) => Math.hypot(p[0] - q[0], p[1] - q[1]);
const clamp = (n: number) => Math.max(0, Math.min(n, 1));
const round = (n: number, scale: number) => Math.round(n * scale) / scale;
function quantile(values: number[], fraction = 0.5) {
  values.sort((a, b) => a - b);
  const at = (values.length - 1) * fraction,
    lo = Math.floor(at);
  return values[lo] + (at - lo) * (values[Math.ceil(at)] - values[lo]);
}

function segment(rows: Frame[]) {
  const wrists = [0, 64].map((offset) => {
    const seen = rows.filter((r) => r[offset + 63]);
    if (seen.length < 4) return { reach: 0, away: rows.map(() => 0) };
    const low = seen
      .sort((a, b) => b[offset + 1] - a[offset + 1])
      .slice(0, Math.max(2, Math.floor(seen.length / 5)));
    const x = quantile(low.map((r) => r[offset])),
      y = quantile(low.map((r) => r[offset + 1]));
    const away = rows.map((r) => (r[offset + 63] ? Math.hypot(r[offset] - x, r[offset + 1] - y) : 0));
    const reach =
      quantile(
        away.filter((_, i) => rows[i][offset + 63]),
        0.9,
      ) * Math.min(1, seen.length / rows.length / 0.3);
    return { away, reach };
  });
  const main = wrists[1].reach >= wrists[0].reach ? 1 : 0;
  const { reach, away } = wrists[main];
  const active = away.flatMap((v, i) => (v >= 0.65 * reach ? [i] : []));
  if (reach < 0.25 || active.length < 3) return rows;
  const start = active[0],
    cut = rows.slice(start, active[active.length - 1] + 1);
  const other = 1 - main,
    offset = other * 64;
  const movement = cut.flatMap((r, i) => (r[offset + 63] ? [wrists[other].away[start + i]] : []));
  if (movement.length < cut.length / 2 || quantile(movement) < 0.3) {
    return cut.map((row) => row.slice().fill(0, offset, offset + 64)).filter(visible);
  }
  return cut;
}

function hand(row: Frame, slot: number, head: number, mirror: boolean) {
  const offset = (mirror ? 1 - slot : slot) * 64;
  if (!row[offset + 63]) return null;
  const x = (i: number) => row[offset + i * 3] * (mirror ? -1 : 1);
  const y = (i: number) => row[offset + i * 3 + 1];
  const z = (i: number) => row[offset + i * 3 + 2];
  const vector = (i: number) => [x(i) - x(0), y(i) - y(0), z(i) - z(0)];
  const span = (i: number, j: number) => Math.hypot(x(i) - x(j), y(i) - y(j), z(i) - z(j));
  const points = Array.from({ length: 21 }, (_, i): Point => [x(i), y(i)]);
  const pos = center(points);
  const body: Point = [pos[0], pos[1] < 0 ? pos[1] / head : pos[1]];
  const size = span(9, 0) + 1e-6;
  const extension = [clamp((span(4, 5) / size - 0.45) / 0.4)];
  for (const j of [5, 9, 13, 17]) {
    const bones = span(j, j + 1) + span(j + 1, j + 2) + span(j + 2, j + 3) + 1e-6;
    extension.push(clamp((span(j, j + 3) / bones - 0.45) / 0.5));
  }
  const [dx, dy] = vector(9),
    width = Math.hypot(dx, dy);
  const direction: Point = [dx / (width + 1e-6), dy / (width + 1e-6)];
  const [a, b, c] = vector(5),
    [d, e, f] = vector(17);
  const normal = [b * f - c * e, c * d - a * f, a * e - b * d];
  const facing = (normal[2] / (Math.hypot(...normal) + 1e-6)) * (slot ? 1 : -1);
  return {
    points,
    pos,
    body,
    extension,
    pinch: span(4, 8) / size,
    direction,
    facing,
    clear: width > 0.6 * size,
  };
}
type Hand = NonNullable<ReturnType<typeof hand>>;
function measure(rows: Frame[], head: number, duration: number, mirror = false) {
  const frames = rows.map((row) => [0, 1].map((slot) => hand(row, slot, head, mirror)));
  const paths = [0, 1].map((slot) => {
    const path = frames.flatMap((row) => (row[slot] ? [row[slot]!.body] : []));
    const mid = center(path);
    const extent = path.length ? Math.sqrt(mean(path.map((p) => distance(p, mid) ** 2))) : 0;
    return {
      path,
      extent,
      share: path.length / frames.length,
      weight: path.length / frames.length + (path.length > 3 ? extent : 0),
    };
  });
  return { frames, paths, head, duration, mirror };
}
type Clip = ReturnType<typeof measure>;

function align(user: Clip, ref: Clip) {
  const n = user.frames.length;
  const costs = Array.from({ length: n + 1 }, () => new Float64Array(n + 1).fill(Infinity));
  costs[0][0] = 0;
  for (let i = 1; i <= n; i++) {
    for (let j = Math.max(1, i - 10); j <= Math.min(n, i + 10); j++) {
      let cost = 0;
      for (const slot of [0, 1]) {
        const u = user.frames[i - 1][slot],
          r = ref.frames[j - 1][slot];
        if (u && r) {
          cost += distance(u.body, r.body);
          for (let k = 0; k < 5; k++) cost += 0.1 * Math.abs(u.extension[k] - r.extension[k]);
        } else if (u || r) cost++;
      }
      costs[i][j] = cost + Math.min(costs[i - 1][j - 1], costs[i - 1][j], costs[i][j - 1]);
    }
  }
  const pairs: Pair[] = [];
  let i = n,
    j = n;
  while (i && j) {
    pairs.push([i - 1, j - 1]);
    const diagonal = costs[i - 1][j - 1],
      up = costs[i - 1][j],
      left = costs[i][j - 1];
    if (diagonal <= up && diagonal <= left) {
      i--;
      j--;
    } else if (up <= left) i--;
    else j--;
  }
  return { cost: costs[n][n] / pairs.length, pairs: pairs.reverse() };
}

// Eixo principal da trajetória pela matriz de covariância 2×2.
function movement(path: Point[]) {
  const [mx, my] = center(path);
  const xx = mean(path.map(([x]) => (x - mx) ** 2)),
    yy = mean(path.map(([, y]) => (y - my) ** 2));
  const xy = mean(path.map(([x, y]) => (x - mx) * (y - my)));
  const angle = Math.atan2(2 * xy, xx - yy) / 2;
  const straight = (xx + yy + Math.hypot(xx - yy, 2 * xy)) / (2 * (xx + yy + 1e-9));
  const axis: Point = [Math.cos(angle), Math.sin(angle)];
  const projections = path.map(([x, y]) => (x - mx) * axis[0] + (y - my) * axis[1]);
  const smooth = projections.slice(2).map((_, i) => mean(projections.slice(i, i + 3)));
  const floor = (Math.max(...smooth) - Math.min(...smooth)) / 4;
  let anchor = smooth[0],
    sense = 0,
    turns = 0;
  for (const value of smooth.slice(1)) {
    if (sense >= 0 && value < anchor - floor) {
      if (sense > 0) turns++;
      sense = -1;
      anchor = value;
    } else if (sense <= 0 && value > anchor + floor) {
      if (sense < 0) turns++;
      sense = 1;
      anchor = value;
    } else if ((sense >= 0 && value > anchor) || (sense <= 0 && value < anchor)) anchor = value;
  }
  return { axis, straight, turns };
}
function zone([x, y]: Point) {
  const height =
    y < -1.7
      ? "acima da cabeça"
      : y < -0.6
        ? "na altura do rosto"
        : y < 0
          ? "na altura do queixo e do pescoço"
          : y < 0.65
            ? "na altura do peito"
            : "na altura da barriga";
  return height + (Math.abs(x) > 0.75 ? ", ao lado do corpo" : "");
}
const dot = (a: Point, b: Point) => a[0] * b[0] + a[1] * b[1];
const degrees = (cos: number) => (Math.acos(Math.max(-1, Math.min(1, cos))) * 180) / Math.PI;
function gaps(clip: Clip) {
  return clip.frames.flatMap(([l, r]) => (l && r ? [distance(l.pos, r.pos)] : []));
}

function compare(user: Clip, ref: Clip, pairs: Pair[], config: Manifest) {
  const main = ref.paths[0].weight > ref.paths[1].weight + 0.05 ? 0 : 1;
  const two = ref.paths[1 - main].share >= 0.4;
  const found = new Map<string, Issue>();
  const worst = { hands: 0, location: 0, movement: 0, handshape: 0, orientation: 0 };
  function add(code: string, raw: number, key: string, detail: Record<string, string> = {}) {
    const group = code.split(".")[0] as IssueGroup;
    const severity = raw / (config.thresholds[key] ?? 1);
    // Como no Python, a primeira pinça válida é a referência. Para os dedos
    // e a abertura da mão, vale o maior desvio antes do arredondamento.
    const previous = found.get(code);
    if (previous && code !== "orientation.palm" && (code === "handshape.pinch" || severity <= previous.severity))
      return;
    const text = config.tips[code].replace(/\{(\w+)\}/g, (_, k) => detail[k]);
    found.set(code, { code, group, severity, detail, text });
  }
  for (const slot of [main, 1 - main]) {
    const u = user.paths[slot].share,
      r = ref.paths[slot].share;
    if (r >= 0.5 && u < 0.2) add("hands.missing", 2, "fixed");
    if (r < 0.1 && u >= 0.6) add("hands.extra", 1, "fixed");
  }
  const shapes: Array<() => void> = [];
  for (const slot of two ? [main, 1 - main] : [main]) {
    const both: [Hand, Hand][] = [];
    for (const [i, j] of pairs) {
      const a = user.frames[i][slot],
        b = ref.frames[j][slot];
      if (a && b) both.push([a, b]);
    }
    if (both.length < 4) continue;
    const hand = slot === main ? "main" : "other";
    const mine = center(both.map(([a]) => a.body)),
      target = center(both.map(([, b]) => b.body));
    const dx = mine[0] - target[0],
      dv = mine[1] - target[1];
    const where =
      Math.abs(dv) >= Math.abs(dx)
        ? dv > 0
          ? "low"
          : "high"
        : Math.abs(mine[0]) > Math.abs(target[0])
          ? "out"
          : "in";
    add("location." + where, Math.hypot(dx, dv), "location", { hand, zone: zone(target) });
    const clear = both.filter(([, b]) => b.clear);
    if (clear.length >= 4) {
      const u = center(clear.map(([a]) => a.direction)),
        r = center(clear.map(([, b]) => b.direction));
      if (length(r) > 0.5 && length(u) > 0.3) {
        const direction = r[1] < -0.6 ? "para cima" : r[1] > 0.6 ? "para baixo" : "para o lado";
        add("orientation.fingers", degrees(dot(u, r) / (length(u) * length(r))), "direction", {
          hand,
          direction,
        });
      }
    }
    const face = mean(both.map(([a]) => a.facing)),
      expected = mean(both.map(([, b]) => b.facing));
    if (Math.abs(face) > 0.35 && Math.abs(expected) > 0.35 && face * expected < 0)
      add("orientation.palm", Math.abs(face - expected), "facing", { hand });
    shapes.push(() => {
      const fingers = Object.keys(config.fingers);
      const delta = fingers.map((_, i) => mean(both.map(([a, b]) => a.extension[i] - b.extension[i])));
      const four = delta.slice(1);
      if (four.every((v) => v < 0) || four.every((v) => v > 0))
        add(four[0] < 0 ? "handshape.open" : "handshape.close", mean(four.map(Math.abs)), "handshape", {
          hand,
        });
      const max = Math.max(...delta.map(Math.abs)),
        index = delta.map(Math.abs).indexOf(max);
      const which = fingers[index];
      add(delta[index] < 0 ? "handshape.extend" : "handshape.curl", max, "finger", {
        hand,
        which,
        finger: config.fingers[which],
      });
      if (both.filter(([, r]) => r.pinch < 0.35).length >= both.length / 2)
        add("handshape.pinch", Math.max(0, mean(both.map(([u, r]) => u.pinch - r.pinch))), "pinch", { hand });
    });
  }
  shapes.forEach((report) => report());
  const mine = user.paths[main],
    theirs = ref.paths[main];
  if (mine.path.length >= 6 && theirs.path.length >= 6) {
    const ratio = Math.log(Math.max(mine.extent, 0.08) / Math.max(theirs.extent, 0.08));
    add(ratio < 0 ? "movement.small" : "movement.large", Math.abs(ratio), "extent");
    const u = movement(mine.path),
      r = movement(theirs.path);
    if (theirs.extent > 0.12 && mine.extent > 0.12 && r.straight > 0.75) {
      const axis =
        Math.abs(r.axis[1]) > 0.8
          ? "para cima e para baixo"
          : Math.abs(r.axis[0]) > 0.8
            ? "de um lado para o outro"
            : "na diagonal";
      add("movement.direction", u.straight > 0.6 ? degrees(Math.abs(dot(u.axis, r.axis))) : 60, "axis", {
        axis,
      });
    }
    if (theirs.extent > 0.12 && r.turns >= 2) add("movement.repeat", Math.max(r.turns - u.turns, 0), "turns");
    add("movement.fast", Math.max(0, Math.log(ref.duration / user.duration)), "speed");
  }
  const gap = gaps(user);
  if (two && gap.length >= 4 && gaps(ref).length) {
    const ratio = Math.log(Math.max(mean(gap), 0.15) / Math.max(mean(gaps(ref)), 0.15));
    add(ratio > 0 ? "hands.apart" : "hands.together", Math.abs(ratio), "gap");
  }
  for (const { group, severity } of found.values()) worst[group] = Math.max(worst[group], severity);
  const sorted = [...found.values()]
    .filter((issue) => issue.severity >= 1)
    .map((issue) => ({ ...issue, severity: round(issue.severity, 100) }))
    .sort(
      (a, b) =>
        Number(b.code === "hands.missing") - Number(a.code === "hands.missing") || b.severity - a.severity,
    );
  const issues = sorted
    .filter((issue, i) => sorted.findIndex((v) => v.group === issue.group) === i)
    .slice(0, 3);
  const scores = Object.fromEntries(
    Object.entries(worst).map(([key, n]) => [key, Math.round(100 / (1 + 0.43 * n * n))]),
  ) as Feedback["scores"];
  return { issues, scores, overall: Math.round(mean(Object.values(scores))) };
}

export function analyse(
  config: Manifest,
  data: Float32Array,
  sign: string,
  clip: Frame[],
  noses: number[],
): Feedback | null {
  const seen = clip.filter(visible);
  if (!config.signs[sign] || seen.length < 4) return null;
  const rows = segment(seen);
  if (rows.length < 2) return null;
  const tracked = noses.filter((n) => n < -0.2);
  const head = tracked.length < 3 ? 0.62 : Math.max(0.4, clamp(-quantile(tracked)));
  const candidates = [false, true].map((m) => measure(sample(rows), head, rows.length / 12, m));
  let best: { cost: number; pairs: Pair[]; user: Clip; ref: Clip; meta: Reference } | undefined;
  for (const meta of config.signs[sign]) {
    const frames = Array.from({ length: 32 }, (_, i) => {
      const start = (meta.index * 32 + i) * 128;
      return data.subarray(start, start + 128);
    });
    const ref = measure(frames, meta.head, meta.duration);
    for (const user of candidates) {
      const alignment = align(user, ref);
      if (!best || alignment.cost < best.cost) best = { ...alignment, user, ref, meta };
    }
  }
  if (!best) return null;
  const { cost, pairs, user, ref, meta } = best;
  function replay(source: Clip, index: number): Replay["user"] {
    return pairs.map(
      (pair) =>
        [0, 1].map((slot) => {
          const part = source.frames[pair[index]][user.mirror ? 1 - slot : slot];
          return part
            ? part.points.map(([x, y]) => [round(user.mirror ? -x : x, 1000), round(y, 1000)])
            : null;
        }) as Replay["user"][number],
    );
  }
  return {
    sign,
    reference: meta.name,
    mirrored: user.mirror,
    distance: round(cost, 10000),
    card: meta.card,
    ...compare(user, ref, pairs, config),
    replay: {
      user: replay(user, 0),
      reference: replay(ref, 1),
      head: { user: round(head, 1000), reference: round(ref.head, 1000) },
    },
  };
}

export function judge(model: ModelResult, report: Feedback | null, config: Manifest): Verdict | null {
  const issues = report?.issues.filter((i) => i.group !== "hands") ?? [];
  const blocked = issues.some((i) => i.group === "location" && i.severity >= config.veto);
  const target = model.target;
  if (target?.app_rank) {
    const score = model.app?.find((g) => g.label === target.label)?.score ?? 0;
    if (score >= config.accept && !blocked) return "ok";
    return score >= config.accept || target.app_rank <= 3 ? "quase" : "tentar";
  }
  if (!report) return null;
  if (report.distance <= config.near && !blocked && issues.every((i) => i.severity < config.veto))
    return "ok";
  return report.distance <= 1.5 * config.near ? "quase" : "tentar";
}
