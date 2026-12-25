# Reverse Turing

You are the only human in a group chat with three AI players. Over three rounds everyone answers the same
question, the answers are revealed together, and the AIs say who they think is the human. Hide among
them and survive the final vote.

**Live:** https://reverse-turing-game-sandy.vercel.app (see [docs/deployment.md](docs/deployment.md))

| Lobby | Reveal | Verdict |
|---|---|---|
| ![Lobby](docs/screens/lobby.png) | ![Reveal](docs/screens/reveal.png) | ![Verdict](docs/screens/final.png) |

*Screenshots use a mock API with made-up answers.*

## How it plays

- 3 rounds, a 45 second server-kept timer each, answers revealed together, A to D in a random seating.
- After each round every AI rates the other three players (0 to 100, how human) and gives a one-line
  reason. The bars show the average.
- After round 3 each AI votes. Fewer than two votes against you means you survive.
- Score 0 to 100: surviving is worth 50, and up to 50 more for sounding less human. A daily question set
  and a leaderboard (nicknames only) keep it competitive. Optional voice reads the reveals aloud.
- Refresh mid-game and you are exactly where you were. "Watch a sample game" plays a real recorded game
  with no server, so there is always something to see.

## What is interesting inside

The full write-up is in [docs/design.md](docs/design.md). The short version:

- **The judge is never told who is human.** One AI call writes notes for all four seats, each with a persona,
  and code discards the human seat's note. Asking for "the three AI votes" would have named the human by
  elimination.
- **Code decides.** The AI gives ratings. Code turns them into votes, meters, survival and the score, after
  checking shape and rules (four judges, three ratings each, no self-ratings, clamped values).
- **Typed answers are data.** They enter the prompt as escaped JSON and cannot close the data block or steer a
  vote. Tests cover it.
- **6 AI calls and about 7K tokens a game.** AI answers for the next round are written in parallel with the
  rating of this one, so a round costs the visitor about 1.5 seconds. Postgres counters enforce the free
  plan's limits across serverless instances.
- **Game state lives in Postgres**, including the clock. An answer is saved before the AI is asked to rate it,
  so an AI failure never loses it, and replays make no AI call.

## Stack

React 19, TypeScript, Vite, Tailwind CSS with shadcn-style components. Python 3.13, FastAPI, Pydantic.
Postgres (Neon in production, an embedded Postgres locally). A third-party AI for the players. Free tiers
only, one Vercel project serving the frontend and the API. API contract: [docs/api.md](docs/api.md).

## Run it locally

```bash
npm run setup                  # installs everything (needs Node 22 and uv)
cp .env.example backend/.env   # then add your AI key and a SIGNING_SECRET
npm run dev                    # local Postgres, the API on :8001 and the site on :5174
```

Play in the terminal instead: `cd backend && uv run python cli.py` (add `--auto` to let it answer).

## Tests

```bash
npm test          # backend (pytest, needs the local Postgres from npm run dev:db) and frontend (vitest)
```

The backend tests cover the rules, the engine (with a scripted fake AI), and the whole API against a real
Postgres, including refresh-mid-game, retries, the clock and the leaderboard.
