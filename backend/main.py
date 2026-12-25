import logging
from collections import Counter
from datetime import UTC, datetime
from typing import Annotated, Any
from uuid import UUID

import psycopg
from fastapi import Depends, FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel

from app import db as store
from app import engine, rules
from app.config import Settings, get_settings
from app.engine import GameError
from app.limits import LimitReached, refund, take_game, visitor_key
from app.llm import LLM, GroqLLM
from app.profanity import clean_nickname

logging.basicConfig(level=logging.WARNING, format="%(message)s")
logging.getLogger("game").setLevel(logging.INFO)
log = logging.getLogger("game")

app = FastAPI(title="Reverse Turing API", docs_url="/api/docs", openapi_url="/api/openapi.json")


class ApiError(Exception):
    def __init__(self, status: int, code: str, message: str, **extra: Any):
        self.status, self.code, self.message, self.extra = status, code, message, extra


LIMITS = {
    "visitor": (429, "visitor_limit", "That's three games this hour. The room reopens soon."),
    "site": (429, "site_limit", "Today's games are all used up. New ones open tomorrow."),
}
NOT_FOUND = (404, "not_found", "There's no such game. Start a new one.")


def _error(
    status: int, code: str, message: str, headers: dict | None = None, **extra: Any
) -> JSONResponse:
    return JSONResponse({"error": {"code": code, "message": message, **extra}}, status, headers)


@app.exception_handler(ApiError)
def on_api_error(_: Request, error: ApiError) -> JSONResponse:
    headers = (
        {"Retry-After": str(error.extra["retry_after"])} if "retry_after" in error.extra else None
    )
    return _error(error.status, error.code, error.message, headers, **error.extra)


@app.exception_handler(GameError)
def on_game_error(_: Request, error: GameError) -> JSONResponse:
    return _error(error.status, error.code, error.message)


@app.exception_handler(RequestValidationError)
def on_bad_request(_: Request, __: RequestValidationError) -> JSONResponse:
    return _error(422, "bad_request", "That request didn't make sense. Check it and try again.")


@app.exception_handler(psycopg.Error)
def on_database_error(_: Request, error: psycopg.Error) -> JSONResponse:
    log.error("database error: %s", type(error).__name__)
    return _error(503, "unavailable", "Something broke on our side. Try again in a minute.")


SettingsDep = Annotated[Settings, Depends(get_settings)]


def get_llm(settings: SettingsDep) -> LLM:
    if not settings.groq_api_key:
        log.error("The AI key is not set, so every game will fail")
    return GroqLLM(settings.groq_api_key, settings.groq_model)


def client_ip(request: Request, settings: Settings) -> str:
    if settings.trust_proxy and (ip := request.headers.get("x-real-ip")):
        return ip
    return request.client.host if request.client else "unknown"


def _game_id(raw: str) -> UUID:
    try:
        return UUID(raw)
    except ValueError:
        raise ApiError(*NOT_FOUND) from None


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/api/ready")
def ready(request: Request, settings: SettingsDep) -> JSONResponse:
    """Whether a deployment is fully set up. Only ever answers yes or no, never a value."""
    checks = {
        "ai_key": bool(settings.groq_api_key),
        "signing_secret": bool(settings.signing_secret),
        "visitor_ip": settings.trust_proxy and "x-real-ip" in request.headers,
        "database": False,
    }
    try:
        with psycopg.connect(settings.database_url, connect_timeout=8) as conn:
            conn.execute("select 1 from games, usage limit 1")
        checks["database"] = True
    except psycopg.Error as error:
        log.error("database not ready: %s", type(error).__name__)
    return JSONResponse(checks, 200 if all(checks.values()) else 503)


def _log(stats: Counter, what: str) -> None:
    log.info("%s %s", what, dict(stats))


@app.post("/api/games", status_code=201)
def create_game(
    request: Request, settings: SettingsDep, llm: Annotated[LLM, Depends(get_llm)]
) -> dict:
    visitor = visitor_key(client_ip(request, settings), settings.signing_secret)
    with psycopg.connect(settings.database_url) as conn:
        try:
            turn = take_game(
                conn, visitor, settings.games_per_visitor_hour, settings.games_per_day,
                settings.games_per_minute,
            )  # fmt: skip
        except LimitReached as error:
            if error.scope == "busy":
                raise ApiError(
                    429, "game_busy", "The room is full for a moment. Please wait.",
                    retry_after=error.retry_after,
                ) from error  # fmt: skip
            raise ApiError(*LIMITS[error.scope]) from error

    stats: Counter = Counter()
    state = engine.new_state(datetime.now(UTC).date())
    try:
        engine.start(state, llm, stats=stats)
    except GameError:
        with psycopg.connect(
            settings.database_url
        ) as conn:  # nothing was played, so nothing is spent
            refund(conn, turn)
        raise
    with psycopg.connect(settings.database_url) as conn:
        game_id = store.insert_game(conn, state)
    _log(stats, "start")
    return {
        "game_id": str(game_id),
        "player_letter": state["human_slot"],
        "round": 1,
        "rounds": 3,
        "question": state["questions"][0],
        "seconds_left": engine.seconds_left(state),
        "duration": engine.DURATION,
        "day": state["day"],
    }


def _resolved(state: dict) -> list[dict]:
    return [engine.round_view(state, i) for i, r in enumerate(state["rounds"]) if r["suspicion"]]


@app.get("/api/games/{game_id}")
def get_game(game_id: str, settings: SettingsDep) -> dict:
    gid = _game_id(game_id)
    with psycopg.connect(settings.database_url) as conn:
        state = store.load_game(conn, gid)
    if state is None:
        raise ApiError(*NOT_FOUND)
    playing = state["status"] == "playing"
    history = _resolved(state)
    # A round that was answered but could not be rated yet still counts as the current question.
    return {
        "game_id": game_id,
        "status": state["status"],
        "player_letter": state["human_slot"],
        "round": state["round"],
        "rounds": engine.ROUNDS,
        "question": engine.current(state)["question"] if playing else None,
        "seconds_left": engine.seconds_left(state),
        "started": state["deadline"] is not None,
        "duration": engine.DURATION,
        "history": history,
        "nickname": state["nickname"],
    }


@app.post("/api/games/{game_id}/start")
def start_round(game_id: str, settings: SettingsDep) -> dict:
    """Starts the clock for the round on screen. The first call wins; later calls just report it."""
    gid = _game_id(game_id)
    with psycopg.connect(settings.database_url) as conn, conn.transaction():
        state = store.load_game(conn, gid, lock=True)
        if state is None:
            raise ApiError(*NOT_FOUND)
        if state["status"] != "playing":
            raise ApiError(409, "game_over", "That game is over.")
        engine.start_round(state)
        store.save_game(conn, gid, state)
        return {
            "round": state["round"],
            "seconds_left": engine.seconds_left(state),
            "duration": engine.DURATION,
        }


class AnswerBody(BaseModel):
    text: str
    round: int


@app.post("/api/games/{game_id}/answer")
def answer(
    game_id: str, body: AnswerBody, settings: SettingsDep, llm: Annotated[LLM, Depends(get_llm)]
) -> dict:
    gid = _game_id(game_id)
    # First transaction: keep what was typed, so a retry after an AI hiccup can't lose it.
    with psycopg.connect(settings.database_url) as conn, conn.transaction():
        state = store.load_game(conn, gid, lock=True)
        if state is None:
            raise ApiError(*NOT_FOUND)
        if body.round > state["round"] or body.round < 1:
            raise ApiError(409, "bad_round", "That round hasn't started yet.")
        if body.round < state["round"] or (
            state["status"] == "finished" and body.round == state["round"]
        ):
            return engine.reveal(state, body.round - 1)
        entry = engine.current(state)
        if entry["human"] is None:
            cleaned = rules.clean_text(body.text)
            if not cleaned and engine.seconds_left(state) > 0:
                raise ApiError(422, "empty_answer", "Say something before time runs out.")
            engine.record_human(state, body.text)
            store.save_game(conn, gid, state)

    # Second: the AI players rate the round and write the next one.
    stats: Counter = Counter()
    with psycopg.connect(settings.database_url) as conn, conn.transaction():
        state = store.load_game(conn, gid, lock=True)
        if state is None:
            raise ApiError(*NOT_FOUND)
        if state["round"] != body.round or state["status"] == "finished":
            return engine.reveal(state, body.round - 1)  # a parallel request already did it
        reveal = engine.resolve(state, llm, stats=stats)
        store.save_game(conn, gid, state)
    _log(stats, f"round {body.round}")
    return reveal


@app.get("/api/games/{game_id}/result")
def get_result(game_id: str, settings: SettingsDep) -> dict:
    gid = _game_id(game_id)
    with psycopg.connect(settings.database_url) as conn:
        state = store.load_game(conn, gid)
        if state is None:
            raise ApiError(*NOT_FOUND)
        if state["status"] != "finished":
            raise ApiError(409, "not_finished", "That game isn't over yet.")
        rank = store.rank_today(conn, gid)
    return {
        "game_id": game_id,
        **engine.result_view(state),
        "nickname": state["nickname"],
        "rank": rank,
    }


class NicknameBody(BaseModel):
    nickname: str


@app.post("/api/games/{game_id}/nickname")
def name_game(game_id: str, body: NicknameBody, settings: SettingsDep) -> dict:
    gid = _game_id(game_id)
    nickname = clean_nickname(body.nickname)
    with psycopg.connect(settings.database_url) as conn, conn.transaction():
        state = store.load_game(conn, gid, lock=True)
        if state is None:
            raise ApiError(*NOT_FOUND)
        if state["status"] != "finished":
            raise ApiError(409, "not_finished", "Finish the game before you pick a name.")
        if state["nickname"]:
            raise ApiError(409, "already_named", "This game already has a name.")
        if nickname is None:
            raise ApiError(
                422, "bad_nickname",
                "Pick another name: 2 to 16 letters, numbers or spaces, and nothing rude.",
            )  # fmt: skip
        store.set_nickname(conn, gid, nickname)
        rank = store.rank_today(conn, gid)
    return {"nickname": nickname, "rank": rank}


@app.get("/api/leaderboard")
def get_leaderboard(settings: SettingsDep) -> JSONResponse:
    with psycopg.connect(settings.database_url) as conn:
        board = store.leaderboard(conn, datetime.now(UTC).date())
    return JSONResponse(board, headers={"Cache-Control": "public, max-age=15"})
