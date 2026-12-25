from datetime import UTC, datetime, timedelta

import psycopg
import pytest
from fastapi.testclient import TestClient

from app.config import Settings, get_settings
from app.llm import LLMBusy
from main import app, get_llm
from tests.conftest import FakeLLM


@pytest.fixture
def api(db_url):
    llm = FakeLLM()
    settings = Settings(
        database_url=db_url, signing_secret="test-secret", games_per_minute=100, _env_file=None
    )
    app.dependency_overrides[get_settings] = lambda: settings
    app.dependency_overrides[get_llm] = lambda: llm
    client = TestClient(app)
    client.llm, client.db_url, client.settings = llm, db_url, settings
    yield client
    app.dependency_overrides.clear()


def start(api):
    r = api.post("/api/games")
    assert r.status_code == 201, r.text
    return r.json()


def answer(api, game, rnd, text="something I would say"):
    return api.post(f"/api/games/{game['game_id']}/answer", json={"text": text, "round": rnd})


def play_through(api, game):
    return [answer(api, game, r, f"my answer {r}").json() for r in (1, 2, 3)]


def test_a_game_can_be_played_from_start_to_finish(api):
    game = start(api)
    assert game["round"] == 1 and game["rounds"] == 3 and game["seconds_left"] in (44, 45)
    assert game["player_letter"] in "ABCD" and game["question"]
    first, second, third = play_through(api, game)
    assert [r["finished"] for r in (first, second, third)] == [False, False, True]
    assert (
        first["next"]["round"] == 2
        and first["next"]["seconds_left"] >= 44
        and third["next"] is None
    )
    assert len(first["answers"]) == 4 and set(first["suspicion"]) == set("ABCD")
    result = api.get(f"/api/games/{game['game_id']}/result").json()
    assert result["player_letter"] == game["player_letter"] and len(result["votes"]) == 3
    assert 0 <= result["score"] <= 100 and len(result["rounds"]) == 3
    assert len(api.llm.calls) == 6


def test_a_refresh_in_the_middle_of_a_game_loses_nothing(api):
    game = start(api)
    answer(api, game, 1)
    state = api.get(f"/api/games/{game['game_id']}").json()
    assert state["status"] == "playing" and state["round"] == 2 and len(state["history"]) == 1
    assert (
        state["question"]
        and 40 <= state["seconds_left"] <= 45
        and state["player_letter"] == game["player_letter"]
    )
    api.llm.calls.clear()
    # ...and the same answer sent again (a double tap, a retry) is a replay, not a second round
    again = answer(api, game, 1).json()
    assert (
        again["round"] == 1
        and again["answers"] == state["history"][0]["answers"]
        and not api.llm.calls
    )


def test_the_next_rounds_clock_starts_when_the_visitor_asks_not_when_the_reveal_appears(api):
    game = start(api)
    reveal = answer(api, game, 1).json()
    with psycopg.connect(api.db_url) as db:
        assert db.execute("select deadline from games").fetchone()[0] is None
    state = api.get(f"/api/games/{game['game_id']}").json()
    assert (
        state["started"] is False
        and state["seconds_left"] == 45
        and reveal["next"]["seconds_left"] == 45
    )
    started = api.post(f"/api/games/{game['game_id']}/start").json()
    assert started == {"round": 2, "seconds_left": 45, "duration": 45}
    with psycopg.connect(api.db_url) as db:
        db.execute("update games set deadline = deadline - interval '20 seconds'")
    assert (
        api.post(f"/api/games/{game['game_id']}/start").json()["seconds_left"] <= 25
    )  # the first start won
    assert api.get(f"/api/games/{game['game_id']}").json()["started"] is True


def test_you_cannot_start_a_finished_or_missing_game(api):
    game = start(api)
    play_through(api, game)
    r = api.post(f"/api/games/{game['game_id']}/start")
    assert r.status_code == 409 and r.json()["error"]["code"] == "game_over"
    assert api.post("/api/games/00000000-0000-0000-0000-000000000000/start").status_code == 404


def test_the_game_survives_the_server_restarting(api):
    game = start(api)
    answer(api, game, 1)
    fresh = TestClient(app)  # a new process would read the same rows
    assert fresh.get(f"/api/games/{game['game_id']}").json()["round"] == 2


def test_a_finished_game_reads_back_as_finished(api):
    game = start(api)
    play_through(api, game)
    state = api.get(f"/api/games/{game['game_id']}").json()
    assert (
        state["status"] == "finished" and state["question"] is None and state["seconds_left"] == 0
    )
    assert len(state["history"]) == 3
    assert answer(api, game, 3).json()["finished"] is True


def test_the_result_waits_until_the_game_is_over(api):
    game = start(api)
    r = api.get(f"/api/games/{game['game_id']}/result")
    assert r.status_code == 409 and r.json()["error"]["code"] == "not_finished"


def test_rounds_must_come_in_order(api):
    game = start(api)
    r = answer(api, game, 2)
    assert r.status_code == 409 and r.json()["error"]["code"] == "bad_round"


def test_an_empty_answer_is_refused_while_time_remains_but_a_timeout_is_recorded(api):
    game = start(api)
    r = answer(api, game, 1, "   ")
    assert r.status_code == 422 and r.json()["error"]["code"] == "empty_answer"
    with psycopg.connect(api.db_url) as db:
        db.execute("update games set deadline = %s", [datetime.now(UTC) - timedelta(seconds=60)])
    done = answer(api, game, 1, "far too late").json()
    assert done["timed_out"] is True
    human = next(a for a in done["answers"] if a["letter"] == game["player_letter"])
    assert human["text"] == "(no answer)"


def test_an_ai_hiccup_keeps_the_typed_answer_and_a_retry_works(api):
    game = start(api)
    api.llm.fail = lambda n: LLMBusy() if n == len(api.llm.calls) else None
    r = answer(api, game, 1, "this must not be lost")
    assert r.status_code == 503 and r.json()["error"]["code"] == "busy"
    api.llm.fail = None
    with psycopg.connect(api.db_url) as db:  # the deadline passing meanwhile must not void it
        db.execute("update games set deadline = %s", [datetime.now(UTC) - timedelta(seconds=60)])
    ok = answer(api, game, 1, "").json()
    human = next(a for a in ok["answers"] if a["letter"] == game["player_letter"])
    assert human["text"] == "this must not be lost" and ok["timed_out"] is False


def test_failing_to_start_costs_nothing(api):
    api.llm.fail = lambda n: LLMBusy()
    assert api.post("/api/games").status_code == 503
    api.llm.fail = None
    for _ in range(3):
        start(api)  # the failed attempt was refunded, so all three of the hour's games remain


def test_the_hourly_limit(api):
    for _ in range(3):
        start(api)
    r = api.post("/api/games")
    assert r.status_code == 429 and r.json()["error"]["code"] == "visitor_limit"


def test_too_many_games_in_a_minute_asks_to_wait(api):
    api.settings.games_per_minute = 1
    start(api)
    r = api.post("/api/games")
    assert r.status_code == 429 and r.json()["error"]["code"] == "game_busy"
    assert 0 < r.json()["error"]["retry_after"] <= 60 and r.headers["retry-after"]


def test_unknown_games_are_404(api):
    for path in ("not-a-uuid", "00000000-0000-0000-0000-000000000000"):
        assert api.get(f"/api/games/{path}").status_code == 404
        assert api.get(f"/api/games/{path}/result").status_code == 404
    assert api.post("/api/games/nope/answer", json={"text": "x", "round": 1}).status_code == 404


def test_nicknames_and_the_leaderboard(api):
    game = start(api)
    r = api.post(f"/api/games/{game['game_id']}/nickname", json={"nickname": "Ada"})
    assert r.status_code == 409 and r.json()["error"]["code"] == "not_finished"
    play_through(api, game)
    rude = api.post(f"/api/games/{game['game_id']}/nickname", json={"nickname": "sh1t"})
    assert rude.status_code == 422 and rude.json()["error"]["code"] == "bad_nickname"
    ok = api.post(f"/api/games/{game['game_id']}/nickname", json={"nickname": " Ada  L "})
    assert ok.status_code == 200 and ok.json() == {"nickname": "Ada L", "rank": 1}
    again = api.post(f"/api/games/{game['game_id']}/nickname", json={"nickname": "Bob"})
    assert again.status_code == 409 and again.json()["error"]["code"] == "already_named"
    board = api.get("/api/leaderboard").json()
    assert (
        [row["nickname"] for row in board["today"]]
        == ["Ada L"]
        == [row["nickname"] for row in board["all_time"]]
    )
    assert api.get(f"/api/games/{game['game_id']}/result").json()["rank"] == 1


def test_only_named_finished_games_reach_the_board_and_best_score_ranks_first(api):
    api.settings.games_per_visitor_hour = 10
    names = []
    for name, rated in (("Low", 90), ("High", 1)):
        api.llm.human_rated = rated
        game = start(api)
        api.llm.human = game["player_letter"]
        play_through(api, game)
        api.post(f"/api/games/{game['game_id']}/nickname", json={"nickname": name})
        names.append(name)
    start(api)  # an unfinished game
    board = api.get("/api/leaderboard").json()["today"]
    assert [r["nickname"] for r in board] == ["High", "Low"] and [r["rank"] for r in board] == [
        1,
        2,
    ]
    assert board[0]["score"] > board[1]["score"]


def test_the_api_never_leaks_the_other_seats_before_the_end(api):
    game = start(api)
    body = api.get(f"/api/games/{game['game_id']}").text
    assert "personas" not in body and "human_slot" not in body and "Marlow" not in body


def test_health_and_ready(api):
    assert api.get("/api/health").json() == {"status": "ok"}
    ready = api.get("/api/ready")
    assert (
        ready.json()["database"] is True and ready.status_code == 503
    )  # no AI key or proxy in tests
