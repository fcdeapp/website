"""Export aggregates only. Never consume meshes, the web player or a drive path.

python export_v1225.py /path/to/study1225/results [--check]
The optional development preview includes only finished, independently audited sets.
It is never suitable for release. The release check requires all three locked sets.
"""
from pathlib import Path
from collections import Counter, defaultdict
import csv
import argparse
import hashlib
import itertools
import json
import math

HERE = Path(__file__).resolve().parent
OUT = HERE.parent / '_data' / 'v1225.json'
SITES = sorted(json.loads((OUT.parent / 'sites060.json').read_text())['sites'])
ROUTES = set(itertools.permutations(SITES, 2))
PHASES = 'depart approach empty_ascent search acquire origin descent apron_out van apron_in ascent destination release'.split()
GROUPS = ['autonomous','survey_repeat','survey_unseen','contour_preserve','contour_recheck','contour_fresh']


def rows(path):
    with path.open(encoding='utf-8-sig') as f:
        return list(csv.DictReader(f))


def load(path):
    return json.loads(path.read_text())


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def flag(x):
    assert x in ('True','False')
    return x == 'True'


def measure(x, n=3):
    if x in (None, ''):
        return None
    assert math.isfinite(float(x))
    return round(float(x), n)


def keyed(path):
    result = rows(path)
    by_name = {q['name']:q for q in result}
    assert len(result) == len(by_name) == 72
    return by_name


def batch(folder, manifest):
    plan = load(folder/'protocol.json')
    digest = sha(folder/'protocol.json')
    assert digest == (folder/'protocol.sha256').read_text().split()[0]
    assert plan['version'] == '1.2.25' and plan['required'] == PHASES and plan['period_s'] == .1
    assert len(plan['cases']) == 72
    assert {(r['src'], r['dst']) for r in plan['cases']} == ROUTES
    assert set(Counter(r['seed'] for r in plan['cases']).values()) == {2}
    if folder.name.startswith('contour_'):
        expected = manifest['experiments'][folder.name.split('_')[-1]]
        assert plan['source_sha256'] == expected['source'] and digest == expected['protocol']
        assert expected['seed'] == plan['seed']
    jobs = keyed(folder/'joint/jobs.csv')
    proofs = keyed(folder/'paircheck/evidence.csv')
    chains = keyed(folder/'trace/chains.csv')
    steps = defaultdict(list)
    for row in rows(folder/'trace/steps.csv'):
        steps[row['name']].append(row)
    paired = load(folder/'paircheck/summary.json')
    replay = load(folder/'proof/summary.json')
    assert paired['source'] == replay['source'] == plan['source_sha256']
    assert paired['protocol'] == replay['protocol'] == digest
    assert paired['cases'] == replay['cases'] == 72 and paired['new_missions'] == 0
    assert sha(folder/'protocol.json') == load(folder/'joint/summary.json')['protocol']
    samples = {}
    totals = Counter()
    reasons = Counter()
    weights = set()
    for case in plan['cases']:
        name = case['name']
        j,e,c = jobs[name],proofs[name],chains[name]
        route = (j['src'],j['dst'])
        assert route == (case['src'],case['dst']) == (e['src'],e['target'])
        assert j['seed'] == e['seed'] == str(case['seed'])
        assert c['model'] == j['model'] and c['source'] == plan['source_sha256']
        assert j['observations_sha256'] == c['full_stream_sha256']
        assert j['command_sha256'] == c['actions_sha256']
        count = int(j['observations'])
        assert count == int(c['frames']) and 100*count == int(c['steps'])
        assert count == sum(int(z['camera_lidar_packets']) for z in steps[name])
        weights.add(float(c['payload_kg']))
        ok,backed = flag(j['accepted']),flag(e['pair_confirmed'])
        assert ok == flag(e['trip_accepted'])
        assert not backed or (ok and flag(e['output_identical']) and flag(e['camera_changed_decision']))
        contacts = int(j['banned_contacts'])
        phases = [s['phase'] for s in steps[name]]
        finished = phases == PHASES and j['stage'] == 'release/released' and j['terminal'] == 'finish_signal'
        if ok:
            assert contacts == 0 and j['primary'] == 'pass'
            assert finished
            assert float(j['actor_min_mm']) >= 250 and flag(j['addresses'])
            assert all(z['end_event'] in ('transition','finish_signal') for z in steps[name])
        else:
            reasons[j['primary']] += 1
        totals.update(passed=int(ok), backed=int(backed), contacts=contacts, frames=count,
                      exact=int(flag(e['output_identical'])), optical=int(flag(e['camera_changed_decision'])),
                      clips=int(j['clips']),reopens=int(j['confirmed']),recoveries=int(j['recovered']),
                      delayed=int(c['control_cycles_over_100ms']))
        samples[route] = dict(completed=ok, finished=finished, proof=backed, other=e['alternative'], cause=j['primary'],
                              gap=measure(j['actor_min_mm'],5), mm=measure(j['load_mm'],5) if ok else None,
                              seconds=measure(j['duration_s'],1), frames=count, contacts=contacts,
                              motion=measure(e['first_motor_frame'],0), far=flag(j['far']),
                              camera=flag(e['camera_changed_decision']), exact=flag(e['output_identical']),
                              stages=[int(z['camera_lidar_packets']) for z in steps[name]])
    assert len(weights) == 1
    assert totals['passed'] == paired['strict_trips']
    assert totals['backed'] == paired['directions_backed_by_pair'] == 2*paired['paired_evidence']
    assert totals['optical'] == paired['one_camera']
    assert totals['frames'] == paired['recorded_frames'] == replay['observations']
    assert totals['exact'] == paired['exact'] == replay['exact']
    assert paired['pairs'] == 36 and len(samples) == 72
    for (a,b),s in samples.items():
        opposite = samples[a,s['other']]
        assert opposite['other'] == b and opposite['proof'] == s['proof']
    summary = dict(id=folder.name, count=len(samples), pairs=paired['pairs'], proved=paired['paired_evidence'],
                   **totals, reasons=dict(reasons), protocol=digest, controller=plan['source_sha256'],
                   payload=weights.pop(),seed=plan['seed'], minimum=min(s['gap'] for s in samples.values() if s['gap'] is not None),
                   worst=max((s['mm'] for s in samples.values() if s['completed']), default=None))
    return plan,summary,samples


def rerun(root, orders):
    source = root/'contour_recheck'
    base = root/'validation/public_playback'
    plan = load(base/'plan.json')
    repeat = load(base/'summary.json')
    assert sha(source/'protocol.json') == plan['reference']
    assert plan['orders'] == [x['updated']['name'] for x in orders]
    assert repeat['plan'] == sha(base/'plan.json')
    assert repeat['transport_credit'] == plan['transport_credit'] == repeat['new_directions'] == 0
    assert repeat['mutation_rejections'] == 6
    by_name = keyed(source/'joint/jobs.csv')
    frames = []
    for item,proof in zip(orders,repeat['matched'],strict=True):
        row = item['updated']
        assert proof['case']==row['name'] and plan['code']==row['source']
        ref = by_name[row['name']]
        assert row['model']==proof['model']==ref['model']
        assert proof['raw_packets']==ref['observations_sha256']==row['sensor']
        assert proof['controller_bytes']==ref['command_sha256']
        assert flag(ref['accepted']) and proof['frames']==int(ref['observations'])
        assert set(proof['physics'])=={'sample','qpos','qvel','ctrl','observe','gap'}
        for name,(sizes,dtype,digest) in proof['physics'].items():
            assert sizes[0]==proof['frames']+int(name in ('sample','qpos','qvel'))
            assert len(digest)==64 and int(digest,16)>0 and dtype
        assert len(proof['archives'])==2
        frames.append(proof['frames'])
    assert len(frames)==2 and sum(frames)==repeat['frames']
    return dict(orders=len(frames),frames=sum(frames),displayed=frames[0],credit=0)


def event(root):
    summary = load(root/'spacing/summary.json')
    measurements = load(root/'validation/step_clearance/substeps.json')
    assert measurements['additions'] == 0 and measurements == summary['extra']
    assert measurements['cap_mm'] == 900 and summary['threshold_mm'] == 250
    a,b = summary['orders']
    assert a['seed']==b['seed'] and a['src']==b['src'] and a['dst']!=b['dst']
    assert a['common_packets']==a['identical_qpos_qvel']==a['first_command']+1
    records = rows(root/'spacing/intervals.csv')
    traces = []
    for variant,key in [('before','original'),('after','updated')]:
        trial = measurements[key]
        points = [r for r in records if r['controller']==variant]
        values = [measure(r['probe_mm'],5) for r in points]
        assert min(values) == trial['minimum_mm'] and len(values)==trial['last']-trial['first']+1
        assert trial['steps'] == 100*len(values)
        assert [int(r['frame']) for r in points]==list(range(trial['first'],trial['last']+1))
        traces.append(dict(first=trial['first'], low=min(values), bin=trial['bin'], under=trial['below250_samples'],
                           mm=[round(v,2) for v in values]))
    return dict(src=a['src'], dest=[a['dst'],b['dst']], limit=summary['threshold_mm'],
                cap=measurements['cap_mm'],common=a['common_packets'],tick=a['first_command'],
                count=summary['independent_approaches'],traces=traces,rerun=rerun(root,summary['orders']))


def solvers(root,name):
    group = root/'validation'/name
    data = load(group/'summary.json')
    if name.startswith('gpu_'):
        trials = rows(group/'cases.csv')
        plan = load(group.parent/'planned.json')
        assert len(trials)==data['cases']==len(plan['planned'])
        assert [r['name'] for r in trials]==[v['name'] for v in plan['planned']]
        assert data['both']==sum(flag(r['cpu_strict']) and flag(r['px_qualified']) for r in trials)
        assert data['px_subset']==sum(flag(r['px_qualified']) for r in trials)
        return dict(key=name.split('/')[0],tested=len(trials),aligned=data['both'],gpu=data['px_subset'])
    trials = rows(group/'solvers.csv')
    assert data['trials'] == len(trials) == sum(flag(r['paired']) for r in trials) == data['paired']
    good = sum(flag(r['mj_complete']) and flag(r['px_subset']) for r in trials)
    assert good == data['paired_both']
    return dict(key=name.split('/')[0], tested=len(trials), aligned=good, gpu=data['physx_subset'])


def export(root, preview=False):
    assert __debug__
    manifest = load(root/'validation/look4/frozen.json')
    sites = rows(root/'assets/sites.csv')
    assert sorted(x['site'] for x in sites) == SITES
    registered = sum(int(x['street_registered']) for x in sites)
    assert registered == 0
    records = [batch(root/g,manifest) for g in GROUPS if not preview or (root/g/'paircheck/summary.json').exists()]
    groups = [s for _,s,_ in records]
    assert 'contour_recheck' in {s['id'] for s in groups}
    plans = {s['id']:p for p,s,_ in records}
    for past,new in [('autonomous','survey_repeat'),('survey_unseen','contour_recheck'),('survey_repeat','contour_preserve')]:
        if new not in plans: continue
        p,q = plans[past],plans[new]
        assert p['cases'] == q['cases'] and p['seed'] == q['seed']
        matched = rows(root/new/'paired/paired.csv')
        assert len(matched)==72 and all(flag(r['identical_physics_prefix']) for r in matched)
    main = [s for s in groups if s['id'].startswith('contour_')]
    assert len({s['controller'] for s in main})==1
    seeds = [int(c['seed']) for s in main for c in plans[s['id']]['cases']]
    assert set(Counter(seeds).values()) == {2}
    counts = dict(n=len(seeds),seeds=len(set(seeds)),passed=sum(s['passed'] for s in main),
                  backed=sum(s['backed'] for s in main),pairs=sum(s['proved'] for s in main),
                  contacts=sum(s['contacts'] for s in main),frames=sum(s['frames'] for s in main))
    if not preview:
        assert [s['id'] for s in groups] == GROUPS
        summary = load(root/'autonomy/summary.json')['total']
        assert (summary['cases'],summary['seeds'],summary['passed'],summary['backed'],summary['pairs'],summary['commands']) == (
            counts['n'],counts['seeds'],counts['passed'],counts['backed'],counts['pairs'],counts['frames'])
        assert counts['contacts']==summary['contacts']
    directions=[]
    for a,b in sorted(ROUTES):
        tests = [t[a,b] for _,_,t in records]
        directions.append(dict(origin=a,destination=b,results=tests))
    door = load(root/'door/change/summary.json')
    tape = load(root/'door/tape/summary.json')
    assert door['n']==tape['n'] and tape['counts_as_navigation'] is False
    earlier = load(root/'overview/summary.json')
    single = dict(n=earlier['cases'],passed=earlier['passes'],always=earlier['all_repetitions_pass'])
    truck = [solvers(root,k) for k in ['solvers_release','solvers_shaft']]
    for experiment in ['gpu_order','gpu_recheck','gpu_fresh']:
        loc = 'validation/'+experiment+'/comparison/summary.json'
        if not preview and not (root/loc).exists():
            raise FileNotFoundError(loc)
        if (root/loc).exists():
            truck.append(solvers(root,experiment+'/comparison'))
    test = dict(samples=door['n'],adaptive=door['success'],openLoopContacts=tape['door_contact'])
    item = next(q for q in rows(root/'catalogue_extended.csv') if q['item']=='F050')
    assert len({s['payload'] for s in groups})==1 and item['source']=='original_net'
    specimen = dict(code=item['item'],net=float(item['net_kg']),carried=groups[0]['payload'])
    return dict(version='1.2.25', preview=preview, sites=SITES, registered=registered, phases=PHASES,
                sample=specimen, batches=groups, routes=directions, totals=counts, encounter=event(root),
                doors=test, single=single, solvers=truck)


if __name__=='__main__':
    if not __debug__: raise RuntimeError('verification requires assertions')
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('results',type=Path)
    cli.add_argument('--preview',action='store_true')
    cli.add_argument('--check',action='store_true')
    args=cli.parse_args()
    result = export(args.results,args.preview)
    raw = json.dumps(result,allow_nan=False,ensure_ascii=False,separators=(',',':'))+'\n'
    if args.check:
        assert not args.preview and OUT.read_text()==raw
    else:
        OUT.write_text(raw)
    print(result['totals'],len(raw))
