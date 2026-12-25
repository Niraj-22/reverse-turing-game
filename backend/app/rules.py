"""Everything the AI says is checked here before the game uses it, and the score is worked out here.

The model never decides who got a vote or what the score is. It gives ratings, and code does the rest.
"""

import re
from collections import defaultdict

from app.schemas import LETTERS, AiAnswers, Panel

ANSWER_LIMIT = 280
NO_ANSWER = "(no answer)"
REASON_LIMIT = 160
CAUGHT_AT = 2  # votes against the human that decide the game
GIVES_IT_AWAY = re.compile(
    r"\bas an ai\b|language model|\bchat ?bot\b|\bi am an ai\b|\bartificial intelligence\b", re.I
)


class Invalid(Exception):
    """The AI's output is well formed but breaks a rule of the game."""


def clean_text(text: str, limit: int = ANSWER_LIMIT) -> str:
    """One tidy paragraph, no control characters, at most `limit` characters."""
    text = re.sub(r"[\x00-\x08\x0b-\x1f\x7f]", "", text)
    text = " ".join(text.split())
    if len(text) > limit:
        text = text[: limit - 1].rstrip() + "…"
    return text


def check_answers(out: AiAnswers, ai_letters: list[str]) -> dict[str, str]:
    """The three AI answers keyed by letter, or Invalid."""
    got: dict[str, str] = {}
    for item in out.answers:
        text = clean_text(item.text)
        if item.player in got or item.player not in ai_letters or not text:
            raise Invalid("wrong players or an empty answer")
        if GIVES_IT_AWAY.search(text):
            raise Invalid("an answer admits to being an AI")
        got[item.player] = text
    if set(got) != set(ai_letters):
        raise Invalid("an AI player did not answer")
    if len({t.lower() for t in got.values()}) != len(got):
        raise Invalid("two players gave the same answer")
    return got


def check_panel(out: Panel) -> dict[str, dict]:
    """Per judge letter: its ratings of the other three, its vote and its one-line reason."""
    cards: dict[str, dict] = {}
    for card in out.judges:
        if card.judge in cards:
            raise Invalid("a judge appears twice")
        others = [letter for letter in LETTERS if letter != card.judge]
        rated = {r.player: r for r in card.ratings}
        if len(card.ratings) != 3 or set(rated) != set(others):
            raise Invalid("a judge must rate exactly the other three players")
        percents = {p: max(0, min(100, rated[p].percent)) for p in others}
        top = max(percents.values())
        tied = [p for p in others if percents[p] == top]
        # The vote follows the numbers. The model's own pick only breaks a tie.
        vote = card.suspect if card.suspect in tied else tied[0]
        reason = (
            clean_text(card.reason, REASON_LIMIT) or f"Player {vote} read the most human to me."
        )
        cards[card.judge] = {"percents": percents, "vote": vote, "reason": reason}
    if set(cards) != set(LETTERS):
        raise Invalid("the panel must have a card for every player")
    return cards


def tally(cards: dict[str, dict], human: str) -> dict:
    """Only the AI players' cards count. The card at the human's seat is thrown away."""
    ai = [letter for letter in LETTERS if letter != human]
    sums: dict[str, list[int]] = defaultdict(list)
    for judge in ai:
        for player, percent in cards[judge]["percents"].items():
            sums[player].append(percent)
    suspicion = {p: round(sum(v) / len(v)) if (v := sums[p]) else 0 for p in LETTERS}
    reasons = [{"judge": j, "reason": cards[j]["reason"]} for j in ai]
    votes = [{"judge": j, "vote": cards[j]["vote"], "reason": cards[j]["reason"]} for j in ai]
    return {"suspicion": suspicion, "reasons": reasons, "votes": votes}


def survived(votes: list[dict], human: str) -> bool:
    return sum(1 for v in votes if v["vote"] == human) < CAUGHT_AT


def human_percent(rounds: list[dict], human: str) -> int:
    seen = [r["suspicion"][human] for r in rounds if r.get("suspicion")]
    return round(sum(seen) / len(seen)) if seen else 0


def score(did_survive: bool, percent: int) -> int:
    """Surviving is worth 50. Sounding less human is worth up to another 50."""
    return (50 if did_survive else 0) + round((100 - percent) / 2)
