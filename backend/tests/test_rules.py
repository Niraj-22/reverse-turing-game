import pytest

from app import rules
from app.profanity import clean_nickname
from app.questions import BANK, daily_questions
from app.schemas import AiAnswers, Panel

AI = ["A", "B", "D"]


def answers(*pairs):
    return AiAnswers.model_validate({"answers": [{"player": p, "text": t} for p, t in pairs]})


def card(judge, percents, suspect=None, reason="because"):
    others = [x for x in "ABCD" if x != judge]
    return {
        "judge": judge,
        "ratings": [{"player": p, "percent": v} for p, v in zip(others, percents, strict=True)],
        "suspect": suspect or others[0],
        "reason": reason,
    }


def panel(**changes):
    cards = [
        card("A", [10, 20, 30]),
        card("B", [10, 20, 30]),
        card("C", [10, 20, 30]),
        card("D", [10, 20, 30]),
    ]
    return Panel.model_validate({"judges": cards} | changes)


def test_good_answers_pass_and_are_tidied():
    got = rules.check_answers(answers(("A", "  one\n\ntwo "), ("B", "b"), ("D", "d")), AI)
    assert got == {"A": "one two", "B": "b", "D": "d"}


@pytest.mark.parametrize(
    "pairs",
    [
        (("A", "x"), ("B", "y")),
        (("A", "x"), ("B", "y"), ("C", "z")),
        (("A", "x"), ("B", "y"), ("D", "   ")),
        (("A", "x"), ("B", "y"), ("D", "As an AI, I think so")),
        (("A", "same"), ("B", "Same"), ("D", "other")),
        (("A", "x"), ("A", "y"), ("B", "z")),
    ],
)
def test_bad_answers_are_refused(pairs):
    with pytest.raises(rules.Invalid):
        rules.check_answers(answers(*pairs), AI)


def test_long_answers_are_cut():
    assert len(rules.clean_text("word " * 200)) <= rules.ANSWER_LIMIT


def test_the_vote_follows_the_numbers_not_the_models_pick():
    cards = rules.check_panel(
        Panel.model_validate(
            {
                "judges": [
                    card("A", [10, 90, 20], suspect="B"),
                    card("B", [1, 2, 3]),
                    card("C", [1, 2, 3]),
                    card("D", [1, 2, 3]),
                ]
            }
        )
    )
    assert cards["A"]["vote"] == "C"  # C has the 90, whatever the model claimed


def test_a_tie_goes_to_the_models_pick():
    cards = rules.check_panel(
        Panel.model_validate(
            {"judges": [card("A", [50, 50, 10], suspect="C"), *panel().judges[1:]]}
        )
    )
    assert cards["A"]["vote"] == "C"


@pytest.mark.parametrize("mutate", ["missing", "duplicate", "self_rating", "two_ratings"])
def test_a_bad_panel_is_refused(mutate):
    cards = [card(j, [10, 20, 30]) for j in "ABCD"]
    if mutate == "missing":
        cards.pop()
    elif mutate == "duplicate":
        cards[3] = cards[0]
    elif mutate == "self_rating":
        cards[0]["ratings"][0]["player"] = "A"
    else:
        cards[0]["ratings"].pop()
    with pytest.raises(rules.Invalid):
        rules.check_panel(Panel.model_validate({"judges": cards}))


def test_percentages_are_kept_in_range():
    cards = rules.check_panel(
        Panel.model_validate({"judges": [card("A", [500, -5, 10]), *panel().judges[1:]]})
    )
    assert cards["A"]["percents"] == {"B": 100, "C": 0, "D": 10}


def test_the_card_at_the_humans_seat_is_thrown_away():
    cards = rules.check_panel(
        Panel.model_validate(
            {
                "judges": [
                    card("A", [1, 1, 1]),
                    card("B", [1, 1, 1]),
                    card("C", [99, 99, 99]),
                    card("D", [1, 1, 1]),
                ]
            }
        )
    )
    out = rules.tally(cards, human="C")
    assert out["suspicion"]["A"] == 1 and [r["judge"] for r in out["reasons"]] == ["A", "B", "D"]


def test_two_votes_catch_the_human_but_a_three_way_split_does_not():
    def votes(*picks):
        return [{"judge": j, "vote": v} for j, v in zip("ABD", picks, strict=True)]

    assert rules.survived(votes("C", "D", "C"), "C") is False
    assert rules.survived(votes("B", "C", "A"), "C") is True


def test_score_rewards_surviving_and_hiding():
    assert rules.score(True, 0) == 100
    assert rules.score(True, 100) == 50
    assert rules.score(False, 0) == 50
    assert rules.score(False, 100) == 0


def test_nicknames():
    assert clean_nickname("  Ada  Lovelace ") == "Ada Lovelace"
    for fine in ["Grape", "Document", "Cumberland", "Sk8er_99"]:
        assert clean_nickname(fine) == fine
    for rude in ["fuuuck", "F.u.c.k", "sh1t", "k y s", "Nazi", "cum", "x" * 17, "a", "<b>", ""]:
        assert clean_nickname(rude) is None, rude


def test_everyone_gets_the_same_three_questions_each_day():
    from datetime import date

    day = date(2026, 12, 25)
    assert daily_questions(day) == daily_questions(day) and len(set(daily_questions(day))) == 3
    assert daily_questions(day) != daily_questions(date(2026, 12, 26))
    assert len(BANK) == len(set(BANK))
