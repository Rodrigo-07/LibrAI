const letters = [
  { letter: "A", animal: "abelha" },
  { letter: "B", animal: "boi" },
  { letter: "C", animal: "cavalo" },
];
const quiz = [1, 2, 0];
const sign = document.querySelector("#sign");
const motion = document.querySelector("#motion");
const step = document.querySelector("#step");
const title = document.querySelector("#title");
const prompt = document.querySelector("#prompt");
const feedback = document.querySelector("#feedback");
const choices = document.querySelector("#choices");
const next = document.querySelector("#next");
const back = document.querySelector("#back");

let phase = "explore";
let index = 0;
let playing = false;
let solved = false;
let animateQuiz = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function current() {
  return letters[phase === "quiz" ? quiz[index] : index];
}

function updateImage() {
  sign.src = "./assets/" + current().letter + (playing ? ".gif" : ".webp");
  motion.textContent = playing ? "Parar animação" : "Reproduzir sinal";
}

function choose(letter, button) {
  if (phase === "explore") {
    index = letters.indexOf(letter);
    render();
    choices.children[index].focus();
    return;
  }
  if (letter !== current()) {
    feedback.textContent = "Tente outra letra. Você pode rever o sinal quantas vezes quiser.";
    return;
  }
  solved = true;
  feedback.textContent = "Isso! É a letra " + letter.letter + " de " + letter.animal + ".";
  button.setAttribute("aria-pressed", "true");
  for (const option of choices.children) option.disabled = true;
  next.hidden = false;
  next.focus();
}

function render() {
  playing = phase === "quiz" && animateQuiz;
  solved = false;
  choices.replaceChildren();
  feedback.textContent = "";
  back.hidden = phase !== "explore" || index === 0;
  next.hidden = phase === "quiz";
  motion.hidden = phase === "done";
  if (phase === "done") {
    sign.src = "./assets/mascot-full.webp";
    sign.alt = "Mascote da LibrAI acenando";
    step.textContent = "Trilha Fazenda · Concluída";
    title.textContent = "Você completou a trilha!";
    prompt.textContent = "Você reconheceu A, B e C. Agora escolha uma dessas letras e desafie alguém a descobrir qual você fez.";
    next.textContent = "Jogar novamente";
    return;
  }
  const item = current();
  const exploring = phase === "explore";
  step.textContent = (exploring ? "Explorar · Letra " : "Praticar · Desafio ") + (index + 1) + " de 3";
  title.textContent = exploring ? item.letter + " de " + item.animal : "Qual é a letra?";
  prompt.textContent = exploring
    ? "Observe o sinal da letra inicial de " + item.animal + ". Experimente fazê-lo com a mão."
    : "Observe a mão da sinalizante e escolha a letra do alfabeto manual que ela apresenta.";
  sign.alt = exploring ? "Demonstração da letra " + item.letter + " em Libras" : "Sinal em Libras para identificar";
  updateImage();
  for (const letter of letters) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = letter.letter;
    button.setAttribute("aria-pressed", String(exploring && letter === item));
    button.addEventListener("click", () => choose(letter, button));
    choices.append(button);
  }
  if (exploring) next.textContent = index === 2 ? "Começar desafio" : "Próxima letra";
  else next.textContent = index === 2 ? "Ver resultado" : "Próximo desafio";
}

function navigate() {
  render();
  title.focus({ preventScroll: true });
}

motion.addEventListener("click", () => {
  playing = !playing;
  if (phase === "quiz") animateQuiz = playing;
  updateImage();
});
back.addEventListener("click", () => {
  index--;
  navigate();
});
next.addEventListener("click", () => {
  if (phase === "quiz" && !solved) return;
  if (phase === "done") {
    phase = "explore";
    index = 0;
  } else if (index === letters.length - 1) {
    phase = phase === "explore" ? "quiz" : "done";
    index = 0;
  } else {
    index++;
  }
  navigate();
});
render();
