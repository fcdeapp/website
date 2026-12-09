"""Places the 대단원 covers (A4 SVG: paper, illustration, outlined unit title) in public/silmo/covers/units
and derives from each a wide banner (the title at the left, the illustration small at the right) for the
web's unit headings and the textbook PDF's contents.

    python3 src/app/silmo/_scripts/unit_covers.py <folder with science1-01.svg … social2-05.svg>

Files are named after the course covers: science1-02.svg → science-01-u2.svg and science-01-u2-banner.svg.
"""
import re, sys
from pathlib import Path

SITE = Path(__file__).resolve().parents[4]
OUT = SITE / 'public/silmo/covers/units'


def group(svg: str, gid: str) -> str:
    """The <g id=gid> element, nested groups included."""
    start = svg.index(f'<g id="{gid}"')
    depth, i = 0, start
    for m in re.finditer(r'<g\b|</g>', svg[start:]):
        depth += 1 if m.group() != '</g>' else -1
        if depth == 0:
            return svg[start:start + m.end()]
    raise ValueError(gid)


def banner(svg: str) -> str:
    title = group(svg, 'unit-title')
    art = group(svg, 'illustration')  # drawn in a 720 × 600 box at translate(60 460)
    s = 0.36
    return ('<svg xmlns="http://www.w3.org/2000/svg" width="900" height="250" viewBox="0 0 900 250">'
            f'<g transform="translate(-56 -21)">{title}</g>'
            f'<g transform="translate({630 - s * 60:.2f} {20 - s * 460:.2f}) scale({s})">{art}</g></svg>')


def main(src: Path):
    OUT.mkdir(parents=True, exist_ok=True)
    files = sorted(p for p in src.glob('*.svg') if re.search(r'(science|social)\d-\d\d\.svg$', p.name))
    for p in files:
        subject, course, unit = re.search(r'(science|social)(\d)-(\d\d)\.svg$', p.name).groups()
        name = f'{subject}-{int(course):02d}-u{int(unit)}'
        svg = p.read_text()
        (OUT / f'{name}.svg').write_text(svg)
        (OUT / f'{name}-banner.svg').write_text(banner(svg))
        print(name)


if __name__ == '__main__':
    main(Path(sys.argv[1]))
