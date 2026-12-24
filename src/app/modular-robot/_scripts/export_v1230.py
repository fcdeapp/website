"""Test results of v1.2.30 for the simulation record on the page.

    cd <research repository>
    ./study1230_estates/py <website>/src/app/modular-robot/_scripts/export_v1230.py

Reads study1230_estates/results/summary.json, which holds every planned case. Counts are copied, never judged
again, and MuJoCo and PhysX results stay in separate columns.
"""
import json
from pathlib import Path
HERE=Path(__file__).resolve();OUT=HERE.parents[1]/'_data/v1230.json'
s=json.loads((Path.cwd()/'study1230_estates/results/summary.json').read_text())
code=lambda k:k if k.startswith('BOX') else str(int(k[1:]))
def runs(g):
    return [dict(src=c['src'],dst=c['dst'],load=code(c['load']),scene=c['scene'],model=c['model'],verdict=c['verdict'],ok=c['ok'],end=c['reason'] if c['verdict']=='failed' else c['end'],s=round(c['s']),loss=c['wheel_loss_ms'],
                 contacts=c['contacts'],person=None if c['person_mm'] is None else round(c['person_mm'])) for c in s[g]['cases']]
PLANNED=dict(whole=72,people=21,rough=24,link=6,stops=28,gate_faults=12)
def part(g):
    q=s[g]
    # A group that has not finished is left empty. The page shows a record only when every planned case has run.
    if not q or q['run']<q['planned']:return dict(planned=PLANNED[g],run=0,ok=0,delivered=0,stopped=0,failed=0,contacts=0,loss=0,time=None,slip=None,torque=None,person=None,place=None,lift=None,cases=[])
    d=q['delivered']
    return dict(planned=q['planned'],run=q['run'],ok=q['as_expected'],delivered=q['verdicts'].get('delivered',0),stopped=q['verdicts'].get('stopped',0),failed=q['verdicts'].get('failed',0),
                contacts=q['contacts'],loss=q['wheel_loss_ms'],time=d['time_s'],slip=d['slip_mm'],torque=d['torque'],person=d['person_mm'],place=d['place_mm'],lift=d['lift_mm'],cases=runs(g))
def bench(q):
    return {g:dict(run=v['run'],passed=v['passed'],cases=[dict(case=c['case'],ok=c['result']=='pass',s=c['time_s'],kg=c['total_kg'],torque=c['torque'],slip=c['slip_load_mm'],loss=c['lift_off_ms'],tilt=c['tilt_load_deg'],hoist=c['hoist_n'],cause=c['cause']) for c in v['cases']]) for g,v in q.items()}
data=dict(version=s['version'],groups={g:part(g) for g in ('whole','people','rough','link','stops','gate_faults')},
    mujoco=bench(s['bench']),physx=bench(s['physx']),
    hall=[dict(load=code(r['name'].split('--')[1]) if r['name'].split('--')[1].startswith('BOX') else r['name'].split('--')[1],width=r['width'],length=r['length'],entered=r['entered'],through=r['through'],back=r['reversed_m'],gap=r['person_gap_m'],end=r['end'],ok=r['kept']) for r in s['hall']],
    r2=[dict(load=code(r['load']),truck=r['truck'],s=r['s'],kg=r['total_kg'],torque=r['torque'],slip=r['slip_mm'],ok=r['result']=='complete') for r in s['r2']],
    server=s['server'] or [],reintegrate=s['reintegrate'])
OUT.write_text(json.dumps(data,ensure_ascii=False,separators=(',',':')))
print(OUT.name,OUT.stat().st_size,{g:(v['ok'],v['planned']) for g,v in data['groups'].items()})
