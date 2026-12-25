// Drives the app (run scripts/mock-api.mjs and the dev server first) and saves a screenshot of each screen.
//   node scripts/screenshots.mjs <output folder> [url]
import { mkdirSync } from 'node:fs'
import puppeteer from 'puppeteer-core'
const OUT = process.argv[2]
const URL = process.argv[3] ?? 'http://localhost:5176/'
mkdirSync(OUT, { recursive: true })
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
for (const [n, w, h, mobile] of [['d', 1280, 800, false], ['m', 390, 844, true]]) {
  const p = await b.newPage()
  const bad = []
  p.on('pageerror', (e) => bad.push(e.message))
  p.on('console', (m) => m.type() === 'error' && bad.push(m.text()))
  await p.setViewport({ width: w, height: h, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: 1 })
  const press = (t) => p.evaluate((t) => { const el = [...document.querySelectorAll('button')].find((x) => x.textContent.trim().includes(t)); if (!el) throw new Error('no button ' + t); el.click() }, t)
  const text = (t, ms = 20000) => p.waitForFunction((t) => document.body.innerText.includes(t), { timeout: ms, polling: 50 }, t)
  const shot = (name, full = true) => p.screenshot({ path: `${OUT}/${n}-${name}.png`, fullPage: full })
  const overflow = async (label) => { const s = await p.evaluate(() => document.documentElement.scrollWidth); if (s > w) console.log(n, 'OVERFLOW', label, s) }

  await p.goto(URL, { waitUntil: 'networkidle0' })
  await p.evaluate(() => localStorage.clear())
  await p.reload({ waitUntil: 'networkidle0' })
  await shot('1-lobby'); await overflow('lobby')
  await press('Start the game'); await text('Taking your seat'); await shot('2-starting', false)
  await text('Round 1 of 3'); await wait(300)
  await p.click('textarea'); await p.keyboard.type('coffee and half a granola bar in the car lol. says im always running late')
  await shot('3-round', false); await overflow('round')
  await press('Submit answer'); await text('The other players are answering'); await wait(300); await shot('4-waiting', false)
  await text('answers'); await wait(900); await shot('5-reveal-early', false); await wait(4500); await shot('5-reveal'); await overflow('reveal')
  await press('Next round'); await text('Round 2 of 3')
  await p.evaluate(() => { localStorage.setItem('x', '1') })
  await shot('6-round2', false)
  // the last 10 seconds: wait for the clock (45 s round)
  await wait(37000); await shot('6-round2-urgent', false)
  await p.click('textarea'); await p.keyboard.type('sent a text meant for my sister to my boss'); await press('Submit answer')
  await text('Round 2 of 3: answers'); await press('Next round'); await text('Round 3 of 3')
  await p.click('textarea'); await p.keyboard.type('tv remote batteries dying'); await press('Submit answer')
  await text('Round 3 of 3: answers'); await press('See the verdict'); await text('voted for')
  await wait(1500); await shot('7-final-mid', false); await wait(6000); await shot('7-final'); await overflow('final')
  console.log(n, 'page errors:', bad.length ? bad : 'none')
  // sample + resume
  await press('Play again'); await text('Start the game')
  await press('Watch a sample game'); await text('Sample game'); await wait(5500); await shot('8-sample-reveal'); await overflow('sample')
  await press('Next round'); await press('Next round'); await press('See the verdict'); await text('Survived').catch(() => {}); await wait(6500); await shot('9-sample-final'); await overflow('sample-final')
  await p.close()
}
await b.close()
