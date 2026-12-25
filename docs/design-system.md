# Design system: The Chat

A game-show group chat. One bold idea (the chat: bubbles, name tags, a host's question) and quiet everywhere else. Flat ink, warm white, four solid player colours. No glows, no gradient washes, no purple accents.

Sources that shaped it: Jackbox (bold flat colour, phone-first controller feel), Among Us (the discussion and voting surfaces are the star), Awwwards type-led winners (huge confident type, 3 or 4 flat colours as the whole personality), Dribbble social-deduction and chat-bubble kits (card-based votes, the bubble as the reusable unit), terminal/brutalist UI (mono, hard edges, high contrast).

Tokens live in `frontend/src/index.css` (`@theme`). Existing shadcn-style names (`background`, `foreground`, `card`, `primary`, `muted-foreground`, `destructive`, `border`, `ring`) still work and now map onto these.

## Colour

| Token | Utility | Value | Use |
|---|---|---|---|
| ink | `bg-ink` `text-ink` | #14131f | page, text on player fills |
| surface | `bg-surface` | #1e1c2e | cards, inputs, host speech block |
| surface-2 | `bg-surface-2` | #2a2740 | secondary buttons, switch track |
| line | `border-line` | #3a3756 | borders, hard shadows, unlit LED segments |
| field | `border-field` | #6b6790 | borders of form controls (3:1 non-text contrast) |
| paper | `bg-paper` `text-paper` | #f6f3ea | text, primary button |
| muted | `text-muted-foreground` | #b4afc8 | secondary text |
| coral | `bg-coral` `text-coral` | #ff6b4a | urgent, danger, votes against you |
| player A | `bg-player-a` | #ff6b4a | |
| player B | `bg-player-b` | #8fa8ff | |
| player C | `bg-player-c` | #ffd23f | |
| player D | `bg-player-d` | #35e0a1 | |

Colour is reserved for the players. The primary button is paper with ink text and a hard 4px offset shadow in `line`. Player fills always carry ink text.

### Contrast (computed, WCAG 2.x relative luminance)

| Pair | Ratio |
|---|---|
| paper on ink | 16.56 |
| paper on surface | 15.01 |
| muted on ink | 8.67 |
| muted on surface | 7.86 |
| muted on surface-2 | 6.77 |
| ink on paper (primary button) | 16.56 |
| coral on ink / on surface | 6.52 / 5.91 |
| ink on coral (danger button, player A) | 6.52 |
| ink on player B | 8.06 |
| ink on player C | 12.73 |
| ink on player D | 10.79 |
| player A, B, C, D as text on ink | 6.52, 8.06, 12.73, 10.79 |
| field on ink / on surface (control borders) | 3.47 / 3.15 |
| line on ink (decorative borders only) | 1.63 |

Everything that carries text is at least 5.9:1. `line` is only used for decoration and for borders of things that are also identified by fill or label.

## Type

| Role | Font | Notes |
|---|---|---|
| Display | Bricolage Grotesque Variable (`@fontsource-variable/bricolage-grotesque/wdth.css`) | weight 800, width axis 85% (`type-display`) or 92% (`type-heading`), tracking -0.035em / -0.025em |
| Body | Hanken Grotesk Variable | 16-20px |
| Mono | JetBrains Mono Variable | countdown digits, player letters, meter percentages only |

Scale: title `clamp(4.25rem, 22vw, 9rem)`; verdict `clamp(4.5rem, 24vw, 9rem)`; round numeral 6.5-8rem; question 2-3rem; section headings 1.9-2.25rem; scores 4.5-6rem; body 1rem-1.25rem. Sentence case everywhere, no tracked all-caps, no eyebrow labels.

## Shape

2px borders, 18px radius (`rounded-lg`) on bubbles and cards, 14px (`rounded-md`) on buttons and inputs. Hard offset shadows with no blur: `shadow-hard` (4px), `shadow-hard-sm` (2px), `shadow-hard-lg` (6px). Pressed buttons move 2px and drop to the 2px shadow. All tap targets are 44px or taller.

## Components

- `ChatBubble`: avatar chip + solid player-colour bubble, ink text, hard tail; "you" is a small paper badge. `TypingBubble`/`TypingDots` for "writing".
- `HostMessage`: the question, large display type, in a speech block.
- `RoundNumeral`: oversized round number; the real heading text is screen-reader only.
- `Stopwatch`: mono readout plus a 30-segment bar; coral and pulsing at 10 s or less.
- `LedMeter`: 20 segments, player colour, mono percent.
- `NameTag`: lanyard card (strap, slot, solid fill); idle tilt, or flips from a "?" face.
- `ScrambleText`: text decodes left to right out of random glyphs.
- `ScoreTicker`: number counts up with ease-out.
- `ui/` Button (default, secondary, outline, danger, ghost), Badge, Switch, Dialog.

## Motion

One orchestrated moment per screen, all disabled under `prefers-reduced-motion` (final state shown at once).

- Reveal: three-dot typing indicators, then each answer lands as a bubble, 450 ms apart; then the LED meters light segment by segment.
- Final: sticker slaps in (rotated -2deg), name tags flip one by one (human last) with names decoding, then the scores count up.
- Round: the answer box has a CSS-only border beam (a short bright arc on a `@property` angle) while the clock runs; it turns coral in the last 10 s.
- Lobby: name tags have a fixed staggered tilt; nothing loops.

## Background

Flat ink with a very faint dot grid (`rgb(246 243 234 / 4.5%)`, 24px). No spotlight.
