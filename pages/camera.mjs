import { makeClassifier, normalizeHand } from "./predict.mjs";

// Webcam practice shared by the child flow. Frames stay in the browser.
// The caller receives structured feedback and decides how to show it.
const handsBase = new URL("./assets/hands/", import.meta.url);
let runtime;
let classifier;
let active;

function loadRuntime() {
  if (window.Hands) return Promise.resolve();
  return runtime ??= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = new URL("hands.js", handsBase);
    script.onload = resolve;
    script.onerror = () => {
      script.remove();
      runtime = null;
      reject(new Error("MediaPipe indisponível"));
    };
    document.head.append(script);
  });
}

async function modelFile(file) {
  const response = await fetch(new URL("./assets/mlp/" + file, import.meta.url));
  if (!response.ok) throw new Error("Falha ao carregar o classificador");
  return response;
}

async function loadClassifier() {
  const [meta, data] = await Promise.all([modelFile("model.json"), modelFile("weights.bin")]);
  return makeClassifier(await meta.json(), new Float32Array(await data.arrayBuffer()));
}

// Hints describe the target shape; a label alone cannot diagnose finger positions.
const pairHints = {
  U: {D: "No U, levante o indicador e o médio juntos.", V: "Para fazer U, aproxime os dois dedos levantados."},
  V: {U: "Para fazer V, separe o indicador e o médio.", D: "Levante o indicador e o médio e deixe um espaço entre eles."},
  D: {U: "No D, só o indicador aponta para cima.", V: "Deixe só o indicador apontando para cima, como na referência de D."},
  A: {B: "No A, feche os dedos e deixe o polegar ao lado da mão."},
  B: {A: "No B, estique os quatro dedos juntos e dobre o polegar sobre a palma."},
  C: {E: "No C, deixe um espaço entre o polegar e os outros dedos, como se segurasse um copo."},
};

// Feedback kinds: loading, no-hand, hold, match, shape, off, error.
function report(session, kind, message, extra = {}) {
  if (active !== session && kind !== "off" && kind !== "error") return;
  const key = kind + message;
  if (session.lastReport === key) return;
  session.lastReport = key;
  session.onFeedback({kind, message, ...extra});
}

function handleResult(session, result) {
  if (active !== session) return;
  const points = result.multiHandLandmarks?.[0];
  const prediction = points && classifier(normalizeHand(points));
  const letter = prediction && prediction.score >= 0.65 ? prediction.letter : null;
  session.count = letter && letter === session.last ? session.count + 1 : 1;
  session.last = letter;
  if (!points) report(session, "no-hand", "Mostre a mão direita inteira para a câmera.");
  else if (!letter || session.count < 3) report(session, "hold", "Mantenha a mão parada por um instante.");
  else if (letter === session.target) report(session, "match", "Isso! O modelo reconheceu a letra " + letter + ".", {letter});
  else {
    const hint = pairHints[session.target]?.[letter];
    report(session, "shape", hint || "Observe a referência de " + session.target + " e a posição dos dedos.", {letter});
  }
}

export function isCameraOn() {
  return Boolean(active);
}

export function setTarget(letter) {
  if (!active) return;
  active.target = letter;
  active.last = null;
  active.count = 0;
  active.lastReport = null;
}

export function stopCamera(message = "A câmera está desligada.", kind = "off") {
  const session = active;
  if (!session) return Promise.resolve();
  active = null;
  cancelAnimationFrame(session.frame);
  session.stream?.getTracks().forEach(track => track.stop());
  session.video.srcObject = null;
  report(session, kind, message);
  if (!session.hands) return Promise.resolve();
  return Promise.resolve(session.work).catch(() => {}).then(() => session.hands.close()).catch(() => {});
}

export async function startCamera(video, target, onFeedback) {
  await stopCamera();
  const session = {count: 0, video, target, onFeedback};
  active = session;
  report(session, "loading", "Aguardando permissão para usar a câmera…");
  try {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error("camera-unavailable");
    const stream = await navigator.mediaDevices.getUserMedia({video:{facingMode:"user", width:{ideal:640}, height:{ideal:480}}, audio:false});
    if (active !== session) { stream.getTracks().forEach(t => t.stop()); return; }
    session.stream = stream;
    stream.getVideoTracks()[0].addEventListener("ended", () => {
      if (active === session) stopCamera("A câmera foi desconectada. Conecte-a e tente novamente.", "error");
    });
    video.srcObject = stream;
    report(session, "loading", "Carregando o modelo no navegador…");
    const [, , loaded] = await Promise.all([video.play(), loadRuntime(), classifier || loadClassifier()]);
    if (active !== session) return;
    classifier = loaded;
    const hands = new window.Hands({locateFile: file => new URL(file, handsBase).href});
    session.hands = hands;
    hands.setOptions({maxNumHands:1, modelComplexity:1, selfieMode:false, minDetectionConfidence:0.5, minTrackingConfidence:0.5});
    hands.onResults(result => handleResult(session, result));
    session.work = hands.initialize();
    await session.work;
    async function frame() {
      if (active !== session) return;
      try {
        if (video.readyState >= 2 && video.currentTime !== session.time) {
          session.time = video.currentTime;
          session.work = hands.send({image:video});
          await session.work;
        }
        if (active === session) session.frame = requestAnimationFrame(frame);
      } catch {
        if (active === session) stopCamera("Não foi possível processar a câmera. Tente novamente em um navegador com WebGL.", "error");
      }
    }
    await frame();
  } catch (error) {
    if (active !== session) return;
    if (error.name === "NotAllowedError") stopCamera("Permita o acesso à câmera no navegador e tente novamente.", "error");
    else if (error.name === "NotFoundError" || error.name === "NotReadableError") stopCamera("Verifique se há uma câmera disponível e tente novamente.", "error");
    else if (error.message === "camera-unavailable") stopCamera("A câmera precisa de HTTPS ou localhost e de um navegador compatível.", "error");
    else stopCamera("Não foi possível iniciar o modelo. Verifique a conexão e o suporte a WebGL e tente novamente.", "error");
  }
}

window.addEventListener("pagehide", () => stopCamera());
document.addEventListener("visibilitychange", () => { if (document.hidden) stopCamera(); });
