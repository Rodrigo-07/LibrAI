"""Preenche o banco com uma escola, três famílias e duas semanas de prática inventada.

Serve para apresentar o painel da escola e a leitura do tutor sem esperar dias de uso.
Os dados são fictícios e ficam marcados pelo domínio demo.librai.example.

    cd back
    uv run --locked python seed_demo.py

As contas criadas e a senha da demonstração aparecem no terminal. Rodar de novo apaga
e recria só as contas da demonstração.
"""
import argparse
import json
import random
import secrets
from datetime import datetime, timedelta, timezone
from pathlib import Path

from store import Store

DOMAIN = "demo.librai.example"
SCHOOL = ("Professora Lia", f"escola@{DOMAIN}", "Escola Bilíngue Aurora")
# família, e-mail, crianças (apelido, ano, figura, perfil de prática)
FAMILIES = [
    ("Marina", f"marina@{DOMAIN}", [("Bia", 2021, "🐼", "firme")]),
    ("Carlos", f"carlos@{DOMAIN}", [("Téo", 2020, "🦊", "lugar"), ("Nina", 2022, "🐰", "inicio")]),
    ("Joana", f"joana@{DOMAIN}", [("Dudu", 2019, "🦁", "forma")]),
]
# Por perfil: sinais praticados, chance de acerto e o ajuste que mais aparece.
PROFILES = {
    "firme": (["bom-dia", "leite", "agua", "fome", "obrigado", "dormir", "mae", "abraco"], 0.8, ["movement.small"]),
    "lugar": (["agua", "fome", "mais", "por-favor", "banho", "dormir"], 0.5, ["location.low", "location.low", "movement.small"]),
    "inicio": (["leite", "mae", "pai"], 0.35, ["hands.missing", "handshape.open", "location.low"]),
    "forma": (["escola", "amigo", "livro", "lapis", "bola", "mochila", "agua"], 0.6, ["handshape.close", "handshape.extend", "orientation.fingers"]),
}


def stamp(days_ago, minute):
    """Um instante no passado: há days_ago dias, uma hora antes de agora, mais alguns minutos."""
    moment = datetime.now(timezone.utc) - timedelta(days=days_ago, hours=1) + timedelta(minutes=minute)
    return moment.isoformat(timespec="milliseconds").replace("+00:00", "Z")


def clear(store):
    users = [row["id"] for row in store._all("SELECT id FROM users WHERE email LIKE ?", f"%@{DOMAIN}")]
    for user in users:
        for child in store.children(user):
            store.delete_child(child["id"])
        store._run("DELETE FROM attempts WHERE user_id = ?", user)
        store._run("DELETE FROM users WHERE id = ?", user)
    return len(users)


def main():
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--db", help="arquivo do banco (padrão: o mesmo da API)")
    parser.add_argument("--seed", type=int, default=7)
    args = parser.parse_args()
    store = Store(args.db)
    rng = random.Random(args.seed)
    known = {sign["id"] for trail in json.loads(Path(__file__).with_name("signs.json").read_text(encoding="utf-8")) for sign in trail["signs"]}
    password = secrets.token_urlsafe(9)

    removed = clear(store)
    school_user = store.create_user(SCHOOL[0], SCHOOL[1], password, "school", SCHOOL[2])
    code = store.school_of(school_user["id"])["code"]

    total = 0
    for name, email, children in FAMILIES:
        family = store.create_user(name, email, password, "family")
        store.link_school(family["id"], code)
        for nickname, year, avatar, profile in children:
            child = store.add_child(family["id"], nickname, year, avatar)
            signs, skill, issues = PROFILES[profile]
            signs = [sign for sign in signs if sign in known]
            state = {"signs": {}, "mission": None}
            for day in sorted(rng.sample(range(14), k=rng.randint(4, 8)), reverse=True):
                # A criança melhora com os dias: a chance de acerto cresce até a data de hoje.
                chance = min(0.95, skill + (13 - day) * 0.02)
                for minute, sign in enumerate(rng.sample(signs, k=min(len(signs), rng.randint(2, 4)))):
                    for retry in range(rng.randint(1, 3)):
                        passed = rng.random() < chance
                        found = [] if passed and rng.random() < 0.6 else rng.sample(issues, k=min(len(set(issues)), rng.randint(1, 2)))
                        score = rng.randint(78, 98) if passed else rng.randint(35, 70)
                        attempt = store.add_attempt(family["id"], child["id"], sign, "practice", passed, score, sorted(set(found)), "camera")
                        store._run("UPDATE attempts SET created_at = ? WHERE id = ?", stamp(day, minute * 4 + retry), attempt)
                        total += 1
                        if passed:
                            state["signs"][sign] = {"ver": True, "reconhecer": True, "fazer": "camera"}
                            break
                    else:
                        state["signs"].setdefault(sign, {"ver": True, "reconhecer": True})
            store.save_progress(child["id"], json.dumps(state, ensure_ascii=False))

    print(f"Demonstração pronta: {len(FAMILIES)} famílias, {sum(len(f[2]) for f in FAMILIES)} crianças, {total} tentativas"
          + (f" ({removed} contas antigas da demonstração foram recriadas)." if removed else "."))
    print(f"Escola:   {SCHOOL[1]}  (código para as famílias: {code})")
    for name, email, _ in FAMILIES:
        print(f"Família:  {email}  ({name})")
    print(f"Senha de todas as contas da demonstração: {password}")


if __name__ == "__main__":
    main()
