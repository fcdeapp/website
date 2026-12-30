"""Build a public receipt for the paired-order campaigns and per-site display assets.

No access to any private scene, seed list, trajectory archive or raw solver file.
The deployment checker only GETs files named in the locally computed receipt.
"""
import argparse,csv,io,json,hashlib,itertools,math
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor

APP=Path(__file__).resolve().parents[1]
ROOT=APP.parents[2]/'public/modular-robot'
PUB=ROOT/'journey/v1225'
DATA=APP/'_data'
URL='https://website.fcde.app/modular-robot/'
NOTE='This is simulation evidence. Two orders share each initial condition. The six TV batches are separate controller and layout comparisons. The last three are the guarded TV campaign. The gateleg table and dishwasher use the floor-observation policy. The desk is a separate exploratory study. No additional trip is counted for a playback, sensor audit, alternative solver, or the first 18 desk rows.'
MARKS=('autonomous','survey_repeat','survey_unseen','contour_preserve','contour_recheck','contour_fresh')
FIELDS=('item','batch','subset','source','destination','paired_destination','accepted','reached_release','joint_camera_pair_passed',
        'outcome','frames','simulation_s','forbidden_contacts','nearest_actor_mm_capped_at_650','placement_mm_if_accepted')


def sha(b):return hashlib.sha256(b).hexdigest()
def read(p):return json.loads(p.read_bytes())


def rows(tv,desk,others):
    valid=set(itertools.permutations(tv['sites'],2))
    assert len(valid)==72
    data=[]
    def add(row):
        item,group,subset,a,b,c,complete,reached,both,reason,ticks,seconds,contacts,dist,err=row
        assert (a,b) in valid and (a,c) in valid and b!=c and (not both or complete)
        assert all(not str(v).lstrip().startswith(('=','+','-','@')) for v in (item,group,subset,a,b,c,reason))
        assert ticks>0 and abs(ticks/10-seconds)<.001 and contacts>=0
        assert dist is None or (math.isfinite(dist) and dist<=650.00001)
        if complete:assert reached and contacts==0 and reason=='pass' and err is not None and math.isfinite(err)
        data.append(dict(zip(FIELDS,row,strict=True)))
    assert tuple(g['id'] for g in tv['batches'])==MARKS
    for j,g in enumerate(tv['batches']):
        for route in tv['routes']:
            x=route['results'][j]
            add(('F050',g['id'],'guarded' if j>=3 else 'prior',
                 route['origin'],route['destination'],x['other'],int(x['completed']),int(x['finished']),int(x['proof']),
                 x['cause'],x['frames'],x['seconds'],x['contacts'],x['gap'],x['mm']))
        assert g['passed']==sum(v['accepted'] for v in data[-72:])
        assert 2*g['proved']==sum(v['joint_camera_pair_passed'] for v in data[-72:])
    assert [u['code'] for u in others]==['F072','F097']
    for payload in others:
        for x in payload['rows']:
            add((payload['code'],payload['batch'],'floor_confirmation',x['src'],x['dst'],x['other'],int(x['ok']),int(x['finished']),int(x['proof']),
                 x['result'],x['frames'],x['time'],x['contacts'],x['gap'],x['error'] if x['ok'] else None))
        assert payload['passed']==sum(v['accepted'] for v in data[-72:])
        assert 2*payload['pairs']==sum(v['joint_camera_pair_passed'] for v in data[-72:])
    for i,x in enumerate(desk['rows']):
        add(('F076','desk_72','pilot' if i<18 else 'extension',x['src'],x['dst'],x['other'],int(x['ok']),int(x['finished']),int(x['proof']),
             x['result'],x['frames'],x['time'],x['contacts'],x['gap'],x['error'] if x['ok'] else None))
    assert len(data)==648 and sum(x['accepted'] for x in data[-72:])==desk['passed']
    for start in range(0,len(data),72):
        group=data[start:start+72]
        assert {(q['source'],q['destination']) for q in group}==valid
        for q in group:
            sibling,=[r for r in group if r['source']==q['source'] and r['destination']==q['paired_destination']]
            assert q['destination']==sibling['paired_destination'] and q['joint_camera_pair_passed']==sibling['joint_camera_pair_passed']
    out=io.StringIO(newline='')
    writer=csv.DictWriter(out,FIELDS,lineterminator='\n')
    writer.writeheader()
    writer.writerows(data)
    return out.getvalue().encode('utf-8-sig')


def coverage(diag):
    """One row per directed pair and product in the standard, single-bay experiment."""
    spec=diag['coverage']
    goods={v['id']:v for v in spec['products']}
    without=set(spec['missingIds'])
    assert len(goods)==spec['qualifying'] and len(without)==spec['withoutMass']
    assert not without.intersection(goods) and spec['count']==100
    ids=[f'F{j:03}' for j in range(1,101)]
    assert set(goods).union(without)<=set(ids)
    out=io.StringIO(newline='')
    writer=csv.writer(out,lineterminator='\n')
    writer.writerow(['item','source','destination','fixture_group','status','executions','passed','failed','outcomes','registered_street','field_test'])
    n=m=executed=passed=clean=0
    for item in ids:
        for src,dst in itertools.permutations(diag['sites'],2):
            assert src!=dst and src.replace('_','').isalpha() and dst.replace('_','').isalpha()
            q=goods.get(item,{}).get('routes',{}).get(src+'-'+dst,[])
            results=[t['reason'] for t in q]
            assert all(a and a[0].isalpha() and a.replace('_','').replace('+','').isalnum() for a in results)
            ok=sum(v=='pass' for v in results)
            code=('ALL_OBSERVED_PASS' if ok==len(q) else 'MIXED' if ok else 'FAILED') if q else (
                  'NO_VALID_NET_MASS' if item in without else 'NOT_RUN' if item in goods else 'OUTSIDE_PACKAGING_ENVELOPE')
            writer.writerow([item,src,dst,'U0_U1',code,len(q),ok,len(q)-ok,'|'.join(results),'UNVERIFIED','NOT_RUN'])
            n+=1
            m+=bool(q)
            executed+=len(q)
            passed+=ok
            clean+=code=='ALL_OBSERVED_PASS'
    assert (n,m,executed,passed,clean)==tuple(spec[k] for k in ('grid','measured','trials','passed','always'))
    return out.getvalue().encode('utf-8-sig')


def cross_check(ledger,public):
    with ledger.open(encoding='utf-8-sig',newline='') as f:
        entries=list(csv.DictReader(f))
    local={(x['item'],x['origin'],x['destination']):x for x in entries}
    assert len(local)==len(entries)==7200
    for q in csv.DictReader(io.StringIO(public.decode('utf-8-sig'))):
        r=local.pop((q['item'],q['source'],q['destination']))
        for x,y in [('status','simulated_outcome'),('executions','declared_trials'),('passed','accepted'),
                    ('failed','rejected'),('outcomes','outcomes'),('registered_street','registered_street'),('field_test','field_test')]:
            assert r[y]==q[x],(q['item'],q['source'],q['destination'],x)
    assert not local
    print('matched single-bay ledger',len(entries))


def verify_orders(root,public):
    """Read the trial ledgers directly, independently of the UI summaries."""
    def index(path):
        with path.open(encoding='utf-8-sig',newline='') as f:
            entries=list(csv.DictReader(f))
        keyed={r['name']:r for r in entries}
        assert len(keyed)==len(entries)==72
        return keyed
    lines=list(csv.DictReader(io.StringIO(public.decode('utf-8-sig'))))
    output={(r['batch'],r['source'],r['destination']):r for r in lines}
    assert len(output)==len(lines)==648
    for batch in (*MARKS,'survey_table','survey_dish','desk_72'):
        source=root/batch
        required=read(source/'protocol.json')['required']
        assert len(required)==13
        route=index(source/'directions.csv')
        judgement=index(source/'joint/jobs.csv')
        optical=index(source/'paircheck/evidence.csv')
        assert route.keys()==judgement.keys()==optical.keys()
        for uid,r in route.items():
            j=judgement[uid]
            e=optical[uid]
            stamp=(batch,r['src'],r['dst'])
            v=output.pop(stamp)
            reached=json.loads(r['sequence'])==required and r['termination']=='finish_signal' and r['stage']=='release/released'
            assert int(v['reached_release'])==reached,stamp
            assert int(v['accepted'])==(j['accepted']=='True')==(e['trip_accepted']=='True'),stamp
            assert int(v['joint_camera_pair_passed'])==(e['pair_confirmed']=='True'),stamp
            assert v['paired_destination']==e['alternative'] and v['outcome']==j['primary'],stamp
            assert v['frames']==j['observations']==r['frames'] and abs(float(v['simulation_s'])-float(j['duration_s']))<.0001
            assert v['forbidden_contacts']==j['banned_contacts']
            for web,key in [('nearest_actor_mm_capped_at_650','actor_min_mm'),('placement_mm_if_accepted','load_mm')]:
                value=v[web]
                if web=='placement_mm_if_accepted' and not int(v['accepted']):
                    assert not value
                elif not j[key]:assert not value
                else:assert abs(float(value)-float(j[key]))<=.000500001,(stamp,key)
    assert not output
    print('matched orders, release states and sensor pair checks',len(lines))


def assemble():
    evidence=[read(DATA/(n+'1225.json')) for n in ('v','diagnostics','controls','desk')]
    tv,diag,control,desk=evidence
    assert all(x['preview'] is False for x in evidence)
    assert tv['version']==diag['version']==control['version']=='1.2.25'
    assert tv['registered']==0 and len(tv['solvers'])==5 and len(control['panels'])==16
    assert len(tv['routes'])==72 and desk['total']==72 and desk['code']=='F076'
    assert len(read(PUB/'items.json')['products'])==10
    estates=read(DATA/'sites060.json')
    display=read(DATA/'sites-display.json')['sites']
    current=read(Path(__file__).with_name('sources_sites1230.json'))
    assert estates['version']=='0.6.0' and set(estates['sites'])==set(tv['sites'])
    assert [read(p/'rig.json')['set'] for p in (PUB,PUB/'desk')]==['contour_recheck','joint_desk']
    for p in (PUB,PUB/'desk'):
        assert {q.name for q in p.iterdir() if q.suffix=='.bin'}=={'observations.bin','motion.bin','atlas.bin'}
    path=PUB/'orders.csv'
    grid=PUB/'coverage.csv'
    overview=coverage(diag)
    receipt=PUB/'release.json'
    others=read(DATA/"otherOrders1225.json")
    raw=rows(tv,desk,others)
    assets={}
    for sub in (PUB,ROOT/'journey/sites060',ROOT/'journey/sites070',ROOT/'journey/sites071',ROOT/'journey/sites0711',ROOT/'journey/sites0714',ROOT/'journey/furniture020',ROOT/'journey/hardware1226',ROOT/'journey/handling-r2',ROOT/'journey/assembly-r2'):
        for p in sorted(sub.rglob('*')):
            if p.is_file() and p not in (path,receipt,grid) and not p.name.startswith('.'):
                assert p.suffix in ('.webp','.json','.bin','.txt')
                assets[str(p.relative_to(ROOT))]=p.read_bytes()
    assert sum(k.startswith('journey/sites060/') and k.endswith('.bin') for k in assets)==18
    for key,row in estates['sites'].items():
        for entry,post in ((row,''),(row['street'],'_street')):
            value=assets['journey/sites060/site-v060-'+key+post+'.bin']
            assert len(value)==entry['bytes'] and sha(value)==entry['assetSha256']
    assert set(display)==set(estates['sites']) and len(current)==9
    for key,row in display.items():
        ver=current[key]['version'] if key in current else '0.6.0'
        assert row['version']==ver
        original=current[key]['modelSHA256'] if key in current else estates['sites'][key]['sourceSha256']
        assert original==row['sourceSha256']
        for entry in (row,row['street'],read(DATA/'worksites.json')[key]):
            file='journey/sites'+ver.replace('.','')+'/'+entry['asset']+'.bin'
            assert len(assets[file])==entry['bytes'] and sha(assets[file])==entry['assetSha256']
    assert read(DATA/'hardware-r1.json')==read(ROOT/'journey/hardware1226/review.json')
    for n in ('assembly-viewer','exteriors-1226','exteriors-1230','catalog-finish','catalog-v123','furniture-020','journey-viewer','site-v060','site-cameras-v060','move-v123','study-v126','district-v125',
              'manual-profiles','fit-r2','records-r2','key-r2','mechanism-r2','handling-r2','transfer-v1225','cargo-v1225','rig-v1225','trial-v1225','scene-input-v1225','surfaces'):
        assets[n+'.js']=(ROOT/(n+'.js')).read_bytes()
    handling=read(ROOT/'journey/handling-r2/review.json')
    assert sha(assets['records-r2.js'])==handling['recordSHA256']
    assert sha(assets['key-r2.js'])==handling['keysSHA256']
    assert all(len(a['downEvery5ms'])==51 for a in handling['gravity'])
    assert handling['seats']['allLoaded']==46 and handling['seats']['minimumN']>0
    assert len(handling['axis']['comparisons'])==8 and handling['axis']['local2ms']==11
    assert handling['freeSpan']['trials']==15
    assert not handling['autonomousJourney'] and not handling['hardwareTest']
    for svg in ('v123/seoul.svg','v124/seoul-north.svg','v124/seoul-south.svg'):
        assets['journey/'+svg]=(ROOT/'journey'/svg).read_bytes()
    assets[str(path.relative_to(ROOT))]=raw
    assets[str(grid.relative_to(ROOT))]=overview
    note=dict(version=tv['version'],handlingReview=dict(revision=handling['revision'],coverage=handling['matrix'],
                  file='journey/handling-r2/review.json',record='records-r2.js',
                  scope='Separate simulation of guided fastening and loader transfer at an open stationary truck. Never pool with autonomous journey results.'),hardwareReview=read(DATA/'hardware-r1.json')['revision'],exteriors=estates['version'],displayExteriors={k:v['version']for k,v in display.items()},furnitureFinish='F042 W17KTA 0.20.0',sites=tv['sites'],registeredRoads=tv['registered'],
              coverage=dict(file='coverage.csv',fixture='U0/U1',screened=diag['coverage']['grid'],observed=diag['coverage']['measured'],
                            trials=diag['coverage']['trials'],passed=diag['coverage']['passed'],
                            note='Single receiving bay. Untested and out-of-envelope slots are not failed moves. F076 uses a different fixture in orders.csv. Do not pool the two files.'),
              interpretation=NOTE,orders='orders.csv',clock='10 Hz decisions, 1 ms MuJoCo simulation step',
              events='Distance is clipped at 650 mm. An empty field has no measurement. reached_release requires all 13 stages and the release signal. accepted also requires the mechanical, sensing and order checks. Placement error is shown only for accepted trips.',
              products='10 items plus bed. All are secured by crew before motion and returned strapped. R2 truck traces used preloaded proxies. No manual restraint validation or extra autonomous journeys.',
              pairedTV=[{k:b[k] for k in ('id','count','passed','pairs','proved','frames','contacts','protocol','controller')} for b in tv['batches']],
              additional=[{k:g[k] for k in ('batch','code','net','passed','pairs','frames','protocol','controller')} for g in others],
              pairedDesk={k:desk[k] for k in ('code','fixture','total','passed','pairs','sets','contacts','pilot','extended','solver')},
              files={k:dict(sha256=sha(v),bytes=len(v)) for k,v in sorted(assets.items())})
    return {path:raw,grid:overview,receipt:(json.dumps(note,indent=2,allow_nan=False)+'\n').encode()}


def remote(assets,rev):
    from urllib.request import Request,urlopen
    def fetch(item):
        key,expected=item
        assert '..' not in key and not key.startswith('/') and all(c.isalnum() or c in '._/-' for c in key)
        req=Request(URL+key+'?revision='+rev,headers={'Accept-Encoding':'identity','User-Agent':'Deulso-release-check/1.2.25'})
        with urlopen(req,timeout=60) as r:
            assert r.status==200 and r.url.startswith(URL)
            payload=r.read(expected['bytes']+1)
            assert len(payload)==expected['bytes'] and sha(payload)==expected['sha256'],key
        return len(payload)
    with ThreadPoolExecutor(max_workers=3) as pool:
        sizes=list(pool.map(fetch,assets.items()))
    print('verified public resources',len(sizes),sum(sizes))


if __name__=='__main__':
    if not __debug__:raise RuntimeError('enable assertions')
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--check',action='store_true')
    ap.add_argument('--ledger',type=Path)
    ap.add_argument('--pages',type=Path)
    ap.add_argument('--live',action='store_true')
    cli=ap.parse_args()
    public=assemble()
    if cli.ledger:
        cross_check(cli.ledger,public[PUB/'coverage.csv'])
        verify_orders(cli.ledger.resolve().parents[1],public[PUB/'orders.csv'])
    for path,body in public.items():
        if cli.check or cli.pages or cli.live:assert path.read_bytes()==body,path.name
        else:path.write_bytes(body)
    proof=public[PUB/'release.json']
    files=json.loads(proof)['files']
    files['journey/v1225/release.json']=dict(sha256=sha(proof),bytes=len(proof))
    print('1.2.25',len(files),sha(proof))
    if cli.pages:
        for key,row in files.items():
            assert sha((cli.pages/'modular-robot'/key).read_bytes())==row['sha256'],key
    if cli.live:remote(files,sha(proof)[:16])
