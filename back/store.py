"""Armazenamento em SQLite: contas, crianças, vínculo com a escola e resultados."""
import hashlib, hmac, json, os, secrets, sqlite3, threading
from contextlib import contextmanager
from datetime import datetime, timedelta, timezone
from pathlib import Path

CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"  # sem O/0 e I/1, que se confundem
SESSION_DAYS = 90
CHILD_FIELDS = ("name", "birth_year", "avatar")

SCHEMA = """
CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash BLOB NOT NULL,
    password_salt BLOB NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('family', 'school')),
    created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS schools (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    code TEXT NOT NULL UNIQUE
);
CREATE TABLE IF NOT EXISTS children (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    family_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    birth_year INTEGER,
    avatar TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS links (
    family_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS progress (
    child_id INTEGER PRIMARY KEY REFERENCES children(id) ON DELETE CASCADE,
    state TEXT NOT NULL,
    updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS attempts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    child_id INTEGER REFERENCES children(id) ON DELETE CASCADE,
    sign_id TEXT NOT NULL,
    mode TEXT NOT NULL,
    passed INTEGER NOT NULL,
    score REAL,
    issues TEXT NOT NULL DEFAULT '[]',
    source TEXT NOT NULL,
    created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS attempts_child ON attempts(child_id);
CREATE INDEX IF NOT EXISTS attempts_user ON attempts(user_id);
CREATE INDEX IF NOT EXISTS children_family ON children(family_id);
"""


def now(days_ago: int = 0) -> str:
    """Data e hora em UTC no formato ISO 8601 com milissegundos, como o toISOString do JavaScript."""
    moment = datetime.now(timezone.utc) - timedelta(days=days_ago)
    return moment.isoformat(timespec="milliseconds").replace("+00:00", "Z")


def hash_password(password: str, salt: bytes) -> bytes:
    return hashlib.scrypt(password.encode(), salt=salt, n=2**14, r=8, p=1, dklen=32)


def hash_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


class Store:
    def __init__(self, path: str | os.PathLike | None = None):
        path = path or os.getenv("LIBRAI_DB") or Path(__file__).with_name("librai.db")
        self.lock = threading.Lock()
        self.db = sqlite3.connect(path, check_same_thread=False)
        self.db.row_factory = sqlite3.Row
        self.db.execute("PRAGMA foreign_keys = ON")
        self.db.executescript(SCHEMA)

    @contextmanager
    def _tx(self):
        """Uma transação por vez: a conexão é compartilhada pelas threads do FastAPI."""
        with self.lock, self.db:
            yield self.db

    def _all(self, sql: str, *params) -> list[dict]:
        with self._tx() as db:
            return [dict(row) for row in db.execute(sql, params)]

    def _one(self, sql: str, *params) -> dict | None:
        rows = self._all(sql, *params)
        return rows[0] if rows else None

    def _run(self, sql: str, *params) -> int:
        with self._tx() as db:
            return db.execute(sql, params).lastrowid

    # ---- Contas e sessões ----

    def create_user(self, name: str, email: str, password: str, role: str, school_name: str | None = None) -> dict | None:
        """Cria a conta (e a escola, com o código de convite). Devolve None se o e-mail já tem conta."""
        salt = secrets.token_bytes(16)
        try:
            with self._tx() as db:
                user_id = db.execute(
                    "INSERT INTO users (name, email, password_hash, password_salt, role, created_at) VALUES (?, ?, ?, ?, ?, ?)",
                    (name, email, hash_password(password, salt), salt, role, now()),
                ).lastrowid
                if role == "school":
                    code = None
                    while not code or db.execute("SELECT 1 FROM schools WHERE code = ?", (code,)).fetchone():
                        code = "".join(secrets.choice(CODE_CHARS) for _ in range(6))
                    db.execute("INSERT INTO schools (user_id, name, code) VALUES (?, ?, ?)", (user_id, school_name, code))
        except sqlite3.IntegrityError:
            return None
        return {"id": user_id, "name": name, "email": email, "role": role}

    def check_login(self, email: str, password: str) -> dict | None:
        row = self._one("SELECT * FROM users WHERE email = ?", email)
        # Calcula o hash mesmo sem conta, para o tempo de resposta não revelar quais e-mails existem.
        digest = hash_password(password, row["password_salt"] if row else bytes(16))
        if not row or not hmac.compare_digest(digest, row["password_hash"]):
            return None
        return {key: row[key] for key in ("id", "name", "email", "role")}

    def create_session(self, user_id: int) -> str:
        """Guarda só o hash do token; o valor original fica com quem entrou."""
        token = secrets.token_urlsafe(32)
        with self._tx() as db:
            db.execute("DELETE FROM sessions WHERE created_at < ?", (now(SESSION_DAYS),))
            db.execute("INSERT INTO sessions (token_hash, user_id, created_at) VALUES (?, ?, ?)", (hash_token(token), user_id, now()))
        return token

    def user_by_token(self, token: str) -> dict | None:
        return self._one(
            "SELECT u.id, u.name, u.email, u.role FROM sessions s JOIN users u ON u.id = s.user_id"
            " WHERE s.token_hash = ? AND s.created_at >= ?",
            hash_token(token), now(SESSION_DAYS),
        )

    def delete_session(self, token: str) -> None:
        self._run("DELETE FROM sessions WHERE token_hash = ?", hash_token(token))

    # ---- Escola e vínculo ----

    def school_of(self, user_id: int) -> dict | None:
        return self._one("SELECT id, name, code FROM schools WHERE user_id = ?", user_id)

    def linked_school(self, family_id: int) -> dict | None:
        return self._one(
            "SELECT s.id, s.name FROM links l JOIN schools s ON s.id = l.school_id WHERE l.family_id = ?", family_id
        )

    def link_school(self, family_id: int, code: str) -> dict | None:
        """Vincula a família à escola do código, no lugar de qualquer vínculo anterior."""
        school = self._one("SELECT id, name FROM schools WHERE code = ?", code)
        if school:
            self._run(
                "INSERT INTO links (family_id, school_id, created_at) VALUES (?, ?, ?)"
                " ON CONFLICT (family_id) DO UPDATE SET school_id = excluded.school_id, created_at = excluded.created_at",
                family_id, school["id"], now(),
            )
        return school

    def unlink_school(self, family_id: int) -> None:
        self._run("DELETE FROM links WHERE family_id = ?", family_id)

    def linked_families(self, school_id: int) -> list[dict]:
        return self._all(
            "SELECT u.id, u.name, l.created_at AS linked_at FROM links l JOIN users u ON u.id = l.family_id"
            " WHERE l.school_id = ? ORDER BY u.name, u.id",
            school_id,
        )

    # ---- Crianças ----

    def children(self, family_id: int) -> list[dict]:
        return self._all("SELECT id, name, birth_year, avatar FROM children WHERE family_id = ? ORDER BY id", family_id)

    def child(self, child_id: int, user_id: int, shared: bool = False) -> dict | None:
        """A criança, se é da família `user_id` ou, com `shared`, se a família está vinculada à escola dessa conta."""
        sql = "SELECT c.id, c.name, c.birth_year, c.avatar FROM children c WHERE c.id = ? AND (c.family_id = ?"
        params = [child_id, user_id]
        if shared:
            sql += " OR EXISTS (SELECT 1 FROM links l JOIN schools s ON s.id = l.school_id WHERE l.family_id = c.family_id AND s.user_id = ?)"
            params.append(user_id)
        return self._one(sql + ")", *params)

    def add_child(self, family_id: int, name: str, birth_year: int | None, avatar: str) -> dict:
        child_id = self._run(
            "INSERT INTO children (family_id, name, birth_year, avatar, created_at) VALUES (?, ?, ?, ?, ?)",
            family_id, name, birth_year, avatar, now(),
        )
        return {"id": child_id, "name": name, "birth_year": birth_year, "avatar": avatar}

    def update_child(self, child_id: int, fields: dict) -> None:
        fields = {key: fields[key] for key in CHILD_FIELDS if key in fields}
        if fields:
            self._run(f"UPDATE children SET {', '.join(f'{key} = ?' for key in fields)} WHERE id = ?", *fields.values(), child_id)

    def delete_child(self, child_id: int) -> None:
        """O progresso e as tentativas saem junto, pelas chaves estrangeiras em cascata."""
        self._run("DELETE FROM children WHERE id = ?", child_id)

    # ---- Progresso e tentativas ----

    def progress(self, child_id: int) -> dict:
        row = self._one("SELECT state, updated_at FROM progress WHERE child_id = ?", child_id)
        return {"state": json.loads(row["state"]), "updated_at": row["updated_at"]} if row else {"state": None, "updated_at": None}

    def save_progress(self, child_id: int, state: str) -> str:
        """Recebe o estado já serializado em JSON e devolve o horário da gravação."""
        updated_at = now()
        self._run(
            "INSERT INTO progress (child_id, state, updated_at) VALUES (?, ?, ?)"
            " ON CONFLICT (child_id) DO UPDATE SET state = excluded.state, updated_at = excluded.updated_at",
            child_id, state, updated_at,
        )
        return updated_at

    def add_attempt(self, user_id: int, child_id: int | None, sign_id: str, mode: str, passed: bool,
                    score: float | None, issues: list[str], source: str) -> int:
        return self._run(
            "INSERT INTO attempts (user_id, child_id, sign_id, mode, passed, score, issues, source, created_at)"
            " VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
            user_id, child_id, sign_id, mode, passed, score, json.dumps(issues, ensure_ascii=False), source, now(),
        )

    def attempts(self, *, child_id: int | None = None, adult_id: int | None = None) -> list[dict]:
        """Tentativas de uma criança ou do próprio adulto (child_id nulo), da mais antiga para a mais nova."""
        where, owner = ("child_id = ?", child_id) if child_id is not None else ("user_id = ? AND child_id IS NULL", adult_id)
        rows = self._all(
            f"SELECT sign_id, passed, score, created_at AS at, mode, source, issues FROM attempts WHERE {where} ORDER BY id", owner
        )
        for row in rows:
            row["passed"], row["issues"] = bool(row["passed"]), json.loads(row["issues"])
        return rows
