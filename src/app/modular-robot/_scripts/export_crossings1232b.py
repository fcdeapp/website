"""Create the public relative-time plot from the verified crossing report.

Read the non-executable JSON payload only. No original HTML, absolute times,
controls, location coordinates or camera data are distributed. Run after
export_review1232.py from the research root with Python 3.10 or newer.
"""
from pathlib import Path
import hashlib
import json
import math

ROOT = Path('study1232b/artifacts/crossing_view_all')
HERE = Path(__file__).resolve()
DATA = HERE.parents[1]/'_data'
OUTPUT = HERE.parents[4]/'public/modular-robot/journey/v1232b'
MODES = {'all':'b13_beam', 'revised':'b15_beam', 'clock':'b15_clock'}


def read_report():
    manifest = json.loads((ROOT/'summary.json').read_text())
    raw = (ROOT/'index.html').read_bytes()
    if hashlib.sha256(raw).hexdigest()!=manifest['file']:
        raise ValueError("Crossing report checksum changed")
    meta = json.loads(raw.split(b'<script id="data" type="application/json">',1)[1].split(b'</script>',1)[0])
    if meta['phase']!='all' or meta['n']!=360 or set(meta['cases'])!={'0','9'}:
        raise ValueError("Expected the two matched 60-condition sets")
    return meta['cases']


def readings(result, case):
    chart = result['curve']
    if [row[0] for row in chart]!=list(range(-50,70)) or not result['complete']:
        raise ValueError("Missing observation interval")
    if bool(result['ok'])!=case['ok'] or bool(result['contact'])!=case['contact']:
        raise ValueError("Event status does not match the table")
    if abs(min(t[1] for t in chart)-case['gap']) > 0.061:
        raise ValueError("Display window does not cover the closest approach")
    if not all(-100<=t[1]<=650 and t[3] in (0,1) and t[4]>=0 and 0<=t[5]<=100 for t in chart):
        raise ValueError("Unrecognized packet")
    # Tenths of a millimetre, plus one digit of event flags for each 100 ms window.
    return dict(gap=[round(t[1]*10) for t in chart],
                flags=''.join(str(t[3]+2*(t[4]>0)+4*(t[5]>0)) for t in chart))


def main():
    rows = read_report()
    review = json.loads((DATA/'review1232.json').read_text())
    output = {}
    for scene,key in enumerate(('0','9')):
        cases=rows[key]
        cells=review['crossings'][scene]
        by_id={mode:{t['id']:t for t in cells[mode]['cases']} for mode in MODES}
        curves=[]
        for ident in range(60):
            obj=cases[str(ident)]
            if not math.isclose(obj['b13_beam']['start'],obj['b15_clock']['start'],abs_tol=1e-5):
                raise ValueError("Mismatched fixed start time")
            pair={}
            for mode,slot in MODES.items():
                case=by_id[mode][ident]
                if obj['specs']!={'side':case['direction'],'line':case['line'],'wait':case['delay']}:
                    raise ValueError("Mixed crossing conditions")
                pair[mode]=readings(obj[slot],case)
            curves.append(pair)
        output[scene]=dict(scene=scene, start=-50, step_ms=100, curves=curves)
    OUTPUT.mkdir(exist_ok=True,parents=True)
    for scene,packet in output.items():
        file=OUTPUT/f'crossings-{scene}.json'
        file.write_text(json.dumps(packet,separators=(',',':'),allow_nan=False)+'\n')
        print(file.name,len(packet['curves'])*3,file.stat().st_size)


if __name__=='__main__':
    main()
