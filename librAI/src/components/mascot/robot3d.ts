import { stabilizeMotion } from "./stabilizeMotion";

// O robô da LibrAI em 3D, desenhado com WebGL puro (sem biblioteca): formas simples
// montadas num esqueleto e animadas por poses. Na plataforma ele reage, chama a atenção
// e mostra para onde olhar, tudo sem som; os sinais vêm dos vídeos com pessoas.
// No protótipo de sinais (setSign), os braços e as mãos seguem os pontos rastreados no
// vídeo de referência: cada dedo é desenhado sobre os pontos da mão da pessoa.

export type Mood =
  | "idle" | "wave" | "point-left" | "point-right" | "count3" | "count2" | "count1"
  | "watch" | "think" | "cheer" | "encourage" | "sad";

type Vec3 = [number, number, number];
interface Mesh { position: WebGLBuffer; normal: WebGLBuffer; index: WebGLBuffer; count: number }
interface Part {
  mesh?: Mesh; color?: Vec3; glow?: number; outline?: boolean; visible?: boolean; push?: number;
  fog?: { near: number };   // mãos do modo de sinais: o que fica atrás de near escurece
  pos: Vec3; rot: Vec3; scale?: Vec3; children: Part[];
  matrix?: Mat;          // quando presente, substitui pos, rot e scale
}

const INK: Vec3 = [0.07, 0.16, 0.35];
const BODY: Vec3 = [0.25, 0.5, 0.82];
const LIGHT: Vec3 = [0.36, 0.59, 0.88];
const SCREEN: Vec3 = [0.65, 0.82, 0.96];
const GOLD: Vec3 = [0.96, 0.75, 0.23];
// Mãos do modo de sinais: luva clara para destacar do corpo; palma e pontas dos dedos em tom
// quente, para ler a orientação da mão.
const GLOVE: Vec3 = [0.97, 0.98, 1.0];
const BACK: Vec3 = [0.8, 0.88, 0.98];
const PAD: Vec3 = [1.0, 0.78, 0.36];
const CHEEK: Vec3 = [0.98, 0.6, 0.68];
const WHITE: Vec3 = [1, 1, 1];

// ---------- Matrizes 4×4 em ordem de coluna ----------
type Mat = Float32Array;
function multiply(a: Mat, b: Mat): Mat {
  const out = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
    let sum = 0;
    for (let k = 0; k < 4; k++) sum += a[k * 4 + r] * b[c * 4 + k];
    out[c * 4 + r] = sum;
  }
  return out;
}
// Translação · giro em Y · giro em Z · giro em X · escala.
function local(part: Part): Mat {
  const [x, y, z] = part.rot, [sx, sy, sz] = part.scale ?? [1, 1, 1];
  const cx = Math.cos(x), sx_ = Math.sin(x), cy = Math.cos(y), sy_ = Math.sin(y), cz = Math.cos(z), sz_ = Math.sin(z);
  // R = Ry · Rz · Rx
  const r = [
    cy * cz, sz_, -sy_ * cz,
    -cy * sz_ * cx + sy_ * sx_, cz * cx, sy_ * sz_ * cx + cy * sx_,
    cy * sz_ * sx_ + sy_ * cx, -cz * sx_, -sy_ * sz_ * sx_ + cy * cx,
  ];
  return new Float32Array([
    r[0] * sx, r[1] * sx, r[2] * sx, 0,
    r[3] * sy, r[4] * sy, r[5] * sy, 0,
    r[6] * sz, r[7] * sz, r[8] * sz, 0,
    part.pos[0], part.pos[1], part.pos[2], 1,
  ]);
}
function perspective(fov: number, aspect: number, near: number, far: number): Mat {
  const f = 1 / Math.tan(fov / 2);
  return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, 2 * far * near / (near - far), 0]);
}

// ---------- Formas: uma esfera cujos pontos são levados para a forma desejada ----------
function shape(gl: WebGLRenderingContext, place: (n: Vec3) => { p: Vec3; n: Vec3 }, rings = 14, segments = 20): Mesh {
  const positions: number[] = [], normals: number[] = [], indices: number[] = [];
  for (let i = 0; i <= rings; i++) {
    const theta = i / rings * Math.PI;
    for (let j = 0; j <= segments; j++) {
      const phi = j / segments * 2 * Math.PI;
      const point = place([Math.sin(theta) * Math.cos(phi), Math.cos(theta), Math.sin(theta) * Math.sin(phi)]);
      positions.push(...point.p);
      normals.push(...point.n);
    }
  }
  for (let i = 0; i < rings; i++) for (let j = 0; j < segments; j++) {
    const a = i * (segments + 1) + j, b = a + segments + 1;
    indices.push(a, a + 1, b, a + 1, b + 1, b);
  }
  return upload(gl, positions, normals, indices);
}
function upload(gl: WebGLRenderingContext, positions: number[], normals: number[], indices: number[]): Mesh {
  const buffer = (target: number, data: ArrayBufferView) => {
    const created = gl.createBuffer()!;
    gl.bindBuffer(target, created);
    gl.bufferData(target, data, gl.STATIC_DRAW);
    return created;
  };
  return {
    position: buffer(gl.ARRAY_BUFFER, new Float32Array(positions)), normal: buffer(gl.ARRAY_BUFFER, new Float32Array(normals)),
    index: buffer(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices)), count: indices.length,
  };
}
const unit = (v: Vec3): Vec3 => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
// Leva um tubo que sobe de y = 0 a y = 1 para o trecho entre dois pontos.
function between(a: Vec3, b: Vec3): Mat {
  const y = sub(b, a), u = unit(y);
  const x = unit(cross(Math.abs(u[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], u)), z = cross(x, u);
  return new Float32Array([x[0], x[1], x[2], 0, y[0], y[1], y[2], 0, z[0], z[1], z[2], 0, a[0], a[1], a[2], 1]);
}
const sign = (v: number) => Math.abs(v) < 1e-6 ? 0 : Math.sign(v);

const ellipsoid = (gl: WebGLRenderingContext, rx: number, ry: number, rz: number) =>
  shape(gl, n => ({p: [n[0] * rx, n[1] * ry, n[2] * rz], n: unit([n[0] / rx, n[1] / ry, n[2] / rz])}));
// Cápsula que nasce na origem e desce pelo eixo Y: braços, pernas e dedos giram pela ponta de cima.
const capsule = (gl: WebGLRenderingContext, radius: number, length: number) =>
  shape(gl, n => ({p: [n[0] * radius, n[1] * radius - (n[1] < -1e-6 ? length : 0), n[2] * radius], n}), 10, 14);
const roundedBox = (gl: WebGLRenderingContext, w: number, h: number, d: number, r: number) =>
  shape(gl, n => ({p: [sign(n[0]) * (w / 2 - r) + n[0] * r, sign(n[1]) * (h / 2 - r) + n[1] * r, sign(n[2]) * (d / 2 - r) + n[2] * r], n}), 16, 24);
// Tubo aberto de y = 0 (raio r0) a y = 1 (raio r1); as pontas são cobertas por esferas nas juntas.
function tube(gl: WebGLRenderingContext, r0: number, r1: number, segments = 12): Mesh {
  const positions: number[] = [], normals: number[] = [], indices: number[] = [];
  for (const [y, r] of [[1, r1], [0, r0]]) for (let j = 0; j <= segments; j++) {
    const a = j / segments * 2 * Math.PI;
    positions.push(Math.cos(a) * r, y, Math.sin(a) * r);
    normals.push(Math.cos(a), 0, Math.sin(a));
  }
  for (let j = 0; j < segments; j++) {
    const a = j, b = j + segments + 1;
    indices.push(a, a + 1, b, a + 1, b + 1, b);
  }
  return upload(gl, positions, normals, indices);
}
// Tubo em arco no plano XY, para o sorriso.
function arc(gl: WebGLRenderingContext, radius: number, thickness: number, from: number, to: number): Mesh {
  const positions: number[] = [], normals: number[] = [], indices: number[] = [];
  const steps = 14, ring = 8;
  for (let i = 0; i <= steps; i++) {
    const a = from + (to - from) * i / steps;
    for (let j = 0; j <= ring; j++) {
      const b = j / ring * 2 * Math.PI;
      const n: Vec3 = [Math.cos(a) * Math.cos(b), Math.sin(a) * Math.cos(b), Math.sin(b)];
      positions.push(Math.cos(a) * radius + n[0] * thickness, Math.sin(a) * radius + n[1] * thickness, n[2] * thickness);
      normals.push(...n);
    }
  }
  for (let i = 0; i < steps; i++) for (let j = 0; j < ring; j++) {
    const a = i * (ring + 1) + j, b = a + ring + 1;
    indices.push(a, a + 1, b, a + 1, b + 1, b);
  }
  return upload(gl, positions, normals, indices);
}

// Meia-lua chapada, voltada para a frente: a boca aberta de alegria, como a do robô desenhado.
function halfDisc(gl: WebGLRenderingContext, rx: number, ry: number): Mesh {
  const positions: number[] = [0, 0, 0], normals: number[] = [0, 0, 1], indices: number[] = [];
  const steps = 18;
  for (let i = 0; i <= steps; i++) {
    const a = Math.PI + Math.PI * i / steps;
    positions.push(Math.cos(a) * rx, Math.sin(a) * ry, 0);
    normals.push(0, 0, 1);
    if (i) indices.push(0, i, i + 1);
  }
  return upload(gl, positions, normals, indices);
}

const VERTEX = `
attribute vec3 aPos; attribute vec3 aNormal;
uniform mat4 uView, uModel; uniform float uPush;
varying vec3 vNormal; varying vec3 vPos;
void main() {
  vec4 world = uModel * vec4(aPos + aNormal * uPush, 1.0);
  vNormal = (uModel * vec4(aNormal, 0.0)).xyz; vPos = world.xyz;
  gl_Position = uView * world;
}`;
const FRAGMENT = `
precision mediump float;
uniform vec3 uColor, uEye; uniform float uGlow, uFog, uNear;
varying vec3 vNormal; varying vec3 vPos;
void main() {
  vec3 n = normalize(vNormal), l = normalize(vec3(0.35, 0.8, 0.6)), v = normalize(uEye - vPos);
  float shade = mix(0.66, 1.0, smoothstep(-0.2, 0.4, dot(n, l)));
  float shine = pow(max(dot(reflect(-l, n), v), 0.0), 26.0) * 0.22;
  float rim = pow(1.0 - max(dot(n, v), 0.0), 3.0) * 0.16;
  vec3 lit = uColor * shade + shine + rim;
  // Profundidade nas mãos: o ponto mais perto de quem olha fica claro; o que está atrás
  // (a outra mão, os dedos dobrados para dentro) escurece e puxa para o azul.
  float behind = clamp((uNear - vPos.z) / FOG_RANGE, 0.0, 1.0) * uFog;
  lit *= mix(vec3(1.0), vec3(0.64, 0.74, 0.93), behind);
  gl_FragColor = vec4(mix(lit, uColor, uGlow), 1.0);
}`.replace("FOG_RANGE", "1.0");

// ---------- Poses: cada canal é um ângulo ou medida que o robô persegue com suavidade ----------
type Pose = Record<string, number>;
const REST: Pose = {
  bodyY: 0, lean: 0, headX: 0, headY: 0, headZ: 0, eyeX: 0, eyeY: 0, eyeOpen: 1, mouth: 0, lamp: 0.35, joy: 0, brow: 0,
  rUp: 0.18, rFront: 0, rBend: 0.12, rCurl: 0, rTwist: 0, rF0: 0.25, rF1: 0.25, rF2: 0.25, rF3: 0.25, rThumb: 0.4,
  lUp: 0.18, lFront: 0, lBend: 0.12, lCurl: 0, lTwist: 0, lF0: 0.25, lF1: 0.25, lF2: 0.25, lF3: 0.25, lThumb: 0.4,
};
const FIST = 1.55;
const fingers = (side: "r" | "l", open: number): Pose =>
  ({[`${side}F0`]: open > 0 ? 0 : FIST, [`${side}F1`]: open > 1 ? 0 : FIST, [`${side}F2`]: open > 2 ? 0 : FIST,
    [`${side}F3`]: open > 3 ? 0 : FIST, [`${side}Thumb`]: open > 3 ? 0.2 : 1.3});
// O braço levantado vai um pouco para a frente, para a mão não sumir atrás da cabeça.
const counting = (n: number): Pose => ({rUp: 2.05, rBend: 0.8, rFront: 0.5, ...fingers("r", n), mouth: 2, lamp: 0.9, headZ: -0.06});

const POSES: Record<Mood, Pose> = {
  idle: {},
  wave: {rUp: 2.05, rBend: 0.6, rFront: 0.45, ...fingers("r", 4), headZ: -0.1, mouth: 1, lamp: 1},
  "point-left": {lUp: 1.5, lBend: 0.05, ...fingers("l", 1), headY: -0.5, eyeX: -0.07, lean: 0.06, lamp: 0.8},
  "point-right": {rUp: 1.5, rBend: 0.05, ...fingers("r", 1), headY: 0.5, eyeX: 0.07, lean: -0.06, lamp: 0.8},
  count3: counting(3), count2: counting(2), count1: counting(1),
  // Atento: inclinado para a frente, olhos bem abertos, mãos à frente do corpo.
  watch: {headX: 0.12, rUp: 0.15, lUp: 0.15, rCurl: 1.3, lCurl: 1.3, eyeOpen: 1.25, lamp: 1},
  think: {rUp: 1.2, rBend: 1.6, rFront: 0.3, ...fingers("r", 1), headZ: 0.14, eyeX: 0.05, eyeY: 0.07, mouth: 2, lamp: 0.6},
  cheer: {rUp: 2.45, lUp: 2.45, rBend: 0.35, lBend: 0.35, rFront: 0.4, lFront: 0.4, ...fingers("r", 4), ...fingers("l", 4), mouth: 1, lamp: 1.5, joy: 1},
  // "Vamos de novo": punhos fechados à frente do peito, balançando.
  encourage: {rUp: 0.3, lUp: 0.3, rCurl: 2.0, lCurl: 2.0, ...fingers("r", 0), ...fingers("l", 0), mouth: 0, lamp: 0.9},
  // "Não deu": boca triste, sobrancelhas caídas, cabeça baixa, braços soltos e a lâmpada fraca.
  sad: {rUp: 0.04, lUp: 0.04, rBend: 0.05, lBend: 0.05, headX: 0.2, headZ: 0.1, eyeOpen: 0.8, eyeY: -0.05, mouth: 3, lamp: 0.2, brow: 1},
};

// Movimento contínuo de cada estado, somado à pose.
function motion(mood: Mood, t: number): Pose {
  const breath: Pose = {bodyY: 0.035 * Math.sin(t * 1.7), headZ: 0.03 * Math.sin(t * 0.8)};
  switch (mood) {
    case "wave": return {...breath, rBend: 0.31 * Math.sin(t * 5)};
    case "point-left": return {...breath, lUp: 0.07 * Math.sin(t * 6)};
    case "point-right": return {...breath, rUp: 0.07 * Math.sin(t * 6)};
    case "count3": case "count2": case "count1": return {lamp: 0.4 * Math.sin(t * 9)};
    case "think": return {...breath, rBend: 0.04 * Math.sin(t * 3), lamp: 0.5 * Math.sin(t * 10)};
    // Palmas em Libras: as duas mãos no alto, girando.
    case "cheer": return {bodyY: 0.08 * (1 - Math.cos(t * 5)), rTwist: 0.72 * Math.sin(t * 8), lTwist: 0.72 * Math.sin(t * 8), headZ: 0.08 * Math.sin(t * 5.5)};
    // Balança a cabeça devagar, como quem diz "ainda não".
    case "sad": return {bodyY: 0.02 * Math.sin(t * 1.4), headY: 0.22 * Math.sin(t * 3.2)};
    case "encourage": return {bodyY: 0.03 * (1 - Math.cos(t * 4.5)), headX: 0.1 * Math.sin(t * 4.5), rCurl: 0.09 * Math.sin(t * 4.5), lCurl: 0.09 * Math.sin(t * 4.5)};
    default: return breath;
  }
}

// Movimento de um sinal exportado por testeMP/temporal/export_robot_signs.py. Em cada quadro:
// mão esquerda e mão direita da pessoa (21 pontos x, y, z em milésimos de largura de ombro,
// a partir do centro dos ombros, y para baixo) e os cotovelos. null: mão não rastreada.
export interface SignMotion {
  id: string; label: string; fps: number; start: number; head: number; unit: number;
  frames: [number[] | null, number[] | null, number[] | null][];
}
export interface Mascot {
  setMood(mood: Mood): void;
  // Só no modo parado (manual): desenha a pose na hora, sem animação, e devolve a imagem.
  snapshot(mood: Mood, extra?: Record<string, number>): string;
  // Faz o robô repetir um sinal. clock devolve o instante do vídeo, em segundos, para o robô
  // acompanhar; se devolver null (ou sem clock), o robô repete o sinal no próprio ritmo.
  setSign(motion: SignMotion | null, clock?: () => number | null): void;
  setSignSpeed(speed: number): void;
  dispose(): void;
}

// Medidas do robô usadas para levar os pontos da pessoa ao corpo dele.
const SHOULDER_Y = 1.85, FACE_Y = 3.12, SIGN_SCALE = 2.05, HAND_Z = 1.35;
const PALM = [0, 5, 9, 13, 17];
const CHAINS = [[0, 1, 2, 3, 4], [0, 5, 6, 7, 8], [0, 9, 10, 11, 12], [0, 13, 14, 15, 16], [0, 17, 18, 19, 20]];
// Comprimento de cada osso em relação à palma (do pulso à base do dedo médio), medido nos
// sinais rastreados em 3D. Serve para dar profundidade às frases que vêm só com x e y.
const BONES = [[0.5, 0.4, 0.35, 0.28], [1.04, 0.53, 0.27, 0.2], [1, 0.54, 0.3, 0.2], [0.95, 0.5, 0.27, 0.19], [0.93, 0.39, 0.21, 0.16]];
const palmRefs = new WeakMap<SignMotion, [number, number]>();
// Tamanho da palma de cada mão num movimento: o maior valor visto (percentil 90), que é
// quando a mão aparece de frente.
function palmRef(motion: SignMotion, slot: 0 | 1) {
  let refs = palmRefs.get(motion);
  if (!refs) {
    refs = [0, 1].map(side => {
      const lengths = motion.frames.map(frame => frame[side]).filter((hand): hand is number[] => Boolean(hand))
        .map(hand => Math.hypot(hand[27] - hand[0], hand[28] - hand[1]) * motion.unit).sort((a, b) => a - b);
      return lengths.length ? lengths[Math.floor(lengths.length * 0.9)] : 0;
    }) as [number, number];
    palmRefs.set(motion, refs);
  }
  return refs[slot];
}
// Mão sem profundidade (pontos 2D): um osso que aparece mais curto que o tamanho real está
// inclinado para a frente ou para trás. Os dedos dobram para o lado da palma, então a
// direção vem de a palma estar ou não virada para a câmera. Na vista de frente isso não muda
// onde os dedos aparecem, só qual passa na frente de qual.
function lift(raw: Vec3[], palm: number, slot: 0 | 1) {
  const a = [raw[5][0] - raw[0][0], raw[5][1] - raw[0][1]], b = [raw[17][0] - raw[0][0], raw[17][1] - raw[0][1]];
  const sine = (a[0] * b[1] - a[1] * b[0]) / (Math.hypot(a[0], a[1]) * Math.hypot(b[0], b[1]) || 1);
  const toward = Math.max(-1, Math.min(1, (slot === 1 ? -sine : sine) * 3));     // 1: palma para a câmera
  CHAINS.forEach((chain, finger) => {
    let z = 0;
    for (let k = 1; k < 4; k++) {
      const from = raw[chain[k]], to = raw[chain[k + 1]];
      const length = BONES[finger][k] * palm * 0.93, seen = Math.hypot(to[0] - from[0], to[1] - from[1]);
      // A ponta acompanha menos: num dedo dobrado ela volta em direção à palma.
      z -= toward * Math.sqrt(Math.max(0, length * length - seen * seen)) * [0, 1, 0.7, 0.3][k];
      to[2] = z;
    }
  });
}

// Mão em repouso ao lado do corpo, vista de perfil: dedos para baixo, polegar para a frente.
function restHand(side: 1 | -1): Vec3[] {
  const wrist: Vec3 = [side * 1.5, 1.2, 0.2], points: Vec3[] = [wrist];
  const from = (base: Vec3, steps: Vec3[]) => { let p = base; for (const d of steps) { p = [p[0] + d[0], p[1] + d[1], p[2] + d[2]]; points.push(p); } };
  from(wrist, [[-side * 0.02, -0.1, 0.12], [-side * 0.02, -0.13, 0.08], [-side * 0.02, -0.11, 0.04], [-side * 0.02, -0.09, 0.02]]);
  for (const [z, reach] of [[0.13, 0.42], [0.045, 0.45], [-0.04, 0.43], [-0.12, 0.38]]) {
    from(wrist, [[0, -reach, z], [-side * 0.03, -0.19, 0], [-side * 0.05, -0.12, 0], [-side * 0.05, -0.09, 0]]);
  }
  return points;
}

// Monta o robô no canvas. Devolve null se o navegador não oferecer WebGL.
// manual: sem laço de animação, para tirar retratos do robô com snapshot. size fixa o tamanho
// do desenho quando o canvas não está na página.
export function createMascot(canvas: HTMLCanvasElement, still = false, manual?: { size: [number, number] }): Mascot | null {
  const gl = canvas.getContext("webgl", {antialias: true, alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true});
  if (!gl) return null;
  const program = gl.createProgram()!;
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.warn("Robô 3D indisponível:", gl.getProgramInfoLog(program));
    return null;
  }
  gl.useProgram(program);
  const at = {pos: gl.getAttribLocation(program, "aPos"), normal: gl.getAttribLocation(program, "aNormal")};
  const un = Object.fromEntries(["uView", "uModel", "uPush", "uColor", "uEye", "uGlow", "uFog", "uNear"].map(name => [name, gl.getUniformLocation(program, name)]));
  gl.enableVertexAttribArray(at.pos);
  gl.enableVertexAttribArray(at.normal);
  gl.enable(gl.DEPTH_TEST);
  gl.clearColor(0, 0, 0, 0);

  const part = (mesh: Mesh | undefined, color: Vec3 | undefined, pos: Vec3, extra: Partial<Part> = {}): Part =>
    ({mesh, color, pos, rot: [0, 0, 0], children: [], outline: true, ...extra});
  const flat = {outline: false, glow: 1};

  // ----- Corpo -----
  const body = part(roundedBox(gl, 1.7, 1.25, 1.15, 0.45), BODY, [0, 1.45, 0]);
  const heart = ellipsoid(gl, 0.13, 0.2, 0.07);
  body.children.push(
    part(heart, GOLD, [-0.07, 0.02, 0.57], {rot: [0, 0, 0.6], outline: false}),
    part(heart, GOLD, [0.07, 0.02, 0.57], {rot: [0, 0, -0.6], outline: false}),
  );
  const leg = capsule(gl, 0.17, 0.4), foot = ellipsoid(gl, 0.3, 0.17, 0.4);
  const legs = [-0.36, 0.36].flatMap(x => [part(leg, BODY, [x, 0.95, 0]), part(foot, INK, [x, 0.17, 0.1], {outline: false})]);

  // ----- Cabeça -----
  const head = part(undefined, undefined, [0, 2.2, 0]);
  const eyeMesh = ellipsoid(gl, 0.14, 0.21, 0.05), shineMesh = ellipsoid(gl, 0.05, 0.065, 0.02);
  // Brilho nos olhos e bochechas rosadas deixam o rosto tão simpático quanto o do robô desenhado.
  const eyes = [-0.38, 0.38].map(x => {
    const eye = part(eyeMesh, INK, [x, 1.1, 0.88], flat);
    eye.children.push(part(shineMesh, WHITE, [0.045, 0.08, 0.04], flat));
    return eye;
  });
  // Olhos fechados de alegria (^ ^) e sobrancelhas caídas da tristeza.
  const joyMesh = arc(gl, 0.15, 0.05, Math.PI * 0.12, Math.PI * 0.88);
  const joyEyes = [-0.38, 0.38].map(x => part(joyMesh, INK, [x, 1.02, 0.88], flat));
  const browMesh = capsule(gl, 0.04, 0.2);
  const brows = [-0.38, 0.38].map(x => part(browMesh, INK, [x, 1.48, 0.88], {...flat, rot: [0, 0, Math.PI / 2 + (x < 0 ? 0.4 : -0.4)]}));
  const cheekMesh = ellipsoid(gl, 0.17, 0.1, 0.03);
  const cheeks = [-0.66, 0.66].map(x => part(cheekMesh, CHEEK, [x, 0.8, 0.88], flat));
  const mouths = [
    part(arc(gl, 0.3, 0.045, Math.PI * 1.15, Math.PI * 1.85), INK, [0, 0.95, 0.88], flat),       // sorriso
    part(halfDisc(gl, 0.27, 0.24), INK, [0, 0.86, 0.9], flat),                                 // boca aberta, feliz
    part(ellipsoid(gl, 0.1, 0.12, 0.04), INK, [0, 0.68, 0.88], flat),                          // "oh"
    part(arc(gl, 0.24, 0.045, Math.PI * 0.2, Math.PI * 0.8), INK, [0, 0.5, 0.88], flat),        // triste
  ];
  const lamp = part(ellipsoid(gl, 0.3, 0.3, 0.3), GOLD, [0, 2.38, 0]);
  const ear = roundedBox(gl, 0.34, 0.7, 0.5, 0.14);
  // Os risquinhos de luz da lâmpada, como no robô desenhado.
  const ray = capsule(gl, 0.055, 0.1);
  const rays = [[0, 2.98, 0], [-0.5, 2.82, 0.7], [0.5, 2.82, -0.7]].map(([x, y, z]) =>
    part(ray, INK, [x, y, 0], {rot: [0, 0, z], outline: false}));
  head.children.push(
    part(roundedBox(gl, 2.5, 1.8, 1.6, 0.65), BODY, [0, 1.0, 0]),
    part(roundedBox(gl, 1.9, 1.25, 0.3, 0.14), SCREEN, [0, 1.0, 0.72], {outline: false}),
    part(ear, LIGHT, [-1.36, 1.0, 0]), part(ear, LIGHT, [1.36, 1.0, 0]),
    part(capsule(gl, 0.08, 0.25), LIGHT, [0, 2.15, 0]), lamp, ...eyes, ...joyEyes, ...brows, ...cheeks, ...mouths, ...rays,
  );
  const neck = part(capsule(gl, 0.2, 0.2), LIGHT, [0, 2.3, 0], {outline: false});

  // ----- Braços: ombro → cotovelo → mão, com quatro dedos e o polegar -----
  const upper = capsule(gl, 0.15, 0.45), fore = capsule(gl, 0.14, 0.42), palm = roundedBox(gl, 0.4, 0.36, 0.2, 0.09);
  const fingerMesh = capsule(gl, 0.045, 0.2), thumbMesh = capsule(gl, 0.05, 0.16);
  function arm(side: 1 | -1) {
    const shoulder = part(upper, BODY, [side * 1.0, 1.85, 0]);
    const elbow = part(fore, BODY, [0, -0.5, 0]);
    const hand = part(undefined, undefined, [0, -0.5, 0]);
    // O indicador fica ao lado do polegar, na parte de dentro.
    const digits = [0, 1, 2, 3].map(i => part(fingerMesh, LIGHT, [-side * (0.135 - 0.09 * i), -0.3, 0]));
    const thumb = part(thumbMesh, LIGHT, [-side * 0.2, -0.08, 0]);
    hand.children.push(part(palm, LIGHT, [0, -0.14, 0]), ...digits, thumb);
    elbow.children.push(hand);
    shoulder.children.push(elbow);
    return {shoulder, elbow, hand, digits, thumb, side};
  }
  const right = arm(1), left = arm(-1);          // direita e esquerda de quem olha para a tela
  // ----- Braços e mãos do modo de sinais: peças soltas, posicionadas pelos pontos da pessoa -----
  const sphere = (r: number) => ellipsoid(gl, r, r, r);
  const meshes = {
    upper: tube(gl, 0.16, 0.14), fore: tube(gl, 0.135, 0.115), joint: sphere(0.165), elbow: sphere(0.15), wrist: sphere(0.125),
    // Dedos mais finos que o vão entre eles (cerca de 0,12 entre as juntas da base nos
    // vídeos): cada dedo fica separado do vizinho em vez de formar um bloco. Os ossos da
    // palma continuam grossos, para o dorso da mão ficar fechado.
    palm: tube(gl, 0.105, 0.088), bones: [tube(gl, 0.056, 0.051), tube(gl, 0.051, 0.045), tube(gl, 0.045, 0.039)],
    thumb: [tube(gl, 0.09, 0.076), tube(gl, 0.076, 0.066), tube(gl, 0.066, 0.057), tube(gl, 0.057, 0.049)],
    knuckles: [sphere(0.086), sphere(0.054), sphere(0.048), sphere(0.043)],
    thumbKnuckles: [sphere(0.08), sphere(0.07), sphere(0.06), sphere(0.053)],
  };
  function signArm(side: 1 | -1) {
    // Cada mão escurece a partir do seu ponto mais perto de quem olha; quando as mãos se
    // cruzam, a de trás usa a referência da mão da frente e fica inteira mais escura.
    const fog = {near: 0};
    const free = (mesh: Mesh, color: Vec3, push = 0.05) => part(mesh, color, [0, 0, 0], {push, fog: push < 0.05 ? fog : undefined});
    const thin = 0.026;       // contorno mais fino nos dedos
    const shoulder: Vec3 = [side * 1.0, SHOULDER_Y, 0];
    const upperArm = free(meshes.upper, BODY), foreArm = free(meshes.fore, BODY), elbow = free(meshes.elbow, BODY);
    const tubes: { part: Part; a: number; b: number }[] = [], balls: { part: Part; at: number }[] = [];
    CHAINS.forEach((chain, finger) => {
      for (let k = 0; k < 4; k++) {
        const isThumb = finger === 0;
        const mesh = isThumb ? meshes.thumb[k] : k === 0 ? meshes.palm : meshes.bones[k - 1];
        tubes.push({part: free(mesh, k === 0 || (isThumb && k === 1) ? BACK : GLOVE, thin), a: chain[k], b: chain[k + 1]});
        const ball = isThumb ? meshes.thumbKnuckles[k] : meshes.knuckles[k];
        balls.push({part: free(ball, k === 3 ? PAD : k === 0 ? BACK : GLOVE, thin), at: chain[k + 1]});
      }
    });
    balls.push({part: free(meshes.wrist, BACK, thin), at: 0});
    // Palma: um leque de triângulos refeito a cada quadro, só do lado de dentro da mão.
    const pad: Mesh = {
      position: gl!.createBuffer()!, normal: gl!.createBuffer()!, index: gl!.createBuffer()!, count: 12,
    };
    gl!.bindBuffer(gl!.ELEMENT_ARRAY_BUFFER, pad.index);
    gl!.bufferData(gl!.ELEMENT_ARRAY_BUFFER, new Uint16Array([0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5]), gl!.STATIC_DRAW);
    for (const buffer of [pad.position, pad.normal]) {
      gl!.bindBuffer(gl!.ARRAY_BUFFER, buffer);
      gl!.bufferData(gl!.ARRAY_BUFFER, new Float32Array(18), gl!.DYNAMIC_DRAW);
    }
    const padPart = part(pad, PAD, [0, 0, 0], {outline: false, fog});
    const group = part(undefined, undefined, [0, 0, 0], {visible: false});
    group.children.push(part(meshes.joint, BODY, shoulder), upperArm, elbow, foreArm, ...tubes.map(t => t.part), ...balls.map(b => b.part), padPart);
    const rest = restHand(side);
    return {side, shoulder, upperArm, foreArm, elbow, tubes, balls, pad, group, rest, fog, shown: rest.map(p => [...p] as Vec3)};
  }
  const signArms = [signArm(1), signArm(-1)];    // a mão esquerda da pessoa aparece à direita de quem olha

  const root = part(undefined, undefined, [0, 0, 0]);
  root.children.push(body, ...legs, neck, head, right.shoulder, left.shoulder, ...signArms.map(arm => arm.group));

  const eye: Vec3 = [0, 2.5, 14];
  let frameHalf: [number, number] = [2.8, 2.7];   // metade da altura e da largura enquadradas
  let view: Mat = new Float32Array(16);
  function resize() {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const width = manual ? manual.size[0] : Math.max(1, Math.round(canvas.clientWidth * ratio));
    const height = manual ? manual.size[1] : Math.max(1, Math.round(canvas.clientHeight * ratio));
    if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
    gl!.viewport(0, 0, width, height);
    // Enquadra o robô inteiro (5,6 de altura por 5,4 de largura) em qualquer proporção.
    const aspect = width / height, fov = 2 * Math.atan(Math.max(frameHalf[0], frameHalf[1] / aspect) / eye[2]);
    const camera = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -eye[0], -eye[1], -eye[2], 1]);
    view = multiply(perspective(fov, aspect, 1, 40), camera);
  }

  function draw(node: Part, parent: Mat, outline: boolean) {
    if (node.visible === false) return;
    const model = multiply(parent, node.matrix ?? local(node));
    if (node.mesh && node.color && (!outline || node.outline)) {
      gl!.bindBuffer(gl!.ARRAY_BUFFER, node.mesh.position);
      gl!.vertexAttribPointer(at.pos, 3, gl!.FLOAT, false, 0, 0);
      gl!.bindBuffer(gl!.ARRAY_BUFFER, node.mesh.normal);
      gl!.vertexAttribPointer(at.normal, 3, gl!.FLOAT, false, 0, 0);
      gl!.bindBuffer(gl!.ELEMENT_ARRAY_BUFFER, node.mesh.index);
      gl!.uniformMatrix4fv(un.uModel, false, model);
      gl!.uniform3fv(un.uColor, outline ? INK : node.color);
      gl!.uniform1f(un.uGlow, outline ? 1 : node.glow ?? 0);
      gl!.uniform1f(un.uPush, outline ? node.push ?? 0.05 : 0);
      gl!.uniform1f(un.uFog, !outline && node.fog ? 1 : 0);
      if (node.fog) gl!.uniform1f(un.uNear, node.fog.near);
      gl!.drawElements(gl!.TRIANGLES, node.mesh.count, gl!.UNSIGNED_SHORT, 0);
    }
    for (const child of node.children) draw(child, model, outline);
  }

  let mood: Mood = "idle";
  const pose: Pose = {...REST};
  let last = performance.now(), frame = 0, alive = true;
  const start = last;
  let moodStart = start;

  function apply(now: number) {
    const t = (now - start) / 1000;
    const p = (key: string) => pose[key];
    root.pos[1] = p("bodyY");
    root.rot[2] = p("lean");
    head.rot = [p("headX"), p("headY"), p("headZ")];
    const blink = !still && t % 3.4 < 0.12 ? 0.12 : 1;
    eyes.forEach((item, i) => {
      item.pos[0] = (i ? 0.38 : -0.38) + p("eyeX");
      item.pos[1] = 1.1 + p("eyeY");
      item.scale = [1, pose.eyeOpen * blink, 1];
      item.visible = pose.joy < 0.5;
    });
    joyEyes.forEach((item, i) => { item.visible = pose.joy >= 0.5; item.pos[0] = (i ? 0.38 : -0.38) + p("eyeX"); });
    brows.forEach((item, i) => { item.visible = pose.brow >= 0.5; item.pos[0] = (i ? 0.38 : -0.38) + p("eyeX"); });
    mouths.forEach((item, i) => { item.visible = Math.round(pose.mouth) === i; });
    lamp.glow = Math.min(1, Math.max(0, p("lamp")));
    // Lâmpada apagada (robô dormindo): cinza e sem os risquinhos de luz.
    rays.forEach(item => { item.visible = p("lamp") > 0.15; });
    lamp.color = [GOLD[0] + 0.04 * lamp.glow, GOLD[1] + 0.15 * lamp.glow, GOLD[2] + 0.35 * Math.max(0, p("lamp") - 0.6)];
    if (p("lamp") < 0.05) lamp.color = [0.82, 0.85, 0.9];
    for (const [limb, key] of [[right, "r"], [left, "l"]] as const) {
      limb.shoulder.rot = [-p(`${key}Front`), 0, limb.side * p(`${key}Up`)];
      limb.elbow.rot = [-p(`${key}Curl`), 0, limb.side * p(`${key}Bend`)];
      limb.hand.rot = [0, p(`${key}Twist`), 0];
      limb.digits.forEach((digit, i) => { digit.rot = [-p(`${key}F${i}`), 0, 0]; });
      limb.thumb.rot = [-0.2 * p(`${key}Thumb`), 0, -limb.side * (1.1 - 0.7 * p(`${key}Thumb`))];
    }
  }

  // ----- Modo de sinais -----
  let signing: { motion: SignMotion; clock?: () => number | null; time: number } | null = null;
  let signSpeed = 1;
  // Qual mão fica na frente quando as duas se cruzam (1: a direita da pessoa) e o tamanho
  // relativo das mãos, suavizado: a mão mais perto da câmera aparece maior no vídeo.
  let frontSlot: 0 | 1 = 1, lead = 0, crossing = 0;
  const palmSize = (p: Vec3[]) =>
    Math.hypot(...sub(p[5], p[0])) + Math.hypot(...sub(p[17], p[0])) + Math.hypot(...sub(p[17], p[5])) + Math.hypot(...sub(p[9], p[0]));
  const circle = (points: Vec3[]) => {
    const x = points.reduce((sum, p) => sum + p[0], 0) / points.length, y = points.reduce((sum, p) => sum + p[1], 0) / points.length;
    return {x, y, r: Math.max(...points.map(p => Math.hypot(p[0] - x, p[1] - y)))};
  };

  // Mãos que se cruzam: a profundidade entre elas não vem no vídeo, e no mesmo plano os
  // dedos de uma atravessam a outra. A mão da frente avança até ficar inteira à frente da
  // outra. A ordem é decidida antes de as mãos se encontrarem e não muda durante o cruzamento.
  function separate(hands: (Vec3[] | null)[], seconds: number) {
    const [leftHand, rightHand] = hands;
    crossing = 0;
    if (!leftHand || !rightHand) return;
    const a = circle(leftHand), b = circle(rightHand);
    const gap = Math.hypot(a.x - b.x, a.y - b.y) - a.r - b.r;
    const over = Math.min(1, Math.max(0, (0.3 - gap) / 0.3));      // 0: longe; 1: os contornos se tocam
    if (over === 0) {
      const ratio = Math.log(palmSize(rightHand) / palmSize(leftHand));
      lead += (ratio - lead) * (seconds ? 1 - Math.exp(-Math.min(0.1, seconds) * 5) : 1);
      if (lead > 0.14) frontSlot = 1; else if (lead < -0.14) frontSlot = 0;
    }
    const front = hands[frontSlot]!, back = hands[1 - frontSlot]!;
    const need = Math.max(...back.map(p => p[2])) + 0.14 - Math.min(...front.map(p => p[2]));
    const push = Math.max(0, need) * over;
    crossing = over;
    for (const p of front) p[2] += push;
  }

  // Pontos de uma mão no instante pedido, já no espaço do robô; null quando a mão não foi rastreada.
  function handAt(motion: SignMotion, slot: 0 | 1, time: number): Vec3[] | null {
    const position = Math.min(Math.max(time * motion.fps, 0), motion.frames.length - 1);
    const i = Math.floor(position), w = position - i;
    const a = motion.frames[i][slot], b = motion.frames[Math.min(i + 1, motion.frames.length - 1)][slot];
    const from = a ?? b, to = b ?? a;
    if (!from || !to) return null;
    const raw: Vec3[] = [];
    for (let k = 0; k < 21; k++) {
      raw.push([0, 1, 2].map(c => (from[k * 3 + c] * (1 - w) + to[k * 3 + c] * w) * motion.unit) as Vec3);
    }
    if (raw.every(p => p[2] === raw[0][2])) lift(raw, palmRef(motion, slot), slot);
    // Uma escala só para tudo: as mãos mantêm a forma, o tamanho e a distância entre elas.
    // O nariz da pessoa cai no meio do rosto do robô; como o tronco dele é curto, o que a
    // pessoa faz na altura do peito aparece na altura da barriga dele.
    const anchor = FACE_Y - (motion.head || 0.54) * SIGN_SCALE;
    // A profundidade vem do MediaPipe em relação à palma de cada mão; entre as mãos ela é
    // desconhecida, então a mão direita da pessoa fica um pouco à frente.
    const depth = PALM.reduce((sum, k) => sum + raw[k][2], 0) / PALM.length, plane = HAND_Z + (slot === 1 ? 0.12 : -0.12);
    const points = raw.map(p => [p[0] * SIGN_SCALE, anchor - p[1] * SIGN_SCALE, plane - (p[2] - depth) * SIGN_SCALE] as Vec3);
    // A mão inteira vai para a frente se algum ponto entraria no rosto ou no tronco.
    const push = Math.max(0, ...points.map(p => {
      const height = Math.max(0, Math.min(1, (p[1] - 1.85) / 0.4));
      return 0.78 + 0.27 * height * height * (3 - 2 * height) - p[2];
    }));
    for (const p of points) p[2] += push;
    return points;
  }

  function poseSignArm(arm: typeof signArms[number], target: Vec3[], ease: number) {
    arm.shown.forEach((p, k) => { for (let c = 0; c < 3; c++) p[c] += (target[k][c] - p[c]) * ease; });
    const points = arm.shown;
    for (const item of arm.tubes) item.part.matrix = between(points[item.a], points[item.b]);
    for (const item of arm.balls) item.part.pos = points[item.at];
    // Cotovelo: dobra para fora e para baixo; o braço estica o quanto for preciso para alcançar o pulso.
    const wrist = points[0], reach = sub(wrist, arm.shoulder), distance = Math.hypot(...reach) || 1e-3;
    const length = Math.max(0.8, distance * 0.515), axis = unit(reach);
    let pole: Vec3 = [arm.side * 0.9, -1, 0.1];
    const along = dot(pole, axis);
    pole = unit([pole[0] - axis[0] * along, pole[1] - axis[1] * along, pole[2] - axis[2] * along]);
    const lift = Math.sqrt(Math.max(0, length * length - distance * distance / 4));
    const elbow: Vec3 = [0, 1, 2].map(c => (arm.shoulder[c] + wrist[c]) / 2 + pole[c] * lift) as Vec3;
    arm.elbow.pos = elbow;
    arm.upperArm.matrix = between(arm.shoulder, elbow);
    arm.foreArm.matrix = between(elbow, wrist);
    // Palma: do lado de dentro da mão, um pouco à frente dos ossos.
    const inward = unit(cross(sub(points[5], points[0]), sub(points[17], points[0])));
    const normal: Vec3 = arm.side === 1 ? [-inward[0], -inward[1], -inward[2]] : inward;
    const corners = [0, 1, 5, 9, 13, 17].map(k => points[k]);
    const middle = [0, 1, 2].map(c => corners.reduce((sum, p) => sum + p[c], 0) / corners.length);
    const positions = new Float32Array(18), normals = new Float32Array(18);
    corners.forEach((p, k) => {
      for (let c = 0; c < 3; c++) {
        positions[k * 3 + c] = middle[c] + (p[c] - middle[c]) * 0.94 + normal[c] * 0.108;
        normals[k * 3 + c] = normal[c];
      }
    });
    gl!.bindBuffer(gl!.ARRAY_BUFFER, arm.pad.position);
    gl!.bufferSubData(gl!.ARRAY_BUFFER, 0, positions);
    gl!.bindBuffer(gl!.ARRAY_BUFFER, arm.pad.normal);
    gl!.bufferSubData(gl!.ARRAY_BUFFER, 0, normals);
  }

  function applySign(seconds: number) {
    const on = signing !== null;
    right.shoulder.visible = left.shoulder.visible = !on;
    for (const arm of signArms) arm.group.visible = on;
    if (!signing) return;
    const { motion } = signing;
    const length = motion.frames.length / motion.fps;
    const clocked = signing.clock?.() ?? null;
    const previous = signing.time;
    if (clocked !== null) signing.time = clocked - motion.start;
    else signing.time = (signing.time + seconds * signSpeed) % (length + 0.7);    // pausa curta antes de repetir
    if (signing.time < previous) {
      frontSlot = 1;
      lead = 0;
    }
    const ease = 1 - Math.exp(-Math.min(0.1, seconds) * 24);
    const hands = [0, 1].map(slot => handAt(motion, slot as 0 | 1, signing!.time));
    separate(hands, seconds);
    signArms.forEach((arm, slot) => poseSignArm(arm, hands[slot] ?? arm.rest, seconds ? ease : 1));
    const nearest = signArms.map(arm => Math.max(...arm.shown.map(p => p[2])));
    signArms.forEach((arm, slot) => {
      arm.fog.near = slot === frontSlot ? nearest[slot] : nearest[slot] + Math.max(0, nearest[frontSlot] - nearest[slot]) * crossing;
    });
  }

  function tick(now: number) {
    if (!alive) return;
    frame = requestAnimationFrame(tick);
    if (document.hidden) { last = now; return; }
    const seconds = (now - last) / 1000;
    const ease = still ? 1 : 1 - Math.exp(-Math.min(0.1, seconds) * 9);
    last = now;
    const target = {...REST, ...POSES[mood]};
    if (!still && !signing) {
      const offsets = motion(mood, (now - moodStart) / 1000);
      for (const key in offsets) target[key] += offsets[key];
    }
    for (const key in target) pose[key] += (target[key] - pose[key]) * (key === "mouth" || key === "joy" || key === "brow" ? 1 : ease);
    render(now, seconds);
  }

  function render(now: number, seconds: number) {
    resize();
    apply(now);
    applySign(seconds);
    gl!.clear(gl!.COLOR_BUFFER_BIT | gl!.DEPTH_BUFFER_BIT);
    gl!.uniformMatrix4fv(un.uView, false, view);
    gl!.uniform3fv(un.uEye, eye);
    const identity = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
    // Contorno: a mesma forma um pouco maior, vista por dentro, na cor do traço.
    gl!.enable(gl!.CULL_FACE);
    gl!.cullFace(gl!.FRONT);
    draw(root, identity, true);
    gl!.disable(gl!.CULL_FACE);
    draw(root, identity, false);
  }
  if (!manual) frame = requestAnimationFrame(tick);

  return {
    setMood(next) {
      if (next !== mood) moodStart = performance.now();
      mood = next;
    },
    snapshot(next, extra = {}) {
      Object.assign(pose, REST, POSES[next], extra);
      render(start, 0);
      return canvas.toDataURL("image/png");
    },
    setSign(motion, clock) {
      signing = motion && motion.frames.length ? {motion: stabilizeMotion(motion), clock, time: 0} : null;
      frontSlot = 1;
      lead = 0;
      // Inclui as pontas dos dedos abaixo da cintura, mesmo em telas largas.
      eye[1] = signing ? 2.13 : 2.5;
      frameHalf = signing ? [3.36, 2.85] : [2.8, 2.7];
      for (const arm of signArms) arm.shown = arm.rest.map(p => [...p] as Vec3);
    },
    setSignSpeed(speed) { signSpeed = speed; },
    dispose() {
      alive = false;
      cancelAnimationFrame(frame);
      // O contexto fica com o canvas: o React pode montar de novo no mesmo elemento.
      gl.deleteProgram(program);
    },
  };
}
