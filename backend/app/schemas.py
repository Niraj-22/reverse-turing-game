"""What the AI is asked to return. Pydantic checks it, and rules.py checks it against the game."""

from typing import Literal

from pydantic import BaseModel, ConfigDict

Letter = Literal["A", "B", "C", "D"]
LETTERS: tuple[str, ...] = ("A", "B", "C", "D")


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


class AiAnswer(Strict):
    player: Letter
    text: str


class AiAnswers(Strict):
    answers: list[AiAnswer]


class Rating(Strict):
    player: Letter
    percent: int  # how likely this player is the human, 0 to 100


class JudgeCard(Strict):
    judge: Letter
    ratings: list[Rating]
    suspect: Letter
    reason: str


class Panel(Strict):
    judges: list[JudgeCard]


def _plain(node: object) -> object:
    """Drop limits that constrained decoding may not support. Pydantic still enforces them."""
    unsupported = {"minItems", "maxItems", "minLength", "maxLength", "minimum", "maximum", "title"}
    if isinstance(node, dict):
        return {k: _plain(v) for k, v in node.items() if k not in unsupported}
    if isinstance(node, list):
        return [_plain(item) for item in node]
    return node


SCHEMAS = {model: _plain(model.model_json_schema()) for model in (AiAnswers, Panel)}
