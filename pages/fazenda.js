const animals = [
  {letter: "A", name: "Abelha", icon: "🐝"},
  {letter: "B", name: "Boi", icon: "🐂"},
  {letter: "C", name: "Cavalo", icon: "🐴"},
  {letter: "D", name: "Dinossauro", icon: "🦕"},
  {letter: "E", name: "Elefante", icon: "🐘"},
];
const names = { match: "Quem começa assim?", memory: "Memória dos sinais", order: "Fila dos animais" };
const $ = id => document.getElementById(id);
const completed = new Set();
let currentGame;
let states = {};

function shuffle(items) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function button(label, action) {
  const element = document.createElement("button");
  element.type = "button";
  element.textContent = label;
  element.addEventListener("click", action);
  return element;
}

function image(animal, alt, extension) {
  const img = document.createElement("img");
  img.dataset.letter = animal.letter;
  img.src = "./assets/" + animal.letter + extension;
  img.alt = alt;
  return img;
}

const animation = $("animate-signs");
animation.checked = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function gameImage(animal, alt) {
  return image(animal, alt, animation.checked ? ".gif" : ".webp");
}

animation.addEventListener("change", () => {
  for (const img of $("board").querySelectorAll("img[data-letter]")) {
    img.src = "./assets/" + img.dataset.letter + (animation.checked ? ".gif" : ".webp");
  }
});

function setupGuide() {
  let active;
  for (const animal of animals) {
    const control = button(animal.letter + " de " + animal.name, () => {
      const play = active !== control;
      if (active) {
        active.firstChild.src = active.dataset.poster;
        active.setAttribute("aria-pressed", "false");
      }
      active = play ? control : null;
      if (play) {
        control.firstChild.src = "./assets/" + animal.letter + ".gif";
        control.setAttribute("aria-pressed", "true");
      }
    });
    const poster = image(animal, "", ".webp");
    control.dataset.poster = poster.src;
    control.prepend(poster);
    control.setAttribute("aria-pressed", "false");
    $("guide-cards").append(control);
  }
}

function newGame(key) {
  if (key === "memory") {
    const cards = animals.flatMap(animal => ["sinal", "animal"].map(type => ({animal, type})));
    return { cards: shuffle(cards), open: [], found: new Set() };
  }
  if (key === "match") {
    const rounds = shuffle(animals).map(animal => {
      const others = shuffle(animals.filter(other => other !== animal)).slice(0, 2);
      return { animal, options: shuffle([animal, ...others]) };
    });
    return { rounds, index: 0 };
  }
  return { rounds: [2, 3, 4].map(length => shuffle(animals).slice(0, length)), index: 0, position: 0 };
}

function advance(label, action) {
  const control = $("advance");
  control.hidden = false;
  control.textContent = label;
  control.onclick = action;
}

function success(text) {
  $("message").textContent = text;
  for (const item of $("moves").querySelectorAll("button")) item.disabled = true;
  $("advance").focus({preventScroll:true});
}

function finish() {
  completed.add(currentGame);
  states[currentGame].done = true;
  render();
  $("game-title").focus({preventScroll:true});
}

function nextRound(state) {
  if (state.index === state.rounds.length - 1) return finish();
  state.index++;
  state.position = 0;
  render();
  $("game-title").focus({preventScroll:true});
}

function renderMatch(state) {
  const {animal, options} = state.rounds[state.index];
  $("round").textContent = "Animal " + (state.index + 1) + " de 5";
  $("instructions").textContent = "Escolha o sinal da primeira letra do nome deste animal.";
  $("clue").textContent = animal.icon + " " + animal.name;
  $("clue").className = "animal-clue";
  $("moves").className = "sign-options";
  options.forEach((option, i) => {
    const tile = button("Opção " + (i + 1), () => {
      if (option !== animal) {
        $("message").textContent = "Observe a letra inicial e tente outro sinal.";
        return;
      }
      state.correct = true;
      markCorrect();
    });
    tile.prepend(gameImage(option, ""));
    $("moves").append(tile);
  });
  function markCorrect() {
    advance(state.index === 4 ? "Concluir jogo" : "Próximo animal", () => { state.correct = false; nextRound(state); });
    success("Isso! " + animal.name + " começa com " + animal.letter + ".");
  }
  if (state.correct) markCorrect();
}

function renderMemory(state) {
  $("round").textContent = state.found.size + " de 5 pares";
  $("instructions").textContent = "Vire duas cartas. Forme um par com um animal e o sinal da letra inicial do seu nome.";
  $("moves").className = "memory";
  function reveal(index) {
    if (state.open.includes(index) || state.open.length === 2) return;
    state.open.push(index);
    const [first, second] = state.open.map(i => state.cards[i]);
    const matched = second && first.animal === second.animal;
    if (matched) {
      state.found.add(first.animal);
      state.open = [];
    }
    render();
    if (matched) $("message").textContent = "Par encontrado! " + first.animal.letter + " de " + first.animal.name + ".";
    if (!$("advance").hidden) $("advance").focus({preventScroll:true});
    else ($("moves").children[index].disabled ? $("moves").querySelector("button:not(:disabled)") : $("moves").children[index])?.focus({preventScroll:true});
  }
  state.cards.forEach(({animal,type}, i) => {
    const faceUp = state.found.has(animal) || state.open.includes(i);
    const tile = button(faceUp ? animal.icon + " " + animal.name : "?", () => reveal(i));
    tile.setAttribute("aria-label", "Carta " + (i + 1) + (faceUp ? ", " + (type === "animal" ? animal.name : "sinal de " + animal.letter) : ", fechada"));
    if (faceUp && type === "sinal") tile.replaceChildren(gameImage(animal, ""));
    tile.disabled = state.found.has(animal);
    $("moves").append(tile);
  });
  if (state.found.size === 5) advance("Concluir jogo", finish);
  else if (state.open.length === 2) {
    $("message").textContent = "Essas cartas não formam um par. Observe antes de virá-las.";
    advance("Virar as cartas", () => {
      const first = state.open[0];
      state.open = [];
      render();
      $("moves").children[first].focus({preventScroll:true});
    });
  }
}

function renderOrder(state) {
  const sequence = state.rounds[state.index];
  $("round").textContent = "Fila " + (state.index + 1) + " de 3";
  $("instructions").textContent = "Leia os sinais da esquerda para a direita. Toque nos animais cujos nomes começam com essas letras, na mesma ordem.";
  $("clue").className = "tokens";
  sequence.forEach((item,i) => $("clue").append(gameImage(item, "Sinal na posição " + (i + 1))));
  $("moves").className = "choices";
  for (const animal of animals) {
    const tile = button(animal.icon + " " + animal.name, () => {
      if (animal !== sequence[state.position]) {
        $("message").textContent = "Veja novamente o sinal na posição " + (state.position + 1) + ".";
        return;
      }
      state.position++;
      update();
    });
    $("moves").append(tile);
  }
  function update() {
    [...$("clue").children].forEach((img,i) => img.classList.toggle("checked", i < state.position));
    if (state.position === sequence.length) {
      advance(state.index === 2 ? "Concluir jogo" : "Próxima fila", () => nextRound(state));
      success("Fila completa! " + sequence.map(item => item.name).join(", ") + ".");
    } else {
      $("message").textContent = "Escolha o animal da posição " + (state.position + 1) + " de " + sequence.length + ".";
    }
  }
  update();
}

function render() {
  const state = states[currentGame];
  $("board").hidden = false;
  $("animation-setting").hidden = Boolean(state.done);
  $("game-title").textContent = names[currentGame];
  $("message").textContent = "";
  $("clue").replaceChildren();
  $("clue").className = "";
  $("moves").replaceChildren();
  $("advance").hidden = true;
  $("progress").textContent = completed.size + " de 3 concluídos";
  document.querySelectorAll("[data-game]").forEach(control => {
    control.setAttribute("aria-pressed", String(control.dataset.game === currentGame));
    control.classList.toggle("finished", completed.has(control.dataset.game));
  });
  if (state.done) {
    $("round").textContent = "Jogo concluído";
    $("game-title").textContent = completed.size === 3 ? "Trilha Fazenda concluída!" : names[currentGame];
    $("instructions").textContent = completed.size === 3 ? "Você associou os animais às letras, encontrou os pares e decifrou as filas de sinais." : "Escolha outro minijogo para continuar a trilha.";
    const remaining = Object.keys(names).find(key => !completed.has(key));
    advance(remaining ? "Continuar a trilha" : "Jogar a trilha novamente", () => {
      if (remaining) selectGame(remaining);
      else { completed.clear(); states = {}; selectGame("match"); }
    });
    return;
  }
  const games = { match: renderMatch, memory: renderMemory, order: renderOrder };
  games[currentGame](state);
}

function selectGame(key) {
  currentGame = key;
  states[key] ??= newGame(key);
  render();
  $("game-title").focus();
}

setupGuide();
document.querySelectorAll("[data-game]").forEach(control => control.addEventListener("click", () => selectGame(control.dataset.game)));
