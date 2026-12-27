"""Read only the scalar checks, costs and envelope used by the public detail page.
Run with python3 <website>/src/app/modular-robot/_scripts/export_hardware1231.py
from the research root. All CAD, netlists and per-test logs stay in the checkout.
"""
import ast
import json
import re
from pathlib import Path

root = Path('electronics/v1.2.31')
output = Path(__file__).resolve().parents[1]/'_data/hardware1231.json'


def read(name):
    return json.loads((root/(name+'.json')).read_text())


def tests(name):
    rows = read(name)
    if not all(type(r['pass']) is bool for r in rows):
        raise ValueError('Unknown test format')
    return [sum(r['pass'] for r in rows), len(rows)]


def board(name):
    erc = read(name+'/checks/erc')
    drc = read(name+'/checks/drc')
    return dict(erc=sum(len(s['violations']) for s in erc['sheets']),
                drc=len(drc['violations']), open=len(drc['unconnected_items']),
                mismatch=len(drc['schematic_parity']))


def cost():
    doc = (root/'COST_KO.md').read_text()
    if '2026-12-27' not in doc or 'Blickle GTHN 100/20H7' not in doc:
        raise ValueError('Review changed cost assumptions')
    def amount(pattern):
        return int(re.search(pattern,doc).group(1).replace(',',''))
    removed, added, laser = [int(v.replace(',','')) for v in re.findall(
        r'\|\s*\*\*합계\*\*\s*\|[ |]*\*\*([0-9,]+)\*\*',doc)]
    return dict(base=amount(r'본체 세트 ([0-9,]+)원'), removed=removed, added=added,
                laser=laser, assumptions=amount(r'가정값은 ([0-9,]+)원'),
                boards=amount(r'모듈 보드 4장.*?\| 5 \| [0-9,]+ \| ([0-9,]+) \|'),
                wheels=amount(r'구동 바퀴 8개[^\n]*\| [0-9,]+ \| ([0-9,]+) \|'),
                withHelperApprox=amount(r'약 ([0-9,]+)만 원 \(H1 포함\)')*10000,
                withoutHelperApprox=amount(r'H1을 빼면 약 ([0-9,]+)만 원')*10000)


def poses():
    # Read constant keyframes without executing the Blender build.
    source=(root/'enclosure/blender_build.py').read_text()
    seq=ast.literal_eval(re.search(r'^steps = (.+)$',source,re.M).group(1))
    if "k.interpolation = 'LINEAR'" not in source or seq[:4]!=[
            (1,0,0,0),(160,0,19.5,0),(210,45,19.5,0),(285,45,19.5,.7)]:
        raise ValueError('Regenerate and verify motion frames')
    table=[]
    for i in range(37):
        frame=round(1+i*159/12 if i<=12 else 160+(i-12)*50/12 if i<=24 else 210+(i-24)*40/12)
        a,b=next((a,b) for a,b in zip(seq,seq[1:]) if a[0]<=frame<=b[0])
        u=(frame-a[0])/(b[0]-a[0])
        def value(j,factor=1):
            return round((a[j]+u*(b[j]-a[j]))*factor,1)
        table.append(dict(frame=frame,lift=value(2),angle=value(1),distance=value(3,1000)))
    return table


report = dict(version='1.2.31', date='2026-12-27', cost=cost(), poses=poses(),
              envelope=read('enclosure/checks/blender')['size_mm'],
              boards={k:board(k) for k in ('pod_drive','carrier_hub')},
              checks=dict(faults=tests('firmware/host/fault_tests'), bench=tests('robot/test_bench'),
                          control=tests('robot/test_robot'), route=tests('robot/test_route')))
c = report['cost']
if round((c['base']-c['removed']+c['added'])/10000)*10000 != c['withHelperApprox']:
    raise ValueError('Cost totals disagree')
output.write_text(json.dumps(report, indent=2)+'\n')
print(report)
