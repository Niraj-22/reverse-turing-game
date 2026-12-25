"""Play a game in the terminal, with no database: `uv run python cli.py`.

--auto               answer for the human from a short script (for trying the prompts)
--json demo.json     also write the whole game as the API would show it (used for the sample game)
"""

import argparse
import json
import random
import sys
from collections import Counter
from datetime import UTC, datetime

from app import engine
from app.config import get_settings
from app.llm import GroqLLM

SCRIPT = [
    "ugh, cant think of one specific thing, probably whatever my brain does at 7am before coffee",
    "my gran's kitchen, radio always on too loud. i'd go back just for the noise honestly",
    "no idea, probably nap and then feel guilty about napping",
]


def main() -> None:
    sys.stdout.reconfigure(encoding="utf-8")
    parser = argparse.ArgumentParser()
    parser.add_argument("--auto", action="store_true")
    parser.add_argument("--json")
    args = parser.parse_args()
    settings = get_settings()
    llm = GroqLLM(settings.groq_api_key, settings.groq_model)
    stats: Counter = Counter()
    state = engine.new_state(datetime.now(UTC).date(), random.Random())
    print("Starting: the AI players are writing round 1...")
    engine.start(state, llm, stats=stats)
    print(f"You are player {state['human_slot']}.\n")
    reveals = []
    for number in range(1, engine.ROUNDS + 1):
        print(f"Round {number}: {engine.current(state)['question']}")
        text = SCRIPT[number - 1] if args.auto else input("> ")
        if args.auto:
            print(f"> {text}")
        engine.record_human(state, text)
        reveal = engine.resolve(state, llm, stats=stats)
        reveals.append(reveal)
        for answer in reveal["answers"]:
            you = " (you)" if answer["letter"] == state["human_slot"] else ""
            print(f"  {answer['letter']}{you}: {answer['text']}")
        print("  suspicion:", reveal["suspicion"])
        for reason in reveal["reasons"]:
            print(f"    {reason['judge']}: {reason['reason']}")
        print()
    result = engine.result_view(state)
    print(
        "SURVIVED" if result["survived"] else "CAUGHT",
        f"score {result['score']}",
        f"human {result['human_percent']}%",
    )
    for vote in result["votes"]:
        print(f"  {vote['judge']} voted {vote['vote']}: {vote['reason']}")
    print("  players:", [(p["letter"], p["name"]) for p in result["players"]])
    print("  usage:", dict(stats))
    if args.json:
        with open(args.json, "w", encoding="utf-8") as out:
            json.dump(
                {"player_letter": state["human_slot"], "rounds": result["rounds"], "result": result},
                out, ensure_ascii=False, indent=1,
            )  # fmt: skip


if __name__ == "__main__":
    main()
