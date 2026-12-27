"""Read-only study snapshots for the bilingual results view. Run from the research
checkout using ./study1232a/py. No raw logs, building coordinates or internal file
names are part of this summary.
"""
import csv
import json
import sys
from collections import Counter
from datetime import datetime, timezone, timedelta
from pathlib import Path

DATA = Path(__file__).resolve().parents[1]/'_data'
A = Path('study1232a').resolve()
B = Path('study1232b/artifacts').resolve()
sys.path.insert(0, str(A))
import run


def table(path):
    with path.open(encoding='utf-8-sig') as f:
        return list(csv.DictReader(f))


def preflight():
    rows = table(A/'results/preflight.csv')
    loads = {}
    results = {}
    flags = {'blocked': 'x', 'survey_entrance': 's', 'measure_first': 'm'}
    for row in rows:
        key = row['load']
        ids = row['src'], row['dst']
        if not set(ids).issubset(run.SITES) or ids[0] == ids[1]:
            raise ValueError(ids)
        limits = {k:float(row[k]) if row[k] else None for k in (
            'totalKg','homeDoorWidthMm','liftDoorWidthMm','liftDoorHeightMm',
            'liftDepthMm','liftWidthMm','liftCapacityAvailableKg','floorWidthMm')}
        if limits != loads.setdefault(key, limits):
            raise ValueError('Limits differ by route')
        # Map by both endpoints. Keep a separate value for each load.
        code = flags[row['status']]
        if (code == 'x') != bool(row['model_blockers']):
            raise ValueError('Invalid blocker list')
        results.setdefault('/'.join(ids), {})[key] = code
    if len(rows) != 936 or len(loads) != 13 or len(results) != 72 or any(
            v.keys() != loads.keys() for v in results.values()):
        raise ValueError('Incomplete preflight')
    return dict(limits=loads, status=results, counts=Counter(r['status'] for r in rows))


def coverage():
    result = {}
    actual = {}
    for group in ('whole','people','rough','link','stops','gate_faults'):
        root = A/'runs/coverage'/group
        spec = run.load(root, False)
        if spec['version'] != '1.2.32-a' or spec['source_sha256'] != SOURCE:
            raise ValueError('Mixed coverage')
        counts = Counter()
        for case in spec['cases']:
            directory = root/'trials'/case['name']
            if not directory.is_dir():
                continue
            hashes = run.read(directory/'files.sha256.json')
            for f in ('run.json','score.json','end.json'):
                if run.sumfile(directory/f) != hashes[f]:
                    raise ValueError(f)
            meta, score, end = [run.read(directory/f) for f in ('run.json','score.json','end.json')]
            if (meta['case'] != case or meta['source_sha256'] != SOURCE or end['changed']
                    or not score['simulated'] or score['name'] != case['name']
                    or score['termination'] != end['termination'] or score['frames'] != end['ticks']):
                raise ValueError('Evidence mismatch')
            counts['recorded'] += 1
            counts[run.verdict(case,score)] += 1
            counts['matched'] += int(run.expected(case,score))
            if group == 'whole':
                sites = meta['world']['sites']
                endpoints = [sites[0],sites[meta['world'].get('selected',1)]]
                dims = []
                for endpoint in endpoints:
                    _,_,front,back,door,half = endpoint['lift']
                    dims.append([round(m*1000) for m in (door,back-front,2*half)])
                actual[case['src']+'/'+case['dst']] = dict(
                    kg=round(meta['mass_kg']['carrier']+meta['mass_kg']['parcel'],2), lifts=dims)
        result[group] = dict(planned=len(spec['cases']), **{k:counts[k] for k in
            ('recorded','matched','delivered','stopped','failed')})
    if len(actual) != 72:
        raise ValueError('Expected 72 replay routes')
    return result, actual


def bench():
    rows = table(B/'bench/groups.csv')
    summary = run.read(B/'bench/summary.json')
    pairs = dict(total='n',mj='mj_completed',mj_pass='mj_passed',px='px_completed',
                 px_pass='px_passed',different='diff',mj_clock_reset='mj_quarantined')
    totals = {k:sum(int(r[field]) for r in rows) for k,field in pairs.items()}
    if any(summary[k] != v for k,v in totals.items()) or summary['same']+totals['different'] != totals['px']:
        raise ValueError('Independent bench counts changed')
    return dict(**totals, same=summary['same'], groups={r['group']:[int(r[k]) for k in
        ('mj_passed','mj_completed','px_passed','px_completed','diff')] for r in rows})


def walk(site, arm, sample, clock='beam'):
    folder = B/f'walk_{arm}_{clock}_{site}_{sample}'
    report = run.read(folder/'summary.json')
    if report['scene'] != site or report['clock'] != clock or report['arm'] != arm:
        raise ValueError('Unexpected panel')
    rows = table(folder/'trials.csv')
    totals = report['stats']
    if (len(rows) != totals['checked'] or len(rows) != (60 if sample == 'all' else 7)
            or sum(int(r['clear']) for r in rows) != totals['clear']
            or sum(int(r['contacts']) > 0 for r in rows) != totals['contact_trials']):
        raise ValueError('Incomplete crossing data')
    return dict(passed=totals['clear'], contact=totals['contact_trials'],
                cases=[dict(id=int(r['condition']), direction=int(r['direction']),
                    line=float(r['line_m']), delay=float(r['delay_s']), ok=bool(int(r['clear'])),
                    contact=int(r['contacts'])>0, clipped=bool(int(r['capped_at_650'])),
                    gap=round(float(r['min_1ms']),1)) for r in rows])


def coupled():
    path = B/'active_crossing/by_condition.csv'
    rows = table(path)
    if len(rows)!=8 or len({(r['scene'],r['mode'],r['controller']) for r in rows})!=8:
        raise ValueError('Incomplete set of conditions')
    values = []
    for r in rows:
        got, n, ok, touch = (int(r[k]) for k in ('received','expected','observed_clear','contact'))
        if not 0 <= ok <= got <= n or not 0 <= touch <= got:
            raise ValueError('Invalid count')
        values.append(dict(scene=int(r['scene']),mode=r['mode'],arm=r['controller'].upper(),
                           received=got, planned=n, passed=ok, contact=touch))
    date = datetime.fromtimestamp(path.stat().st_mtime, timezone(timedelta(hours=9)))
    # Keep the driver-inclusive check distinct from the shortened replays.
    return dict(asOf=date.strftime('%Y-%m-%d %H:%M'), conditions=values)


def screening():
    # The first B16 test is still informative when both controllers reach the end.
    path=B/'buffer_dev/screen.csv'
    rows=table(path)
    report=run.read(path.with_name('summary.json'))
    if report['count']!=len(rows) or report['verified']!=len(rows):
        raise ValueError('Candidate check has not been audited')
    row=next(r for r in rows if r['trial']=='people:0')
    if (row['before'],row['after'],row['old_stop'],row['new_stop'],row['new_checks'])!=(
            '0','0','finish_signal','finish_signal','crossing_exercised'):
        raise ValueError('Revisit the first pedestrian screening result')
    return dict(seen=int(row['actors']),required=int(row['required']))


def paired():
    # This original assignment spans two platforms. The single-platform reruns
    # in controllers() overlap it and must never inflate the paired counts.
    folder=B/'extension_dev'
    path=folder/'paired.csv'
    rows=table(path)
    totals=run.read(folder/'summary.json')['panel']
    if len({r['trial'] for r in rows})!=len(rows) or totals['done']!=len(rows):
        raise ValueError('Incomplete comparison')
    diff=Counter(r['strict_pair'] for r in rows)
    if diff!=totals['strict']:
        raise ValueError('Mismatched pair results')
    ret={}
    for arm in ('b2','b8'):
        ok=sum(int(r[arm+'_strict']) for r in rows)
        contact=sum(int(r[arm+'_bad_contacts'])>0 for r in rows)
        if ok!=totals[arm]['strict'] or contact!=totals[arm]['contact_trials']:
            raise ValueError('Mismatched controller totals')
        ret[arm]=dict(ok=ok,contact=contact)
    if not any(r['trial']=='whole:51' and r['origin']=='jamsil' and r['destination']=='onebailey'
               and r['strict_pair']=='regression' and r['b8_reason']=='search_timeout' for r in rows):
        raise ValueError('Revisit the example')
    date=datetime.fromtimestamp(path.stat().st_mtime,timezone(timedelta(hours=9)))
    return dict(asOf=date.strftime('%Y-%m-%d %H:%M'),done=len(rows),improved=diff['improved'],
                regression=diff['regression'],**ret)


def controllers():
    path = B/'scorecard_dev/scope.csv'
    data = {}
    for row in table(path):
        if row['scope'] not in ('all','full','partial','stop'):
            continue
        if row['arm'] not in ('parent','b2','b8','b13'):
            continue
        data.setdefault(row['arm'],{})[row['scope']]=[int(row[k]) for k in ('strict','measured','n')]
    if len(data)!=4:
        raise ValueError('Incomplete scorecard')
    for d in data.values():
        if any(sum(d[k][i] for k in ('full','partial','stop'))!=d['all'][i] for i in range(3)):
            raise ValueError('Mixed tasks')
    date=datetime.fromtimestamp(path.stat().st_mtime,timezone(timedelta(hours=9)))
    return dict(asOf=date.strftime('%Y-%m-%d %H:%M'), rows=data, paired=paired())


SOURCE = 'dd26bb2fc8e83d78b92d10b7efef8e27d9c98e01266edbd5a057e4dd2553f5b9'
if __name__ == '__main__':
    if not __debug__ or run.stamp() != SOURCE:
        raise ValueError('Frozen edition required')
    groups, actual = coverage()
    study = dict(version='1.2.32-a', preflight=preflight(), groups=groups, actual=actual,
                 bench=bench(), coupled=coupled(), controllers=controllers(), screening=screening(), crossings=[dict(
                     all=walk(k,'b13','all'), revised=walk(k,'b15','all'), clock=walk(k,'b15','all','clock'),
                     first=walk(k,'b13','pilot'), later=walk(k,'b15','pilot'))
                     for k in (0,9)])
    for item in study['crossings']:
        if {r['id'] for r in item['first']['cases']} != {r['id'] for r in item['later']['cases']}:
            raise ValueError('Pilot conditions differ')
    (DATA/'review1232.json').write_text(json.dumps(study,allow_nan=False,separators=(',',':'))+'\n')
    print(groups,study['preflight']['counts'],study['coupled']['asOf'])
