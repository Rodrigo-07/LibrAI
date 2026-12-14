"""Rotas de contas, crianças, vínculo com a escola e resultados de aprendizagem."""
import json
from collections import Counter
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException
from fastapi.exceptions import RequestValidationError
from fastapi.routing import APIRoute
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, Field, StringConstraints

import llm as language
import phrases as phrase_bank

MAX_STATE_BYTES = 200_000

# Mensagem mostrada quando o campo chega ausente ou inválido.
INVALID = {
    "name": "Informe um nome com até 80 caracteres.",
    "email": "Informe um e-mail válido.",
    "password": "Informe uma senha com pelo menos 6 caracteres.",
    "role": "Escolha conta de família ou de escola.",
    "school_name": "Informe o nome da escola.",
    "birth_year": "Informe um ano de nascimento válido.",
    "avatar": "Escolha um avatar válido.",
    "code": "Informe o código da escola.",
    "state": "O progresso precisa ser um objeto.",
    "issues": "Envie no máximo 8 observações por tentativa.",
}

Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=80)]
Email = Annotated[str, StringConstraints(strip_whitespace=True, to_lower=True, max_length=254, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")]
BirthYear = Annotated[int, Field(ge=1900, le=2100)]
Avatar = Annotated[str, StringConstraints(max_length=40)]


class RegisterIn(BaseModel):
    name: Name
    email: Email
    password: str = Field(min_length=6, max_length=200)
    role: Literal["family", "school"]
    school_name: Name | None = None


class LoginIn(BaseModel):
    email: Email
    password: str = Field(max_length=200)


class ChildIn(BaseModel):
    name: Name
    birth_year: BirthYear | None = None
    avatar: Avatar = ""


class ChildPatch(BaseModel):
    """Só os campos enviados são alterados; o pydantic não valida os valores padrão."""
    name: Name = None
    birth_year: BirthYear | None = None
    avatar: Avatar = None


class SchoolCodeIn(BaseModel):
    code: Annotated[str, StringConstraints(strip_whitespace=True, to_upper=True, min_length=1, max_length=12)]


class ProgressIn(BaseModel):
    state: dict


class AttemptIn(BaseModel):
    child_id: int | None = None
    sign_id: Annotated[str, StringConstraints(min_length=1, max_length=80)]
    mode: Literal["practice", "challenge", "learn"]
    passed: bool
    score: float | None = Field(None, allow_inf_nan=False)
    issues: list[Annotated[str, StringConstraints(min_length=1, max_length=60)]] = Field([], max_length=8)
    source: Literal["camera", "adult"]


class PortugueseRoute(APIRoute):
    """Troca a lista de erros de validação do pydantic por uma mensagem em português."""

    def get_route_handler(self):
        handler = super().get_route_handler()

        async def translated(request):
            try:
                return await handler(request)
            except RequestValidationError as error:
                field = next((part for part in reversed(error.errors()[0]["loc"]) if part in INVALID), None)
                raise HTTPException(422, INVALID.get(field, "Confira os dados enviados."))

        return translated


def summarize(attempts: list[dict], state: dict | None = None) -> dict:
    """Resume as tentativas (da mais antiga para a mais nova) e os sinais aprendidos no progresso salvo."""
    signs, days, issues = {}, {}, Counter()
    for attempt in attempts:
        sign_id, date = attempt["sign_id"], attempt["at"][:10]
        sign = signs.setdefault(sign_id, {"sign_id": sign_id, "attempts": 0, "passed": 0, "last_at": None, "best_score": None, "issues": Counter()})
        day = days.setdefault(date, {"date": date, "attempts": 0, "passed": 0})
        for group in (sign, day):
            group["attempts"] += 1
            group["passed"] += attempt["passed"]
        sign["last_at"] = attempt["at"]
        if attempt["score"] is not None and (sign["best_score"] is None or attempt["score"] > sign["best_score"]):
            sign["best_score"] = attempt["score"]
        sign["issues"].update(attempt["issues"])
        issues.update(attempt["issues"])
    saved = state.get("signs") if isinstance(state, dict) else None
    return {
        "attempts": len(attempts),
        "passed": sum(attempt["passed"] for attempt in attempts),
        "days_active": len(days),
        "last_at": attempts[-1]["at"] if attempts else None,
        "signs": sorted(({**sign, "issues": dict(sign["issues"])} for sign in signs.values()), key=lambda sign: (-sign["attempts"], sign["sign_id"])),
        "issues": [{"code": code, "count": count} for code, count in sorted(issues.items(), key=lambda item: (-item[1], item[0]))],
        "recent": attempts[:-21:-1],
        "by_day": list(days.values())[-14:],
        "learned": [
            sign_id for sign_id, steps in saved.items()
            if isinstance(steps, dict) and steps.get("fazer") in ("camera", "adulto")
        ] if isinstance(saved, dict) else [],
    }


class IssueIn(BaseModel):
    code: Annotated[str, StringConstraints(min_length=1, max_length=60)]
    group: Annotated[str, StringConstraints(max_length=20)] = ""
    text: Annotated[str, StringConstraints(min_length=1, max_length=200)]


class CoachIn(BaseModel):
    sign_id: Annotated[str, StringConstraints(min_length=1, max_length=80)]
    audience: Literal["family", "adult"] = "family"
    verdict: Literal["ok", "quase", "tentar"] | None = None
    issues: list[IssueIn] = Field([], max_length=4)
    scores: dict[str, int] = {}
    child_id: int | None = None


class MessageIn(BaseModel):
    role: Literal["user", "bot"]
    text: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=900)]


class TutorIn(BaseModel):
    messages: list[MessageIn] = Field(min_length=1, max_length=30)


class ChatTurnIn(BaseModel):
    who: Literal["robo", "crianca"]
    signs: list[Annotated[str, StringConstraints(min_length=1, max_length=40)]] = Field(min_length=1, max_length=8)


class ChatIn(BaseModel):
    history: list[ChatTurnIn] = Field(min_length=1, max_length=60)


class PhraseTurnIn(BaseModel):
    who: Literal["robo", "pessoa"]
    text: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=300)]
    id: Annotated[str, StringConstraints(max_length=60)] | None = None


class PhraseChatIn(BaseModel):
    history: list[PhraseTurnIn] = Field(min_length=1, max_length=40)


def create_router(store, llm=None, phrases=None) -> APIRouter:
    """llm: cliente com .available e .ask (veja llm.Gemini); sem ele, as respostas vêm das regras.
    phrases: banco de frases reais (phrases.PhraseBank); por padrão, o de back/frases."""
    phrases = phrases or phrase_bank.PhraseBank()
    router = APIRouter(prefix="/api", route_class=PortugueseRoute)
    insight_cache: dict = {}
    bearer = HTTPBearer(auto_error=False)

    def session_token(credentials: HTTPAuthorizationCredentials | None = Depends(bearer)) -> str:
        if not credentials:
            raise HTTPException(401, "Entre na sua conta para continuar.")
        return credentials.credentials

    def current_user(token: str = Depends(session_token)) -> dict:
        user = store.user_by_token(token)
        if not user:
            raise HTTPException(401, "Sua sessão terminou. Entre de novo.")
        return user

    def family_user(user: dict = Depends(current_user)) -> dict:
        if user["role"] != "family":
            raise HTTPException(403, "Disponível apenas para contas de família.")
        return user

    def school_user(user: dict = Depends(current_user)) -> dict:
        if user["role"] != "school":
            raise HTTPException(403, "Disponível apenas para contas de escola.")
        return user

    def find_child(child_id: int, user: dict, shared: bool = False) -> dict:
        child = store.child(child_id, user["id"], shared)
        if not child:
            raise HTTPException(404, "Criança não encontrada.")
        return child

    def own_child(child_id: int, user: dict = Depends(family_user)) -> dict:
        return find_child(child_id, user)

    def readable_child(child_id: int, user: dict = Depends(current_user)) -> dict:
        """A família dona lê; a escola vinculada também, sem poder alterar."""
        return find_child(child_id, user, shared=True)

    def child_summary(child_id: int) -> dict:
        return summarize(store.attempts(child_id=child_id), store.progress(child_id)["state"])

    # ---- Contas ----

    @router.post("/auth/register")
    def register(body: RegisterIn):
        if body.role == "school" and not body.school_name:
            raise HTTPException(422, INVALID["school_name"])
        user = store.create_user(body.name, body.email, body.password, body.role, body.school_name)
        if not user:
            raise HTTPException(409, "Este e-mail já tem uma conta.")
        return {"token": store.create_session(user["id"]), "user": user}

    @router.post("/auth/login")
    def login(body: LoginIn):
        user = store.check_login(body.email, body.password)
        if not user:
            raise HTTPException(401, "E-mail ou senha incorretos.")
        return {"token": store.create_session(user["id"]), "user": user}

    @router.post("/auth/logout")
    def logout(token: str = Depends(session_token), user: dict = Depends(current_user)):
        store.delete_session(token)
        return {"ok": True}

    @router.get("/me")
    def me(user: dict = Depends(current_user)):
        if user["role"] == "school":
            return {"user": user, "children": [], "school": store.school_of(user["id"])}
        return {"user": user, "children": store.children(user["id"]), "school": store.linked_school(user["id"])}

    @router.get("/me/summary")
    def my_summary(user: dict = Depends(current_user)):
        return summarize(store.attempts(adult_id=user["id"]))

    # ---- Crianças ----

    @router.post("/children")
    def add_child(body: ChildIn, user: dict = Depends(family_user)):
        return store.add_child(user["id"], body.name, body.birth_year, body.avatar)

    @router.patch("/children/{child_id}")
    def update_child(body: ChildPatch, child: dict = Depends(own_child)):
        changes = body.model_dump(exclude_unset=True)
        store.update_child(child["id"], changes)
        return {**child, **changes}

    @router.delete("/children/{child_id}")
    def delete_child(child: dict = Depends(own_child)):
        store.delete_child(child["id"])
        return {"ok": True}

    @router.get("/children/{child_id}/progress")
    def get_progress(child: dict = Depends(readable_child)):
        return store.progress(child["id"])

    @router.put("/children/{child_id}/progress")
    def save_progress(body: ProgressIn, child: dict = Depends(own_child)):
        state = json.dumps(body.state, ensure_ascii=False, separators=(",", ":"))
        if len(state.encode()) > MAX_STATE_BYTES:
            raise HTTPException(413, "O progresso passou do limite de 200 kB.")
        return {"updated_at": store.save_progress(child["id"], state)}

    @router.get("/children/{child_id}/summary")
    def get_summary(child: dict = Depends(readable_child)):
        return child_summary(child["id"])

    # ---- Tentativas ----

    @router.post("/attempts")
    def add_attempt(body: AttemptIn, user: dict = Depends(current_user)):
        if body.child_id is not None:
            find_child(body.child_id, user)
        return {"id": store.add_attempt(user["id"], **body.model_dump())}

    # ---- Vínculo com a escola ----

    @router.post("/family/school")
    def link_school(body: SchoolCodeIn, user: dict = Depends(family_user)):
        school = store.link_school(user["id"], body.code)
        if not school:
            raise HTTPException(404, "Não encontramos uma escola com esse código.")
        return {"school": school}

    @router.delete("/family/school")
    def unlink_school(user: dict = Depends(family_user)):
        store.unlink_school(user["id"])
        return {"ok": True}

    @router.get("/school/overview")
    def school_overview(user: dict = Depends(school_user)):
        school = store.school_of(user["id"])
        families = store.linked_families(school["id"])
        for family in families:
            family["children"] = [{**child, "summary": child_summary(child["id"])} for child in store.children(family["id"])]
        return {"school": school, "families": families}

    # ---- Tutor: dica do sinal, conversa com a família e leitura do progresso ----

    @router.post("/coach")
    def coach(body: CoachIn, user: dict = Depends(current_user)):
        """Reescreve os ajustes medidos pela câmera como uma dica curta para o adulto."""
        if body.child_id is not None:
            find_child(body.child_id, user)
            past = store.attempts(child_id=body.child_id)
        else:
            past = store.attempts(adult_id=user["id"])
        recent = [a for a in past if a["sign_id"] == body.sign_id][-5:]
        seen = Counter(code for attempt in recent for code in attempt["issues"])
        repeated = [issue.code for issue in body.issues if seen[issue.code] >= 2]
        sign = language.SIGNS.get(body.sign_id, {}).get("label", body.sign_id)
        return language.coach_tip(llm, sign, body.audience, body.verdict, [issue.model_dump() for issue in body.issues],
                                  body.scores, repeated)

    @router.post("/tutor")
    def tutor(body: TutorIn, user: dict = Depends(current_user)):
        return language.tutor_reply(llm, [message.model_dump() for message in body.messages])

    @router.post("/conversa")
    def conversa(body: ChatIn, user: dict = Depends(current_user)):
        """Próximo turno do robô na conversa em Libras. Recebe e devolve só ids de sinais e a tradução."""
        return language.chat_turn(llm, [turn.model_dump() for turn in body.history]) or {"source": "regras"}

    # ---- Frases reais de Libras (SignVerse-2M): busca, movimento e conversa ----

    @router.get("/frases/status")
    def phrase_status():
        return phrases.status()

    @router.get("/frases")
    def phrase_search(q: str = "", limit: int = 12):
        if not q.strip():
            return []
        return phrases.search(q[:300], max(1, min(limit, 30)))

    @router.post("/frases/conversa")
    def phrase_conversation(body: PhraseChatIn, credentials: HTTPAuthorizationCredentials | None = Depends(bearer)):
        """O robô responde com uma frase do banco. O modelo de linguagem só entra para quem está na conta;
        sem conta, vale a frase mais parecida com a fala da pessoa."""
        if not phrases.status()["available"]:
            raise HTTPException(503, "O banco de frases ainda não foi montado neste computador.")
        signed_in = bool(credentials and store.user_by_token(credentials.credentials))
        return phrase_bank.phrase_chat(llm if signed_in else None, phrases, [turn.model_dump() for turn in body.history])

    @router.get("/frases/{phrase_id}")
    def phrase_motion(phrase_id: str):
        motion = phrases.motion(phrase_id)
        if not motion:
            raise HTTPException(404, "Frase não encontrada.")
        return motion

    @router.get("/children/{child_id}/insights")
    def child_insights(child: dict = Depends(readable_child), user: dict = Depends(current_user)):
        """Leitura do progresso; refeita só quando há tentativas novas."""
        summary = child_summary(child["id"])
        key = (child["id"], user["role"])
        cached = insight_cache.get(key)
        if not cached or cached[0] != (summary["attempts"], len(summary["learned"])):
            cached = ((summary["attempts"], len(summary["learned"])), language.insights(llm, summary, user["role"]))
            insight_cache[key] = cached
        return cached[1]

    return router
