"""Banco de frases reais de Libras e a conversa em que o robô responde com uma delas.

As frases vêm do SignVerse-2M (pontos 2D e legendas de vídeos públicos, CC BY-NC 4.0) e são
gravadas por testeMP/temporal/build_phrase_bank.py em back/frases. Aqui o banco é lido, uma
busca por palavras encontra as frases mais parecidas com um texto e, na conversa, o modelo de
linguagem diz o que o robô gostaria de responder e escolhe a frase do banco que mais se
aproxima. O robô só sinaliza frases que alguém de fato sinalizou.
"""
import json
import math
import os
import re
import unicodedata
from collections import Counter
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent
MISSING = -32768
STOPWORDS = set("""a o as os um uma uns umas de do da dos das em no na nos nas por para pra com sem que e ou mas se
ao aos à às é foi ser era são está estão eu tu ele ela nós eles elas você vocês me te se lhe nos meu minha seu sua
isso isto esse essa este esta aquele aquela lá aqui já não sim também muito mais como quando onde porque então""".split())
SUGGESTIONS = ["Oi, tudo bem?", "Qual é o seu nome?", "Eu gosto de estudar Libras.", "Obrigado!"]


def words(text):
    plain = "".join(c for c in unicodedata.normalize("NFD", text.lower()) if unicodedata.category(c) != "Mn")
    return [word for word in re.findall(r"[a-z0-9]+", plain) if len(word) > 1 and word not in STOPWORDS]


def quality(row):
    """Frases inteiras, com a legenda no tempo do sinal e as mãos visíveis, sobem na busca."""
    text = row["text"].strip()
    score = 1.0
    if row["timing"] == "manual":
        score += 0.25
    if text[:1].isupper() and text[-1:] in ".!?":
        score += 0.2
    if 2 <= row["seconds"] <= 7:
        score += 0.1
    if row.get("visible", 0) >= 0.8:
        score += 0.1
    return score


class PhraseBank:
    """Índice das frases em memória; os pontos de cada frase são lidos do disco quando pedidos."""

    def __init__(self, folder=None):
        self.folder = Path(folder or os.getenv("LIBRAI_PHRASES") or ROOT / "frases")
        self.stamp = None
        self.rows, self.by_id, self.postings, self.lengths, self.average = [], {}, {}, [], 1.0
        self.summary = dict(available=False, phrases=0, videos=0, hours=0.0)

    def refresh(self):
        """Relê o índice quando o arquivo muda (o banco pode estar sendo montado)."""
        index = self.folder / "index.jsonl"
        try:
            stat = index.stat()
        except OSError:
            self.stamp, self.rows, self.by_id, self.postings = None, [], {}, {}
            self.summary = dict(available=False, phrases=0, videos=0, hours=0.0)
            return
        if (stat.st_mtime_ns, stat.st_size) == self.stamp:
            return
        rows, seen = [], set()
        for line in index.read_text(encoding="utf-8").splitlines():
            try:
                row = json.loads(line)
            except ValueError:
                continue                    # linha pela metade, ainda sendo escrita
            if row.get("id") and row["id"] not in seen and row.get("text", "").strip():
                seen.add(row["id"])
                rows.append(row)
        postings, lengths = {}, []
        for number, row in enumerate(rows):
            counts = Counter(words(row["text"]))
            lengths.append(sum(counts.values()))
            for word, count in counts.items():
                postings.setdefault(word, []).append((number, count))
        self.rows, self.by_id, self.postings, self.lengths = rows, {row["id"]: row for row in rows}, postings, lengths
        self.average = (sum(lengths) / len(lengths)) if lengths else 1.0
        self.summary = dict(available=bool(rows), phrases=len(rows), videos=len({row["video"] for row in rows}),
                            hours=round(sum(row["seconds"] for row in rows) / 3600, 1))
        self.stamp = (stat.st_mtime_ns, stat.st_size)

    @staticmethod
    def public(row):
        return dict(id=row["id"], text=row["text"], seconds=row["seconds"], timing=row["timing"])

    def status(self):
        self.refresh()
        return dict(self.summary)

    def search(self, query, limit=12, manual_only=False, skip=()):
        """Frases mais parecidas com o texto (BM25 sobre as palavras da legenda), sem textos repetidos."""
        self.refresh()
        scores = Counter()
        for word in set(words(query)):
            matches = self.postings.get(word)
            if not matches:
                continue
            idf = math.log(1 + (len(self.rows) - len(matches) + 0.5) / (len(matches) + 0.5))
            for number, count in matches:
                scores[number] += idf * count * 2.5 / (count + 1.5 * (0.25 + 0.75 * self.lengths[number] / self.average))
        found, texts = [], set()
        for number, score in sorted(scores.items(), key=lambda item: -item[1] * quality(self.rows[item[0]])):
            row = self.rows[number]
            key = " ".join(re.findall(r"\w+", row["text"].lower()))      # a mesma legenda com outra pontuação conta uma vez
            if key in texts or row["id"] in skip or (manual_only and row["timing"] != "manual"):
                continue
            texts.add(key)
            found.append(self.public(row))
            if len(found) >= limit:
                break
        return found

    def motion(self, phrase_id):
        """Movimento da frase no formato do robô (o mesmo de librAI/public/robo-sinais), ou None."""
        self.refresh()
        row = self.by_id.get(phrase_id)
        if not row:
            return None
        try:
            points = np.load(self.folder / f"{row['video']}.npy", mmap_mode="r")[row["offset"]: row["offset"] + row["count"]]
        except (OSError, ValueError):
            return None
        frames = []
        for frame in np.asarray(points):
            hands = []
            for hand in frame:
                # O conjunto não tem profundidade: z fica em zero.
                hands.append(None if hand[0, 0] == MISSING else [int(v) for point in hand for v in (point[0], point[1], 0)])
            frames.append(hands + [None])
        frames += [[None, None, None]] * 5          # as mãos descem no fim
        return dict(id=row["id"], label=row["text"], source="SignVerse-2M (CC BY-NC 4.0)", fps=row["fps"], start=0,
                    head=row["head"], lead=0, tail=0, unit=0.001, frames=frames)


PLAN = """\
Você ajuda o robô da LibrAI a conversar em Libras com uma família que está aprendendo a língua.
O robô só consegue sinalizar frases que existem em um banco de frases reais, encontradas por busca de palavras.
Dada a conversa, escreva em "respostas" três maneiras diferentes de o robô responder à última fala da pessoa: frases curtas e simples em português, com até 10 palavras e palavras-chave variadas entre elas (serão usadas na busca). Em "sugestoes", escreva três falas curtas que a pessoa pode dizer em seguida.
Tom acolhedor, assuntos do dia a dia. Responda em JSON."""
PLAN_SCHEMA = dict(type="OBJECT", required=["respostas", "sugestoes"],
                   properties=dict(respostas=dict(type="ARRAY", items=dict(type="STRING")), sugestoes=dict(type="ARRAY", items=dict(type="STRING"))))

CHOOSE = """\
Você escolhe o que o robô da LibrAI vai sinalizar em Libras. Ele só pode usar uma das frases numeradas, que são legendas de trechos reais sinalizados por pessoas.
Escolha a frase que melhor funciona como resposta do robô à última fala da pessoa, com sentido próximo ao que ele queria dizer.
Prefira frases completas e do dia a dia. Evite frases com nomes de pessoas, pela metade ou de assunto alheio à conversa (religião, política, propaganda).
Se nenhuma servir, responda -1. Em "aproximada", diga true quando a frase escolhida só lembra o que o robô queria dizer, sem responder de fato à pessoa.
Responda em JSON: {"escolha": número, "aproximada": true ou false}"""
CHOOSE_SCHEMA = dict(type="OBJECT", required=["escolha", "aproximada"],
                     properties=dict(escolha=dict(type="INTEGER"), aproximada=dict(type="BOOLEAN")))


def parse(text):
    try:
        data = json.loads(text or "")
    except ValueError:
        return None
    return data if isinstance(data, dict) else None


def clean(items, limit, size):
    return [item.strip()[:size] for item in items or [] if isinstance(item, str) and item.strip()][:limit]


def phrase_chat(llm, bank, history):
    """Próxima fala do robô na conversa com frases reais.

    history: lista de dict(who='robo'|'pessoa', text, id opcional). Devolve a frase do banco que o
    robô vai sinalizar (ou None), o que ele queria dizer, se a frase é só a mais próxima e
    sugestões de resposta. Sem modelo de linguagem, vale a frase mais parecida com a fala da pessoa."""
    last = next((turn["text"] for turn in reversed(history) if turn["who"] == "pessoa"), "")
    used = {turn["id"] for turn in history if turn.get("id")}
    talk = "\n".join(f"{'Robô' if turn['who'] == 'robo' else 'Pessoa'}: {turn['text']}" for turn in history[-8:])
    plan = parse(llm.ask(PLAN, talk, as_json=True, temperature=0.7, schema=PLAN_SCHEMA)) if llm is not None and llm.available else None
    wanted = clean((plan or {}).get("respostas"), 3, 120)
    if not wanted:
        found = bank.search(last, 1, manual_only=True, skip=used) or bank.search(last, 1, skip=used)
        return dict(phrase=found[0] if found else None, intent=None, close=True, replies=SUGGESTIONS, source="regras")
    candidates, seen = [], set()
    for text in wanted:
        for row in bank.search(text, 8, manual_only=True, skip=used):
            if row["id"] not in seen:
                seen.add(row["id"])
                candidates.append(row)
    candidates = candidates[:20] or bank.search(" ".join(wanted), 8, skip=used)
    if not candidates:
        return dict(phrase=None, intent=wanted[0], close=True, replies=clean(plan.get("sugestoes"), 3, 80) or SUGGESTIONS, source="gemini")
    listing = "\n".join(f"{number}. {row['text']}" for number, row in enumerate(candidates))
    answer = parse(llm.ask(CHOOSE, f"Conversa:\n{talk}\n\nO robô queria dizer: {wanted[0]}\n\nFrases:\n{listing}",
                           as_json=True, temperature=0.1, schema=CHOOSE_SCHEMA))
    choice = (answer or {}).get("escolha")
    fits = isinstance(choice, int) and not isinstance(choice, bool) and 0 <= choice < len(candidates)
    close = not fits or answer.get("aproximada") is True
    return dict(phrase=candidates[choice] if fits else candidates[0], intent=wanted[0], close=close,
                replies=clean(plan.get("sugestoes"), 3, 80) or SUGGESTIONS, source="gemini")
