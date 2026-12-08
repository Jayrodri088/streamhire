"""Build the StreamHire mark, wordmark and icon sizes.

Run from the repository root:  python scripts/build_brand.py
Needs fontTools, brotli and Pillow.

The mark is two bars on a 64 grid. Every edge is a multiple of 4, so the
shape stays readable when the favicon is 16 px. The upper bar is the call.
The lower bar is the minute just paid, one step ahead.
"""

import math
from pathlib import Path

from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
GROTESK = ROOT / "src/web/fonts/schibsted-grotesk-latin.woff2"
OUT = ROOT / "public/brand"

PAPER = "#FBF5EC"
INK = "#241A14"
TOMATO = "#C8402A"
PAPER_RGB = (251, 245, 236)
INK_RGB = (36, 26, 20)
TOMATO_RGB = (200, 64, 42)

# x, y, width, height, corner radius
CALL = (8, 12, 36, 16, 4)
MINUTE = (20, 36, 36, 16, 4)


def instance(weight: float) -> TTFont:
    font = TTFont(str(GROTESK))
    font.flavor = None
    return instancer.instantiateVariableFont(font, {"wght": weight})


def glyph_path(font: TTFont, char: str, scale: float, x: float, baseline: float):
    glyphs = font.getGlyphSet()
    name = font.getBestCmap()[ord(char)]
    pen = SVGPathPen(glyphs)
    glyphs[name].draw(TransformPen(pen, (scale, 0, 0, -scale, x, baseline)))
    bounds = BoundsPen(glyphs)
    glyphs[name].draw(bounds)
    return pen.getCommands(), bounds.bounds, glyphs[name].width


def fmt(n: float) -> str:
    return f"{n:.2f}".rstrip("0").rstrip(".")


def svg(view_w: float, view_h: float, title: str, body: str) -> str:
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {fmt(view_w)} {fmt(view_h)}" '
        f'role="img" aria-labelledby="t">\n'
        f'\t<title id="t">{title}</title>\n{body}</svg>\n'
    )


def bar(box, fill: str) -> str:
    x, y, w, h, r = box
    return (
        f'\t<rect x="{fmt(x)}" y="{fmt(y)}" width="{fmt(w)}" height="{fmt(h)}" '
        f'rx="{fmt(r)}" fill="{fill}"/>\n'
    )


def bars(ink: str, minute: str) -> str:
    return bar(CALL, ink) + bar(MINUTE, minute)


def wordmark_path(font: TTFont) -> tuple[str, float]:
    """Outline StreamHire so the cap height sits with the two bars."""
    _, (_, y0, _, y1), _ = glyph_path(font, "H", 1, 0, 0)
    cap = 30
    scale = cap / (y1 - y0)
    # Bars run from y=12 to y=52. Centre the caps on that span.
    baseline = 32 + (y1 - (y1 - y0) / 2) * scale
    tracking = 0.98
    x = 72
    parts = []
    for char in "StreamHire":
        d, _, advance = glyph_path(font, char, scale, x, baseline)
        parts.append(d)
        x += advance * scale * tracking
    return " ".join(parts), x


def build() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    mono = bars("currentColor", "currentColor")
    (OUT / "mark.svg").write_text(svg(64, 64, "StreamHire", mono), encoding="utf-8")
    (OUT / "mark-mono-black.svg").write_text(
        svg(64, 64, "StreamHire", bars("#000000", "#000000")), encoding="utf-8"
    )
    (OUT / "mark-mono-white.svg").write_text(
        svg(64, 64, "StreamHire", bars("#FFFFFF", "#FFFFFF")), encoding="utf-8"
    )
    colour = bars(INK, TOMATO)
    (OUT / "mark-color.svg").write_text(svg(64, 64, "StreamHire", colour), encoding="utf-8")
    (ROOT / "public/favicon.svg").write_text(
        svg(64, 64, "StreamHire", bar((0, 0, 64, 64, 0), PAPER) + colour), encoding="utf-8"
    )

    text = instance(700)
    word, end = wordmark_path(text)
    lockup = colour + f'\t<path d="{word}" fill="{INK}"/>\n'
    (OUT / "logo-horizontal.svg").write_text(
        svg(math.ceil(end + 4), 64, "StreamHire", lockup), encoding="utf-8"
    )

    render_png(32, OUT / "favicon-32.png", 0)
    render_png(180, OUT / "apple-touch-icon-180.png", 0.14)
    render_png(512, OUT / "avatar-512.png", 0.08)
    print(f"paper {PAPER}  ink {INK}  tomato {TOMATO}")


def render_png(size: int, target: Path, inset: float) -> None:
    scale = 4
    big = size * scale
    image = Image.new("RGB", (big, big), PAPER_RGB)
    draw = ImageDraw.Draw(image)
    unit = big / 64 * (1 - inset)
    origin = (big - 64 * unit) / 2

    def rounded(box, fill):
        x, y, w, h, r = box
        draw.rounded_rectangle(
            (
                origin + x * unit,
                origin + y * unit,
                origin + (x + w) * unit,
                origin + (y + h) * unit,
            ),
            radius=r * unit,
            fill=fill,
        )

    rounded(CALL, INK_RGB)
    rounded(MINUTE, TOMATO_RGB)
    image.resize((size, size), Image.Resampling.LANCZOS).save(target)


if __name__ == "__main__":
    build()
