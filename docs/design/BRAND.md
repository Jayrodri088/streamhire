# StreamHire brand

The mark is a Source Serif 4 "S" in ink with a short cobalt rule under it, like a countersigned receipt line. It comes from the product's one idea: a minute counts only once it has settled. The rule is the same cobalt settle rule the live screen draws under the tally.

Routes considered:

- A wordmark only. Clear, but nothing small for a favicon.
- An "S" with a settle rule. Chosen: it reads at 16 px and repeats the live screen's signature.
- An abstract tick or receipt edge. Rejected: it drifts toward generic payment icons.

## Files

All letters are outlined to paths. No SVG here loads a font. Rebuild with `python scripts/build_brand.py` (needs fontTools, brotli and Pillow).

| File                                    | Use                                                |
| --------------------------------------- | -------------------------------------------------- |
| `public/favicon.svg`                    | Browser tab icon, ink "S" and cobalt rule on paper |
| `public/brand/mark.svg`                 | One colour, inherits `currentColor`                |
| `public/brand/mark-color.svg`           | Ink "S" and cobalt rule, no background             |
| `public/brand/mark-mono-black.svg`      | Single black                                       |
| `public/brand/mark-mono-white.svg`      | Single white, for dark backgrounds                 |
| `public/brand/logo-horizontal.svg`      | Mark and "StreamHire" name                         |
| `public/brand/favicon-32.png`           | Fallback tab icon                                  |
| `public/brand/apple-touch-icon-180.png` | Home-screen icon                                   |
| `public/brand/avatar-512.png`           | Social avatar                                      |

## Colour

| Name   | Token    | Hex       |
| ------ | -------- | --------- |
| Paper  | --bg     | `#F6F3EC` |
| Ink    | --text   | `#1D1711` |
| Cobalt | --accent | `#1659B5` |

## Rules

- Clear space on every side is at least the height of the cobalt rule times two.
- Smallest size: 16 px for the mark, 96 px wide for the horizontal logo.
- The rule is always cobalt in the colour version and never wider than the "S".
- Do not add a circle, a gradient, a shadow, or a second accent colour.
- Do not set the name in another typeface or redraw it with live text.

Checked 2026-12-07 with the brand-logo-svg contact sheet: readable at 16 px, distinct on light, dark and cobalt backgrounds, and in grayscale. Nobody has checked for similar existing marks yet; search before launch.
