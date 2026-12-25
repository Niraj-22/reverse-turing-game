"""Keeps rude nicknames off the leaderboard. Strict on purpose: a refused name costs one retry."""

import re

# Written so that common spellings and swaps (leetspeak, dots, repeated letters) are caught.
_ANYWHERE = [
    "fuck", "shit", "cunt", "bitch", "whore", "slut", "pussy", "bastard", "asshole", "arsehole",
    "nigg", "fagg", "retard", "rapist", "nazi", "hitler", "killyourself", "porn", "twat", "wank",
    "penis", "vagina", "chink", "kike", "tranny", "paedo", "molest",
]  # fmt: skip
# Short words that sit inside innocent ones ("grape", "document"), so they only count on their own.
_WHOLE_WORD = {
    "cum",
    "kys",
    "rape",
    "tits",
    "boob",
    "boobs",
    "pedo",
    "spic",
    "coon",
    "anal",
    "dick",
    "cock",
}
_LEET = str.maketrans("013457@$!+", "oieastasit")
_ALLOWED = re.compile(r"^[A-Za-z0-9 _.\-]{2,16}$")


def _squash(text: str) -> str:
    letters = re.sub(r"[^a-z]", "", text.lower().translate(_LEET))
    return re.sub(r"(.)\1+", r"\1", letters)  # "fuuuck" -> "fuck"


def clean_nickname(raw: str) -> str | None:
    """The tidied nickname, or None if it is the wrong shape or rude."""
    name = " ".join(raw.split())
    if not _ALLOWED.match(name):
        return None
    squashed = _squash(name)
    if any(_squash(word) in squashed for word in _ANYWHERE):
        return None
    tokens = [_squash(token) for token in re.split(r"[ _.\-]+", name)]
    if squashed in _WHOLE_WORD or any(token in _WHOLE_WORD for token in tokens):
        return None
    return name
