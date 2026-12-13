// O robô da LibrAI em 3D, desenhado com WebGL puro (sem biblioteca): formas simples
// montadas num esqueleto e animadas por poses. Ele não faz sinais de Libras, para não
// ensinar um sinal mal formado; os sinais vêm sempre dos vídeos com pessoas. O robô
// reage, chama a atenção e mostra para onde olhar, tudo sem som.

export type Mood =
  | "idle" | "wave" | "point-left" | "point-right" | "count3" | "count2" | "count1"
  | "watch" | "think" | "cheer" | "encourage";

type Vec3 = [number, number, number];
interface Mesh { position: WebGLBuffer; normal: WebGLBuffer; index: WebGLBuffer; count: number }
interface Part {
  mesh?: Mesh; color?: Vec3; glow?: number; outline?: boolean; visible?: boolean;
  pos: Vec3; rot: Vec3; scale?: Vec3; children: Part[];
}

const INK: Vec3 = [0.07, 0.16, 0.35];
const BODY: Vec3 = [0.25, 0.5, 0.82];
const LIGHT: Vec3 = [0.36, 0.59, 0.88];
const SCREEN: Vec3 = [0.65, 0.82, 0.96];
const GOLD: Vec3 = [0.96, 0.75, 0.23];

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
const sign = (v: number) => Math.abs(v) < 1e-6 ? 0 : Math.sign(v);

const ellipsoid = (gl: WebGLRenderingContext, rx: number, ry: number, rz: number) =>
  shape(gl, n => ({p: [n[0] * rx, n[1] * ry, n[2] * rz], n: unit([n[0] / rx, n[1] / ry, n[2] / rz])}));
// Cápsula que nasce na origem e desce pelo eixo Y: braços, pernas e dedos giram pela ponta de cima.
const capsule = (gl: WebGLRenderingContext, radius: number, length: number) =>
  shape(gl, n => ({p: [n[0] * radius, n[1] * radius - (n[1] < -1e-6 ? length : 0), n[2] * radius], n}), 10, 14);
const roundedBox = (gl: WebGLRenderingContext, w: number, h: number, d: number, r: number) =>
  shape(gl, n => ({p: [sign(n[0]) * (w / 2 - r) + n[0] * r, sign(n[1]) * (h / 2 - r) + n[1] * r, sign(n[2]) * (d / 2 - r) + n[2] * r], n}), 16, 24);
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
uniform vec3 uColor, uEye; uniform float uGlow;
varying vec3 vNormal; varying vec3 vPos;
void main() {
  vec3 n = normalize(vNormal), l = normalize(vec3(0.35, 0.8, 0.6)), v = normalize(uEye - vPos);
  float shade = mix(0.66, 1.0, smoothstep(-0.2, 0.4, dot(n, l)));
  float shine = pow(max(dot(reflect(-l, n), v), 0.0), 26.0) * 0.22;
  float rim = pow(1.0 - max(dot(n, v), 0.0), 3.0) * 0.16;
  gl_FragColor = vec4(mix(uColor * shade + shine + rim, uColor, uGlow), 1.0);
}`;

// ---------- Poses: cada canal é um ângulo ou medida que o robô persegue com suavidade ----------
type Pose = Record<string, number>;
const REST: Pose = {
  bodyY: 0, lean: 0, headX: 0, headY: 0, headZ: 0, eyeX: 0, eyeY: 0, eyeOpen: 1, mouth: 0, lamp: 0.35,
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
  cheer: {rUp: 2.45, lUp: 2.45, rBend: 0.35, lBend: 0.35, rFront: 0.4, lFront: 0.4, ...fingers("r", 4), ...fingers("l", 4), mouth: 1, lamp: 1.5},
  // "Vamos de novo": punhos fechados à frente do peito, balançando.
  encourage: {rUp: 0.3, lUp: 0.3, rCurl: 2.0, lCurl: 2.0, ...fingers("r", 0), ...fingers("l", 0), mouth: 0, lamp: 0.9},
};

// Movimento contínuo de cada estado, somado à pose.
function motion(mood: Mood, t: number): Pose {
  const breath: Pose = {bodyY: 0.035 * Math.sin(t * 1.7), headZ: 0.03 * Math.sin(t * 0.8)};
  switch (mood) {
    case "wave": return {...breath, rBend: 0.42 * Math.sin(t * 8)};
    case "point-left": return {...breath, lUp: 0.07 * Math.sin(t * 6)};
    case "point-right": return {...breath, rUp: 0.07 * Math.sin(t * 6)};
    case "count3": case "count2": case "count1": return {...breath, lamp: 0.4 * Math.sin(t * 9)};
    case "think": return {...breath, rBend: 0.12 * Math.sin(t * 5), lamp: 0.5 * Math.sin(t * 10)};
    // Palmas em Libras: as duas mãos no alto, girando.
    case "cheer": return {bodyY: 0.32 * Math.abs(Math.sin(t * 5.5)), rTwist: 0.8 * Math.sin(t * 15), lTwist: 0.8 * Math.sin(t * 15 + 1), headZ: 0.08 * Math.sin(t * 5.5)};
    case "encourage": return {bodyY: 0.08 * Math.abs(Math.sin(t * 4.5)), headX: 0.1 * Math.sin(t * 4.5), rCurl: 0.18 * Math.sin(t * 9), lCurl: 0.18 * Math.sin(t * 9)};
    default: return breath;
  }
}

export interface Mascot { setMood(mood: Mood): void; dispose(): void }

// Monta o robô no canvas. Devolve null se o navegador não oferecer WebGL.
export function createMascot(canvas: HTMLCanvasElement, still = false): Mascot | null {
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
  const un = Object.fromEntries(["uView", "uModel", "uPush", "uColor", "uEye", "uGlow"].map(name => [name, gl.getUniformLocation(program, name)]));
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
  const eyeMesh = ellipsoid(gl, 0.12, 0.19, 0.05);
  const eyes = [part(eyeMesh, INK, [-0.38, 1.1, 0.88], flat), part(eyeMesh, INK, [0.38, 1.1, 0.88], flat)];
  const mouths = [
    part(arc(gl, 0.3, 0.045, Math.PI * 1.15, Math.PI * 1.85), INK, [0, 0.95, 0.88], flat),       // sorriso
    part(ellipsoid(gl, 0.25, 0.17, 0.04), INK, [0, 0.68, 0.88], flat),                         // boca aberta, feliz
    part(ellipsoid(gl, 0.1, 0.12, 0.04), INK, [0, 0.68, 0.88], flat),                          // "oh"
  ];
  const lamp = part(ellipsoid(gl, 0.3, 0.3, 0.3), GOLD, [0, 2.38, 0]);
  const ear = roundedBox(gl, 0.34, 0.7, 0.5, 0.14);
  head.children.push(
    part(roundedBox(gl, 2.5, 1.8, 1.6, 0.65), BODY, [0, 1.0, 0]),
    part(roundedBox(gl, 1.9, 1.25, 0.3, 0.14), SCREEN, [0, 1.0, 0.72], {outline: false}),
    part(ear, LIGHT, [-1.36, 1.0, 0]), part(ear, LIGHT, [1.36, 1.0, 0]),
    part(capsule(gl, 0.08, 0.25), LIGHT, [0, 2.15, 0]), lamp, ...eyes, ...mouths,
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
  const root = part(undefined, undefined, [0, 0, 0]);
  root.children.push(body, ...legs, neck, head, right.shoulder, left.shoulder);

  const eye: Vec3 = [0, 2.5, 14];
  let view = new Float32Array(16);
  function resize() {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(1, Math.round(canvas.clientWidth * ratio)), height = Math.max(1, Math.round(canvas.clientHeight * ratio));
    if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
    gl!.viewport(0, 0, width, height);
    // Enquadra o robô inteiro (5,6 de altura por 5,4 de largura) em qualquer proporção.
    const aspect = width / height, fov = 2 * Math.atan(Math.max(2.8, 2.7 / aspect) / eye[2]);
    const camera = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -eye[0], -eye[1], -eye[2], 1]);
    view = multiply(perspective(fov, aspect, 1, 40), camera);
  }

  function draw(node: Part, parent: Mat, outline: boolean) {
    if (node.visible === false) return;
    const model = multiply(parent, local(node));
    if (node.mesh && node.color && (!outline || node.outline)) {
      gl!.bindBuffer(gl!.ARRAY_BUFFER, node.mesh.position);
      gl!.vertexAttribPointer(at.pos, 3, gl!.FLOAT, false, 0, 0);
      gl!.bindBuffer(gl!.ARRAY_BUFFER, node.mesh.normal);
      gl!.vertexAttribPointer(at.normal, 3, gl!.FLOAT, false, 0, 0);
      gl!.bindBuffer(gl!.ELEMENT_ARRAY_BUFFER, node.mesh.index);
      gl!.uniformMatrix4fv(un.uModel, false, model);
      gl!.uniform3fv(un.uColor, outline ? INK : node.color);
      gl!.uniform1f(un.uGlow, outline ? 1 : node.glow ?? 0);
      gl!.uniform1f(un.uPush, outline ? 0.05 : 0);
      gl!.drawElements(gl!.TRIANGLES, node.mesh.count, gl!.UNSIGNED_SHORT, 0);
    }
    for (const child of node.children) draw(child, model, outline);
  }

  let mood: Mood = "idle";
  const pose: Pose = {...REST};
  let last = performance.now(), frame = 0, alive = true;
  const start = last;

  function apply(now: number) {
    const t = (now - start) / 1000;
    const wobble = still ? {} : motion(mood, t);
    const p = (key: string) => pose[key] + (wobble[key] ?? 0);
    root.pos[1] = p("bodyY");
    root.rot[2] = p("lean");
    head.rot = [p("headX"), p("headY"), p("headZ")];
    const blink = !still && t % 3.4 < 0.12 ? 0.12 : 1;
    eyes.forEach((item, i) => {
      item.pos[0] = (i ? 0.38 : -0.38) + p("eyeX");
      item.pos[1] = 1.1 + p("eyeY");
      item.scale = [1, pose.eyeOpen * blink, 1];
    });
    mouths.forEach((item, i) => { item.visible = Math.round(pose.mouth) === i; });
    lamp.glow = Math.min(1, Math.max(0, p("lamp")));
    lamp.color = [GOLD[0] + 0.04 * lamp.glow, GOLD[1] + 0.15 * lamp.glow, GOLD[2] + 0.35 * Math.max(0, p("lamp") - 0.6)];
    for (const [limb, key] of [[right, "r"], [left, "l"]] as const) {
      limb.shoulder.rot = [-p(`${key}Front`), 0, limb.side * p(`${key}Up`)];
      limb.elbow.rot = [-p(`${key}Curl`), 0, limb.side * p(`${key}Bend`)];
      limb.hand.rot = [0, p(`${key}Twist`), 0];
      limb.digits.forEach((digit, i) => { digit.rot = [-p(`${key}F${i}`), 0, 0]; });
      limb.thumb.rot = [-0.2 * p(`${key}Thumb`), 0, -limb.side * (1.1 - 0.7 * p(`${key}Thumb`))];
    }
  }

  function tick(now: number) {
    if (!alive) return;
    frame = requestAnimationFrame(tick);
    if (document.hidden) { last = now; return; }
    const ease = still ? 1 : 1 - Math.exp(-Math.min(0.1, (now - last) / 1000) * 9);
    last = now;
    const target = {...REST, ...POSES[mood]};
    for (const key in target) pose[key] += (target[key] - pose[key]) * (key === "mouth" ? 1 : ease);
    resize();
    apply(now);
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
  frame = requestAnimationFrame(tick);

  return {
    setMood(next) { mood = next; },
    dispose() {
      alive = false;
      cancelAnimationFrame(frame);
      // O contexto fica com o canvas: o React pode montar de novo no mesmo elemento.
      gl.deleteProgram(program);
    },
  };
}
