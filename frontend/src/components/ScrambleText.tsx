import { useEffect, useState } from 'react'
import { reducedMotion } from '@/lib/utils'

const GLYPHS = 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789#%&*+=?'

/** After Magic UI's text scramble: the text decodes left to right out of random glyphs. The real text stays in the page for screen readers. */
export function ScrambleText({ text, delay = 0, className }: { text: string; delay?: number; className?: string }) {
  const [shown, setShown] = useState(() => (reducedMotion() ? text : text.replace(/\S/g, '·')))
  useEffect(() => {
    if (reducedMotion()) return
    let frame = 0
    let timer = 0
    const start = window.setTimeout(() => {
      timer = window.setInterval(() => {
        frame++
        setShown(
          [...text]
            .map((ch, i) => (ch === ' ' || frame >= i * 2 + 6 ? ch : GLYPHS[Math.floor(Math.random() * GLYPHS.length)]))
            .join(''),
        )
        if (frame >= text.length * 2 + 6) window.clearInterval(timer)
      }, 35)
    }, delay * 1000)
    return () => {
      window.clearTimeout(start)
      window.clearInterval(timer)
    }
  }, [text, delay])
  return (
    <span className={className}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">{reducedMotion() ? text : shown}</span>
    </span>
  )
}
