"""Questions anyone can answer in a sentence or two. Everyone gets the same three each UTC day."""

import random
from datetime import date

ROUNDS = 3

BANK = [
    "What is the smallest thing that can ruin your whole day?",
    "Describe the worst meal you have ever eaten.",
    "What would you do with an unexpected free Tuesday?",
    "What is a skill you wish you had picked up as a kid?",
    "Which fictional place would you least like to live in, and why?",
    "What is a small lie that you tell most weeks?",
    "What do you do when you cannot sleep?",
    "Which sound do you find the most comforting?",
    "What is the most useless thing you own?",
    "If you had to eat one food for a month, what would it be?",
    "What is the best piece of advice you ignored?",
    "What is something people think is rude but is not?",
    "What is the first thing you notice about a stranger's home?",
    "What would be a terrible name for a pet?",
    "Which chore do you secretly enjoy?",
    "What is the strangest thing you have ever found on the ground?",
    "Describe your perfect rainy afternoon.",
    "What is a hill you will happily die on?",
    "What do you always forget when you travel?",
    "What is the worst gift you have ever received?",
    "Which year of your life would you replay, and why?",
    "What is a habit you have that annoys other people?",
    "How do you decide what to eat when you cannot decide?",
    "What is something you are weirdly competitive about?",
    "What is the most overrated thing about holidays?",
    "What would your autobiography be called?",
    "What is something you believed as a child that turned out to be false?",
    "What is a smell that takes you straight back to a place?",
    "If you could ban one word, which would it be?",
    "What do you do in the first ten minutes after waking up?",
    "What is the pettiest thing that has ever made you angry?",
    "Which superpower would be the most annoying to actually have?",
    "What is the nicest thing a stranger has done for you?",
    "What is a food that is better in your memory than in real life?",
    "What would you pack if you had to leave home in five minutes?",
    "What is the most awkward conversation you have had in a lift or a queue?",
    "What do you think about while you wait for something to load?",
    "Which season suits you best, and what does that say about you?",
    "What would you tell your younger self about money?",
    "What is something you do that you suspect nobody else does?",
]


def daily_questions(day: date, rounds: int = ROUNDS) -> list[str]:
    return random.Random(day.isoformat()).sample(BANK, rounds)
