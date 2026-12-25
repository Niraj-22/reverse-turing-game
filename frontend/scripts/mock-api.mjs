// A stand-in for the FastAPI backend, following docs/api.md. Run: node scripts/mock-api.mjs  (port 8003)
//   MOCK_FAST=1 cuts the delays. Put "MOCK:503" in an answer to get one 503 first, "MOCK:busy" for a 429 on the next new game.
import { createServer } from 'node:http'
import { randomUUID } from 'node:crypto'

const PORT = Number(process.env.PORT ?? 8003)
const FAST = process.env.MOCK_FAST === '1'
const DURATION = 45
const sleep = (ms) => new Promise((r) => setTimeout(r, FAST ? 20 : ms))
const QUESTIONS = [
  'What did you eat for breakfast, and what does that say about you?',
  'Describe the last time you were embarrassed.',
  'What small thing annoys you far more than it should?',
]
const PERSONAS = [
  { name: 'Marlowe', style: 'Dry and deadpan, short sentences' },
  { name: 'Juno', style: 'Warm and chatty, loves a tangent' },
  { name: 'Ash', style: 'Careful and precise, a little formal' },
]
const AI_ANSWERS = [
  ['Cold toast. It says I plan for nothing and still show up.', 'I waved back at someone who was waving at the person behind me.', 'People who stand on the left of the escalator.'],
  ['Porridge with honey, which says I like a slow start to the day.', 'I called my teacher mum in front of the whole class and still wince.', 'When someone leaves an empty box in the cupboard.'],
  ['Two eggs on rye and black tea. I value a predictable start.', 'I mispronounced a colleague name twice during a presentation.', 'A phone notification sound with no source.'],
]
const REASONS = ['Too tidy and symmetrical to be a person.', 'The typos and loose ending feel real.', 'Slightly rushed and scattered, like typing against a clock.', 'Consistent polish in every answer.']
const LETTERS = ['A', 'B', 'C', 'D']
const games = new Map()
const board = [
  { nickname: 'Pixel', score: 91, survived: true }, { nickname: 'Moth', score: 84, survived: true },
  { nickname: 'Rue', score: 77, survived: true }, { nickname: 'Glass', score: 63, survived: false },
  { nickname: 'Odd Socks', score: 58, survived: true }, { nickname: 'Tangent', score: 41, survived: false },
]
let busyNext = false
let failOnce = new Set()

const send = (res, status, body) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(body)) }
const fail = (res, status, code, message, extra = {}) => send(res, status, { error: { code, message, ...extra } })
const left = (g) => Math.max(0, Math.ceil((g.deadline - Date.now()) / 1000))
const ranked = () => [...board].sort((a, b) => b.score - a.score).map((r, i) => ({ rank: i + 1, ...r }))
const rand = (a, b) => a + Math.floor(Math.random() * (b - a + 1))

function body(req) {
  return new Promise((resolve) => { let s = ''; req.on('data', (c) => (s += c)); req.on('end', () => { try { resolve(JSON.parse(s || '{}')) } catch { resolve(null) } }) })
}

function reveal(g, round, text) {
  const answers = LETTERS.map((l) => ({ letter: l, text: l === g.you ? text : AI_ANSWERS[g.ai.indexOf(l)][round - 1] }))
  const suspicion = Object.fromEntries(LETTERS.map((l) => [l, l === g.you ? rand(25, 55) : rand(10, 40)]))
  const reasons = g.ai.map((judge, i) => ({ judge, reason: `${i === 0 ? 'Player ' + g.you : 'Player ' + LETTERS.filter((l) => l !== judge)[i]}: ${REASONS[(round + i) % REASONS.length]}` }))
  return { round, question: QUESTIONS[round - 1], answers, suspicion, reasons }
}

async function handle(req, res) {
  const url = new URL(req.url, 'http://x')
  const path = url.pathname
  if (!path.startsWith('/api/')) return fail(res, 404, 'not_found', 'Not found.')
  if (path === '/api/health') return send(res, 200, { status: 'ok' })
  if (path === '/api/leaderboard') return send(res, 200, { day: new Date().toISOString().slice(0, 10), today: ranked().slice(0, 10), all_time: ranked().slice(0, 10) })

  if (path === '/api/games' && req.method === 'POST') {
    await sleep(2500)
    if (busyNext) { busyNext = false; return fail(res, 429, 'game_busy', 'The AI players are busy right now.', { retry_after: 8 }) }
    const you = LETTERS[rand(0, 3)]
    const ai = LETTERS.filter((l) => l !== you)
    const g = { id: randomUUID(), you, ai, round: 1, finished: false, deadline: Date.now() + DURATION * 1000, reveals: {}, nickname: null, result: null }
    games.set(g.id, g)
    return send(res, 201, { game_id: g.id, player_letter: you, round: 1, rounds: 3, question: QUESTIONS[0], seconds_left: DURATION, duration: DURATION, day: new Date().toISOString().slice(0, 10) })
  }

  const m = path.match(/^\/api\/games\/([^/]+)(?:\/(answer|result|nickname|start))?$/)
  if (!m) return fail(res, 404, 'not_found', 'Not found.')
  const g = games.get(m[1])
  if (!g) return fail(res, 404, 'not_found', 'That game was not found. Start a new one.')

  if (!m[2] && req.method === 'GET') {
    return send(res, 200, {
      game_id: g.id, status: g.finished ? 'finished' : 'playing', player_letter: g.you, round: g.round, rounds: 3,
      question: g.finished ? null : QUESTIONS[g.round - 1], seconds_left: g.finished ? 0 : left(g), duration: DURATION,
      history: Object.values(g.reveals).sort((a, b) => a.round - b.round), nickname: g.nickname,
    })
  }

  if (m[2] === 'start' && req.method === 'POST') {
    g.deadline = Date.now() + DURATION * 1000
    return send(res, 200, { round: g.round, seconds_left: DURATION, duration: DURATION })
  }
  if (m[2] === 'answer' && req.method === 'POST') {
    const b = await body(req)
    if (!b || typeof b.text !== 'string' || typeof b.round !== 'number' || b.text.length > 280) return fail(res, 422, 'bad_request', 'That answer could not be read.')
    if (g.reveals[b.round]) { await sleep(300); return send(res, 200, answerBody(g, b.round)) }
    if (g.finished) return fail(res, 409, 'game_over', 'This game is over.')
    if (b.round !== g.round) return fail(res, 409, 'bad_round', 'That round is not open yet.')
    if (b.text.includes('MOCK:503') && !failOnce.has(g.id + b.round)) { failOnce.add(g.id + b.round); await sleep(800); return fail(res, 503, 'ai_unavailable', 'The AI players are not answering. Your answer is safe, try again.') }
    const late = Date.now() > g.deadline + 3000
    if (!late && b.text.trim() === '' && left(g) > 0) return fail(res, 422, 'empty_answer', 'Write something before the clock runs out.')
    await sleep(4000)
    const text = late || b.text.trim() === '' ? '(no answer)' : b.text.replace('MOCK:503', '').trim()
    g.reveals[b.round] = reveal(g, b.round, text)
    g.reveals[b.round].timed_out = text === '(no answer)'
    if (b.round === 3) g.finished = true
    else { g.round += 1; g.deadline = Date.now() + DURATION * 1000 }
    return send(res, 200, answerBody(g, b.round))
  }

  if (m[2] === 'result' && req.method === 'GET') {
    if (!g.finished) return fail(res, 409, 'not_finished', 'The game is not finished yet.')
    if (!g.result) {
      const rounds = [1, 2, 3].map((r) => { const { timed_out: _t, ...v } = g.reveals[r]; return v })
      const human = Math.round(rounds.reduce((s, r) => s + r.suspicion[g.you], 0) / 3)
      const votes = g.ai.map((judge, i) => {
        const others = LETTERS.filter((l) => l !== judge)
        const vote = i === 0 ? g.you : others[rand(0, 2)]
        return { judge, vote, reason: vote === g.you ? 'Typos and loose endings: that is the human.' : 'Too polished to be a person.' }
      })
      const against = votes.filter((v) => v.vote === g.you).length
      const survived = against < 2
      g.result = {
        game_id: g.id, survived, player_letter: g.you, votes, votes_against_you: against,
        players: LETTERS.map((l) => (l === g.you ? { letter: l, name: 'You', style: 'The only human here', is_you: true } : { letter: l, ...PERSONAS[g.ai.indexOf(l)], is_you: false })),
        score: (survived ? 50 : 0) + Math.round(50 * (1 - human / 100)), human_percent: human, rounds,
      }
    }
    return send(res, 200, { ...g.result, nickname: g.nickname, rank: g.nickname ? ranked().find((r) => r.nickname === g.nickname)?.rank ?? null : null })
  }

  if (m[2] === 'nickname' && req.method === 'POST') {
    const b = await body(req)
    if (!g.finished) return fail(res, 409, 'not_finished', 'Finish the game first.')
    if (g.nickname) return fail(res, 409, 'already_named', 'You already picked a nickname.')
    const n = String(b?.nickname ?? '').trim()
    if (!/^[A-Za-z0-9 _.-]{2,16}$/.test(n) || /badword/i.test(n)) return fail(res, 422, 'bad_nickname', 'Use 2 to 16 letters, digits, spaces, _ - . and keep it friendly.')
    g.nickname = n
    board.push({ nickname: n, score: g.result.score, survived: g.result.survived })
    return send(res, 200, { nickname: n, rank: ranked().find((r) => r.nickname === n).rank })
  }
  return fail(res, 404, 'not_found', 'Not found.')
}

function answerBody(g, round) {
  const { timed_out: timedOut, ...view } = g.reveals[round]
  const finished = round === 3
  return { round, answers: view.answers, suspicion: view.suspicion, reasons: view.reasons, finished, next: finished ? null : { round: round + 1, question: QUESTIONS[round], seconds_left: left(g), duration: DURATION }, timed_out: timedOut }
}

createServer((req, res) => handle(req, res).catch((e) => { console.error(e); fail(res, 500, 'server_error', 'Something broke in the mock.') }))
  .listen(PORT, '127.0.0.1', () => console.log(`mock api on http://127.0.0.1:${PORT}`))
