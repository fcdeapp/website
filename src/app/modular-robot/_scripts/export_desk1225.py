"""Publish only the completed, consented, separate desk pilot, with its failed attempts."""
from pathlib import Path
import argparse, json, csv, hashlib, math

HERE=Path(__file__).resolve().parents[1]
DEST=HERE/'_data/desk1225.json'


def read(p):
    return json.loads(p.read_bytes())


def table(p):
    with p.open(encoding='utf-8-sig',newline='') as f:return list(csv.DictReader(f))


def sha(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()


def number(x):
    if x is not None:assert math.isfinite(x) and x>=0
    return None if x is None else round(x,3)


def projection(base,preview):
    dossier=base/'validation/desk'
    tested=base/('joint_desk' if preview else 'desk_72')
    path=dossier if preview else dossier/'matrix'
    data=read(path/'summary.json')
    total=18 if preview else 72
    origins=read(path/'starts.json')
    levels={r['name']:r for r in table(tested/'layers/separation.csv')}
    assert len(levels)==total
    hashes=read(tested/'hashes.json')
    assert origins['trials']==len(origins['records'])==total and origins['credit']==0
    assert origins['protocol']==data['protocol'] and origins['source']==data['source']
    plan=read(dossier/'plan2.json' if preview else path/'protocol.json')
    if not preview:
        registration=read(path/'registration.json')
        plan.update(source=registration['source'],protocol=registration['protocol'])
        assert sha(path/'protocol.json')==plan['protocol']
        assert len(registration['new_seeds'])==27 and not registration['overlap']
        prior=read(dossier/'summary.json')
        assert prior['rows']==data['rows'][:18] and prior['passed']==data['pilot']['passed']
        assert data['pilot']['cases']==18 and data['extension']['cases']==54
        assert data['pilot']['passed']+data['extension']['passed']==data['passed']
    assert data['protocol']==plan['protocol']==sha(tested/'protocol.json')
    proof=read(tested/'paircheck/summary.json')
    assert proof['protocol']==plan['protocol'] and proof['source']==data['source']==plan['source']
    assert proof['new_missions']==0 and proof['cases']==total and 2*proof['pairs']==total
    assert data['version']=='1.2.25' and data['fixture']=='U2' and data['item']=='F076'
    assert data['total']==len(data['rows'])==total and data['failed_smoke']==2
    items=read(HERE.parents[2]/'public/modular-robot/journey/v1225/items.json')
    sku,=[s for s in items['products'] if s['code']=='F076']
    assert sku['sku']==data['sku'] and sku['mm']==data['size_mm']
    assert abs(sku['kg']-data['net_kg'])<.001
    sources=read(tested/'protocol.json')['cases']
    controls=read(dossier/'guards.json')
    before={r['name'] for r in controls['cases']}
    assert controls['source']==plan['source'] and controls['credited']==0
    assert controls['probes']==data['probes']==28
    corner=read(dossier/'departure.json')
    trace=read(path/'modes.json')
    assert corner['credited']==trace['credited']==0 and corner['source']==plan['source']==trace['source']
    assert trace['protocol']==plan['protocol'] and trace['orders']==total and trace['frames']==data['commands']
    assert [s['full'] for s in corner['projections']]==[7,0,0] and corner['margin_mm']==17
    assert all(r['same_sensor_ticks']==r['same_state_ticks']==12 and r['same_decisions']==11 for r in corner['orders'])
    assert [r['name'] for r in corner['orders']]==[r['name'] for r in sources[:2]]
    for q in corner['projections']:
        assert q['base']==q['core']==0 and sum(c[-1] for c in q['corner'])==q['full']
        for x,y,inside in q['corner']:
            assert -575<=x<=-495 and -310<=y<=-230
            assert (abs(x)<537 and abs(y)<277)==bool(inside)
    for a,b in zip(trace['trials'],sources,strict=True):
        assert a['name']==b['name']
        assert not any(counts.get('empty') for phase,counts in a['per_stage'].items()
                       if phase not in ('depart','approach','empty_ascent','search'))
    assert sources==plan['cases'] and before=={a['name'] for a in sources[:2]}
    for c in controls['cases']:
        assert all(c['abnormal'].values()) and len(c['abnormal'])==14
        a=c['predicted'][0]
        assert a=={'seconds':.15,'extended':7,'core':0,'base':0}
        old=read(dossier/'first'/(c['name']+'.json'))
        assert old['reason']=='portal_blocked' and old['stage']=='depart/dispatch' and not old['success']
    jobs={r['name']:r for r in table(tested/'joint/jobs.csv')}
    logged={r['name']:r for r in table(tested/'paircheck/evidence.csv')}
    raw={r['name']:r for r in table(tested/'directions.csv')}
    assert len(logged)==len(jobs)==len(raw)==total
    rows=[]
    for info,x in zip(sources,data['rows'],strict=True):
        n=info['name']
        a,b,d=jobs[n],logged[n],raw[n]
        origin=origins['records'][len(rows)]
        assert origin['name']==n and origin['record']==hashes[n]
        assert origin['criteria']['xy_above_750']==(origin['horizontal_mm']>750)
        assert origin['valid']==all(origin['criteria'].values())==json.loads(d['checks'])['initial_separation']
        assert origin['finished']==(d['termination']=='finish_signal' and d['stage']=='release/released'
                                    and json.loads(d['sequence'])==read(tested/'protocol.json')['required'])
        # Independently constructed MuJoCo scene vs the actual first frame.
        level=levels[n]
        for field,col in [('horizontal_mm','xy_mm'),('spatial_mm','xyz_mm'),('vertical_mm','elevation_mm')]:
            assert abs(origin[field]-float(level[col]))<.0001
        assert level['official']==d['reason'] and int(level['overlaps'])==0 and origin['criteria']['no_initial_contact']
        if not origin['valid']:assert not x['ok'] and not x['paired']
        if x['ok']:assert origin['finished']
        assert x['seed']==info['seed']==int(a['seed']) and info['scenario']=='ticket_live'
        assert x['src']==a['src']==d['src']==info['src']
        assert x['dst']==a['dst']==d['dst']==info['dst'] and x['src']!=x['dst']
        assert x['ok']==(a['accepted']=='True')==(b['trip_accepted']=='True')
        assert x['paired']==(b['pair_confirmed']=='True') and x['exact']==(b['output_identical']=='True')
        assert x['camera']==(b['camera_changed_decision']=='True')
        assert trace['trials'][len(rows)]['commands']==a['command_sha256']
        assert x['steps']==int(d['frames'])==int(a['observations']) and abs(x['seconds']-.1*x['steps'])<1e-4
        assert x['stage']==d['stage'] and x['reason']==d['reason'] and x['joint']==a['primary']
        assert x['contacts']==int(a['banned_contacts'])
        if x['ok']:assert x['contacts']==0 and x['reason']==x['joint']=='pass'
        if x['paired']:assert x['ok'] and x['exact'] and x['camera']
        assert (n in before)==(x['old']=='portal_blocked')
        assert all(c.replace('_','').isalpha() for c in [x['src'],x['dst'],b['alternative']])
        for field,col in [('gap_mm','actor_min_1ms_cap650_mm'),('placement_mm','placement_mm'),('slip_mm','slip_mm')]:
            assert x[field]==(float(d[col]) if d[col] else None)
        rows.append(dict(src=x['src'],dst=x['dst'],other=b['alternative'],ok=x['ok'],proof=x['paired'],
                         originOk=origin['valid'],finished=origin['finished'],startXY=origin['horizontal_mm'],startZ=origin['vertical_mm'],
                         lower3D=math.floor(float(level['minimum_aabb_lower_mm'])*100)/100,
                         startClean=origin['criteria']['no_initial_contact'],firstStop=n in before,time=number(x['seconds']),frames=x['steps'],gap=number(x['gap_mm']),
                         error=number(x['placement_mm']),slip=number(x['slip_mm']),contacts=x['contacts'],
                         result=x['joint'] if x['reason']=='pass' else x['reason'],phase=x['stage'].partition('/')[0]))
    assert sum(not r['originOk'] for r in rows)==origins['rejected']
    assert sum(not r['originOk'] and r['finished'] for r in rows)==origins['finished_but_ineligible']
    for r in rows:
        twin,=[t for t in rows if t['src']==r['src'] and t['dst']==r['other']]
        assert twin['proof']==r['proof'] and twin['other']==r['dst'] and r!=twin
    assert len(set(a['src'] for a in rows))==len(set(a['dst'] for a in rows))==9
    assert sum(a['ok'] for a in rows)==data['passed']==proof['strict_trips']
    assert sum(a['proof'] for a in rows)==2*data['paired']==2*proof['paired_evidence']
    assert sum(a['frames'] for a in rows)==data['commands']==proof['recorded_frames']
    assert sum(a['contacts'] for a in rows)==data['contacts']
    assert sum(a['firstStop'] and a['ok'] for a in rows)==data['early_retest']
    assert data['replays']==proof['exact']
    assert rows[0]['proof'] and rows[0]['frames']==9507
    rerun=read(dossier/'web_pair.json')
    original=read(dossier/'repeat_plan.json')
    assert rerun['plan']==sha(dossier/'repeat_plan.json')
    assert original['reference']==sha(base/'joint_desk/protocol.json') and original['code']==plan['source']
    assert rerun['new_directions']==rerun['transport_credit']==0
    assert len(rerun['matched'])==2 and rerun['frames']==rows[0]['frames']+rows[1]['frames']
    proofs={p['name']:p for p in table(tested/'proof/streams.csv')}
    for src,entry in zip(sources[:2],rerun['matched'],strict=True):
        assert src['name']==entry['case']
        compare=proofs[entry['case']]
        assert entry['decisions']==entry['controller_bytes']==compare['new_actions']==compare['prior_motor_sha256']
        assert entry['raw_packets']==compare['optical'] and entry['archives'][0]==compare['trial_sha256']
        assert set(entry['physics'])=={'qpos','qvel','ctrl','sample','gap','observe'}
        assert int(compare['frames'])==entry['frames']==entry['physics']['ctrl'][0][0]
    solver=None
    cross=base/'validation/gpu_desk'
    if not preview or (cross/'comparison/summary.json').is_file():
        from export_v1225 import solvers
        lock=read(cross/'planned.json')
        verify=read(cross/'comparison/summary.json')
        assert verify['plan']==sha(cross/'planned.json') and verify['source']==data['source']
        assert lock['reference']==sha(base/'joint_desk/protocol.json') and lock['first_gpu_id']==51
        assert [a['name'] for a in lock['planned']]==[a['name'] for a in sources[:2]]
        assert lock['payload']['item']=='F076' and lock['payload']['pieces']==69
        assert lock['payload']['kit']==read(tested/'protocol.json')['hashes']['inputs/kit.json']
        solver=solvers(base,'gpu_desk/comparison')
        assert solver['tested']==2 and solver['aligned']==verify['both']
        solver['steps']=verify['px_steps']
        solver['mass']=lock['payload']['mass_kg']
        solver['simulated']=verify['px_commands']
    return dict(preview=preview,solver=solver,pilot=data['pilot'],extended=data['extension'],code=data['item'],fixture=data['fixture'],net=data['net_kg'],parts=data['parts'],passed=data['passed'],
                repeatFrames=rerun['frames'],sets=proof['pairs'],pairs=data['paired'],total=len(rows),commands=data['commands'],replayed=data['replays'],
                contacts=data['contacts'],before=data['failed_smoke'],restored=data['early_retest'],probes=controls['probes'],rows=rows,
                sweeps=corner['projections'],margin=corner['margin_mm'],modes=trace['counts'])


if __name__=='__main__':
    if not __debug__:raise RuntimeError('Enable assertions')
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('results',type=Path)
    ap.add_argument('--check',action='store_true')
    ap.add_argument('--preview',action='store_true')
    args=ap.parse_args()
    entry=projection(args.results.resolve(),args.preview)
    result=(json.dumps(entry,separators=(',',':'),allow_nan=False)+'\n').encode()
    if args.check:assert DEST.read_bytes()==result
    else:DEST.write_bytes(result)
    print(entry['code'],entry['passed'],entry['pairs'],entry['commands'])
