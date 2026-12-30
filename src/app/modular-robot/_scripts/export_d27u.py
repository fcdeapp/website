"""Export the D27U review from electronics/v1.2.32-d, never substituting A poses for D."""
import csv, hashlib, json, sys
from pathlib import Path

root = Path(sys.argv[1])
def load(path):
    return json.loads((root/path).read_bytes())

ledger = load('evidence/review/ledger.json')
screen = list(csv.DictReader((root/'evidence/cases.csv').open(encoding='utf-8-sig')))
selected = {int(row['index']): row['trace'] for row in screen if row['D_candidate']=='1'}
assert len(screen)==72 and len(selected)==9 and not ledger['field_authorized']

def result(row):
    assert row['target']=='d27u' and row['strict_replay'] and row['conforms']
    receipt = (root/row['receipt']).read_bytes()
    assert hashlib.sha256(receipt).hexdigest()==row['hash']
    end = json.loads(receipt)['outcome']
    assert end == row['outcome']
    comparison = load(row['policy']['path'])
    assert comparison['identical'] and comparison['identical_frame_pairs']==row['frames']
    power = load(row['power']['path'])
    assert power['energy']==row['power']['energy'] and power['case']==row['case']
    fresh = row.get('fresh')
    if fresh:
        repeat = load(fresh)
        assert (repeat['case']==row['case'] and repeat['series']=='d27u' and repeat['mode']=='fresh'
                and repeat['match'] and repeat['conforms'] and len(repeat['raw_matches'])==6)
    return dict(case=row['case'],origin=row['origin'].upper(),fresh=bool(fresh),reason=end['reason'],
                seconds=end['time_s'],wh=power['energy']['source_Wh'])

routes=[]
for r in ledger['roads']:
    q=r['coupled']
    outcome=q['outcome']
    assert selected[r['id']]==outcome['name']==r['trace'] and q['delivered'] and outcome['success']
    assert q['geometry']['complete'] and q['geometry']['violations']==0
    routes.append(dict(**result(q),id=r['id'],src=r['src'],dst=r['dst'],load=r['kit'],
        metres=outcome['robot_path_m'],truck=outcome['truck_path_m'],error=outcome['placement_mm'],
        terminal=q['power']['energy']['terminal_Wh'],hub=q['power']['hub'],
        offShunt=q['power']['energy']['off_shunt_Ah'],lost=q['power']['lost']))
faults=[dict(**result(x),excursion=(x['fault'] or {}).get('excursion_mm')) for x in ledger['suites']['coupled']]
changes=[result(x) for x in ledger['suites']['powered']]
for group,n,m in [(routes,9,9),(faults,41,1),(changes,12,2)]:
    assert len(set(v['case'] for v in group))==n and sum(r['fresh'] for r in group)==m
sensor=load('evidence/review/steer.json')
assert not sensor['physical'] and not sensor['field_authorized']
sample=[{k:r[k] for k in ['mode','blank','eligible','final','contact']} for r in sensor['summary'] if r['test']=='read']
assert len(sample)==6
signal,=[r for r in sensor['summary'] if r['test']=='upstream']
output=dict(routes=routes,faults=faults,changes=changes,sensor=sample,signal=[signal['source'],signal['final'],signal['eligible']],
    hashes={f:hashlib.sha256((root/f).read_bytes()).hexdigest() for f in ('evidence/cases.csv','evidence/review/ledger.json','evidence/review/steer.json')})
(Path(__file__).resolve().parents[1]/'_data/d27u.json').write_text(json.dumps(output,ensure_ascii=False,indent=2)+'\n')
