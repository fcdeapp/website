"""Export only aggregate counts and de-identified trial outcomes.

Do not use animations as input. Check the predeclared single-receiver
portfolio independently against its raw report tables. Other cohorts are
reported separately and can never increase the product/route denominator.
"""
import argparse
import collections
import itertools
import json
from export_v1225 import HERE, Path, rows, load, sha, flag, PHASES

OUT = HERE.parent / "_data" / "diagnostics1225.json"
PRODUCTS = {
    'F050': ['release','challenge','replication'],
    'F072': ['table_full'], 'F090':['kit90'], 'F100':['kit100'],
    **{f'F{i:03}': [f'f{i:03}'] for i in (64,84,85,86,97,98,99)}
}


def coverage(root, estates, preview):
    cat = rows(root / 'catalogue_extended.csv')
    assert len(cat)==len({r['item'] for r in cat})==100
    assert {r['item'] for r in cat}=={f'F{j:03}' for j in range(1,101)}
    no_mass=[r for r in cat if r['eligibility']=='NO_NET_MASS']
    assert all(not v['net_kg'] or not float(v['net_kg'])>0 for v in no_mass)
    valid={r['item']:r for r in cat if r['eligibility'].startswith(('U0_','U1_'))}
    assert valid.keys()==PRODUCTS.keys()
    pairs=list(itertools.permutations(estates,2))
    assert len(set(pairs))==72
    verified={}
    grouped=collections.defaultdict(list)
    periods={}
    total=passed=0
    for product,sets in PRODUCTS.items():
        for tag in sets:
            base=root/tag
            if not (base/'facing/angles.csv').exists():
                if preview:continue
                raise ValueError('Incomplete product study '+tag)
            protocol=load(base/'protocol.json')
            info=load(base/'totals.json')
            assert info['protocol']==sha(base/'protocol.json') and info['protocol'] not in periods
            assert protocol['source_sha256']==info['source'] and protocol['required']==PHASES
            periods[info['protocol']]=tag
            tests=rows(base/'directions.csv')
            heading={v['name']:flag(v['original_plus_direction']) for v in rows(base/'facing/angles.csv')}
            assert info['total']==len(tests)==len(heading)==len(protocol['cases'])
            assert len(set((v['src'],v['dst']) for v in tests))==len(tests)
            assert len(tests)==(72 if product in ('F050','F072') else 9)
            good=0
            for c,r in zip(protocol['cases'],tests,strict=True):
                key=r['src'],r['dst']
                assert key in pairs and key==(c['src'],c['dst']) and r['name']==c['name'] and c['start']=='van'
                ok=flag(r['success'])
                assert ok==heading[r['name']]==(r['reason']=='pass')
                contacts=int(r['load_contacts'])+int(r['base_truck_contacts'])
                if ok:
                    assert contacts==0 and r['stage']=='release/released' and float(r['actor_min_1ms_cap650_mm'])>=250
                grouped[(product,*key)].append(dict(reason=r['reason'],contacts=contacts,
                    seconds=round(float(r['time_s']),1),stage=r['stage'].split('/')[0]))
                good+=ok
            assert info['success']==good
            total+=len(tests)
            passed+=good
    grid=root/'portfolio'
    if not preview:
        ref=load(grid/'summary.json')
        assert ref['grid']==len(cat)*72 and ref['observed_combinations']==len(grouped)
        assert ref['executed']==total and ref['accepted_trials']==passed
        assert ref['reports'].keys()==periods.keys()
        assert ref['asset_sha256']['catalogue_extended.csv']==sha(root/'catalogue_extended.csv')
        ledger=rows(grid/'missions.csv')
        assert len(ledger)==ref['grid']
        for r in ledger:
            slot=(r['item'],r['origin'],r['destination'])
            assert slot not in verified and slot[1:] in pairs
            data=grouped.get(slot,[])
            assert int(r['declared_trials'])==len(data)
            assert int(r['accepted'])==sum(v['reason']=='pass' for v in data)
            assert collections.Counter(a['reason'] for a in data)==collections.Counter(filter(None,r['outcomes'].split('|')))
            verified[slot]=True
    products=[]
    for product in sorted(PRODUCTS):
        cases={a+'-'+b:grouped[(product,a,b)] for a,b in pairs if (product,a,b) in grouped}
        if not cases:
            assert preview
            continue
        val=valid[product]
        mass=float(val['net_kg'])
        assert mass>0 and val['source'] in ('matched_sku','original_net')
        products.append(dict(id=product,kg=mass,matched=val['source']=='matched_sku',
             allPassed=sum(all(v['reason']=='pass' for v in case) for case in cases.values()),
             failed=sum(sum(v['reason']!='pass' for v in case) for case in cases.values()),
             n=sum(map(len,cases.values())),routes=cases))
    assert sum(t['n'] for t in products)==total
    return dict(products=products,count=len(cat),qualifying=len(valid),withoutMass=len(no_mass),missingIds=sorted(r['item'] for r in no_mass),
           outside=len(cat)-len(no_mass)-len(valid),grid=len(pairs)*len(cat),measured=len(grouped),
           always=sum(t['allPassed'] for t in products),trials=total,passed=passed,
           sources=list(periods),catalogue=sha(root/'catalogue_extended.csv'))


def signals(root,preview):
    work=root/'validation'
    source=work/'phase_guard'
    s=load(source/'summary.json')
    probes=rows(source/'commands.csv')
    probes_after=work/'bank_study/single'
    check=(probes_after/'summary.json').is_file()
    matrix=rows(probes_after/'responses.csv') if check else []
    if not preview or check:
        t=load(probes_after/'summary.json')
        assert t['reference']==s['source'] and t['physical_credit']==s['physical_credit']==0
        assert len(matrix)==t['matched_inputs']==len(probes)==84
        assert t['candidate']==load(work/'bank_study/boundary.json')['source']
        for a,b in zip(probes,matrix,strict=True):
            assert a['frame']==b['tick'] and a['test_sha256']==b['same_input_sha']
            assert a['mode']==b['mode'] and a['name']==b['name'] and a['stage']==b['stage']
            assert int(b['same_history'])==int(b['tick']) and flag(b['before_brake'])==flag(a['braked'])
    stats=[]
    for key in ('camera_cut','range_cut','range_old'):
        data=[v for v in probes if v['mode']==key]
        assert s[key]['planned']==s[key]['tested']==len(data)==28
        before=sum(flag(v['braked']) for v in data)
        assert before==s[key]['brake']
        later=sum(flag(v['after_brake']) for v in matrix if v['mode']==key) if check else None
        if check:assert later==t[key]['candidate']
        stats.append(dict(event=key,n=len(data),prior=before,retest=later))
    tests=[load(work/'blind_guard'/f'case{i}.json') for i in (1,2)]
    cycles=0
    for b in tests:
        assert b['protocol']==s['protocol'] and b['transport_credit']==0
        assert b['source']==s['source'] and b['complete_record'] and b['all_match']
        assert b['reference']==b['blind']['sha256'] and len(b['matching'])==5 and all(b['matching'].values())
        cycles+=int(b['blind']['ticks'])
        if not preview or (root/'contour_fresh/joint/jobs.csv').is_file():
            p=root/'contour_fresh'
            assert sha(p/'protocol.json')==b['protocol'] and load(p/'hashes.json')[b['name']]==b['trial_proof']
            assert b['blind']['ticks']==int(next(v['observations'] for v in rows(p/'joint/jobs.csv') if v['name']==b['name']))
    return dict(probes=stats,delay=s['ranges_delay_s']*1000,hidden=len(tests[0]['withheld']),
                samePhysics=len(tests),cycles=cycles,source=s['protocol'])


def receiver(root):
    a=[]
    for label,system in [('linux46','Linux'),('mac46','Darwin')]:
        p=root/'validation/return_view'/label
        q=load(p/'summary.json')
        [r]=rows(p/'paired.csv')
        assert q['n']==1 and q['physical_credit']==0 and not q['full_planned_arm'] and q['platform']==system
        assert q['plan']==sha(p.parent/'linux_plan.json')
        assert r['src']=='bangbae_grand_xi' and r['dst']=='onebailey'
        assert r['original_file']==r['candidate_file'] or system=='Darwin'
        assert q['matched_prefixes']==int(r['matching_exposures'])
        a.append(dict(os=system,original=flag(r['prior_finish']),later=flag(r['revised_finish']),
              first=float(r['prior_first_marker_s']),next=float(r['revised_first_marker_s']),
              same=q['matched_prefixes'],identical=flag(r['same_reply_stream'])))
    return a


def export(root,preview=False):
    estates=load(HERE.parent/'_data/v1225.json')['sites']
    result=dict(version='1.2.25',preview=preview,sites=estates,
          coverage=coverage(root,estates,preview),signals=signals(root,preview),receiver=receiver(root))
    return result


if __name__=='__main__':
    if not __debug__:raise RuntimeError('enable assertions')
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('root',type=Path)
    p.add_argument('--preview',action='store_true')
    p.add_argument('--check',action='store_true')
    args=p.parse_args()
    result=export(args.root,args.preview)
    text=json.dumps(result,separators=(',',':'),ensure_ascii=False,allow_nan=False)+'\n'
    if args.check:
        assert OUT.read_text()==text
    else:
        OUT.write_text(text)
    print('products',len(result['coverage']['products']),'trials',result['coverage']['trials'],'replay credit 0')
