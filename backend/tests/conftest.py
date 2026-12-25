import json
import os
import re
from collections.abc import Callable

import psycopg
import pytest

from app.db import migrate
from app.llm import Completion

TEST_DATABASE_URL = os.environ.get(
    "TEST_DATABASE_URL", "postgresql://postgres:postgres@localhost:54331/turing_test"
)


class FakeLLM:
    """Stands in for the AI. It recognises which of the two calls it is, and plays by `behave`."""

    def __init__(
        self, human_rated: int = 20, fail: Callable[[int], Exception | None] | None = None
    ):
        self.human_rated = human_rated  # how human the fake judges think the human sounds
        self.fail = fail
        self.calls: list[list[dict[str, str]]] = []
        self.human: str | None = None  # set by tests that need the fake judges to find the human

    def complete(self, messages, schema, max_tokens=1500, temperature=0.4) -> Completion:
        self.calls.append(messages)
        if self.fail and (error := self.fail(len(self.calls))):
            raise error
        if messages[0]["content"].startswith("You are playing a party game"):
            letters = re.findall(r"^Player ([A-D]):", messages[1]["content"], re.M)
            body = {
                "answers": [
                    {
                        "player": x,
                        "text": f"Player {x} would say something quite particular, call {len(self.calls)}.",
                    }
                    for x in letters
                ]
            }
        else:
            body = {"judges": [self._card(j) for j in "ABCD"]}
        return Completion(text=json.dumps(body), prompt_tokens=100, completion_tokens=50)

    def _card(self, judge: str) -> dict:
        others = [x for x in "ABCD" if x != judge]
        ratings = [
            {"player": x, "percent": self.human_rated if x == self.human else 10 + ord(x) % 7}
            for x in others
        ]
        suspect = max(ratings, key=lambda r: r["percent"])["player"]
        return {
            "judge": judge,
            "ratings": ratings,
            "suspect": suspect,
            "reason": f"Seat {judge} is unsure.",
        }


@pytest.fixture(scope="session")
def _migrated():
    migrate(TEST_DATABASE_URL)


@pytest.fixture
def db_url(_migrated) -> str:
    with psycopg.connect(TEST_DATABASE_URL) as db:
        db.execute("truncate games, usage")
    return TEST_DATABASE_URL
