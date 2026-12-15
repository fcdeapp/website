"""Refresh parts from the 2026-12-15 price sheet and 1.2.8 electronics."""
import csv, hashlib, io, json, sys
from collections import Counter
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path

root=Path(sys.argv[1])
cost=root/'engineering/v1.2.6'
pcb=root/'electronics/v1.2.8'
source=Path(__file__).resolve().parents[1]/'_data'
digests={'cost_bom.csv':'52178a60193e79753fe9418d89319eab5f4818bd9a46fb71f5e2c63a72a9ecea',
         'cost_scenarios.csv':'a6f20a184aa8ca834fe1c184ec3d1acbc0d209b462e1120a9c1481ca61ea0d20'}
checks={p:s for s,p in (x.split('  ',1) for x in (pcb/'SHA256SUMS.txt').read_text().splitlines() if x)}

def rows(key):
    data=((cost if key in digests else pcb)/key).read_bytes()
    assert hashlib.sha256(data).hexdigest()==(digests.get(key) or checks[key])
    return list(csv.DictReader(io.StringIO(data.decode('utf-8-sig'))))

items=[]
for r in rows('cost_bom.csv'):
    qty=int(r['수량'])
    unit=Decimal(r['단가'])
    rate=int(r['기준환율'])
    base=int((unit*qty*rate).quantize(Decimal(1),rounding=ROUND_HALF_UP))
    assert base==int(r['소계_원_부가세전'])
    items.append(dict(id=r['ID'],name=r['품명'],qty=qty,unit=float(unit),rate=rate,base=base,currency=r['통화'],
        listed=r['단가유형']=='판매처 표시',link=r['참고URL'],plans=r['적용안'],note=r['유의점']))
plans=[]
for r in rows('cost_scenarios.csv'):
    totals=[int(r[k]) for k in ['포드','프레임','H1','배송통관']]
    assert totals==[sum(i['base'] for i in items if i['id'][0]==group and r['안'] in i['plans']) for group in 'PFHS']
    plans.append(dict(id=r['안'],name=r['범위'],groups=totals,subtotal=int(r['공급가등']),tax=int(r['부가세예비비']),
        total=int(r['합계']),stress=int(r['외화단가10%상승시'])))
boards={}
for r in rows('bom.csv'):
    b=boards.setdefault(r['board'],dict(copies=int(r['copies']),lines=[]))
    assert b['copies']*int(r['qty_per_board'])==int(r['total'])
    b['lines'].append(dict(value=r['value'],spec=r['provisional_spec'],footprint=r['footprint'],qty=int(r['qty_per_board'])))
shells=rows('housings.csv')
assert sum(b['copies'] for b in boards.values())==21
assert sum(int(r['pins']) for r in shells)==848
details=dict(date="2026-12-15",items=items,plans=plans,boards=boards,
             connectors=Counter(r['housing'] for r in shells),extra=rows('voice/amp_tail.csv')[0]['ref'])
(source/'detail.json').write_text(json.dumps(details,ensure_ascii=False,indent=2)+'\n')
