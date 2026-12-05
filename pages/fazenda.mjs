import { startCamera, stopCamera, isCameraOn } from "./camera.mjs";

// Child flow (Posicionamento, pp. 5–6): trail → session of up to 3 signs →
// Ver, Reconhecer, Fazer junto for each sign → at trail end, the bridge to
// written Portuguese and the family mission. Portuguese text addresses the adult;
// the child follows icons, images and the sign animations.

const trails = [
  {
    id: "fazenda", name: "Fazenda", icon: "🐮", available: true,
    signs: [
      {id: "A", word: "ABELHA", icon: "🐝"},
      {id: "B", word: "BOI", icon: "🐂"},
      {id: "C", word: "CAVALO", icon: "🐴"},
      {id: "D", word: "DINOSSAURO", icon: "🦕"},
      {id: "E", word: "ELEFANTE", icon: "🐘"},
    ],
    mission: "Procurem juntos um animal da Fazenda num livro, desenho ou brinquedo e façam a letra inicial do nome dele.",
  },
  {id: "acordar", name: "Acordar", icon: "☀️", signs: ["BOM DIA", "ACORDAR", "ROUPA"], mission: "Dizer BOM DIA quando a criança acordar."},
  {id: "jantar", name: "Jantar", icon: "🍽️", signs: ["COMER", "ÁGUA", "MAIS", "ACABOU"], mission: "Usar ÁGUA durante o jantar."},
  {id: "dormir", name: "Hora de dormir", icon: "🌙", signs: ["BANHO", "DORMIR", "TE AMO"], mission: "Sinalizar TE AMO antes de dormir."},
  {id: "casa", name: "Casa", icon: "🏠", signs: ["MESA", "CAMA", "PORTA", "COPO"], mission: "Apontar e sinalizar três objetos da casa."},
  {id: "escola", name: "Escola", icon: "🎒", signs: ["ESCOLA", "AMIGO", "BRINCAR"], mission: "Perguntar como foi a escola usando os sinais."},
];
const SESSION_SIZE = 3;
const STEPS = ["ver", "reconhecer", "fazer"];
const $ = id => document.getElementById(id);
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

// ---------- Progress, kept only on this device ----------
const STORE = "librai.trilhas.v1";
let saved = load();
function load() {
  try { return JSON.parse(localStorage.getItem(STORE)) || {signs: {}, mission: null}; }
  catch { return {signs: {}, mission: null}; }
}
function persist() {
  try { localStorage.setItem(STORE, JSON.stringify(saved)); } catch { /* private mode: progress lasts the visit */ }
}
function mark(signId, step, value = true) {
  saved.signs[signId] = {...saved.signs[signId], [step]: value};
  persist();
}
const done = sign => Boolean(saved.signs[sign.id]?.fazer);
const today = () => new Date().toLocaleDateString("sv");

// ---------- Small DOM helpers ----------
function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (key === "class") node.className = value;
    else if (key === "on") for (const [type, fn] of Object.entries(value)) node.addEventListener(type, fn);
    else if (key in node && !key.includes("-")) node[key] = value;
    else node.setAttribute(key, value);
  }
  node.append(...children.filter(child => child != null && child !== false));
  return node;
}
const button = (props, ...children) => el("button", {type: "button", ...props}, ...children);
const shuffle = items => {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
};

// ---------- Sign animation: repeat, slow motion, reduced motion ----------
const blobs = new Map();
async function freshUrl(file) {
  // A new object URL restarts the GIF from its first frame without downloading it again.
  if (!blobs.has(file)) blobs.set(file, fetch("./assets/" + file).then(r => r.blob()));
  return URL.createObjectURL(await blobs.get(file));
}

function signPlayer(sign, {size = "large", controls = true} = {}) {
  let playing = !reducedMotion.matches;
  let slow = false;
  let objectUrl;
  const img = el("img", {alt: "Sinal da letra " + sign.id, class: "sign-img"});
  const playToggle = button({class: "round small", "aria-pressed": String(playing), on: {click: () => { playing = !playing; show(); }}});
  const slowToggle = button({class: "round small", "aria-pressed": "false", "aria-label": "Câmera lenta", title: "Câmera lenta",
    on: {click: () => { slow = !slow; playing = true; show(true); }}}, "🐢");
  const repeat = button({class: "round small", "aria-label": "Repetir o sinal", title: "Repetir",
    on: {click: () => { playing = true; show(true); }}}, "🔁");
  async function show(restart = false) {
    playToggle.textContent = playing ? "⏸" : "▶";
    playToggle.setAttribute("aria-label", playing ? "Pausar o sinal" : "Mostrar o movimento do sinal");
    playToggle.setAttribute("aria-pressed", String(playing));
    slowToggle.setAttribute("aria-pressed", String(slow));
    const file = sign.id + (playing ? (slow ? ".lento.gif" : ".gif") : ".webp");
    if (!playing || !restart) { img.src = "./assets/" + file; return; }
    const url = await freshUrl(file);
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    objectUrl = url;
    img.src = url;
  }
  show();
  const frame = el("figure", {class: "sign-frame " + size}, img);
  if (!controls) {
    frame.append(el("div", {class: "player-controls"}, playToggle, repeat));
    return frame;
  }
  frame.append(el("div", {class: "player-controls"}, playToggle, repeat, slowToggle));
  return frame;
}

// ---------- Celebration ----------
function celebrate() {
  if (reducedMotion.matches) return;
  const layer = $("confetti");
  const colors = ["#f5be3a", "#1d458d", "#ffdb7b", "#468159", "#e5733a", "#9bc9ef"];
  for (let i = 0; i < 36; i++) {
    const piece = el("i");
    piece.style.left = Math.random() * 100 + "%";
    piece.style.background = colors[i % colors.length];
    piece.style.animationDelay = Math.random() * .25 + "s";
    piece.style.setProperty("--drift", (Math.random() * 160 - 80) + "px");
    layer.append(piece);
  }
  setTimeout(() => layer.replaceChildren(), 1700);
}

// ---------- Trail map and family area ----------
function renderMap() {
  $("trails").replaceChildren(...trails.map(trail => {
    if (!trail.available) {
      return el("li", {class: "trail locked"},
        el("span", {class: "trail-icon", "aria-hidden": "true"}, trail.icon),
        el("strong", {}, trail.name),
        el("small", {}, "Em breve · " + trail.signs.join(", ")),
        el("small", {class: "trail-mission"}, "Missão: " + trail.mission));
    }
    const count = trail.signs.filter(done).length;
    const complete = count === trail.signs.length;
    return el("li", {class: "trail"},
      button({class: "trail-button", "aria-label": trail.name + ", " + count + " de " + trail.signs.length + " sinais. " + (complete ? "Jogar de novo" : count ? "Continuar" : "Começar"),
        on: {click: () => startSession(trail)}},
        el("span", {class: "trail-icon", "aria-hidden": "true"}, trail.icon),
        el("strong", {}, trail.name),
        el("span", {class: "trail-dots", "aria-hidden": "true"}, ...trail.signs.map(sign => el("i", {class: done(sign) ? "on" : ""}))),
        el("span", {class: "trail-go", "aria-hidden": "true"}, complete ? "🔁" : "▶")));
  }));
  renderFamily();
}

function renderFamily() {
  const mission = saved.mission;
  const box = $("family-mission");
  box.replaceChildren();
  if (mission && mission.used == null) {
    const trail = trails.find(t => t.id === mission.trail);
    const card = missionCard(trail);
    if (mission.date !== today()) {
      card.append(el("p", {class: "checkin"}, el("strong", {}, "Vocês conseguiram fazer a missão?"),
        button({class: "primary", on: {click: () => answer(true)}}, "Sim, usamos"),
        button({on: {click: () => answer(false)}}, "Ainda não")));
    }
    box.append(card);
  } else if (mission) {
    box.append(el("p", {class: "note"}, mission.used ? "Última missão: vocês usaram os sinais em casa. 🎉" : "Última missão: ainda não deu. Tudo bem, ela volta no fim da próxima trilha."));
  }
  function answer(used) {
    saved.mission.used = used;
    persist();
    renderFamily();
  }

  const fazenda = trails[0];
  const levels = [["ver", "Viu"], ["reconhecer", "Reconheceu"], ["fazer", "Fez"]];
  $("family-progress").replaceChildren(el("table", {class: "progress-table"},
    el("caption", {}, "Trilha Fazenda: etapas por sinal"),
    el("thead", {}, el("tr", {}, el("th", {scope: "col"}, "Sinal"), ...levels.map(([, label]) => el("th", {scope: "col"}, label)))),
    el("tbody", {}, ...fazenda.signs.map(sign => el("tr", {},
      el("th", {scope: "row"}, sign.id + " de " + sign.word.toLowerCase()),
      ...levels.map(([key]) => {
        const value = saved.signs[sign.id]?.[key];
        return el("td", {}, value === "pulou" ? "Pulou a câmera" : value ? "✓" : "–");
      }))))));

  const learned = fazenda.signs.filter(done);
  $("album").replaceChildren(...(learned.length ? learned.map(sticker) : [el("li", {class: "note"}, "As figurinhas aparecem quando a criança conclui um sinal.")]));
}

function sticker(sign) {
  let open = false;
  const img = el("img", {src: "./assets/" + sign.id + ".webp", alt: ""});
  return el("li", {}, button({class: "sticker", "aria-pressed": "false", "aria-label": "Figurinha " + sign.id + " de " + sign.word.toLowerCase(),
    on: {click: event => {
      open = !open;
      event.currentTarget.setAttribute("aria-pressed", String(open));
      img.src = "./assets/" + sign.id + (open && !reducedMotion.matches ? ".gif" : ".webp");
    }}}, img, el("span", {"aria-hidden": "true"}, sign.icon + " " + sign.id)));
}

function missionCard(trail) {
  const card = el("article", {class: "mission-card"},
    el("p", {class: "kicker"}, "Missão da família · Trilha " + trail.name),
    el("p", {class: "mission-text"}, trail.mission),
    el("p", {class: "note"}, "Não precisa sinalizar perfeito: o importante é usar o sinal com a criança na rotina."),
    el("p", {class: "signs-row", "aria-label": "Sinais da trilha"}, ...trail.signs.map(sign => el("span", {}, el("img", {src: "./assets/" + sign.id + ".webp", alt: "Sinal " + sign.id}), sign.icon + " " + sign.id))));
  card.append(button({class: "print-button", on: {click: () => {
    document.querySelectorAll(".print-target").forEach(node => node.classList.remove("print-target"));
    card.classList.add("print-target");
    window.print();
  }}}, "🖨️ Imprimir o cartão"));
  return card;
}

// ---------- Session ----------
let session;

function startSession(trail) {
  const pending = trail.signs.filter(sign => !done(sign));
  const replay = pending.length === 0;
  const signs = (replay ? trail.signs : pending).slice(0, SESSION_SIZE);
  // The trail ends in this session if it completes the last pending signs.
  const finishesTrail = !replay && pending.length <= SESSION_SIZE;
  session = {trail, signs, index: 0, step: null, finishesTrail, learned: []};
  $("map").hidden = true;
  $("session").hidden = false;
  $("sign-dots").replaceChildren(...signs.map((sign, i) => el("li", {"aria-label": "Sinal " + (i + 1) + " de " + signs.length}, el("span", {"aria-hidden": "true"}, sign.icon))));
  showStart();
  window.scrollTo({top: 0, behavior: reducedMotion.matches ? "auto" : "smooth"});
}

function exitSession() {
  stopCamera();
  session = null;
  $("session").hidden = true;
  $("map").hidden = false;
  renderMap();
  $("map-title").focus?.();
}

function setBar() {
  const {index, step} = session;
  [...$("sign-dots").children].forEach((dot, i) => {
    dot.className = i < index ? "done" : i === index && step !== "inicio" ? "current" : "";
    if (i === index && STEPS.includes(step)) dot.setAttribute("aria-current", "step"); else dot.removeAttribute("aria-current");
  });
  const inSign = STEPS.includes(step);
  $("steps").hidden = !inSign;
  [...$("steps").children].forEach(item => {
    const position = STEPS.indexOf(item.dataset.step);
    item.className = position < STEPS.indexOf(step) ? "done" : item.dataset.step === step ? "current" : "";
    if (item.dataset.step === step) item.setAttribute("aria-current", "step"); else item.removeAttribute("aria-current");
  });
  $("sign-dots").hidden = !inSign && step !== "inicio";
}

function screen(title, tip, ...content) {
  stopCamera();
  setBar();
  const heading = el("h2", {class: "visually-hidden", tabindex: "-1"}, title);
  $("stage").replaceChildren(heading, ...content);
  $("adult-tip").textContent = tip;
  heading.focus({preventScroll: true});
}

const nextButton = (action, label = "Continuar") => button({class: "next", "aria-label": label, on: {click: action}}, "➡️");

// Same beginning every session.
function showStart() {
  session.step = "inicio";
  screen("Começar a sessão da trilha " + session.trail.name,
    "Sente perto da criança. São " + session.signs.length + " sinais em cerca de cinco minutos. Toque no botão grande para começar.",
    el("div", {class: "ritual"},
      el("img", {src: "./assets/mascot-full.webp", alt: "", class: "mascot"}),
      el("p", {class: "big-icons", "aria-hidden": "true"}, session.trail.icon + " " + session.signs.map(s => s.icon).join(" ")),
      button({class: "go", "aria-label": "Começar", on: {click: () => showVer()}}, "▶")));
}

function current() { return session.signs[session.index]; }

// 1. Ver (Lembrar)
function showVer() {
  const sign = current();
  session.step = "ver";
  screen("Ver o sinal " + sign.id,
    "Assistam juntos. Use 🔁 para repetir e 🐢 para ver mais devagar. " + sign.id + " é a inicial de " + sign.word.toLowerCase() + ".",
    el("div", {class: "scene"},
      el("span", {class: "scene-object", "aria-hidden": "true"}, sign.icon),
      signPlayer(sign)),
    nextButton(() => { mark(sign.id, "ver"); showReconhecer(); }, "Já vi, continuar"));
}

// 2. Reconhecer (Compreender)
function showReconhecer() {
  const sign = current();
  session.step = "reconhecer";
  const others = shuffle(session.trail.signs.filter(other => other !== sign)).slice(0, 2);
  const options = shuffle([sign, ...others]);
  const grid = el("div", {class: "options"});
  for (const option of options) {
    grid.append(button({class: "option", "aria-label": option.word.toLowerCase(), on: {click: event => {
      const tile = event.currentTarget;
      if (option !== sign) {
        tile.classList.remove("wrong");
        void tile.offsetWidth;
        tile.classList.add("wrong");
        tile.disabled = true;
        $("adult-tip").textContent = "Ainda não. Vejam o sinal de novo e procurem o animal que começa com " + sign.id + ".";
        return;
      }
      grid.querySelectorAll("button").forEach(other => { other.disabled = true; });
      tile.classList.add("right");
      mark(sign.id, "reconhecer");
      celebrate();
      $("adult-tip").textContent = "Isso! " + sign.word.charAt(0) + sign.word.slice(1).toLowerCase() + " começa com " + sign.id + ".";
      $("stage").append(nextButton(showFazer));
      $("stage").lastChild.focus({preventScroll: true});
    }}}, el("span", {"aria-hidden": "true"}, option.icon)));
  }
  screen("Reconhecer: qual figura combina com o sinal?",
    "A criança toca na figura que combina com o sinal.",
    signPlayer(sign, {size: "medium", controls: false}), grid);
}

// 3. Fazer junto (Aplicar)
function showFazer() {
  const sign = current();
  session.step = "fazer";
  const video = el("video", {autoplay: true, muted: true, playsInline: true, "aria-label": "Imagem da câmera"});
  const cameraButton = button({class: "go small-go", "aria-label": "Ligar a câmera"}, "📷");
  const indicators = {
    position: el("li", {"data-kind": "position"}, el("span", {"aria-hidden": "true"}, "📍"), "Posição"),
    shape: el("li", {"data-kind": "shape"}, el("span", {"aria-hidden": "true"}, "✋"), "Forma da mão"),
    hold: el("li", {"data-kind": "hold"}, el("span", {"aria-hidden": "true"}, "⏸"), "Parado"),
  };
  const feedback = el("ul", {class: "feedback", "aria-label": "O que ajustar"}, ...Object.values(indicators));
  const result = el("div", {class: "camera-result", "aria-hidden": "true"});
  const camWrap = el("figure", {class: "cam"}, video, result);
  const skip = button({class: "skip-step", on: {click: () => finishSign("pulou")}}, "⏭ Pular a câmera");

  function onFeedback({kind, message}) {
    $("adult-tip").textContent = message;
    for (const [key, node] of Object.entries(indicators)) {
      node.classList.toggle("active", (key === "position" && kind === "no-hand") || (key === kind));
    }
    cameraButton.setAttribute("aria-label", isCameraOn() ? "Desligar a câmera" : "Ligar a câmera");
    cameraButton.classList.toggle("on", isCameraOn());
    if (kind === "match") {
      result.textContent = "✅";
      stopCamera("A câmera foi desligada.");
      celebrate();
      cameraButton.hidden = true;
      skip.hidden = true;
      $("adult-tip").textContent = message + " Agora façam o sinal juntos mais uma vez, sem a tela.";
      $("stage").append(nextButton(() => finishSign(true)));
      $("stage").lastChild.focus({preventScroll: true});
    }
  }
  cameraButton.addEventListener("click", () => {
    if (isCameraOn()) stopCamera();
    else startCamera(video, sign.id, onFeedback);
  });

  screen("Fazer junto: faça o sinal " + sign.id + " para a câmera",
    "Ligue a câmera e ajude a criança a fazer o sinal com a mão direita. Os ícones mostram o que ajustar. O reconhecimento acontece neste navegador. Se não houver câmera, façam juntos e toquem em Pular.",
    el("div", {class: "practice"},
      el("div", {class: "practice-target"},
        el("span", {class: "scene-object", "aria-hidden": "true"}, sign.icon),
        signPlayer(sign, {size: "small", controls: false})),
      camWrap),
    el("div", {class: "practice-actions"}, cameraButton, feedback),
    skip);
}

function finishSign(value) {
  const sign = current();
  mark(sign.id, "fazer", value);
  session.learned.push(sign);
  if (session.index < session.signs.length - 1) {
    session.index++;
    showVer();
  } else if (session.finishesTrail) {
    showPonte(0);
  } else {
    showFim();
  }
}

// Bridge to written Portuguese at the end of the trail, for children learning to read.
function showPonte(round) {
  session.step = "ponte";
  const rounds = session.ponte ??= shuffle(session.trail.signs).slice(0, 3);
  if (round >= rounds.length) return showFim();
  const sign = rounds[round];
  const letters = shuffle([sign, ...shuffle(session.trail.signs.filter(other => other !== sign)).slice(0, 2)]);
  const word = el("p", {class: "word", "aria-live": "polite"});
  const grid = el("div", {class: "options letters"});
  for (const option of letters) {
    grid.append(button({class: "option", on: {click: event => {
      const tile = event.currentTarget;
      if (option !== sign) { tile.classList.add("wrong"); tile.disabled = true; return; }
      grid.querySelectorAll("button").forEach(other => { other.disabled = true; });
      tile.classList.add("right");
      celebrate();
      word.replaceChildren(el("span", {"aria-hidden": "true"}, sign.icon + " "), el("mark", {}, sign.word.charAt(0)), sign.word.slice(1));
      $("stage").append(nextButton(() => showPonte(round + 1)));
      $("stage").lastChild.focus({preventScroll: true});
    }}}, option.id));
  }
  screen("Ponte com o português: qual letra é esta?",
    "Fim da trilha! Para crianças em fase de alfabetização: tocar na letra escrita que corresponde ao sinal. Para os menores, toque em Pular.",
    el("p", {class: "ponte-count", "aria-label": "Rodada " + (round + 1) + " de " + rounds.length}, "🔤 " + (round + 1) + "/" + rounds.length),
    signPlayer(sign, {size: "medium", controls: false}), grid, word,
    button({class: "skip-step", on: {click: () => showFim()}}, "⏭ Pular"));
}

// Same ending every session: stickers earned and, at the trail end, the family mission.
function showFim() {
  session.step = "fim";
  const trail = session.trail;
  const remaining = trail.signs.some(sign => !done(sign));
  const content = [
    el("div", {class: "ritual"},
      el("img", {src: "./assets/mascot-full.webp", alt: "", class: "mascot"}),
      el("p", {class: "big-icons", "aria-hidden": "true"}, "👋"),
      el("ul", {class: "album"}, ...session.learned.map(sticker))),
  ];
  if (session.finishesTrail) {
    saved.mission = {trail: trail.id, date: today(), used: null};
    persist();
    content.push(el("div", {class: "handoff"}, el("h3", {}, "Para a família"), missionCard(trail),
      el("p", {class: "note"}, "Amanhã, voltem a esta página para marcar se usaram o sinal.")));
  }
  content.push(el("div", {class: "end-actions"},
    button({class: "round", "aria-label": "Voltar às trilhas", on: {click: exitSession}}, "🏠"),
    remaining ? button({class: "go", "aria-label": "Próxima sessão", on: {click: () => startSession(trail)}}, "▶") : null));
  screen("Fim da sessão", session.finishesTrail
    ? "Trilha concluída! As figurinhas ficam no álbum. Leiam a missão abaixo e usem os sinais em casa."
    : "Sessão concluída! As figurinhas ficam no álbum. Façam uma pausa e voltem para a próxima sessão.", ...content);
}

$("exit").addEventListener("click", exitSession);
$("map-title").tabIndex = -1;
renderMap();
