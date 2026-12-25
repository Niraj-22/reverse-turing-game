# API contract

All routes are under `/api`. JSON in, JSON out. Errors are always
`{"error": {"code": "...", "message": "..."}}` with a matching HTTP status, and the `message` is fit to
show a visitor as it stands. 429s also carry `retry_after` (seconds) inside `error` when the wait is short.

The human is one of four players, **A to D**. The other three are AI players with a persona each. The
server shuffles who sits where, so a letter tells you nothing.

## Rules of the game (so the UI can explain them)

- 3 rounds. Each round has one question and a **45 second** timer kept by the server.
- Everyone answers the same question. Answers are revealed together, A to D.
- After every round each AI player says how likely it thinks each *other* player is the human
  (0 to 100) and gives a one-line reason. `suspicion` is the average of those ratings per player.
- After round 3 each AI casts a final vote for who it thinks is the human. The human **survives** if
  fewer than 2 of the 3 AIs vote for them (a 1-1-1 split survives).
- Score 0 to 100, worked out by the server: survive for 50 and add up to 50 for low suspicion, or get
  caught and get up to 50 for low suspicion. `human_percent` is how human the AIs thought you sounded.
  The leaderboard ranks by `score`, so a *lower* `human_percent` is better (you are hiding among AIs).

## Types

```
Letter      "A" | "B" | "C" | "D"
Answer      { letter: Letter, text: string }
Reason      { judge: Letter, reason: string }          // one line from an AI player, about its top suspect
Suspicion   { A: int, B: int, C: int, D: int }         // 0..100 each, average of the AI ratings
RoundView   { round: int, question: string, answers: Answer[], suspicion: Suspicion, reasons: Reason[] }
Next        { round: int, question: string, seconds_left: int, duration: int }   // seconds_left is 45: the clock has not started
```

`answers` always has four entries, A to D. `reasons` has three entries (the AI players, never the human).
`text` is `"(no answer)"` when a player ran out of time.

## `GET /api/health` -> `{"status": "ok"}`

## `GET /api/ready`
`{ai_key, signing_secret, visitor_ip, database}` booleans. 200 when all true, else 503.

## `POST /api/games`  (no body)
Starts a game. Takes a few seconds, because the AI players write their round 1 answers first.

201:
```
{ game_id: uuid, player_letter: Letter, round: 1, rounds: 3, question: string,
  seconds_left: 45, duration: 45, day: "2026-12-25" }
```
Errors: 429 `visitor_limit` (3 games an hour), 429 `site_limit` (the day's games are used up),
429 `game_busy` (+`retry_after`), 503 `ai_unavailable` / `bad_output` / `busy`.

## `GET /api/games/{game_id}`
Everything needed to resume after a refresh.

200:
```
{ game_id, status: "playing" | "finished", player_letter, round, rounds,
  question: string | null,        // null when finished
  seconds_left: int,              // 0 when finished; the full 45 while a round has not been started
  started: bool,                  // false until /start is called for rounds 2 and 3
  duration: 45,
  history: RoundView[],           // rounds already revealed
  nickname: string | null }
```
404 `not_found`.

## `POST /api/games/{game_id}/start`  (no body)
Starts the 45 second clock for the round on screen. Round 1 starts by itself when the game is created.
For rounds 2 and 3 the clock waits for this call, so reading a reveal costs nothing. The first call wins; later
calls (a refresh, a retry) just report what is left.

200 `{ round, seconds_left, duration }`. Errors: 404, 409 `game_over`.

## `POST /api/games/{game_id}/answer`
`{ text: string (max 280), round: int }`

200:
```
{ round: int, answers: Answer[], suspicion: Suspicion, reasons: Reason[],
  finished: bool, next: Next | null, timed_out: bool }
```
- `finished` is true after round 3. Then `next` is null and the client should call `/result`.
- Sending the same `round` again returns the same reveal (safe to retry or double tap).
- The text is only accepted while the timer runs (plus a few seconds of grace). After that it is
  recorded as `"(no answer)"` and `timed_out` is true. An empty `text` is a 422 `empty_answer` while the
  timer is still running; the client sends an empty string when time runs out.

Errors: 404, 409 `bad_round` (round ahead of the game), 409 `game_over`, 422 `empty_answer` / `bad_request`,
503 `ai_unavailable` / `bad_output` / `busy` (the answer is not lost: retry the same request).

## `GET /api/games/{game_id}/result`
409 `not_finished` until round 3 is revealed.

200:
```
{ game_id, survived: bool, player_letter: Letter,
  votes: [{ judge: Letter, vote: Letter, reason: string }],   // 3 final votes
  votes_against_you: int,
  players: [{ letter, name, style, is_you: bool }],           // AI persona names; the human is "You"
  score: int, human_percent: int,                              // see rules above
  rounds: RoundView[],
  nickname: string | null, rank: int | null }
```

## `POST /api/games/{game_id}/nickname`
`{ nickname: string }` once, after the game is finished. 2 to 16 characters: letters, digits, space,
`_ - .`. Offensive names are refused.

200 `{ nickname, rank }`. Errors: 409 `not_finished` / `already_named`, 422 `bad_nickname`.

## `GET /api/leaderboard`
```
{ day: "2026-12-25",
  today:    [{ rank, nickname, score, survived }],   // best 10 of today (UTC)
  all_time: [{ rank, nickname, score, survived }] }  // best 10 ever
```

## Daily questions
Every visitor gets the same three questions on a given UTC day (`day` in the create response).
