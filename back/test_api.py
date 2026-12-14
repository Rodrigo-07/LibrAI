"""Testes das rotas de contas e resultados, em um app só com o roteador e um banco temporário."""
import json
import re

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from api import create_router
from store import Store

TIMESTAMP = re.compile(r"\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z")


@pytest.fixture
def store(tmp_path):
    return Store(tmp_path / "librai.db")


@pytest.fixture
def client(store):
    app = FastAPI()
    app.include_router(create_router(store))
    return TestClient(app)


def signup(client, email, role="family", **extra) -> dict:
    """Cria a conta e devolve o cabeçalho de autorização."""
    body = {"name": "Ana", "email": email, "password": "segredo1", "role": role, **extra}
    response = client.post("/api/auth/register", json=body)
    assert response.status_code == 200, response.text
    return {"Authorization": f"Bearer {response.json()['token']}"}


def signup_school(client, email="escola@teste.com", name="Escola Girassol") -> tuple[dict, dict]:
    """Cria a conta da escola e devolve a autorização e a escola, com o código."""
    auth = signup(client, email, role="school", school_name=name)
    return auth, client.get("/api/me", headers=auth).json()["school"]


def add_child(client, auth, name="Bia", **extra) -> int:
    response = client.post("/api/children", json={"name": name, **extra}, headers=auth)
    assert response.status_code == 200, response.text
    return response.json()["id"]


def add_attempt(client, auth, child_id, sign_id="agua", **extra) -> int:
    body = {"child_id": child_id, "sign_id": sign_id, "mode": "practice", "passed": True, "score": None, "issues": [], "source": "camera", **extra}
    response = client.post("/api/attempts", json=body, headers=auth)
    assert response.status_code == 200, response.text
    return response.json()["id"]


def set_time(store, attempt_id, at):
    with store.db:
        store.db.execute("UPDATE attempts SET created_at = ? WHERE id = ?", (at, attempt_id))


def count(store, table) -> int:
    return store.db.execute(f"SELECT COUNT(*) FROM {table}").fetchone()[0]


# ---- Contas ----

def test_register_login_logout(client):
    response = client.post("/api/auth/register", json={"name": " Ana ", "email": " Ana@Casa.com ", "password": "segredo1", "role": "family"})
    assert response.status_code == 200
    user = response.json()["user"]
    assert user == {"id": user["id"], "name": "Ana", "email": "ana@casa.com", "role": "family"}
    auth = {"Authorization": f"Bearer {response.json()['token']}"}
    assert client.get("/api/me", headers=auth).json() == {"user": user, "children": [], "school": None}

    login = client.post("/api/auth/login", json={"email": "ANA@casa.com", "password": "segredo1"})
    assert login.status_code == 200
    assert login.json()["user"] == user
    other = {"Authorization": f"Bearer {login.json()['token']}"}

    assert client.post("/api/auth/logout", headers=auth).json() == {"ok": True}
    assert client.get("/api/me", headers=auth).status_code == 401
    assert client.post("/api/auth/logout", headers=auth).status_code == 401
    assert client.get("/api/me", headers=other).status_code == 200  # a outra sessão continua


def test_requires_token(client, store):
    assert client.get("/api/me").status_code == 401
    assert client.get("/api/me", headers={"Authorization": "Bearer nada"}).status_code == 401
    assert client.get("/api/me", headers={"Authorization": "Basic abc"}).status_code == 401
    auth = signup(client, "ana@casa.com")
    with store.db:
        store.db.execute("UPDATE sessions SET created_at = '2020-01-01T00:00:00.000Z'")
    assert client.get("/api/me", headers=auth).status_code == 401  # sessão vencida


def test_duplicate_email(client):
    signup(client, "ana@casa.com")
    response = client.post("/api/auth/register", json={"name": "Outra", "email": "ANA@casa.com", "password": "segredo2", "role": "school", "school_name": "Escola"})
    assert response.status_code == 409
    assert "e-mail" in response.json()["detail"]


def test_wrong_password_and_unknown_email(client):
    signup(client, "ana@casa.com")
    wrong = client.post("/api/auth/login", json={"email": "ana@casa.com", "password": "errada1"})
    unknown = client.post("/api/auth/login", json={"email": "ninguem@casa.com", "password": "segredo1"})
    assert wrong.status_code == unknown.status_code == 401
    assert wrong.json() == unknown.json() == {"detail": "E-mail ou senha incorretos."}


@pytest.mark.parametrize("change, message", [
    ({"password": "12345"}, "Informe uma senha com pelo menos 6 caracteres."),
    ({"email": "sem-arroba"}, "Informe um e-mail válido."),
    ({"name": "  "}, "Informe um nome com até 80 caracteres."),
    ({"role": "admin"}, "Escolha conta de família ou de escola."),
    ({"role": "school"}, "Informe o nome da escola."),
])
def test_register_validation(client, change, message):
    body = {"name": "Ana", "email": "ana@casa.com", "password": "segredo1", "role": "family", **change}
    response = client.post("/api/auth/register", json=body)
    assert response.status_code == 422
    assert response.json() == {"detail": message}


def test_passwords_are_hashed_and_never_returned(client, store):
    response = client.post("/api/auth/register", json={"name": "Ana", "email": "ana@casa.com", "password": "segredo1", "role": "family"})
    assert "password" not in response.text and "segredo1" not in response.text
    row = store.db.execute("SELECT * FROM users").fetchone()
    assert b"segredo1" not in row["password_hash"] and len(row["password_salt"]) == 16
    token = response.json()["token"]
    assert store.db.execute("SELECT token_hash FROM sessions").fetchone()[0] != token


def test_school_account(client):
    auth, school = signup_school(client)
    assert school == {"id": school["id"], "name": "Escola Girassol", "code": school["code"]}
    assert re.fullmatch(r"[A-HJ-NP-Z2-9]{6}", school["code"])
    assert client.get("/api/me", headers=auth).json()["children"] == []


def test_role_restrictions(client):
    family = signup(client, "ana@casa.com")
    school, info = signup_school(client)
    child_id = add_child(client, family)
    client.post("/api/family/school", json={"code": info["code"]}, headers=family)

    assert client.post("/api/children", json={"name": "Bia"}, headers=school).status_code == 403
    assert client.patch(f"/api/children/{child_id}", json={"name": "Bia"}, headers=school).status_code == 403
    assert client.delete(f"/api/children/{child_id}", headers=school).status_code == 403
    assert client.put(f"/api/children/{child_id}/progress", json={"state": {}}, headers=school).status_code == 403
    assert client.post("/api/family/school", json={"code": info["code"]}, headers=school).status_code == 403
    assert client.delete("/api/family/school", headers=school).status_code == 403
    overview = client.get("/api/school/overview", headers=family)
    assert overview.status_code == 403
    assert overview.json() == {"detail": "Disponível apenas para contas de escola."}


# ---- Crianças ----

def test_child_crud(client):
    auth = signup(client, "ana@casa.com")
    created = client.post("/api/children", json={"name": " Bia ", "birth_year": 2019, "avatar": "abelha"}, headers=auth)
    child = created.json()
    assert child == {"id": child["id"], "name": "Bia", "birth_year": 2019, "avatar": "abelha"}
    second = client.post("/api/children", json={"name": "Caio"}, headers=auth).json()
    assert second == {"id": second["id"], "name": "Caio", "birth_year": None, "avatar": ""}
    assert client.get("/api/me", headers=auth).json()["children"] == [child, second]

    renamed = client.patch(f"/api/children/{child['id']}", json={"name": "Beatriz"}, headers=auth)
    assert renamed.json() == {**child, "name": "Beatriz"}  # os outros campos ficam
    cleared = client.patch(f"/api/children/{child['id']}", json={"birth_year": None, "avatar": "gato"}, headers=auth)
    assert cleared.json() == {"id": child["id"], "name": "Beatriz", "birth_year": None, "avatar": "gato"}
    assert client.get("/api/me", headers=auth).json()["children"][0] == cleared.json()
    assert client.patch(f"/api/children/{child['id']}", json={"name": None}, headers=auth).status_code == 422
    assert client.post("/api/children", json={"name": "Dudu", "birth_year": 1500}, headers=auth).status_code == 422


def test_delete_child_removes_progress_and_attempts(client, store):
    auth = signup(client, "ana@casa.com")
    child_id, sibling_id = add_child(client, auth), add_child(client, auth, "Caio")
    for target in (child_id, sibling_id, None):
        add_attempt(client, auth, target)
    client.put(f"/api/children/{child_id}/progress", json={"state": {"signs": {}}}, headers=auth)

    assert client.delete(f"/api/children/{child_id}", headers=auth).json() == {"ok": True}
    assert [child["id"] for child in client.get("/api/me", headers=auth).json()["children"]] == [sibling_id]
    assert (count(store, "progress"), count(store, "attempts")) == (0, 2)  # ficam a do irmão e a do adulto
    assert client.get(f"/api/children/{child_id}/summary", headers=auth).status_code == 404
    assert client.delete(f"/api/children/{child_id}", headers=auth).status_code == 404


def test_other_family_gets_404(client):
    owner, other = signup(client, "ana@casa.com"), signup(client, "joao@casa.com")
    child_id = add_child(client, owner)
    path = f"/api/children/{child_id}"
    responses = [
        client.patch(path, json={"name": "X"}, headers=other),
        client.delete(path, headers=other),
        client.get(f"{path}/progress", headers=other),
        client.put(f"{path}/progress", json={"state": {}}, headers=other),
        client.get(f"{path}/summary", headers=other),
        client.post("/api/attempts", json={"child_id": child_id, "sign_id": "agua", "mode": "practice", "passed": True, "score": None, "issues": [], "source": "camera"}, headers=other),
    ]
    assert [response.status_code for response in responses] == [404] * 6
    assert responses[0].json() == {"detail": "Criança não encontrada."}
    assert client.get("/api/me", headers=owner).json()["children"][0]["name"] == "Bia"


# ---- Progresso ----

def test_progress_save_and_load(client):
    auth = signup(client, "ana@casa.com")
    path = f"/api/children/{add_child(client, auth)}/progress"
    assert client.get(path, headers=auth).json() == {"state": None, "updated_at": None}

    state = {"signs": {"agua": {"ver": True, "fazer": "camera"}}, "missão": ["jantar", 3]}
    saved = client.put(path, json={"state": state}, headers=auth).json()
    assert TIMESTAMP.fullmatch(saved["updated_at"])
    assert client.get(path, headers=auth).json() == {"state": state, "updated_at": saved["updated_at"]}

    client.put(path, json={"state": {}}, headers=auth)
    assert client.get(path, headers=auth).json()["state"] == {}

    too_big = client.put(path, json={"state": {"x": "a" * 200_000}}, headers=auth)
    assert too_big.status_code == 413
    assert client.put(path, json={"state": [1, 2]}, headers=auth).json() == {"detail": "O progresso precisa ser um objeto."}
    assert client.get(path, headers=auth).json()["state"] == {}


# ---- Tentativas e resumo ----

def test_attempts_and_summary(client, store):
    auth = signup(client, "ana@casa.com")
    child_id = add_child(client, auth)
    attempts = [
        ("2026-03-01T10:00:00.000Z", dict(sign_id="agua", passed=False, score=0.4, issues=["handshape", "movement"])),
        ("2026-03-01T10:05:00.000Z", dict(sign_id="agua", score=0.9)),
        ("2026-03-02T09:00:00.000Z", dict(sign_id="agua", mode="challenge", passed=False, issues=["handshape"], source="adult")),
        ("2026-03-02T09:10:00.000Z", dict(sign_id="fome", mode="learn", score=0.7)),
        ("2026-03-04T18:00:00.000Z", dict(sign_id="fome", passed=False, score=0.5, issues=["location"])),
    ]
    for at, fields in attempts:
        set_time(store, add_attempt(client, auth, child_id, **fields), at)
    add_attempt(client, auth, None, sign_id="dor")  # a prática do adulto fica fora do resumo da criança
    state = {"signs": {"agua": {"ver": True, "fazer": "camera"}, "fome": {"ver": True}, "dor": {"fazer": "adulto"}, "sono": {"fazer": "pulou"}}}
    client.put(f"/api/children/{child_id}/progress", json={"state": state}, headers=auth)

    summary = client.get(f"/api/children/{child_id}/summary", headers=auth).json()
    assert set(summary) == {"attempts", "passed", "days_active", "last_at", "signs", "issues", "recent", "by_day", "learned"}
    assert (summary["attempts"], summary["passed"], summary["days_active"]) == (5, 2, 3)
    assert summary["last_at"] == "2026-03-04T18:00:00.000Z"
    assert summary["signs"] == [
        {"sign_id": "agua", "attempts": 3, "passed": 1, "last_at": "2026-03-02T09:00:00.000Z", "best_score": 0.9, "issues": {"handshape": 2, "movement": 1}},
        {"sign_id": "fome", "attempts": 2, "passed": 1, "last_at": "2026-03-04T18:00:00.000Z", "best_score": 0.7, "issues": {"location": 1}},
    ]
    assert summary["issues"] == [{"code": "handshape", "count": 2}, {"code": "location", "count": 1}, {"code": "movement", "count": 1}]
    assert summary["recent"][0] == {"sign_id": "fome", "passed": False, "score": 0.5, "at": "2026-03-04T18:00:00.000Z", "mode": "practice", "source": "camera", "issues": ["location"]}
    assert summary["recent"][2] == {"sign_id": "agua", "passed": False, "score": None, "at": "2026-03-02T09:00:00.000Z", "mode": "challenge", "source": "adult", "issues": ["handshape"]}
    assert [item["at"] for item in summary["recent"]] == [at for at, _ in reversed(attempts)]
    assert summary["by_day"] == [
        {"date": "2026-03-01", "attempts": 2, "passed": 1},
        {"date": "2026-03-02", "attempts": 2, "passed": 1},
        {"date": "2026-03-04", "attempts": 1, "passed": 0},
    ]
    assert summary["learned"] == ["agua", "dor"]


def test_summary_limits_recent_and_days(client, store):
    auth = signup(client, "ana@casa.com")
    child_id = add_child(client, auth)
    for day in range(1, 23):
        set_time(store, add_attempt(client, auth, child_id, passed=day % 2 == 0), f"2026-05-{day:02d}T12:00:00.000Z")

    summary = client.get(f"/api/children/{child_id}/summary", headers=auth).json()
    assert (summary["attempts"], summary["passed"], summary["days_active"]) == (22, 11, 22)
    assert [item["at"][:10] for item in summary["recent"]] == [f"2026-05-{day:02d}" for day in range(22, 2, -1)]
    assert [day["date"] for day in summary["by_day"]] == [f"2026-05-{day:02d}" for day in range(9, 23)]


def test_empty_summary(client):
    auth = signup(client, "ana@casa.com")
    summary = client.get(f"/api/children/{add_child(client, auth)}/summary", headers=auth).json()
    assert summary == {"attempts": 0, "passed": 0, "days_active": 0, "last_at": None, "signs": [], "issues": [], "recent": [], "by_day": [], "learned": []}


def test_adult_summary(client):
    auth, other = signup(client, "ana@casa.com"), signup(client, "joao@casa.com")
    child_id = add_child(client, auth)
    client.put(f"/api/children/{child_id}/progress", json={"state": {"signs": {"agua": {"fazer": "camera"}}}}, headers=auth)
    add_attempt(client, auth, child_id)
    add_attempt(client, auth, None, sign_id="bom-dia", passed=False, issues=["movement"])
    add_attempt(client, auth, None, sign_id="bom-dia", score=0.8)
    add_attempt(client, other, None, sign_id="fome")

    summary = client.get("/api/me/summary", headers=auth).json()
    assert (summary["attempts"], summary["passed"], summary["days_active"]) == (2, 1, 1)
    assert TIMESTAMP.fullmatch(summary["last_at"])
    assert summary["signs"] == [{"sign_id": "bom-dia", "attempts": 2, "passed": 1, "last_at": summary["last_at"], "best_score": 0.8, "issues": {"movement": 1}}]
    assert summary["issues"] == [{"code": "movement", "count": 1}]
    assert summary["by_day"] == [{"date": summary["last_at"][:10], "attempts": 2, "passed": 1}]
    assert summary["learned"] == []

    school, _ = signup_school(client)  # a pessoa da escola também pode praticar
    add_attempt(client, school, None, sign_id="escola")
    assert client.get("/api/me/summary", headers=school).json()["attempts"] == 1


@pytest.mark.parametrize("change", [
    {"issues": ["x"] * 9}, {"mode": "jogo"}, {"source": "robot"}, {"sign_id": ""}, {"passed": None}, {"child_id": "abc"},
])
def test_attempt_validation(client, change):
    auth = signup(client, "ana@casa.com")
    body = {"child_id": None, "sign_id": "agua", "mode": "practice", "passed": True, "score": 0.5, "issues": [], "source": "camera", **change}
    response = client.post("/api/attempts", json=body, headers=auth)
    assert response.status_code == 422
    assert isinstance(response.json()["detail"], str)


# ---- Escola ----

def test_school_link_and_overview(client):
    linked, unlinked = signup(client, "ana@casa.com"), signup(client, "joao@casa.com")
    school, info = signup_school(client)
    child_id, other_child = add_child(client, linked, birth_year=2020, avatar="abelha"), add_child(client, unlinked, "Caio")
    add_attempt(client, linked, child_id, passed=False, issues=["handshape"])
    add_attempt(client, linked, None, sign_id="fome")  # a prática do adulto não vai para a escola
    client.put(f"/api/children/{child_id}/progress", json={"state": {"signs": {"agua": {"fazer": "adulto"}}}}, headers=linked)

    # Antes do vínculo a escola não vê ninguém
    assert client.get("/api/school/overview", headers=school).json() == {"school": info, "families": []}
    assert client.get(f"/api/children/{child_id}/summary", headers=school).status_code == 404

    unknown = client.post("/api/family/school", json={"code": "ZZZZZZ"}, headers=linked)
    assert (unknown.status_code, unknown.json()) == (404, {"detail": "Não encontramos uma escola com esse código."})
    link = client.post("/api/family/school", json={"code": f" {info['code'].lower()} "}, headers=linked)
    assert link.json() == {"school": {"id": info["id"], "name": "Escola Girassol"}}
    assert client.get("/api/me", headers=linked).json()["school"] == {"id": info["id"], "name": "Escola Girassol"}

    overview = client.get("/api/school/overview", headers=school).json()
    assert overview["school"] == info
    (family,) = overview["families"]
    assert set(family) == {"id", "name", "linked_at", "children"}
    assert family["id"] == client.get("/api/me", headers=linked).json()["user"]["id"]
    assert family["name"] == "Ana" and TIMESTAMP.fullmatch(family["linked_at"])
    (child,) = family["children"]
    assert {key: child[key] for key in ("id", "name", "birth_year", "avatar")} == {"id": child_id, "name": "Bia", "birth_year": 2020, "avatar": "abelha"}
    assert (child["summary"]["attempts"], child["summary"]["passed"]) == (1, 0)
    assert child["summary"]["issues"] == [{"code": "handshape", "count": 1}]
    assert child["summary"]["learned"] == ["agua"]

    # A escola vinculada lê o resumo e o progresso, mas só os da família vinculada
    assert client.get(f"/api/children/{child_id}/summary", headers=school).json() == child["summary"]
    assert client.get(f"/api/children/{child_id}/progress", headers=school).json()["state"] == {"signs": {"agua": {"fazer": "adulto"}}}
    assert client.get(f"/api/children/{other_child}/summary", headers=school).status_code == 404
    assert client.get(f"/api/children/{other_child}/progress", headers=school).status_code == 404
    blocked = client.post("/api/attempts", json={"child_id": child_id, "sign_id": "agua", "mode": "practice", "passed": True, "score": None, "issues": [], "source": "camera"}, headers=school)
    assert blocked.status_code == 404


def test_relink_and_unlink(client):
    family = signup(client, "ana@casa.com")
    first, first_info = signup_school(client, "a@escola.com", "Escola A")
    second, second_info = signup_school(client, "b@escola.com", "Escola B")
    child_id = add_child(client, family)
    client.post("/api/family/school", json={"code": first_info["code"]}, headers=family)

    # Um novo código troca a escola: a família fica em uma só
    client.post("/api/family/school", json={"code": second_info["code"]}, headers=family)
    assert client.get("/api/me", headers=family).json()["school"] == {"id": second_info["id"], "name": "Escola B"}
    assert client.get("/api/school/overview", headers=first).json()["families"] == []
    assert client.get(f"/api/children/{child_id}/summary", headers=first).status_code == 404
    assert len(client.get("/api/school/overview", headers=second).json()["families"]) == 1
    assert client.get(f"/api/children/{child_id}/summary", headers=second).status_code == 200

    assert client.delete("/api/family/school", headers=family).json() == {"ok": True}
    assert client.get("/api/me", headers=family).json()["school"] is None
    assert client.get("/api/school/overview", headers=second).json()["families"] == []
    assert client.get(f"/api/children/{child_id}/summary", headers=second).status_code == 404
    assert client.get(f"/api/children/{child_id}/progress", headers=second).status_code == 404
    assert client.delete("/api/family/school", headers=family).json() == {"ok": True}  # sem vínculo, continua ok


# ---------- Tutor: dica, conversa e leitura do progresso ----------

class FakeLLM:
    """Modelo de linguagem de mentira: devolve a resposta combinada e guarda o que recebeu."""
    available = True

    def __init__(self, reply):
        self.reply, self.calls = reply, []

    def ask(self, system, prompt, as_json=False, temperature=0.3, schema=None):
        self.calls.append((system, prompt))
        self.schema = schema
        return self.reply


def client_with(store, llm):
    app = FastAPI()
    app.include_router(create_router(store, llm))
    return TestClient(app)


LOW = {"code": "location.low", "group": "location", "text": "Subam a mão: o sinal é feito na altura do rosto."}


def test_coach_uses_rules_without_llm_and_never_calls_it_without_issues(store):
    plain = client_with(store, None)
    auth = signup(plain, "a@teste.com")
    tip = plain.post("/api/coach", json={"sign_id": "agua", "verdict": "quase", "issues": [LOW]}, headers=auth).json()
    assert tip == {"text": LOW["text"], "source": "regras"}

    llm = FakeLLM("Boa forma da mão! Subam a mão até o rosto.")
    smart = client_with(store, llm)
    empty = smart.post("/api/coach", json={"sign_id": "agua", "verdict": "ok", "issues": []}, headers=auth).json()
    assert empty["source"] == "regras" and "Muito bem" in empty["text"] and llm.calls == []
    tip = smart.post("/api/coach", json={"sign_id": "agua", "verdict": "quase", "issues": [LOW], "scores": {"handshape": 95}}, headers=auth).json()
    assert tip == {"text": "Boa forma da mão! Subam a mão até o rosto.", "source": "gemini"}
    system, prompt = llm.calls[0]
    assert "ÁGUA" in prompt and "Subam a mão" in prompt and "Ana" not in prompt    # sem o nome de ninguém


def test_coach_falls_back_when_the_llm_answer_breaks_the_rules(store):
    client = client_with(store, FakeLLM("x" * 600))
    auth = signup(client, "a@teste.com")
    tip = client.post("/api/coach", json={"sign_id": "agua", "verdict": "quase", "issues": [LOW]}, headers=auth).json()
    assert tip == {"text": LOW["text"], "source": "regras"}


def test_coach_tells_the_llm_when_an_issue_repeats(store):
    llm = FakeLLM("Dica.")
    client = client_with(store, llm)
    auth = signup(client, "a@teste.com")
    child = add_child(client, auth)
    for _ in range(2):
        client.post("/api/attempts", headers=auth, json={"child_id": child, "sign_id": "agua", "mode": "practice", "passed": False,
                                                         "score": 0.1, "issues": ["location.low"], "source": "camera"})
    client.post("/api/coach", json={"sign_id": "agua", "verdict": "quase", "issues": [LOW], "child_id": child}, headers=auth)
    assert "abaixo do lugar do sinal" in llm.calls[0][1]


def test_tutor_only_returns_signs_from_the_catalog(store):
    llm = FakeLLM('{"text": "Usem ÁGUA e MAIS na refeição.", "signs": ["agua", "inventado", "mais"], "practice": "sorvete"}')
    client = client_with(store, llm)
    auth = signup(client, "a@teste.com")
    reply = client.post("/api/tutor", json={"messages": [{"role": "user", "text": "Como peço água?"}]}, headers=auth).json()
    assert reply == {"text": "Usem ÁGUA e MAIS na refeição.", "signs": ["agua", "mais"], "practice": None, "source": "gemini"}
    assert client.post("/api/tutor", json={"messages": [{"role": "user", "text": "oi"}]}).status_code == 401


def test_tutor_without_llm_finds_signs_by_keyword(store):
    client = client_with(store, None)
    auth = signup(client, "a@teste.com")
    reply = client.post("/api/tutor", json={"messages": [{"role": "user", "text": "quero treinar o sinal de água"}]}, headers=auth).json()
    assert reply["signs"] == ["agua"] and reply["practice"] == "agua" and reply["source"] == "regras"
    other = client.post("/api/tutor", json={"messages": [{"role": "user", "text": "como é girafa?"}]}, headers=auth).json()
    assert other["signs"] == [] and "INES" in other["text"]


def test_insights_follow_the_saved_attempts_and_are_shared_with_the_school(store):
    llm = FakeLLM('{"headline": "Vai bem em ÁGUA.", "strengths": ["Acerta ÁGUA."], "focus": ["LEITE: subir a mão."], "next_sign": "leite"}')
    client = client_with(store, llm)
    auth = signup(client, "a@teste.com")
    child = add_child(client, auth)
    few = client.get(f"/api/children/{child}/insights", headers=auth).json()
    assert few["source"] == "regras" and "poucas tentativas" in few["headline"] and llm.calls == []
    for sign, passed in (("agua", True), ("agua", True), ("leite", False), ("leite", False)):
        client.post("/api/attempts", headers=auth, json={"child_id": child, "sign_id": sign, "mode": "practice", "passed": passed,
                                                         "score": 0.5, "issues": [] if passed else ["location.low"], "source": "camera"})
    read = client.get(f"/api/children/{child}/insights", headers=auth).json()
    assert read == {"headline": "Vai bem em ÁGUA.", "strengths": ["Acerta ÁGUA."], "focus": ["LEITE: subir a mão."], "next_sign": "leite", "source": "gemini"}
    assert "Bia" not in llm.calls[0][1] and "LEITE" in llm.calls[0][1]
    client.get(f"/api/children/{child}/insights", headers=auth)
    assert len(llm.calls) == 1                                    # sem tentativas novas, vale a leitura guardada

    school_auth, school = signup_school(client)
    assert client.get(f"/api/children/{child}/insights", headers=school_auth).status_code == 404
    client.post("/api/family/school", json={"code": school["code"]}, headers=auth)
    assert client.get(f"/api/children/{child}/insights", headers=school_auth).status_code == 200
    assert "professor" in llm.calls[-1][0]


def test_insights_by_rules_name_the_sign_that_needs_practice(store):
    client = client_with(store, None)
    auth = signup(client, "a@teste.com")
    child = add_child(client, auth)
    for sign, passed in (("agua", True), ("leite", False), ("leite", False)):
        client.post("/api/attempts", headers=auth, json={"child_id": child, "sign_id": sign, "mode": "practice", "passed": passed,
                                                         "score": 0.5, "issues": [] if passed else ["location.low"], "source": "camera"})
    read = client.get(f"/api/children/{child}/insights", headers=auth).json()
    assert read["next_sign"] == "leite" and "LEITE" in read["focus"][0] and "abaixo do lugar" in read["focus"][0]
    assert "ÁGUA" in read["strengths"][1]


@pytest.fixture
def robot_signs(tmp_path, monkeypatch):
    """Lista curta de sinais do robô, no lugar da exportada para o frontend."""
    import llm as language
    path = tmp_path / "index.json"
    path.write_text(json.dumps([{"id": sign_id, "label": sign_id.upper()} for sign_id in ("oi", "agua", "leite", "quer", "que", "sim", "nao")]))
    monkeypatch.setattr(language, "ROBOT_SIGNS", path)


def test_conversa_sends_only_sign_ids_and_accepts_a_valid_turn(store, robot_signs):
    turn = {"sentences": [{"signs": ["agua", "sim"], "text": "Água, claro!"}, {"signs": ["quer", "que"], "text": "O que mais você quer?"}],
            "replies": ["leite", "agua", "girafa", "nao"]}
    llm = FakeLLM(json.dumps(turn))
    client = client_with(store, llm)
    auth = signup(client, "ana@teste.com")
    history = [{"who": "robo", "signs": ["oi", "quer", "que"]}, {"who": "crianca", "signs": ["agua"]}]
    reply = client.post("/api/conversa", json={"history": history}, headers=auth).json()
    assert reply == {"sentences": turn["sentences"], "replies": ["leite", "agua", "nao"], "source": "gemini"}
    assert llm.calls[0][1] == "Robô: oi quer que\nCriança: agua"
    # O esquema da resposta só aceita os sinais do robô.
    assert llm.schema["properties"]["replies"]["items"]["enum"] == ["oi", "agua", "leite", "quer", "que", "sim", "nao"]
    assert client.post("/api/conversa", json={"history": history}).status_code == 401


@pytest.mark.parametrize("answer", [
    "não é json",
    json.dumps({"sentences": [{"signs": ["girafa"], "text": "Girafa!"}], "replies": ["sim", "nao"]}),
    json.dumps({"sentences": [{"signs": ["oi"], "text": "Oi!"}], "replies": ["sim"]}),
    json.dumps({"sentences": [], "replies": ["sim", "nao"]}),
])
def test_conversa_falls_back_to_the_local_script(store, robot_signs, answer):
    client = client_with(store, FakeLLM(answer))
    auth = signup(client, "ana@teste.com")
    reply = client.post("/api/conversa", json={"history": [{"who": "crianca", "signs": ["oi"]}]}, headers=auth).json()
    assert reply == {"source": "regras"}


def test_conversa_without_llm_uses_the_local_script(client, robot_signs):
    auth = signup(client, "ana@teste.com")
    assert client.post("/api/conversa", json={"history": [{"who": "crianca", "signs": ["oi"]}]}, headers=auth).json() == {"source": "regras"}


# ---------- Frases reais: busca, movimento e conversa ----------

class ScriptedLLM(FakeLLM):
    """Devolve uma resposta por chamada, na ordem combinada."""

    def __init__(self, *replies):
        super().__init__(None)
        self.replies = list(replies)

    def ask(self, system, prompt, as_json=False, temperature=0.3, schema=None):
        self.calls.append((system, prompt))
        return self.replies.pop(0)


@pytest.fixture
def bank(tmp_path):
    """Banco pequeno: um vídeo com quatro frases de dois quadros; a mão direita falta no primeiro quadro."""
    import numpy as np
    import phrases
    folder = tmp_path / "frases"
    folder.mkdir()
    points = np.full((8, 2, 21, 2), 100, dtype=np.int16)
    points[0, 1] = phrases.MISSING
    np.save(folder / "video1.npy", points)
    texts = ["Oi, tudo bem com você?", "Eu gosto muito de comer banana.", "Obrigado por assistir!", "oi tudo bem com você!"]
    rows = [dict(id=f"video1-{number:03d}", video="video1", text=text, seconds=3.0, timing="manual" if number < 3 else "uniforme",
                 fps=12, head=0.5, visible=0.9, offset=2 * number, count=2) for number, text in enumerate(texts)]
    (folder / "index.jsonl").write_text("".join(json.dumps(row) + "\n" for row in rows) + '{"id": "pela-met')
    return phrases.PhraseBank(folder)


def phrase_client(store, bank, llm=None):
    app = FastAPI()
    app.include_router(create_router(store, llm, bank))
    return TestClient(app)


def test_phrase_search_ranks_by_words_and_skips_repeated_captions(store, bank):
    client = phrase_client(store, bank)
    assert client.get("/api/frases/status").json() == {"available": True, "phrases": 4, "videos": 1, "hours": 0.0}
    found = client.get("/api/frases", params={"q": "tudo bem?"}).json()
    assert found == [{"id": "video1-000", "text": "Oi, tudo bem com você?", "seconds": 3.0, "timing": "manual"}]
    assert [row["id"] for row in client.get("/api/frases", params={"q": "quero banana"}).json()] == ["video1-001"]
    assert client.get("/api/frases", params={"q": "girafa"}).json() == []
    assert client.get("/api/frases", params={"q": " "}).json() == []


def test_phrase_motion_comes_in_the_robot_format(store, bank):
    client = phrase_client(store, bank)
    motion = client.get("/api/frases/video1-000").json()
    assert (motion["fps"], motion["head"], motion["unit"], motion["label"]) == (12, 0.5, 0.001, "Oi, tudo bem com você?")
    left, right, extra = motion["frames"][0]
    assert left[:6] == [100, 100, 0, 100, 100, 0] and len(left) == 63 and right is None and extra is None
    assert len(motion["frames"][1][1]) == 63
    assert motion["frames"][-1] == [None, None, None]      # as mãos descem no fim
    assert client.get("/api/frases/video1-999").status_code == 404


def test_phrase_chat_lets_the_llm_choose_among_bank_phrases(store, bank):
    llm = ScriptedLLM(json.dumps({"respostas": ["Tudo bem, e você?", "Eu gosto de banana."], "sugestoes": ["Estou bem!", "Tchau!"]}),
                      json.dumps({"escolha": 1, "aproximada": False}))
    client = phrase_client(store, bank, llm)
    auth = signup(client, "ana@teste.com")
    reply = client.post("/api/frases/conversa", json={"history": [{"who": "pessoa", "text": "Oi! Do que você gosta?"}]}, headers=auth).json()
    assert reply == {"phrase": {"id": "video1-001", "text": "Eu gosto muito de comer banana.", "seconds": 3.0, "timing": "manual"},
                     "intent": "Tudo bem, e você?", "close": False, "replies": ["Estou bem!", "Tchau!"], "source": "gemini"}
    assert "0. Oi, tudo bem com você?\n1. Eu gosto muito de comer banana." in llm.calls[1][1]
    # Uma frase já usada na conversa não volta; escolha inválida vira a primeira candidata, marcada como aproximada.
    llm.replies = [json.dumps({"respostas": ["Tudo bem?", "Banana!"], "sugestoes": []}), json.dumps({"escolha": 7})]
    history = [{"who": "robo", "text": "Eu gosto muito de comer banana.", "id": "video1-001"}, {"who": "pessoa", "text": "Eu também!"}]
    reply = client.post("/api/frases/conversa", json={"history": history}, headers=auth).json()
    assert (reply["phrase"]["id"], reply["close"]) == ("video1-000", True) and len(reply["replies"]) == 4
    # A frase escolhida pode ser só parecida com o que o robô queria dizer.
    llm.replies = [json.dumps({"respostas": ["Obrigado!"], "sugestoes": ["De nada!"]}), json.dumps({"escolha": 0, "aproximada": True})]
    reply = client.post("/api/frases/conversa", json={"history": [{"who": "pessoa", "text": "Parabéns!"}]}, headers=auth).json()
    assert (reply["phrase"]["id"], reply["close"], reply["replies"]) == ("video1-002", True, ["De nada!"])


def test_phrase_chat_without_account_uses_the_nearest_phrase_and_no_llm(store, bank):
    llm = ScriptedLLM()
    client = phrase_client(store, bank, llm)
    reply = client.post("/api/frases/conversa", json={"history": [{"who": "pessoa", "text": "Obrigado!"}]}).json()
    assert (reply["phrase"]["id"], reply["source"], reply["intent"], reply["close"]) == ("video1-002", "regras", None, True)
    assert llm.calls == []
    assert client.post("/api/frases/conversa", json={"history": [{"who": "pessoa", "text": "girafa"}]}).json()["phrase"] is None


def test_phrase_chat_says_when_the_bank_is_missing(store, tmp_path):
    import phrases
    client = phrase_client(store, phrases.PhraseBank(tmp_path / "vazio"))
    assert client.get("/api/frases/status").json()["available"] is False
    assert client.post("/api/frases/conversa", json={"history": [{"who": "pessoa", "text": "Oi"}]}).status_code == 503
