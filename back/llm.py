"""Camada de linguagem da LibrAI: dica do sinal, tutor da família, leitura do progresso e conversa com o robô.

O modelo de linguagem (Gemini) só reescreve e organiza o que a plataforma mediu: a
lista fechada de ajustes do sinal, o catálogo de sinais e os números do progresso.
Nomes e imagens não saem daqui. Sem chave, sem rede ou com resposta fora do
combinado, cada função devolve um texto montado por regras.
"""
import json
import os
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent
CATALOG = json.loads((ROOT / "signs.json").read_text(encoding="utf-8"))
SIGNS = {sign["id"]: dict(sign, trail=trail["name"]) for trail in CATALOG for sign in trail["signs"]}
WORDS = {sign_id for trail in CATALOG if trail["group"] == "rotina" for sign_id in (s["id"] for s in trail["signs"])}

# O que cada aviso do feedback quer dizer, para a leitura do progresso.
ISSUES = {
    "hands.missing": "faltou a segunda mão", "hands.extra": "usou uma mão a mais",
    "hands.apart": "as mãos ficaram longe uma da outra", "hands.together": "as mãos ficaram juntas demais",
    "location.low": "a mão ficou abaixo do lugar do sinal", "location.high": "a mão ficou acima do lugar do sinal",
    "location.out": "a mão ficou longe do centro do corpo", "location.in": "a mão ficou perto demais do centro do corpo",
    "movement.small": "o movimento saiu pequeno", "movement.large": "o movimento saiu grande demais",
    "movement.direction": "o movimento foi em outra direção", "movement.repeat": "faltou repetir o movimento",
    "movement.fast": "o sinal saiu rápido demais",
    "handshape.open": "a mão ficou fechada demais", "handshape.close": "a mão ficou aberta demais",
    "handshape.extend": "um dedo ficou dobrado", "handshape.curl": "um dedo ficou esticado",
    "handshape.pinch": "faltou encostar o polegar no indicador",
    "orientation.fingers": "os dedos apontaram para outro lado", "orientation.palm": "a palma ficou virada para o outro lado",
}
GROUP_NAMES = dict(hands="mãos usadas", location="lugar do sinal", movement="movimento", handshape="forma da mão", orientation="orientação da mão")

# Orientações de comunicação visual com crianças surdas, usadas pelo tutor.
GUIDANCE = """\
- Antes de sinalizar, chame a atenção visual da criança: toque de leve no ombro, acene no campo de visão dela ou pisque a luz.
- Fique na altura dos olhos, de frente e com o rosto iluminado. Espere o olhar antes de começar.
- A atenção da criança surda é sequencial: mostre o objeto, espere ela olhar para você e só então faça o sinal (ou o contrário). Não sinalize enquanto ela olha para outra coisa.
- Use expressão facial: em Libras o rosto faz parte do sinal e do sentido.
- Repita os mesmos sinais nas rotinas do dia (acordar, comer, banho, dormir). Poucos sinais, muitas vezes.
- Aceite o sinal aproximado, como se aceita a fala de um bebê, e responda fazendo o sinal do jeito do vídeo, sem dizer que está errado.
- Dê tempo: espere a criança pedir com o sinal antes de entregar o que ela quer.
- Procurem convívio com adultos e crianças surdas (associações de surdos, escolas bilíngues): é com eles que a língua cresce.
- Libras é uma língua completa, reconhecida pela Lei 10.436/2002. Aprender Libras não atrapalha o português.
"""


def load_env(path=ROOT.parent / ".env"):
    """Lê CHAVE=valor do .env da raiz para o ambiente, sem sobrescrever o que já existe."""
    try:
        lines = Path(path).read_text(encoding="utf-8").splitlines()
    except OSError:
        return
    for line in lines:
        key, found, value = line.strip().partition("=")
        if found and key and not key.startswith("#"):
            os.environ.setdefault(key.strip(), value.strip().strip("'\""))


class Gemini:
    """Cliente mínimo da API do Gemini, só com a biblioteca padrão."""

    def __init__(self, key=None, model=None, timeout=12):
        load_env()
        self.key = key or os.getenv("GEMINI_KEY") or os.getenv("GEMINI_API_KEY")
        # O modelo leve responde em 1 a 3 s; os maiores levaram mais de 20 s nesta tarefa.
        self.model = model or os.getenv("GEMINI_MODEL", "gemini-flash-lite-latest")
        self.timeout = timeout

    @property
    def available(self):
        return bool(self.key)

    def ask(self, system, prompt, as_json=False, temperature=0.3, schema=None):
        """Texto da resposta, ou None se a chamada falhar. schema limita o JSON da resposta."""
        if not self.key:
            return None
        config = dict(temperature=temperature, maxOutputTokens=2048)
        if as_json or schema:
            config["responseMimeType"] = "application/json"
        if schema:
            config["responseSchema"] = schema
        body = dict(systemInstruction=dict(parts=[dict(text=system)]),
                    contents=[dict(role="user", parts=[dict(text=prompt)])], generationConfig=config)
        request = urllib.request.Request(
            f"https://generativelanguage.googleapis.com/v1beta/models/{self.model}:generateContent",
            data=json.dumps(body).encode(), headers={"Content-Type": "application/json", "x-goog-api-key": self.key})
        for attempt in range(2):       # a API falha de vez em quando; uma segunda tentativa costuma bastar
            try:
                with urllib.request.urlopen(request, timeout=self.timeout) as response:
                    data = json.load(response)
                parts = data["candidates"][0]["content"]["parts"]
                return "".join(part.get("text", "") for part in parts).strip() or None
            except (urllib.error.URLError, TimeoutError, KeyError, IndexError, ValueError) as error:
                print(f"Gemini sem resposta ({type(error).__name__} {getattr(error, 'code', '')}), tentativa {attempt + 1}", flush=True)
        return None


def parse_json(text):
    try:
        data = json.loads(text or "")
    except ValueError:
        return None
    return data if isinstance(data, dict) else None


# ---------- Dica do sinal ----------

COACH = """\
Você é a tutora de Libras da LibrAI, uma plataforma em que crianças surdas pequenas aprendem sinais junto com a família.
Você recebe a lista fechada de ajustes que a câmera mediu ao comparar o sinal gravado com os vídeos de referência.
Escreva uma dica curta para {reader}.
Regras:
- Use somente os ajustes da lista. Não invente outros detalhes, não descreva como o sinal é feito e não cite números.
- No máximo 2 frases e 40 palavras. Se houver elogio possível (um parâmetro com nota 80 ou mais), comece por ele em poucas palavras.
- Tom acolhedor e direto, sem as palavras "errado" ou "erro". Português do Brasil. Sem emojis, sem aspas, sem listas.
- Se o mesmo ajuste se repete nas tentativas anteriores, reconheça o esforço e sugira ver o vídeo devagar.
Responda só com a dica."""

READERS = dict(family="o adulto que pratica junto com a criança (fale com \"vocês\")",
               adult="um adulto ouvinte que está aprendendo o sinal sozinho (fale com \"você\")")


def coach_fallback(verdict, issues):
    if issues:
        return " ".join(issue["text"] for issue in issues[:2])
    if verdict == "ok":
        return "Muito bem! O sinal ficou parecido com o do vídeo."
    return "Quase! Vejam o vídeo mais uma vez, devagar, e tentem de novo."


def coach_tip(llm, sign, audience, verdict, issues, scores=None, repeated=()):
    """Dica para o adulto. Sem ajustes medidos, o modelo de linguagem não é chamado."""
    fallback = coach_fallback(verdict, issues)
    if not issues or llm is None or not llm.available:
        return dict(text=fallback, source="regras")
    payload = dict(sinal=sign, resultado=dict(ok="aceito", quase="quase", tentar="ainda não")[verdict] if verdict in ("ok", "quase", "tentar") else "sem veredito",
                   ajustes=[dict(parametro=GROUP_NAMES.get(issue.get("group"), issue.get("group")), ajuste=issue["text"]) for issue in issues[:2]],
                   notas={GROUP_NAMES[group]: value for group, value in (scores or {}).items() if group in GROUP_NAMES and group != "hands"},
                   ajustes_que_se_repetem=[ISSUES[code] for code in repeated if code in ISSUES][:2])
    text = llm.ask(COACH.format(reader=READERS.get(audience, READERS["family"])), json.dumps(payload, ensure_ascii=False))
    if not text or len(text) > 420 or "\n\n" in text:
        return dict(text=fallback, source="regras")
    return dict(text=text.strip().strip('"'), source="gemini")


# ---------- Tutor da família ----------

def catalog_text():
    return "\n".join(f"{trail['name']}: " + ", ".join(f"{sign['id']} = {sign['label']}" for sign in trail["signs"])
                     for trail in CATALOG if trail["group"] == "rotina")


TUTOR = """\
Você é o tutor da LibrAI: conversa com mães, pais e responsáveis ouvintes de crianças surdas pequenas que estão começando a aprender Libras em casa.
Seu papel: indicar quais sinais da plataforma servem para a situação que a pessoa descreve, orientar a comunicação visual com a criança e encorajar a prática.

Sinais disponíveis na plataforma (id = glosa), por rotina:
{catalog}

Orientações de comunicação que você pode usar:
{guidance}
Regras:
- Indique apenas sinais da lista acima, pelo id, no campo "signs" (no máximo 3). A plataforma mostra o vídeo de cada um; não descreva em palavras como fazer um sinal.
- Se pedirem um sinal que não está na lista, diga que ele ainda não está na plataforma e sugira o Dicionário de Libras do INES (dicionario.ines.gov.br). Nunca invente sinais.
- Se a pessoa quiser treinar um sinal ou pedir avaliação, coloque o id em "practice": a plataforma abre a câmera e confere o sinal dela.
- Sobre saúde, diagnóstico, implante ou aparelho auditivo, não opine: recomende conversar com profissionais (fonoaudiologia, escola bilíngue, associação de surdos).
- Respostas curtas, até 90 palavras, em português do Brasil, com acolhimento e sem julgamento. Sem emojis.
Responda em JSON: {{"text": "...", "signs": ["id", ...], "practice": "id" ou null}}"""


def find_signs(text, limit=3):
    """Sinais do catálogo citados no texto, pela glosa ou pelo id."""
    import unicodedata

    def plain(value):
        return "".join(c for c in unicodedata.normalize("NFD", value.lower()) if unicodedata.category(c) != "Mn")

    words = plain(text)
    found = []
    for sign_id in WORDS:
        label = plain(SIGNS[sign_id]["label"])
        key = label.replace("estou com ", "").replace("estou ", "").replace("vamos ", "").replace("me ", "")
        if key in words or sign_id.replace("-", " ") in words:
            found.append(sign_id)
    return found[:limit]


def tutor_reply(llm, messages):
    """Resposta do tutor para a conversa (lista de dict(role='user'|'bot', text))."""
    last = next((m["text"] for m in reversed(messages) if m["role"] == "user"), "")
    reply = None
    if llm is not None and llm.available:
        history = "\n".join(f"{'Responsável' if m['role'] == 'user' else 'Tutor'}: {m['text']}" for m in messages[-8:])
        reply = parse_json(llm.ask(TUTOR.format(catalog=catalog_text(), guidance=GUIDANCE), history, as_json=True, temperature=0.5))
    if reply and isinstance(reply.get("text"), str) and reply["text"].strip():
        signs = [s for s in reply.get("signs") or [] if s in WORDS][:3]
        practice = reply.get("practice") if reply.get("practice") in WORDS else None
        return dict(text=reply["text"].strip()[:900], signs=signs, practice=practice, source="gemini")
    signs = find_signs(last)
    if signs:
        text = "Encontrei na plataforma: " + ", ".join(SIGNS[s]["label"] for s in signs) + ". Vejam o vídeo e pratiquem juntos, na altura dos olhos da criança."
    else:
        text = ("Não encontrei esse sinal na plataforma. Para outros sinais, consultem o Dicionário de Libras do INES "
                "(dicionario.ines.gov.br). Dica: chame a atenção visual da criança antes de sinalizar e espere o olhar dela.")
    return dict(text=text, signs=signs, practice=signs[0] if signs and "trein" in last.lower() else None, source="regras")


# ---------- Conversa em Libras com o robô ----------

ROBOT_SIGNS = ROOT.parent / "librAI" / "public" / "robo-sinais" / "index.json"


def robot_vocab(path=None):
    """Sinais que o robô sabe fazer (id -> glosa), gravados por testeMP/temporal/export_robot_signs.py."""
    try:
        return {item["id"]: item["label"] for item in json.loads(Path(path or ROBOT_SIGNS).read_text(encoding="utf-8"))}
    except (OSError, ValueError, KeyError, TypeError):
        return {}


CHAT = """\
Você é o robô da LibrAI e conversa em Libras com uma criança surda pequena, de 3 a 7 anos, que está ao lado de um adulto da família.
Você só sabe fazer os sinais desta lista (id = glosa):
{vocab}

Você recebe a conversa até agora, com os ids dos sinais de cada turno, e escreve o seu próximo turno.
Regras:
- Use apenas ids da lista. Nunca invente sinais e não soletre palavras.
- Escreva 1 ou 2 frases curtas, cada uma com 1 a 3 sinais, na ordem da Libras: assunto primeiro, sem artigos nem preposições, e a palavra de pergunta (que, quem, como, onde) no fim.
- A primeira frase responde com acolhimento ao último sinal da criança. A última frase faz uma pergunta simples, que a criança consiga responder com um único sinal da lista.
- Assuntos do dia a dia da criança: comida, família, escola, sentimentos e rotina (banho, dormir). Mude de assunto depois de duas trocas e não repita uma pergunta já feita.
- "text" é a tradução da frase em português natural para o adulto ler, com até 10 palavras.
- "replies" traz de 4 a 6 ids da lista, e cada um precisa ser uma resposta direta à sua pergunta: pessoas para "quem", lugares (casa, escola) para "onde", coisas ou comidas para "que", sentimentos para "sentir como". Em pergunta de sim ou não, inclua sim e nao.
Exemplos de turno:
{{"sentences": [{{"signs": ["agua", "pronto"], "text": "Água! Aqui está."}}, {{"signs": ["comer", "gostar", "que"], "text": "O que você gosta de comer?"}}], "replies": ["banana", "bolo", "pao", "biscoito", "fruta"]}}
{{"sentences": [{{"signs": ["triste", "abraco"], "text": "Triste? Um abraço para você."}}, {{"signs": ["gostar", "quem"], "text": "De quem você gosta?"}}], "replies": ["mae", "pai", "avo", "amigo", "bebe"]}}
Responda em JSON: {{"sentences": [{{"signs": ["id"], "text": "..."}}], "replies": ["id"]}}"""


def valid_turn(reply, vocab):
    """Confere o turno escrito pelo modelo de linguagem; None se ele saiu do combinado."""
    if not reply or not isinstance(reply.get("sentences"), list):
        return None
    sentences = []
    for sentence in reply["sentences"][:2]:
        if not isinstance(sentence, dict) or not isinstance(sentence.get("signs"), list) or not isinstance(sentence.get("text"), str):
            return None
        signs = sentence["signs"]
        # Um sinal fora da lista invalida o turno: tirar só ele mudaria o sentido da frase.
        if not 1 <= len(signs) <= 4 or any(s not in vocab for s in signs) or not sentence["text"].strip():
            return None
        sentences.append(dict(signs=signs, text=sentence["text"].strip()[:120]))
    replies = list(dict.fromkeys(s for s in reply.get("replies") or [] if isinstance(s, str) and s in vocab))[:6]
    if not sentences or len(replies) < 2:
        return None
    return dict(sentences=sentences, replies=replies, source="gemini")


def chat_turn(llm, history, vocab=None):
    """Próximo turno do robô na conversa, ou None para a plataforma usar o roteiro local.

    history: lista de dict(who='robo'|'crianca', signs=[ids]). Só os ids dos sinais chegam ao modelo
    de linguagem; a resposta só vale se usar sinais que o robô sabe fazer."""
    vocab = robot_vocab() if vocab is None else vocab
    if not vocab or llm is None or not llm.available:
        return None
    lines = [f"{'Robô' if turn['who'] == 'robo' else 'Criança'}: " + " ".join(s for s in turn["signs"] if s in vocab) for turn in history[-10:]]
    system = CHAT.format(vocab=", ".join(f"{sign_id} = {label}" for sign_id, label in vocab.items()))
    # O esquema só deixa o modelo escrever ids da lista: sem ele, sinais que o robô não tem
    # (brincar, por exemplo) apareciam com frequência e o turno era descartado.
    sign = dict(type="STRING", enum=list(vocab))
    sentence = dict(type="OBJECT", required=["signs", "text"],
                    properties=dict(signs=dict(type="ARRAY", items=sign), text=dict(type="STRING")))
    schema = dict(type="OBJECT", required=["sentences", "replies"],
                  properties=dict(sentences=dict(type="ARRAY", items=sentence), replies=dict(type="ARRAY", items=sign)))
    for _ in range(2):
        turn = valid_turn(parse_json(llm.ask(system, "\n".join(lines), as_json=True, temperature=0.6, schema=schema)), vocab)
        if turn:
            return turn
    return None


# ---------- Leitura do progresso ----------

INSIGHTS = """\
Você é a tutora de Libras da LibrAI. Recebe os números de prática de uma criança surda pequena (sem nome) e escreve uma leitura para {reader}.
Use apenas os dados recebidos, que somam todo o período de uso (não diga "hoje"); não invente fatos nem diagnósticos. Sinais são citados pela glosa em maiúsculas.
Responda em JSON:
{{"headline": "uma frase com o principal, até 18 palavras",
  "strengths": ["até 2 frases curtas sobre o que vai bem"],
  "focus": ["até 2 frases curtas: qual sinal ou ajuste precisa de atenção e o que fazer na prática"],
  "next_sign": "id de um sinal para praticar em seguida, ou null"}}
Tom acolhedor, concreto e sem julgamento. Português do Brasil, sem emojis. Se há poucos dados (menos de 3 tentativas), diga isso e sugira começar por uma rotina."""

INSIGHT_READERS = dict(family="a família", school="a professora ou o professor da criança")


def digest(summary):
    """Resumo compacto do progresso para o modelo de linguagem e para as regras."""
    signs = []
    for item in summary["signs"]:
        if item["sign_id"] not in SIGNS:
            continue
        issues = sorted(item["issues"].items(), key=lambda pair: -pair[1])
        signs.append(dict(id=item["sign_id"], sinal=SIGNS[item["sign_id"]]["label"], rotina=SIGNS[item["sign_id"]]["trail"],
                          tentativas=item["attempts"], acertos=item["passed"],
                          ajustes=[f"{ISSUES.get(code, code)} ({count}x)" for code, count in issues[:2]]))
    learned = [SIGNS[s]["label"] for s in summary.get("learned", []) if s in SIGNS]
    return dict(tentativas=summary["attempts"], acertos=summary["passed"], dias_com_pratica=summary["days_active"],
                sinais_aprendidos=learned, por_sinal=signs[:12],
                ajustes_mais_comuns=[f"{ISSUES.get(i['code'], i['code'])} ({i['count']}x)" for i in summary["issues"][:3]])


def insights_fallback(data):
    if data["tentativas"] < 3:
        return dict(headline="Ainda há poucas tentativas para uma leitura do progresso.",
                    strengths=[f"{len(data['sinais_aprendidos'])} sinais já marcados como aprendidos."] if data["sinais_aprendidos"] else [],
                    focus=["Escolham uma rotina e pratiquem dois ou três sinais com a câmera durante a semana."], next_sign=None)
    rate = data["acertos"] / data["tentativas"]
    best = [s for s in data["por_sinal"] if s["acertos"] and s["acertos"] == s["tentativas"]]
    hard = sorted((s for s in data["por_sinal"] if s["tentativas"] >= 2 and s["acertos"] / s["tentativas"] < 0.5),
                  key=lambda s: s["acertos"] / s["tentativas"])
    strengths = [f"{round(rate * 100)}% das tentativas com a câmera foram aceitas, em {data['dias_com_pratica']} dia(s) de prática."]
    if best:
        strengths.append("Sinais que saem bem: " + ", ".join(s["sinal"] for s in best[:3]) + ".")
    focus = [f"{s['sinal']} precisa de mais prática" + (f": {s['ajustes'][0].split(' (')[0]}." if s["ajustes"] else ".") for s in hard[:2]]
    if not focus and data["ajustes_mais_comuns"]:
        focus = [f"Ajuste mais comum: {data['ajustes_mais_comuns'][0].split(' (')[0]}. Vejam o vídeo devagar antes de tentar."]
    return dict(headline=f"{data['tentativas']} tentativas com a câmera e {len(data['sinais_aprendidos'])} sinais aprendidos.",
                strengths=strengths[:2], focus=focus[:2], next_sign=hard[0]["id"] if hard else None)


def insights(llm, summary, audience="family"):
    data = digest(summary)
    fallback = dict(insights_fallback(data), source="regras")
    if data["tentativas"] < 3 or llm is None or not llm.available:
        return fallback
    reply = parse_json(llm.ask(INSIGHTS.format(reader=INSIGHT_READERS.get(audience, "a família")),
                               json.dumps(data, ensure_ascii=False), as_json=True))
    if not reply or not isinstance(reply.get("headline"), str):
        return fallback
    lines = lambda key: [str(line)[:240] for line in reply.get(key) or [] if isinstance(line, str)][:2]
    return dict(headline=reply["headline"][:200], strengths=lines("strengths"), focus=lines("focus"),
                next_sign=reply.get("next_sign") if reply.get("next_sign") in SIGNS else None, source="gemini")
