# StreamHire brand

The mark is two bars. The upper bar is the call, in ink. The lower bar is the minute just paid, one step ahead, in tomato. That tomato is the same colour as the line the live screen draws under the amount. The wordmark is Schibsted Grotesk, outlined, the same face as the headlines. Rebuild with `python scripts/build_brand.py`.

Routes considered on 2026-12-07, after the S monogram was rejected:

- An S with a rule under it. Rejected. It is a letter, and it does not say what the product does.
- Two posts on a bar. Rejected. At small size it reads as a gate, a magnet, or the letter pi.
- A folded corner. Rejected. It reads as a pipe or the letter L.
- Three stepped bars. Rejected. It reads as a list.
- Two bars, the lower one stepped forward. Chosen. It is the stream of minutes, and it still reads at 16 px.

## Files

No SVG here loads a font. The wordmark is outlined to paths.

| File | Use |
| --- | --- |
| `public/favicon.svg` | Browser tab icon. The two bars on cream. |
| `public/brand/mark.svg` | One colour. Inherits `currentColor`. |
| `public/brand/mark-color.svg` | Ink bar and tomato bar, for cream and white. |
| `public/brand/mark-mono-black.svg` | Single black. |
| `public/brand/mark-mono-white.svg` | Single white. Use this on tomato and on dark. |
| `public/brand/logo-horizontal.svg` | Mark plus the name "StreamHire". |
| `public/brand/favicon-32.png` | Fallback tab icon. |
| `public/brand/apple-touch-icon-180.png` | Home-screen icon. |
| `public/brand/avatar-512.png` | Social avatar. |

## Colour

| Name | Hex |
| --- | --- |
| Cream | `#FBF5EC` |
| Ink | `#241A14` |
| Tomato | `#C8402A` |

## Rules

- Clear space on every side is at least the height of one bar.
- Smallest size: 16 px for the mark. The horizontal logo needs about 140 px of width before the name is comfortable.
- On cream or white, use the colour mark. On tomato or near-black, use the white mark. The tomato bar disappears on tomato, and the ink bar disappears on black.
- Do not add a circle, a gradient, a shadow, a third bar, or a letter.
- Do not put the S monogram back, in serif or in grotesk.

## Check

2026-12-07, contact sheet in the browser, then the header on the live page. At 16 px the two bars still separate. The silhouette reads as one stepped shape. Grayscale stays distinct. On tomato and on black the colour mark fails, which is why the white mark exists. The header at 32 px sits in line with the word StreamHire. Nobody has checked this against existing trademarks.
