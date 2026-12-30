"""Produce the public, simulation-only subset of the 30 December review.
Usage: python export_progress.py MODULAR_ROBOT PATH_TO_B_RELEASE_METRICS
Only finalized comparison rows enter the checkpoint. Never infer B results from C.
"""
import csv
from hashlib import sha256
import json
import sys
from statistics import median
from pathlib import Path

def read(path):
    return json.loads(path.read_text())

def table(path):
    with path.open(encoding='utf-8-sig') as f:
        return list(csv.DictReader(f))

root, checkpoint = map(Path,sys.argv[1:])
data = Path(__file__).resolve().parents[1]/'_data'
routes = read(data/'move1232a.json')
summary = read(root/'study1232a/results/qualification/summary.json')
assert summary['source']==routes['source'] and summary['all']['expected']==167
trials = {r['record']:r for r in routes['runs']}
cases = table(root/'electronics/v1.2.32-d/evidence/cases.csv')
assert len(cases)==72 and set(trials)=={r['trace'] for r in cases}
selected = {int(r['index'])+1:r['trace'] for r in cases if r['D_candidate']=='1'}
assert len(selected)==9
staged = read(checkpoint/'results.json')
proof=read(checkpoint/'verified.json')
assert proof['complete'] and staged['mode']=='complete' and not staged['field']
assert sha256((checkpoint/'results.json').read_bytes()).hexdigest()==proof['results']
for name in ('directions','missions','pairs'):
    assert sha256((checkpoint/(name+'.csv')).read_bytes()).hexdigest()==proof['records'][name]['sha256']
assert staged['count']['handovers']==len(selected)==staged['candidate']['delivery']
assert staged['simulation_only'] and staged['earlier']['cartesian']['simulation_only']==62
directions = table(checkpoint/'directions.csv')
eligible = {}
for d in directions:
    key = d['src']+'/'+d['dst']
    model = json.loads(d['conditional_models'])
    if d['decision']=='simulation_only':
        assert selected[int(d['order'])].endswith('--'+d['assigned'])
        assert d['assigned'] in model
    assert key not in eligible
    eligible[key]=model
assert len(eligible)==72 and sum(map(len,eligible.values()))==62
runs = {r['tag']:r for r in table(checkpoint/'missions.csv')}
pairs = table(checkpoint/'pairs.csv')
evidence = {}
for pair in pairs:
    i=int(pair['order'])
    first,second = [runs[f'{arm}_{i:02d}'] for arm in ('b44','face33')]
    for row in (first,second):
        assert all(row[k]=='True' for k in ['old_score','exact_1ms','exact_commands','exact_interlock'])
        assert row['old_checks']=='47' and row['field']=='False'
        assert selected[i]=='--'.join([row['origin'],row['target'],row['seed'],'ticket',row['kit']])
    assert float(first['own_intrusion_mm'])>0 and float(second['own_intrusion_mm'])==0
    evidence[selected[i]]=dict(sameDirection=pair['same_direction']=='True')
for i,name in selected.items():
    row=runs[f'face33_{i:02d}']
    assert all(row[k]=='True' for k in ['old_score','exact_1ms','exact_commands','exact_interlock','own_surface_clear'])
    assert row['presecured']==row['assisted_truck']=='True' and row['automatic_unstrap']=='False'
    assert row['field']=='False'  and float(row['own_intrusion_mm'])==0
    assert name=='--'.join([row['origin'],row['target'],row['seed'],'ticket',row['kit']])
c=root/'study1233c/.packets/reports/v2'
for i,name in selected.items():
    trial=read(c/('washer-01.json' if i==10 else f'c33-{i:02d}.json'))
    assert trial['case']['name']==name and trial['score']['success'] and trial['reference']['exact']
deltas=[]
for tag in ('a4','b4'):
    rows=read(c/'decel'/f'window-{tag}.json')['rows']
    assert len(rows)==len({r['id'] for r in rows})==52
    deltas.extend(r['candidate']['peak_mm']-r['previous']['peak_mm'] for r in rows)
assert min(deltas)>0
desk=read(c/'desk.json')
assert desk['sim_only'] and desk['selected_after_probe'] and desk['study']=='v1.2.33-c'
assert desk['normal']['case']['name']==selected[13] and desk['baseline_prefix']['frames']==190
scores={r['arm']:r['score'] for r in desk['rows']}
assert scores['g7f']['reason']=='drive_wheels' and scores['g7f']['wheel_loss_ms']==3
assert scores['window']['success'] and scores['limit']['termination']=='load_check_interrupted'
out=dict(desk={arm:s['reason'] for arm,s in scores.items()},asOf=staged['utc'],eligible=eligible,face=len(selected),paired=evidence,normal=len(selected),
         longer=len(deltas),medianMm=round(median(deltas),2))
(data/'progress1233.json').write_text(json.dumps(out,indent=2)+'\n')
