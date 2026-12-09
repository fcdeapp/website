"""Places the lesson pictures (one square SVG per 단원, listed in manifest.json) in public/silmo/covers/lessons,
named after the course covers: science1/science1-04.svg → science-01-04.svg. Refuses a picture whose title
does not match that 단원 in the site's catalog, so a reordered release cannot put pictures on the wrong pages.

    python3 src/app/silmo/_scripts/lesson_art.py <unpacked silmo_lesson_art folder>
    python3 src/app/silmo/_scripts/lesson_art.py --white      # only remake the -white.svg versions

Each picture also gets a -white.svg version for the dark lesson band of the textbook PDF: no paper, white
lines (the darker the original line, the more opaque), and the white fills in the band's colour so that
lines behind them stay hidden as on paper.
"""
import json, re, shutil, sys
from pathlib import Path

SITE = Path(__file__).resolve().parents[4]
OUT = SITE / 'public/silmo/covers/lessons'
BAND = '#3a3160'
STROKE_ALPHA = {'#414746': 1, '#858b89': .78, '#c4c9c6': .5}
COURSES = {'science1': '통합과학1', 'science2': '통합과학2', 'social1': '통합사회1', 'social2': '통합사회2'}


def white(svg: str) -> str:
    svg = re.sub(r'<g id="paper">.*?</g>', '', svg, count=1, flags=re.S)
    def stroke(m):
        a = STROKE_ALPHA.get(m.group(1).lower(), .7)
        return f'stroke="#ffffff" stroke-opacity="{a}"'
    svg = re.sub(r'stroke="(#[0-9a-fA-F]{6})"', stroke, svg)
    svg = re.sub(r'fill="#(?:ffffff|f[0-9a-f]{5}|e[0-9a-f]{5})"', f'fill="{BAND}"', svg, flags=re.I)
    # Dark fills (dots, solid marks) are drawn in white like the lines.
    return re.sub(r'fill="(#[0-9a-fA-F]{6})"', lambda m: m.group(0) if m.group(1) == BAND else f'fill="#ffffff" fill-opacity="{STROKE_ALPHA.get(m.group(1).lower(), .7)}"', svg)


def whites():
    for p in OUT.glob('*.svg'):
        if not p.stem.endswith('-white'):
            (OUT / f'{p.stem}-white.svg').write_text(white(p.read_text()))


def main(src: Path):
    runtime = SITE / 'public/silmo/runtime'
    files = json.loads((runtime / 'manifest.json').read_text())['files']
    catalog = json.loads((runtime / 'content' / files['catalog']['file']).read_text())
    chapters = {c['id']: c for c in catalog['chapters']}
    OUT.mkdir(parents=True, exist_ok=True)
    for art in json.loads((src / 'manifest.json').read_text()):
        course = next(c for c in catalog['courses'] if c['id'] == COURSES[art['subject']])
        chapter = chapters[course['chapters'][art['lesson'] - 1]]
        if chapter['title'] != art['title']:
            sys.exit(f"{art['file']}: '{art['title']}' is not lesson {art['lesson']} ('{chapter['title']}')")
        svg = (src / art['file']).read_text()
        if re.search(r'<script|<foreignObject|\son\w+=|href="(?!#)', svg):
            sys.exit(f"{art['file']}: active content")
        subject, n = re.match(r'(science|social)(\d)', art['subject']).groups()
        shutil.copyfile(src / art['file'], OUT / f"{subject}-{int(n):02d}-{art['lesson']:02d}.svg")
    whites()
    print(len(list(OUT.glob('*.svg'))), 'files')


if __name__ == '__main__':
    whites() if sys.argv[1] == '--white' else main(Path(sys.argv[1]))
