"""Outline the StreamHire mark and wordmark from Source Serif 4 into SVG and PNG.

Run from the repository root:  python scripts/build_brand.py
Needs fontTools, brotli and Pillow.
"""

import io
import math
from pathlib import Path

from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
SERIF = ROOT / "src/web/fonts/source-serif-4-latin.woff2"
OUT = ROOT / "public/brand"


def oklch_hex(l: float, c: float, h: float) -> str:
    a = c * math.cos(math.radians(h))
    b = c * math.sin(math.radians(h))
    l_ = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3
    m_ = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3
    s_ = (l - 0.0894841775 * a - 1.2914855480 * b) ** 3
    rgb = (
        4.0767416621 * l_ - 3.3077115913 * m_ + 0.2309699292 * s_,
        -1.2684380046 * l_ + 2.6097574011 * m_ - 0.3413193965 * s_,
        -0.0041960863 * l_ - 0.7034186147 * m_ + 1.7076147010 * s_,
    )

    def encode(v: float) -> int:
        v = min(max(v, 0.0), 1.0)
        v = 12.92 * v if v <= 0.0031308 else 1.055 * v ** (1 / 2.4) - 0.055
        return round(v * 255)

    return "#" + "".join(f"{encode(v):02X}" for v in rgb)


PAPER = oklch_hex(0.965, 0.010, 85)
INK = oklch_hex(0.210, 0.015, 65)
COBALT = oklch_hex(0.480, 0.160, 258)


def instance(opsz: float) -> TTFont:
    font = TTFont(str(SERIF))
    font.flavor = None
    return instancer.instantiateVariableFont(font, {"wght": 600, "opsz": opsz})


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


def mark_geometry(font: TTFont, size: float = 64):
    units = font["head"].unitsPerEm
    _, (x0, y0, x1, y1), _ = glyph_path(font, "S", 1, 0, 0)
    target_h = size * 0.62
    scale = target_h / (y1 - y0)
    width = (x1 - x0) * scale
    x = (size - width) / 2 - x0 * scale
    baseline = size * 0.12 + target_h + y0 * scale
    path, _, _ = glyph_path(font, "S", scale, x, baseline)
    rule_h = size * 0.08
    rule_y = baseline - y0 * scale + size * 0.07
    rule = (x + x0 * scale, rule_y, width, rule_h)
    return path, rule, units


def svg(view_w: float, view_h: float, title: str, body: str) -> str:
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {fmt(view_w)} {fmt(view_h)}" '
        f'role="img" aria-labelledby="t">\n'
        f'\t<title id="t">{title}</title>\n{body}</svg>\n'
    )


def rect(r, fill: str) -> str:
    x, y, w, h = r
    return f'\t<rect x="{fmt(x)}" y="{fmt(y)}" width="{fmt(w)}" height="{fmt(h)}" fill="{fill}"/>\n'


def build() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    display = instance(12)
    path, rule, _ = mark_geometry(display)

    mono = f'\t<path d="{path}" fill="currentColor"/>\n' + rect(rule, "currentColor")
    (OUT / "mark.svg").write_text(svg(64, 64, "StreamHire", mono), encoding="utf-8")
    (OUT / "mark-mono-black.svg").write_text(
        svg(64, 64, "StreamHire", mono.replace("currentColor", "#000000")), encoding="utf-8"
    )
    (OUT / "mark-mono-white.svg").write_text(
        svg(64, 64, "StreamHire", mono.replace("currentColor", "#FFFFFF")), encoding="utf-8"
    )

    colour = f'\t<path d="{path}" fill="{INK}"/>\n' + rect(rule, COBALT)
    favicon = rect((0, 0, 64, 64), PAPER) + colour
    (ROOT / "public/favicon.svg").write_text(svg(64, 64, "StreamHire", favicon), encoding="utf-8")
    (OUT / "mark-color.svg").write_text(svg(64, 64, "StreamHire", colour), encoding="utf-8")

    text = instance(24)
    units = text["head"].unitsPerEm
    cap = 40
    scale = cap / units
    x = rule[0] + rule[2] + 12
    baseline = 47.0
    parts = []
    for char in "StreamHire":
        d, _, advance = glyph_path(text, char, scale, x, baseline)
        parts.append(d)
        x += advance * scale
    wordmark = " ".join(parts)
    lockup = (
        f'\t<path d="{path}" fill="{INK}"/>\n'
        + rect(rule, COBALT)
        + f'\t<path d="{wordmark}" fill="{INK}"/>\n'
    )
    (OUT / "logo-horizontal.svg").write_text(
        svg(math.ceil(x + 4), 64, "StreamHire", lockup), encoding="utf-8"
    )

    ttf = io.BytesIO()
    display.save(ttf)
    for size, name in ((32, "favicon-32.png"), (180, "apple-touch-icon-180.png"), (512, "avatar-512.png")):
        render_png(ttf.getvalue(), size, OUT / name)

    print(f"paper {PAPER}  ink {INK}  cobalt {COBALT}")


def render_png(font_bytes: bytes, size: int, target: Path) -> None:
    scale = 4
    big = size * scale
    image = Image.new("RGB", (big, big), PAPER)
    draw = ImageDraw.Draw(image)
    font = ImageFont.truetype(io.BytesIO(font_bytes), int(big * 0.86))
    x0, y0, x1, y1 = draw.textbbox((0, 0), "S", font=font, anchor="ls")
    glyph_h = y1 - y0
    factor = (big * 0.62) / glyph_h
    font = ImageFont.truetype(io.BytesIO(font_bytes), int(big * 0.86 * factor))
    x0, y0, x1, y1 = draw.textbbox((0, 0), "S", font=font, anchor="ls")
    width = x1 - x0
    left = (big - width) / 2 - x0
    baseline = big * 0.12 - y0
    draw.text((left, baseline), "S", font=font, fill=INK, anchor="ls")
    rule_y = baseline + y1 + big * 0.07
    draw.rectangle(
        (left + x0, rule_y, left + x0 + width, rule_y + big * 0.08),
        fill=COBALT,
    )
    image.resize((size, size), Image.LANCZOS).save(target)


if __name__ == "__main__":
    build()
