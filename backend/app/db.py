"""Postgres access.

Run `python -m app.db` to create the tables, or `python -m app.db .env.production` to create them in
the database named in that file.
"""

import sys
import time
from datetime import date
from pathlib import Path
from uuid import UUID

import psycopg
from psycopg.types.json import Jsonb

SCHEMA = Path(__file__).parent.parent / "schema.sql"
STALE = "interval '2 days'"


def insert_game(db: psycopg.Connection, state: dict) -> UUID:
    db.execute(f"delete from games where status = 'playing' and created_at < now() - {STALE}")
    row = db.execute(
        """
        insert into games (human_slot, day, status, round, deadline, rounds, meta)
        values (%s, %s, %s, %s, %s, %s, %s) returning id
        """,
        [
            state["human_slot"], date.fromisoformat(state["day"]), state["status"], state["round"],
            state["deadline"], Jsonb(state["rounds"]), Jsonb(_meta(state)),
        ],
    ).fetchone()  # fmt: skip
    return row[0]


def _meta(state: dict) -> dict:
    return {"personas": state["personas"], "questions": state["questions"], "final": state["final"]}


def load_game(db: psycopg.Connection, game_id: UUID, lock: bool = False) -> dict | None:
    """The state dict the engine works on, plus `nickname`. `lock` holds the row until commit."""
    row = db.execute(
        "select human_slot, day, status, round, deadline, rounds, meta, nickname, score "
        f"from games where id = %s {'for update' if lock else ''}",
        [game_id],
    ).fetchone()
    if row is None:
        return None
    human, day, status, rnd, deadline, rounds, meta, nickname, score = row
    return {
        "human_slot": human, "day": day.isoformat(), "status": status, "round": rnd,
        "deadline": deadline, "rounds": rounds, "personas": meta["personas"],
        "questions": meta["questions"], "final": meta["final"], "nickname": nickname, "score": score,
    }  # fmt: skip


def save_game(db: psycopg.Connection, game_id: UUID, state: dict) -> None:
    final = state["final"]
    db.execute(
        """
        update games set status = %s, round = %s, deadline = %s, rounds = %s, meta = %s,
            score = %s, survived = %s, human_percent = %s
        where id = %s
        """,
        [
            state["status"], state["round"], state["deadline"], Jsonb(state["rounds"]),
            Jsonb(_meta(state)), final["score"] if final else None,
            final["survived"] if final else None, final["human_percent"] if final else None, game_id,
        ],
    )  # fmt: skip


def set_nickname(db: psycopg.Connection, game_id: UUID, nickname: str) -> bool:
    """Names a finished game once. False if it was already named or isn't finished."""
    row = db.execute(
        "update games set nickname = %s where id = %s and nickname is null "
        "and status = 'finished' returning id",
        [nickname, game_id],
    ).fetchone()
    return row is not None


def rank_today(db: psycopg.Connection, game_id: UUID) -> int | None:
    row = db.execute(
        """
        select count(*) + 1 from games g, games me
        where me.id = %s and me.nickname is not null and g.nickname is not null and g.day = me.day
          and (g.score > me.score or (g.score = me.score and g.created_at < me.created_at))
        """,
        [game_id],
    ).fetchone()
    named = db.execute("select nickname is not null from games where id = %s", [game_id]).fetchone()
    return row[0] if row and named and named[0] else None


def leaderboard(db: psycopg.Connection, day: date, limit: int = 10) -> dict:
    cols = "nickname, score, survived"
    order = "order by score desc, created_at asc limit %s"
    today = db.execute(
        f"select {cols} from games where nickname is not null and day = %s {order}", [day, limit]
    ).fetchall()
    best = db.execute(
        f"select {cols} from games where nickname is not null {order}", [limit]
    ).fetchall()

    def rows(found):
        return [
            {"rank": i, "nickname": n, "score": s, "survived": bool(v)}
            for i, (n, s, v) in enumerate(found, 1)
        ]

    return {"day": day.isoformat(), "today": rows(today), "all_time": rows(best)}


def migrate(database_url: str, wait_seconds: int = 0) -> None:
    deadline = time.monotonic() + wait_seconds
    while True:
        try:
            with psycopg.connect(database_url, connect_timeout=5) as db:
                db.execute(SCHEMA.read_text(encoding="utf-8"))
            return
        except psycopg.OperationalError:
            if time.monotonic() > deadline:
                raise
            time.sleep(1)


if __name__ == "__main__":
    from app.config import Settings

    env_file = sys.argv[1] if len(sys.argv) > 1 else ".env"
    if not Path(env_file).exists():
        sys.exit(f"There is no {env_file} in this folder")
    url = Settings(_env_file=env_file).database_url
    if not url:
        sys.exit(f"DATABASE_URL is missing from {env_file}")
    migrate(url, wait_seconds=60)
    print("Database ready")
