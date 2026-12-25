"""One game, as plain functions over a state dict. The database layer and the CLI both use these.

Order of events in a round: the AI players answer first, without seeing anything the human types. The
human answers. Then one call has the AI players rate everyone, and, in the same moment, the next
round's AI answers are written, so the visitor waits for one call rather than two.
"""

import logging
import math
import random
from collections import Counter
from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, date, datetime, timedelta
from typing import Any

from pydantic import BaseModel, ValidationError

from app import prompts, rules
from app.llm import LLM, InvalidOutput, LLMBusy, LLMUnavailable
from app.personas import BY_ID, PERSONAS
from app.questions import ROUNDS, daily_questions
from app.schemas import LETTERS, SCHEMAS, AiAnswers, Panel

log = logging.getLogger("game")
DURATION = 45  # seconds a round lasts
GRACE = 6  # extra seconds before a late answer stops counting (network, slow phones)
Clock = Callable[[], datetime]


def utc_now() -> datetime:
    return datetime.now(UTC)


class GameError(Exception):
    def __init__(self, status: int, code: str, message: str):
        super().__init__(code)
        self.status, self.code, self.message = status, code, message


BUSY = (503, "busy", "The AI players are busy. Try again in a minute.")
UNAVAILABLE = (503, "ai_unavailable", "The AI players didn't turn up. Try again in a minute.")
BAD_OUTPUT = (503, "bad_output", "The AI players got confused. Try again.")


def _ask[T: BaseModel](
    llm: LLM,
    messages: list[dict[str, str]],
    model: type[T],
    check: Callable[[T], Any],
    stats: Counter,
    *,
    max_tokens: int,
    temperature: float,
) -> Any:
    """Ask once, and once more if the answer is invalid or breaks a rule. Provider trouble isn't retried."""
    for _ in range(2):
        try:
            reply = llm.complete(messages, SCHEMAS[model], max_tokens, temperature)
            stats["calls"] += 1
            stats["prompt_tokens"] += reply.prompt_tokens
            stats["completion_tokens"] += reply.completion_tokens
            return check(model.model_validate_json(reply.text))
        except LLMBusy as error:
            raise GameError(*BUSY) from error
        except LLMUnavailable as error:
            raise GameError(*UNAVAILABLE) from error
        except (InvalidOutput, ValidationError, rules.Invalid):
            stats["invalid_output"] += 1
            messages = [*messages, prompts.RETRY]
    raise GameError(*BAD_OUTPUT)


def new_state(day: date, rng: random.Random | None = None) -> dict:
    """Shuffles who sits where. Four personas are drawn: three play, one sits in the human's seat as a decoy."""
    rng = rng or random.Random()
    letters = list(LETTERS)
    human = rng.choice(letters)
    chosen = rng.sample(PERSONAS, 4)
    return {
        "human_slot": human,
        "day": day.isoformat(),
        "personas": {letter: persona.id for letter, persona in zip(letters, chosen, strict=True)},
        "questions": daily_questions(day),
        "round": 1,
        "status": "playing",
        "deadline": None,
        "rounds": [],
        "final": None,
    }


def ai_letters(state: dict) -> list[str]:
    return [x for x in LETTERS if x != state["human_slot"]]


def _ai_answers(state: dict, llm: LLM, index: int, stats: Counter) -> dict[str, str]:
    letters = ai_letters(state)
    earlier = {x: [r["ai"][x] for r in state["rounds"][:index]] for x in letters}
    messages = prompts.answer_messages(
        state["questions"][index], state["personas"], letters, earlier
    )
    return _ask(
        llm, messages, AiAnswers, lambda out: rules.check_answers(out, letters), stats,
        max_tokens=500, temperature=0.9,
    )  # fmt: skip


def _open_round(state: dict, index: int, ai: dict[str, str], clock: Clock) -> None:
    state["rounds"].append(
        {
            "question": state["questions"][index],
            "ai": ai,
            "human": None,
            "timed_out": False,
            "answers": None,
            "suspicion": None,
            "reasons": None,
            "votes": None,
        }
    )
    state["round"] = index + 1
    # Round 1 starts as the question appears. Later rounds wait for start_round, so reading the
    # reveal never eats into the next round's 45 seconds.
    state["deadline"] = clock() + timedelta(seconds=DURATION) if index == 0 else None


def start(state: dict, llm: LLM, clock: Clock = utc_now, stats: Counter | None = None) -> None:
    """The AI players write round 1. Nothing is stored until this has worked."""
    stats = stats if stats is not None else Counter()
    _open_round(state, 0, _ai_answers(state, llm, 0, stats), clock)


def seconds_left(state: dict, clock: Clock = utc_now) -> int:
    if state["status"] != "playing":
        return 0
    if not state["deadline"]:
        return DURATION  # not started yet
    left = (state["deadline"] - clock()).total_seconds()
    return max(0, min(DURATION, math.ceil(left)))


def start_round(state: dict, clock: Clock = utc_now) -> None:
    """Starts the clock for the round on screen. Safe to call twice: the first call wins."""
    if state["status"] == "playing" and state["deadline"] is None:
        state["deadline"] = clock() + timedelta(seconds=DURATION)


def current(state: dict) -> dict:
    return state["rounds"][state["round"] - 1]


def record_human(state: dict, text: str, clock: Clock = utc_now) -> None:
    """Keeps what the visitor typed, once. Late answers don't count. Safe to call twice."""
    entry = current(state)
    if entry["human"] is not None:
        return
    late = state["deadline"] is not None and clock() > state["deadline"] + timedelta(seconds=GRACE)
    cleaned = rules.clean_text(text)
    if late or not cleaned:
        entry["human"], entry["timed_out"] = rules.NO_ANSWER, True
    else:
        entry["human"] = cleaned


def _answers(state: dict, entry: dict) -> list[dict[str, str]]:
    both = {**entry["ai"], state["human_slot"]: entry["human"]}
    return [{"letter": x, "text": both[x]} for x in LETTERS]


def round_view(state: dict, index: int) -> dict:
    entry = state["rounds"][index]
    return {
        "round": index + 1,
        "question": entry["question"],
        "answers": _answers(state, entry),
        "suspicion": entry["suspicion"],
        "reasons": entry["reasons"],
    }


def resolve(state: dict, llm: LLM, clock: Clock = utc_now, stats: Counter | None = None) -> dict:
    """Rates round `state['round']`, writes the next round's AI answers, and returns the reveal.

    State changes only if every call worked, so a failure can simply be tried again.
    """
    stats = stats if stats is not None else Counter()
    index = state["round"] - 1
    entry = state["rounds"][index]
    if entry["suspicion"] is not None:
        return reveal(state, index)
    if entry["human"] is None:
        raise ValueError("record_human first")

    transcript = [
        {"round": i + 1, "question": r["question"], "answers": {a["letter"]: a["text"] for a in _answers(state, r)}}
        for i, r in enumerate(state["rounds"][: index + 1])
    ]  # fmt: skip
    messages = prompts.judge_messages(state["personas"], transcript)
    judge = lambda: _ask(  # noqa: E731
        llm, messages, Panel, rules.check_panel, stats, max_tokens=900, temperature=0.5
    )
    last = index + 1 >= ROUNDS
    with ThreadPoolExecutor(max_workers=2) as pool:
        judging = pool.submit(judge)
        writing = None if last else pool.submit(_ai_answers, state, llm, index + 1, stats)
        cards = judging.result()
        next_ai = writing.result() if writing else None

    entry.update(rules.tally(cards, state["human_slot"]))
    if next_ai is not None:
        _open_round(state, index + 1, next_ai, clock)
    else:
        _finish(state)
    return reveal(state, index)


def reveal(state: dict, index: int, clock: Clock = utc_now) -> dict:
    view = round_view(state, index)
    finished = state["status"] == "finished"
    nxt = None
    if not finished and index + 1 < len(state["rounds"]):
        upcoming = state["rounds"][index + 1]
        nxt = {
            "round": index + 2,
            "question": upcoming["question"],
            "seconds_left": seconds_left(state, clock),
            "duration": DURATION,
        }
    return {
        **view,
        "finished": finished and index + 1 >= ROUNDS,
        "next": nxt,
        "timed_out": state["rounds"][index]["timed_out"],
    }


def _finish(state: dict) -> None:
    human = state["human_slot"]
    votes = state["rounds"][-1]["votes"]
    did_survive = rules.survived(votes, human)
    percent = rules.human_percent(state["rounds"], human)
    state["status"], state["deadline"] = "finished", None
    state["final"] = {
        "survived": did_survive,
        "votes": votes,
        "votes_against_you": sum(1 for v in votes if v["vote"] == human),
        "human_percent": percent,
        "score": rules.score(did_survive, percent),
    }


def players(state: dict) -> list[dict]:
    out = []
    for letter in LETTERS:
        if letter == state["human_slot"]:
            out.append({"letter": letter, "name": "You", "style": "The human", "is_you": True})
        else:
            persona = BY_ID[state["personas"][letter]]
            out.append(
                {"letter": letter, "name": persona.name, "style": persona.style, "is_you": False}
            )
    return out


def result_view(state: dict) -> dict:
    final = state["final"]
    return {
        "survived": final["survived"],
        "player_letter": state["human_slot"],
        "votes": final["votes"],
        "votes_against_you": final["votes_against_you"],
        "players": players(state),
        "score": final["score"],
        "human_percent": final["human_percent"],
        "rounds": [round_view(state, i) for i in range(len(state["rounds"]))],
    }
