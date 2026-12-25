// Draws the link-preview image (public/og.png). Needs Chrome. Set CHROME_PATH if it isn't in the usual place.
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import puppeteer from 'puppeteer-core'

const file = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url))
const font = (p) => `data:font/woff2;base64,${readFileSync(file(p)).toString('base64')}`
const chrome = process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe'

const tags = [
  ['A', '#ff6b4a', -4, 0],
  ['B', '#8fa8ff', 3, 26],
  ['C', '#ffd23f', -2, 6],
  ['D', '#35e0a1', 5, 34],
]
const cards = tags
  .map(
    ([l, c, r, y]) =>
      `<div class=tag style="background:${c};rotate:${r}deg;translate:0 ${y}px"><i></i><small>Hi, I'm</small><b>${l}</b></div>`,
  )
  .join('')

const html = `<!doctype html><style>
@font-face{font-family:Display;src:url(${font('node_modules/@fontsource-variable/bricolage-grotesque/files/bricolage-grotesque-latin-wdth-normal.woff2')});font-weight:200 800;font-stretch:75% 100%}
@font-face{font-family:Body;src:url(${font('public/fonts/hanken-grotesk.woff2')});font-weight:100 900}
*{box-sizing:border-box}
body{margin:0;width:1200px;height:630px;background:#14131f;color:#f6f3ea;font-family:Body;position:relative;overflow:hidden}
h1{position:absolute;left:64px;top:70px;margin:0;font:800 150px/.9 Display;font-stretch:75%;letter-spacing:-4px}
.s{position:absolute;left:68px;top:370px;width:520px;font:400 33px/1.35 Body;color:#b4afc8}
.u{position:absolute;left:68px;bottom:52px;font:700 28px Body;color:#f6f3ea}
.row{position:absolute;left:64px;right:64px;bottom:130px;display:flex;gap:22px;justify-content:flex-end}
.row{left:640px;right:56px;bottom:auto;top:190px}
.tag{position:relative;width:128px;height:210px;border-radius:20px;border:3px solid #14131f;box-shadow:6px 6px 0 #3a3756;color:#14131f;display:flex;flex-direction:column;align-items:center;padding-top:36px}
.tag i{position:absolute;top:14px;width:36px;height:9px;border-radius:5px;background:#14131f}
.tag small{font:700 19px Body}.tag b{font:800 112px/1 Display;margin-top:10px}
.dots{position:absolute;left:68px;top:34px;display:grid;grid-template-columns:repeat(2,16px);gap:5px}
.dots span{width:16px;height:16px;border-radius:50%}
</style>
<div class=dots><span style=background:#ff6b4a></span><span style=background:#8fa8ff></span><span style=background:#ffd23f></span><span style=background:#35e0a1></span></div>
<h1>Reverse<br>Turing</h1><div class=s>You are the only human in a group chat with three AIs. Hide in plain sight.</div>
<div class=row>${cards}</div>`

const browser = await puppeteer.launch({ executablePath: chrome, headless: true })
const page = await browser.newPage()
await page.setViewport({ width: 1200, height: 630 })
await page.setContent(html)
await page.evaluate(() => document.fonts.ready)
await page.screenshot({ path: file('public/og.png') })
await browser.close()
console.log('wrote public/og.png')
