"""Publish the whole-move records of study1230 for the main move screen.

    cd <research repository>
    ./study1230_estates/py <website>/src/app/modular-robot/_scripts/export_move1230.py study1230_estates/runs/whole [more batches] [--partial]

Every run of the frozen protocol is listed, delivered or not. A run is exported only when its files still
have the recorded checksums. The study is the folder of run.py above the first batch. A run between two modelled
estates carries the building numbers (place); the others keep the representative ground floor.
With --partial, directions without a finished run stay untested on the page, and
of several runs of one direction and load only the one of the first batch is shown. Nothing is interpolated or joined: one file is one continuous MuJoCo run.
"""
import argparse,json,sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
HERE=Path(__file__).resolve();SITE=HERE.parents[4]
OUT=SITE/'public/modular-robot/journey/v1230';INDEX=HERE.parents[1]/'_data/move1230.json'
STUDY=next((q for a in sys.argv[1:] for q in Path(a).resolve().parents if (q/'run.py').is_file()),Path.cwd()/'study1230')
ESTATES=(STUDY/'inputs/estates.json').is_file()
sys.path[:0]=[str(STUDY),str(STUDY/'nav'),str(STUDY/'report')]
EN={'34':'Kimchi fridge','42':'Washer-dryer tower','38':'Front-load washer','57':'Three-door wardrobe','63':'Six-drawer dresser','89':'Bookcase',
    '47':'65-inch TV','50':'43-inch TV','76':'Desk','10':'Mattress','3':'Bed set','BOX_M':'Medium boxes · 6','BOX_L':'Large boxes · 2'}
KO={'34':'김치냉장고','42':'워시타워','38':'드럼 세탁기','57':'3도어 옷장','63':'6칸 서랍장','89':'책장','47':'65형 TV','50':'43형 TV','76':'책상',
    '10':'매트리스','3':'침대 세트','BOX_M':'중형 상자 6개','BOX_L':'대형 상자 2개'}
ORDER=['BOX_M','BOX_L','38','42','34','57','63','89','76','47','50','10','3']
KEEP=('bad_contacts','wheel_loss_ms','slip_mm','tilt_relative_deg','drive_peak_nm','lift_margins_mm','placement_mm','placement_deg','actor_gap_mm','replans')
def place(src,dst):
    if not ESTATES:return {}
    from world.estate import BOOK,REAL
    if src not in REAL or dst not in REAL:return {}
    return dict(place=[BOOK[src]['building'],BOOK[dst]['building']])
def one(job):
    folder,known,case,source=job
    import run,web
    score=run.integrity(folder,case,source,False) if case else run.read(folder/'score.json')
    try:note=web.export(folder,OUT)
    except AssertionError as e:
        if case:raise
        print('skipped',folder.name,e);return None
    g=score.get('gate') or {}
    return dict(src=score['src'],dst=score['dst'],load=str(score['kit']),
                record=note['file'][:-4],digest=note['sha256'],bytes=note['bytes'],seconds=round(score['time_s'],1),verdict=run.verdict(case,score) if case else 'delivered' if score['termination']=='finish_signal' else 'stopped',
                reason=score['reason'],stage=score['stage'],**place(score['src'],score['dst']),**{k:score.get(k) for k in KEEP},gate=g,holds={k:v[0] for k,v in (score.get('holds') or {}).items()})
def main():
    a=argparse.ArgumentParser();a.add_argument('batch',nargs='+');a.add_argument('--partial',action='store_true');a.add_argument('--jobs',type=int,default=6);a.add_argument('--loose',action='store_true',help='trial folders without a protocol, for a local check of the page');a=a.parse_args()
    import run
    from verify.fit import refusals
    from world.model import SITES,DATA
    from world.kit import tray
    roots=[Path(b) for b in a.batch];root=roots[0]
    if a.loose:jobs=[(p,None,None,None) for p in sorted(root.iterdir()) if (p/'score.json').exists()];spec={}
    else:
        spec=run.load(root,False);jobs=[];lost=[];held=set()
        for b in roots:
            q=run.load(b,False)
            for c in q['cases']:
                p=b/'trials'/c['name'];key=(c['src'],c['dst'],str(c['kit']))
                if not p.exists():lost.append(c['name'])
                elif key in held and a.partial:print('second run of the same direction and load, not shown:',c['name'])
                else:held.add(key);jobs.append((p,None,c,q['source_sha256']))
        if lost and not a.partial:raise SystemExit(f'{len(lost)} runs missing, first {lost[0]}')
    OUT.mkdir(exist_ok=True,parents=True)
    with ProcessPoolExecutor(a.jobs) as pool:rows=[r for r in pool.map(one,jobs) if r]
    if len({(r['src'],r['dst'],r['load']) for r in rows})!=len(rows):raise SystemExit('two runs of one route and load')
    named={r['record']+'.bin' for r in rows}
    for f in OUT.glob('*.bin'):
        if f.name not in named:f.unlink()
    loads=[]
    for k in ORDER:
        t=tray(int(k) if k.isdigit() else k);L=t['load']
        loads.append(dict(id=k,ko=KO[k],en=EN[k],kg=round(L['kg'],1),total=round(L['kg']+62.04,1),assumed=not k.isdigit(),
                          size=[round(1000*v) for v in L['size']],frame=[round(1000*t[v]) for v in ('l','w','h')],
                          refused={s:r for s in SITES if (r:=refusals(int(k) if k.isdigit() else k,s))}))
    def lift(s):
        if ESTATES:
            from world.estate import BOOK,REAL
            from world.model import registered
            if s in REAL:return dict(registered(s,BOOK[s]['lift']),registered=True)
        return DATA['sites'][s]['lift']
    lifts={s:dict(door=round(1000*q['door']),head=round(1000*q['head']),depth=round(1000*(q['back']-q['front'])),width=round(2000*q['half']),registered=bool(q.get('registered'))) for s in SITES for q in [lift(s)]}
    tally={}
    for r in rows:tally[r['verdict']]=tally.get(r['verdict'],0)+1
    index=dict(version='1.2.30',engine='MuJoCo',complete=not a.loose and not a.partial and len(rows)==len(spec['cases']),source=spec.get('source_sha256'),protocol=run.sumfile(root/'protocol.json') if spec else None,
               planned=len(SITES)*(len(SITES)-1),tally=tally,loads=loads,lifts=lifts,runs=sorted(rows,key=lambda r:(r['src'],r['dst'],r['load'])))
    if ESTATES:
        from world.estate import BOOK
        index.update(estates={k:{q:v.get(q) for q in ('building','open','stepped','detail','detail_en','classes','notes')} for k,v in BOOK.items()})
    INDEX.write_text(json.dumps(index,ensure_ascii=False,separators=(',',':'),default=lambda x:x.item())+'\n')
    print(tally,sum(r['bytes'] for r in rows),INDEX.stat().st_size)
if __name__=='__main__':main()
