# AIVantageWorks — Design System

**Direction: "Dark glass."** A calm near-black site with a faint square grid, white type,
violet and teal accents, and soft glass surfaces. The home page opens on a looping
artwork of glowing glass data slabs. Adopted 2026-11-30 (owner's choice, from a
reference prompt), replacing the 2026-11-25 "small studio" navy/orange design.

## The one thing
**Real people, practical help.** The look is new; the voice is not. Every page still reads
like a small team talking to a business owner.

## Colour
| Token | Value | Use |
|---|---|---|
| bg | `#0d0c11` | page background |
| bg-2 | `#121118` | alternate band (with a faint violet glow) |
| ink | `#ffffff` | headings |
| text | `#d3d3d7` | body copy |
| muted / soft | `#a3a2ab` / `#8a8992` | secondary text (7.4:1) / labels (5.4:1) |
| nav | `#b9b8bb` | header links |
| wordmark | `#bdbdc1` | logo word |
| teal | `#9ff0ec` | "AI" superscript, links, live dots, focus ring |
| kicker teal | `#bdf7ee` | card kickers, icons |
| violet | `#4d19b1 → #6f5adc` (135°) | primary buttons, logo tile, glows |
| line / line-strong | `rgba(255,255,255,.09)` / `.22` | hairlines |

**Glass surface:** fill `rgba(255,255,255,.02)`, hairline `rgba(255,255,255,.16)`,
`backdrop-filter: blur(8px) brightness(1.15) saturate(.8)`, faint inner white glow.

## Type
- **DM Sans** (variable, ~380–500): headlines, stats numbers, product wordmarks.
- **Inter** (variable, ~300–560): everything else.
Both self-hosted by `next/font` (latin). Headlines fade from white to soft grey at the right.

## Signature
- Logo: violet gradient tile with a white **A**, then the grey wordmark with a small teal
  **AI** superscript.
- The small square that ends key headlines is now a violet→teal square.

## Layout
- One content column for the whole site: 1100px, growing with the hero's scale on large
  screens (`--col` in `dark-theme.css`); gutters 20px mobile / 40px desktop.
- **One header on every page** (`SiteHeader`); on the home page it floats over the hero.
  Below 860px it becomes a round menu button with a glass dropdown.
- **Home hero** (`HomeHero.tsx`, `home-hero.css`): desktop is drawn on a 2048×1455 canvas
  scaled by `--u = viewport height / 1455` (min 0.468px), left column aligned to the header.
  Smaller screens reflow to one centred column. Artwork: `public/hero/slabs.mp4` with
  `slabs.webp` as poster and reduced-motion still.
- Buttons are pills: violet gradient (primary) or dark glass (secondary).
- Cards and panels are glass with 14–18px radius.

## Motion
One Web Animations entrance timeline on the home hero (headline lines rise from clip masks,
then subline, buttons, stats, cards, product row), then static. The artwork loops.
`prefers-reduced-motion`: no entrance, no loop, still image.

## Files
- `src/app/globals.css`: base layout and components (originally the navy design).
- `src/app/dark-theme.css`: site-wide dark glass theme, loaded after globals and overriding it.
- `src/app/home-hero.css`: home hero only.

## Voice
Plain sentences from "we" to "you". No hype words. Only real, dated proof (e.g. our own
site C 76 → A 98, 23 Nov 2026; product counts from `lib/site.ts`). Never invent client
results, metrics, logos or testimonials.

## Never
Invented stats, client logos or testimonials · stock imagery · green/lime · pastel blocks ·
real company names used as decoration.
