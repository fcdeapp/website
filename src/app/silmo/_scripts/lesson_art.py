"""Places the lesson pictures (one square SVG per 단원, listed in manifest.json) in public/silmo/covers/lessons,
named after the course covers: science1/science1-04.svg → science-01-04.svg. Refuses a picture whose title
does not match that 단원 in the site's catalog, so a reordered release cannot put pictures on the wrong pages.

    python3 src/app/silmo/_scripts/lesson_art.py <unpacked silmo_lesson_art folder>
"""
import json, re, shutil, sys
from pathlib import Path

SITE = Path(__file__).resolve().parents[4]
OUT = SITE / 'public/silmo/covers/lessons'
COURSES = {'science1': '통합과학1', 'science2': '통합과학2', 'social1': '통합사회1', 'social2': '통합사회2'}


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
    print(len(list(OUT.glob('*.svg'))), 'pictures')


if __name__ == '__main__':
    main(Path(sys.argv[1]))
