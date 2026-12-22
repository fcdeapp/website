"""Additional matched experiments. Every count carries its own denominator.

An extra analysis of an existing record, or a refusal, never earns route credit.
The release path requires each report. No experiment is synthesized for preview.
"""
from export_v1225 import HERE,load,Path,sha,rows,flag,ROUTES
from collections import Counter
import json,argparse

OUT=HERE.parent/'_data'/'controls1225.json'

def row(ko,en,yes,n):
    assert type(yes) is int and type(n) is int and 0<=yes<=n and n>0
    return dict(caption=[ko,en],passed=yes,n=n)

def course_data(root):
    from math import isfinite
    from statistics import median
    from export_v1225 import PHASES
    from collections import defaultdict
    folder=root/'bias'
    q=load(folder/'summary.json')
    assert q['protocol']==sha(root/'course/protocol.json')
    assert q['reference']==sha(root/'contour_fresh/protocol.json')
    assert q['planned']==q['changed_all_8']==q['checked_6s']==26 and q['tape_contacts']==0
    ordered=load(root/'course/protocol.json')['cases']
    measured=rows(folder/'bias.csv')
    paths=rows(folder/'offsets.csv')
    assert len(paths)==26*60 and len(set(r['name'] for r in measured))==26
    traces=defaultdict(list)
    for t in paths:traces[t['name']].append(t)
    lines=[]
    for j,(case,r) in enumerate(zip(ordered,measured,strict=True)):
        assert case['name']==r['name'] and (r['src'],r['dst'])==(case['src'],case['dst']) in ROUTES
        assert r['phase']==case['experiment_phase']==PHASES[j//2]
        assert case['side']==int(r['side'])==(-1)**(j//2)
        assert flag(r['window_complete']) and int(r['extra_credit'])==0 and not r['negative_contact']
        i=int(r['start'])
        assert i<int(r['first_exposure'])<=int(r['first_command'])<=int(r['first_significant'])<=i+30
        assert int(r['prefix_states'])==i+1 and int(r['altered'])==8
        sample=traces[r['name']]
        assert [int(t['time_ms']) for t in sample]==list(range(100,6001,100))
        assert all(t['phase']==r['phase'] for t in sample)
        def curve(k):
            a=[float(t[k])for t in sample]
            assert all(isfinite(t) and t>=0 for t in a) and a[-1]==float(r[k])
            return a
        live=curve('feedback_mm')
        recorded=curve('replay_mm')
        assert live[0]==recorded[0] and flag(r['closer'])==(live[-1]<recorded[-1])
        lines.append(dict(src=r['src'],dst=r['dst'],phase=j//2,sign=case['side'],live=live,
                          recorded=recorded,reacted=int(r['first_significant'])-i))
    assert len(traces)==26 and sum(r['live'][-1]<r['recorded'][-1] for r in lines)==q['residual_reduced']
    return dict(lines=lines,points=len(paths),stepMs=100,physicalCredit=0,files=[sha(folder/p)for p in ('summary.json','bias.csv','offsets.csv')],
                medianLive=median(r['live'][-1]for r in lines),
                medianRecorded=median(r['recorded'][-1]for r in lines))

def validate(root,preview=False):
    cards=[]
    missing=[]
    def take(tag,title,note,folder,support=None):
        path=root/(folder+'/summary.json')
        if not path.exists():
            if not preview:raise FileNotFoundError(path)
            missing.append(tag)
            return
        ref=load(path)
        item=dict(key=tag,title=title,scope=note,proof=sha(path),values=[])
        if support:
            assert all((root/x).is_file() for x in support)
            item['tables']=[sha(root/x) for x in support]
        cards.append(item)
        return ref,item['values']
    def joint(tag,n):
        p=root/tag
        summary=load(p/'joint/summary.json')
        assert sha(p/'protocol.json')==summary['protocol']
        data=rows(p/'joint/jobs.csv')
        assert len(data)==len({r['name'] for r in data})==n==summary['cases']
        assert all((r['src'],r['dst']) in ROUTES for r in data)
        assert summary['strict']==sum(flag(r['accepted']) for r in data)
        return data

    case=take('derate',['구동 속도가 제한되면','Reduced drive speed'],
        ['13단계마다 두 주문을 비교했습니다. 같은 시각에 기준 운반에 더 가까워진 경우와 장애 후 끝까지 간 경우를 구분했습니다.',
         'Two trials per phase. A smaller deviation from the reference at the same time is a different check from eventual delivery.'],
        'slowdrive')
    if case:
        q,v=case
        n=q['planned']
        assert n==q['affected']==26 and q['uncontrolled_credit']==0
        v.extend([row('완주','Completed',q['endpoint_passes'],n),
                  row('3초 내 대응','Response within 3 s',q['responsive'],n),
                  row('6초 뒤 편차 감소','Smaller deviation at 6 s',q['residual_reduced'],n)])

    case=take('bias',['바퀴에 편향을 주면','Asymmetric drive'],
        ['미리 선택한 13단계에서 좌우 조건을 바꿨습니다. 명령이 달라져도 운반 판정까지 통과해야 두 조건을 모두 만족합니다.',
         'The perturbation alternated sides across 13 phases. A changed command alone does not establish completion.'],
        'bias')
    if case:
        q,v=case
        n=q['planned']
        assert n==26 and q['extra_credit']==0
        assert q['complete']==sum(flag(t['accepted']) for t in joint('course',n))
        v.extend([row('교란으로 명령 변화','Command changed',q['command_change'],n),
                  row('대응 후 완주','Response and delivery',q['within_both'],n),
                  row('전체 완주','All completions',q['complete'],n),
                  row('6초 뒤 편차 감소','Smaller deviation at 6 s',q['residual_reduced'],n)])

    case=take('delay',['명령 도착이 늦으면','Late motor commands'],
        ['기록에서 지연된 주기의 구동 명령을 생략해 두 대처를 비교했습니다. 실제 기기에서 잰 지연 보상 성능과는 차이가 있습니다.',
         'The simulation omits actuator updates at overruns from earlier records. It does not measure hardware latency compensation.'],
        'overrun',['overrun/orders.csv','overrun/exposures.csv','overrun/integrity.json'])
    if case:
        q,v=case
        receipts=load(root/'overrun/integrity.json')
        dropped=rows(root/'overrun/exposures.csv')
        assert len({r['transport'] for r in receipts.values()})==3
        for k,name in [('reference','survey_repeat'),('retain','overrun_retain'),('cut','overrun_cut')]:
            protocol=load(root/name/'protocol.json')
            hashes=load(root/name/'hashes.json')
            assert receipts[k]['protocol']==sha(root/name/'protocol.json')
            assert receipts[k]['source']==protocol['source_sha256']
            assert receipts[k]['transport']==protocol['hashes']['world/transport.py']
            assert len(receipts[k]['records'])==18 and set(receipts[k]['records'])==set(receipts['reference']['records'])
            assert all(hashes[n]==row['manifest'] for n,row in receipts[k]['records'].items())
        for tag,ko,en in [('retain','직전 명령 유지','Hold previous command'),('cut','이동 지령 0','Zero motion targets')]:
            d=q[tag]
            assert d['orders']==18 and d['complete']==sum(flag(t['accepted']) for t in joint('overrun_'+tag,18))
            v.append(row(ko+' 후 완주',en+' and complete',d['complete'],18))
            events=[u for u in dropped if u['variant']==tag]
            assert len(events)==d['reached_ticks'] and d['exposed']==len({u['name'] for u in events})==18
            assert abs(sum(float(u['base_mm']) for u in events)-d['base_motion_mm'])<.0004
            v.append(row(ko+' · 누락 적용 주기',en+' · omitted ticks',len(events),d['all_ticks']))
            v.append(row(ko+' · 명령이 달라진 주기',en+' · changed targets',sum(flag(u['changed']) for u in events),len(events)))
        peak=max(float(u['base_mm']) for u in dropped if u['variant']=='cut')
        cards[-1]['scope']=[
            '기존 시험에서 100 ms를 넘긴 시점을 두 주문에 함께 적용했습니다. 종료 뒤의 한 주기는 빼고, 새 명령이 오지 않은 주기의 기체 이동 거리를 합치면 직전 명령 유지 시 %.1f mm, 이동 지령 0일 때 %.1f mm였습니다. 지령을 0으로 해도 한 주기에 최대 %.2f mm 움직였습니다. 실제 통신 지연 시험과는 차이가 있습니다.'%(q['retain']['base_motion_mm'],q['cut']['base_motion_mm'],peak),
            'Both orders received the same simulated omissions from earlier overruns above 100 ms. One scheduled tick was past the end. Carrier travel summed over missing commands was %.1f mm with the previous target and %.1f mm with a zero motion target. The latter still allowed up to %.2f mm in a tick. Hardware latency remains untested.'%(q['retain']['base_motion_mm'],q['cut']['base_motion_mm'],peak)]

    case=take('gate',['가던 입구가 닫히면','A shutter closes'],
        ['18개 주문을 같은 조건에서 두 번씩 실행했습니다. 우회는 감지 뒤 기체와 짐이 다른 입구를 통과하고 두 운반이 모두 끝났을 때만 인정했습니다.',
         'Each order ran with and without gate motion. Diversion requires a response after perception, both base and load crossing the other opening, and both deliveries.'],
        'gates',['gates/entrances.csv','gates/joint.csv'])
    if case:
        q,v=case
        n=q['matched_directions']
        assert n==18 and q['physical_moves']==2*n and q['sources']==9
        assert sum(flag(r['accepted']) for r in rows(root/'gates/entrances.csv'))==q['accepted']
        for k,slug in [('open','switch_open'),('closed','switch_closed')]:
            assert q[k]==sum(flag(r['accepted']) for r in joint(slug,n))
        v.extend([row('열린 조건 완주','Open gate, completed',q['open'],n),row('닫힌 조건 완주','Closed gate, completed',q['closed'],n),
                  row('우회까지 확인한 짝','Verified diversions',q['accepted'],n),
                  row('두 주문 모두 우회 확인','Both orders diverted',q['both_interventions'],q['sources'])])

    case=take('rooms',['인수·하역 지점이 바뀌면','Moved load or stand'],
        ['공통 기준 9건을 두 번 활용합니다. 바뀐 대상의 관측과 명령, 두 운반 판정을 함께 대조했습니다.',
         'The same nine references support both contrasts. Each check uses observations, commands and both transport verdicts.'],
        'rooms',['rooms/causal.csv'])
    if case:
        q,v=case
        n=q['shared_reference']
        assert n==9 and q['trials']==3*n
        for tag,ko,en in [('reference','원래 위치','Original position'),('acquire','인수 위치 변경','Pickup shift'),('deliver','수령대 이동','Stand shift')]:
            k=q['jobs'][tag]
            v.append(row(ko+' 완주',en+' completed',k,n))
            if tag!='reference':
                v.append(row(ko+' 대응 확인',en+' confirmed',q['comparisons'][tag]['accepted'],n))

    for tag,ko,en in [('access_repeat','자동문 요청','Door request'),('access_fresh','새 시드의 자동문 요청','Door request, new seeds')]:
        case=take(tag,[ko,en],['문이 실제로 열려야 진행합니다. 보행자 앞에서 트럭을 다시 정렬하는 방식도 같은 조건에서 비교했습니다. 문에 도달하지 못한 운반도 분모에 남겼습니다.',
                             'An actual opening must be seen. A second trial adds a truck steering correction after yielding. Routes blocked before arrival remain in the denominator.'],
                  tag+'/demand',[tag+'/demand/motions.csv',tag+'/demand/pairs.csv'])
        if case:
            q,v=case
            n=q['pairs']
            assert n==9 and q['moves']==18 and sum(q['outcomes'].values())==18 and sha(root/tag/'protocol.json')==q['protocol']
            v.extend([row('허가 뒤 복구','Grant and recovery',q['grant_recovery'],n),
                      row('거절 뒤 정지','Refusal and stop',q['refusal_halts'],n),
                      row('두 반응 모두 확인','Paired response',q['matched_response'],n)])

            branch=tag.replace('access_', 'truck_')
            if not preview or (root/branch/'comparison/summary.json').exists():
                check=load(root/branch/'comparison/summary.json')
                tested=load(root/branch/'demand/summary.json')
                pair=rows(root/branch/'comparison/comparison.csv')
                assert check['complete'] and check['n']==len(pair)==18 and tested['moves']==18
                assert check['prior']==q['outcomes'] and check['revised']==tested['outcomes']
                assert check['protocols']['before']==q['protocol']
                assert check['protocols']['after']==sha(root/branch/'protocol.json')==tested['protocol']
                assert len({t['name'] for t in pair})==18
                assert all(t['name'] in {w['name'] for w in rows(root/tag/'demand/motions.csv')} for t in pair)
                assert sum(flag(t['through']) for t in pair)==check['passed_crossing']
                assert check['changed']==sum(int(t['nose_pulses'])>0 for t in pair)
                assert tested['pairs']==9
                cards[-1]['tables'].extend(sha(root/branch/k) for k in ['demand/summary.json','comparison/summary.json','comparison/comparison.csv'])
                if check['changed']:
                    v.append(row('재정렬 뒤 두 번의 정지·통과 확인','Two stops and crossing after steering correction',check['passed_crossing'],check['changed']))
                v.extend([row('수정 후 · 허가 뒤 복구','Revised · grant and recovery',tested['grant_recovery'],n),
                          row('수정 후 · 거절 뒤 정지','Revised · refusal and stop',tested['refusal_halts'],n),
                          row('수정 후 · 두 반응 모두 확인','Revised · paired response',tested['matched_response'],n)])

    if not preview or (root/'truck_line_fresh/comparison/summary.json').exists():
        stem='truck_line_fresh'
        card=next(z for z in cards if z['key']=='access_fresh')
        result=load(root/stem/'comparison/summary.json')
        attended=load(root/stem/'demand/summary.json')
        comps=rows(root/stem/'comparison/comparison.csv')
        assert result['complete'] and result['n']==attended['moves']==len(comps)==18
        assert result['protocols']['before']==sha(root/'access_fresh/protocol.json')
        assert result['protocols']['after']==sha(root/stem/'protocol.json')==attended['protocol']
        assert result['protocols']['before_feedback']==sha(root/'truck_fresh/protocol.json')
        assert result['revised']==attended['outcomes'] and attended['pairs']==9
        card['tables'].extend(sha(root/stem/k) for k in ['demand/summary.json','comparison/summary.json','comparison/comparison.csv'])
        card['values'].extend([row('접안 보정 추가 · 허가 뒤 복구','With docking correction · recovery',attended['grant_recovery'],9),
                               row('접안 보정 추가 · 거절 뒤 정지','With docking correction · stop',attended['refusal_halts'],9)])
    case=take('cab',['트럭이 보행자를 지나 하역대로 돌아올 때','Returning to the dock after yielding'],
        ['같은 주문을 다섯 방법으로 시험했습니다. 접촉은 하역대 등 물체와 한 번이라도 부딪힌 운반 건수입니다. 접촉 없이 멈춰도 배송에 성공한 것은 아닙니다.',
         'Five approaches on the same orders. Contact counts trips with any prohibited impact, including impact with the dock. An impact-free stop can still leave the delivery unfinished.'],
        'truck_clearance',['truck_clearance/trials.csv'])
    if case:
        q,v=case
        assert q['new_directions']==0 and q['same_orders']==18
        raw=rows(root/'truck_clearance/trials.csv')
        expected={r['name']:r['model'] for r in rows(root/'access_fresh/demand/motions.csv')}
        assert len(expected)==18 and len(raw)==90
        for stem,ko,en in [('access_fresh','기본','Original'),('truck_fresh','보행자 재관측','Rescan'),
                           ('truck_line_fresh','접안 보정','Alignment'),('truck_edge_fresh','차체 여유 반영','Cab clearance'),
                           ('truck_early_fresh','정렬 시점 조정','Earlier alignment')]:
            sample=[r for r in raw if r['group']==stem]
            item=q['arms'][stem]
            demand=load(root/stem/'demand/summary.json')
            assert item['protocol']==sha(root/stem/'protocol.json')==demand['protocol']
            assert item['n']==len(sample)==18 and {r['name']:r['model'] for r in sample}==expected
            assert Counter(r['outcome'] for r in sample)==demand['outcomes']==item['outcomes']
            assert item['contact_runs']==sum(bool(r['contact_pair']) for r in sample)
            assert not any(flag(r['delivery']) and r['contact_pair'] for r in sample)
            assert item['recovery']==sum(flag(r['grant_complete']) for r in sample)==demand['grant_recovery']
            assert item['refusal']==sum(flag(r['denied_held']) for r in sample)==demand['refusal_halts']
            assert item['paired']==demand['matched_response']
            if stem in ('truck_edge_fresh','truck_early_fresh'):
                c=load(root/stem/'comparison/summary.json')
                assert c['complete'] and c['n']==18 and c['protocols']['before_edge']==sha(root/'truck_fresh/protocol.json')
                if stem=='truck_early_fresh':assert c['protocols']['before_lead']==sha(root/'truck_edge_fresh/protocol.json')
                assert c['protocols']['after']==item['protocol'] and c['protocols']['before']==sha(root/'access_fresh/protocol.json')
            cards[-1]['tables'].append(sha(root/stem/'demand/summary.json'))
            v.extend([row(ko+' · 허가 뒤 배송',en+' · delivery after grant',item['recovery'],9),
                      row(ko+' · 거절 뒤 정지',en+' · stop on refusal',item['refusal'],9),
                      row(ko+' · 접촉 발생',en+' · trips with contact',item['contact_runs'],18)])
    case=take('floor',['승강기 앞 받침이 없으면','Missing support at the lift'],
        ['합성 가동판을 요청하고 지지면의 복귀를 광학 신호로 확인합니다. 요청 거절로 멈춘 건은 완주에 포함하지 않습니다.',
         'The support plate is simulated. The robot must sense a restored floor. A hold after denial contributes no completed trip.'],
        'level_service',['level_service/service.csv'])
    if case:
        q,v=case
        assert q['pairs']==27 and q['granted']==sha(root/'level_allowed/protocol.json')
        assert q['declined']==sha(root/'level_refused/protocol.json') and q['pairs']==len(rows(root/'level_service/service.csv'))
        v.extend([row('지지면 재확인','Support rechecked',q['reconfirmed'],27),
                  row('복구 후 운반 검증','Recovery and transport',q['verified_transport'],27),
                  row('거절 후 대기 확인','Hold after denial',q['decline_held'],27),
                  row('두 조건 일치','Both responses verified',q['both_checked'],27)])

    if not preview or (root/'entry_service/summary.json').exists():
        rescan=load(root/'entry_rescan/summary.json')
        service=load(root/'entry_service/summary.json')
        assert rescan['setup']==service['setup']==sha(root/'validation/gates2/inputs.json')
        assert rescan['n']==service['n']==18 and rescan['additional_routes']==service['additional_routes']==0
        card=next(z for z in cards if z['key']=='gate')
        for tag,body in [('entry_rescan',rescan),('entry_service',service)]:
            results=rows(root/tag/'contrasts.csv')
            assert len({r['name'] for r in results})==len(results)==18
            assert sum(flag(r['resolved'])for r in results)==body['resolved']
            card['tables'].extend(sha(root/tag/k)for k in ['summary.json','contrasts.csv'])
        service_cases=rows(root/'entry_service/contrasts.csv')
        card['scope']=[
            '중앙이 막혔을 때 실제 옆문 통과와 하역까지 확인했습니다. 같은 주문에서 별도로 출입을 요청해 허가와 거절에 따른 동작도 비교했습니다. 멈춘 경우는 완주에서 뺐습니다.',
            'The side route requires a measured crossing and delivery. A separate test uses the same orders to compare access granted or refused. Stops earn no delivery credit.']
        card['values'].extend([row('센서로 지도를 고친 뒤 우회·완주','Side route and delivery after rechecking the map',rescan['resolved'],18),
             row('요청 허가 · 중앙 통과와 완주','Granted · centre and delivery',sum(flag(r['on_evidence']) and flag(r['grant_strict']) for r in service_cases),18),
             row('요청 거절 · 정지 확인','Refused · verified hold',service['refused_holds'],18),
             row('허가와 거절 두 반응 확인','Both service responses',service['resolved'],18)])

    case=take('range',['현관 색을 벽과 같게 바꾸면','A door the same colour as the wall'],
        ['높이가 다른 두 거리 관측으로 출입구 후보를 점검했습니다. 색상 비교와 무관한 하역 표식 등은 유지했습니다.',
         'The added check uses ranges at two heights. Other visible cues, including unloading markers, remain available.'],
        'range_openings/change',['range_openings/directions.csv','passages/directions.csv'])
    if case:
        q,v=case
        for f,ko,en in [('passages','변경 전','Earlier'),('range_openings','교차 확인','Two heights')]:
            runs=rows(root/f/'directions.csv')
            assert len(runs)==18
            v.append(row(ko+' 완주',en+' completed',sum(flag(r['success']) for r in runs),18))
        assert q['pairs']==9
        v.append(row('신호 변화와 두 운반 확인','Paired response',q['paired_response'],9))

    case=take('blind',['가려진 횡단 구간에서 감속하면','Slower at blind crossings'],
        ['같은 72방향의 기존 기록과 속도 제한을 적용한 시험을 비교했습니다. 250 mm 기준은 그대로 뒀습니다.',
         'The same 72 directions were compared with earlier records. The clearance requirement stays at 250 mm.'],
        'blindside_repeat/impact',['blindside_repeat/directions.csv','replication/directions.csv','blindside_repeat/impact/comparison.csv'])
    if case:
        q,v=case
        from statistics import median
        speeds=rows(root/'blindside_repeat/impact/comparison.csv')
        assert q['n']==len(speeds)==72
        assert abs(q['median_added_time_s']-median(float(x['added_time_s']) for x in speeds))<.00001
        for mode in ('prior','limited'):
            assert q[mode+'_min_mm']==min(float(x[mode+'_clearance_capped_mm']) for x in speeds)
        a,b,delay=q['prior_min_mm'],q['limited_min_mm'],q['median_added_time_s']
        cards[-1]['scope']=[
            '가려진 모서리 앞에서 속도를 초당 108 mm로 제한했습니다. 최소 이격은 %.2f mm에서 %.2f mm로 바뀌어 기준을 %.2f mm 넘었습니다. 72건의 소요 시간 차이는 중앙값 기준 %.2f초 늘었습니다. 실패도 포함한 결과입니다.'%(a,b,b-250,delay),
            'At blind edges the carrier limited its speed to 108 mm/s. Minimum separation rose from %.2f to %.2f mm, only %.2f mm above the limit. Median added time across all 72 trials, including failures, was %.2f s.'%(a,b,b-250,delay)]
        for tag,f,ko,en in [('prior','replication','변경 전','Earlier'),('limited','blindside_repeat','속도 제한','Reduced speed')]:
            runs=rows(root/f/'directions.csv')
            assert len(runs)==72 and Counter(r['reason'] for r in runs)==q[tag+'_outcomes']
            v.append(row(ko+' 완주',en+' completed',q[tag+'_outcomes'].get('pass',0),72))
            v.append(row(ko+' · 이격 미달',en+' clearance failures',q[tag+'_times_under_250'],72))

    case=take('mixed',['여러 장애가 겹치면','Combined disturbances'],
        ['두 시험 각각 18건입니다. 한 주문에서의 복구, 우회 등 추가 판정과 짝을 이룬 두 주문의 판정을 구분합니다.',
         'Each variant has 18 trips. Completing the additional checks on one run is separate from meeting the paired response test.'],
        'reserved/combined',['mixed_baseline/combined/summary.json'])
    if case:
        current,v=case
        for tag,q,ko,en in [('mixed_baseline',load(root/'mixed_baseline/combined/summary.json'),'기준','Earlier'),('reserved',current,'변경 후','Revised')]:
            assert q['n']==18 and q['pairs']==9 and q['protocol']==sha(root/tag/'protocol.json')
            v.append(row(ko+' 추가 조건 통과',en+' additional checks',q['extra_criteria'],18))
            v.append(row(ko+' 짝 검증',en+' paired tests',q['joint_response'],9))

    case=take('dispatch',['목적지 표지만 바꾸면','A different shipping mark'],
        ['전용 시험에서 주문마다 두 개의 도착 후보를 둡니다. 먼 곳으로 가야 할 때 눈앞의 하역장을 지나쳐야 합니다.',
         'In a separate experiment each order has two potential stations. The farther orders require passing a visible alternative.'],
        'dispatch/choice',['dispatch/choice/orders.csv'])
    if case:
        q,v=case
        assert q['planned']==72 and q['pair_count']==36 and q['protocol']==sha(root/'dispatch/protocol.json')
        assert not q['plan_only'] and len(rows(root/'dispatch/choice/orders.csv'))==72
        v.extend([row('운반과 표지 확인','Delivery and mark confirmed',q['qualified_orders'],72),
                  row('가까운 하역장 통과','Closer bay bypassed',q['bypassed'],36),
                  row('두 주문의 선택 검증','Both station choices verified',q['responded'],36)])

    case=take('signals',['거리 묶음 하나가 지연되면','One delayed range group'],
        ['두 제어기의 물리 운반을 짝지었습니다. 복구에는 감지, 제동, 정지, 같은 단계의 재출발과 운반 통과가 모두 필요합니다. 지속 고착은 따로 확인했습니다.',
         'Recovery requires detection, braking, a measured stop, motion resuming in the same phase and accepted delivery. Two persistent freezes form a separate stop test.'],
        'bank_response',['bank_response/responses.csv','bank_response/pairs.csv','validation/bank_study/normal/summary.json'])
    if case:
        q,v=case
        assert q['plan']==sha(root/'validation/bank_study/plan.json') and not q['smoke'] and q['hold_credit']==0
        assert len(rows(root/'bank_response/responses.csv'))==38 and len(rows(root/'bank_response/pairs.csv'))==18
        v.append(row('개입까지 관측 일치','Matched prefixes',q['matched'],18))
        for tag,ko,en in [('reference','기존','Prior'),('inspect','이력 대조','With history')]:
            d=q['arms'][tag]
            assert d['n']==18 and d['order_complete']==sum(flag(r['accepted']) for r in joint('bank_'+tag,18))
            v.extend([row(ko+' 완주',en+' completed',d['order_complete'],18),
                      row(ko+' 복구 후 완주',en+' recovered and completed',d['recovered'],18)])
        assert q['arms']['loss']['n']==2
        v.append(row('지속 고착 뒤 정지','Held on persistent loss',q['arms']['loss']['strict_stop'],2))
        neg=load(root/'validation/bank_study/normal/summary.json')
        assert neg['transport_credit']==0 and neg['trials']==72
        v.append(row('정상 이력의 명령 일치','Same commands on reference logs',neg['unchanged'],72))

    case=take('payloads',['짐이 달라져도 주문을 고를 수 있을까','Changing the load'],
        ['TV와 식탁, 식기세척기에 같은 72방향을 적용했습니다. 앞선 TV 표의 초기 바닥 확인 시험도 여기 포함됩니다. 세 제품을 서로 다른 건물 표본으로 해석하지 않습니다.',
         'TV, gateleg table and dishwasher share 72 directions. These include the TV floor-observation study above. The three products are not independent building samples.'],
        'load_compare',['load_compare/directions.csv','load_compare/mechanics.csv','load_compare/matched.csv'])
    if case:
        q,v=case
        table=rows(root/'load_compare/directions.csv')
        assert q['attempts']==q['distinct_assignments']==216 and q['unique_directions']==len(table)==72
        assert {(r['src'],r['dst']) for r in table}==ROUTES
        for item,ko,en in [('F050','TV','TV'),('F072','접이식 식탁','Gateleg table'),('F097','식기세척기','Dishwasher')]:
            n=q['items'][item]
            assert n['directions']==72 and n['matched_first']==18 and sha(root/n['new']/'protocol.json')==n['protocol']
            assert n['finished']==sum(flag(t[item+'_complete']) for t in table)
            assert n['count_both_supported']==sum(flag(t[item+'_supported']) for t in table)
            v.append(row(ko+' 완주',en+' completed',n['finished'],72))
            v.append(row(ko+' · 두 주문 검증',en+' both orders supported',n['count_both_supported'],72))
        assert q['all_supported']==sum(flag(r['all_supported']) for r in table)
        v.append(row('세 제품 모두 검증한 방향','Supported for all products',q['all_supported'],72))

    case=take('stand',['식탁의 수령대를 다시 찾으면','Table stand search retest'],
        ['한 장비 안에서 전후를 짝지었습니다. 리눅스는 72방향, 맥은 원베일리에 도착하는 8건을 비교했습니다. 두 장비의 변경판 결과는 같은 방향이므로 합산하지 않습니다.',
         'Within-host pairs cover 72 Linux directions and eight macOS arrivals at One Bailey. The revised runs repeat the same directions on both hosts.'],
        'receiver',['validation/return_view/linux_all/paired.csv','validation/return_view/mac8/paired.csv'])
    if case:
        q,v=case
        assert q['additional_combinations']==0 and q['nominal_directions']==72
        for tag,n,os,label in [('linux',72,'Linux','table_return'),('darwin',8,'macOS','table_return_mac')]:
            m=q['matched'][tag]
            assert m['n']==n and m['physical_credit']==0 and m['full_planned_arm']
            anchor=root/'validation/return_view'/('linux_all' if tag=='linux' else 'mac8')/'paired.csv'
            paired=rows(anchor)
            assert m['pairs']==sha(anchor) and len(paired)==n
            assert m['more_time']==sum(float(r['revised_total_s'])>float(r['prior_total_s']) for r in paired)
            for before,ko,en in [('prior','기존','earlier'),('revised','변경','revised')]:
                v.append(row(os+' 짝 비교 · '+ko,os+' paired, '+en,m[before],n))
            runs=rows(root/label/'directions.csv')
            assert len(runs)==72==q['revised'][tag]['n']
            assert q['revised'][tag]['passed']==sum(flag(r['success']) for r in runs)
            v.append(row(os+' 짝 비교 · 시간 증가',os+' paired, slower',m['more_time'],n))
            v.append(row(os+' 변경판 전체',os+' all revised',q['revised'][tag]['passed'],72))

    assert len(cards)+len(missing)==16
    assert len({r['key'] for r in cards})==len(cards)
    assert all(r['values'] for r in cards)
    # The challenger below is a detector only, not a deployed controller.
    parent=root/'validation/partial_bank'
    log=load(parent/'summary.json')
    spec=load(parent/'plan.json')
    assert log['physical_credit']==spec['physical_credit']==0
    assert log['plan']==sha(parent/'plan.json') and spec['protocol']==sha(root/'contour_fresh/protocol.json')
    checks=rows(parent/'checks.csv')
    assert len(checks)==log['sampled']==log['expected']-log['missing']
    assert log['trials']==spec['cases']==72 and log['expected']==2*72*14
    assert len({(r['name'],r['stage'],r['bank']) for r in checks})==len(checks)
    assert all(r['first']!=r['second'] and r['stage'] in spec['scheduled'] for r in checks)
    assert log['signals']['ticks']==load(root/'contour_fresh/totals.json')['frames']
    table=[]
    for k in ('same','single','double'):
        q={arm:sum(flag(r[k+'_'+arm]) for r in checks) for arm in ('prior','shadow')}
        assert q==log['verdicts'][k]
        table.append(q)
    sensor=dict(table=table,frames=log['signals']['ticks'],extra=log['signals']['extra_ticks'],
            events=len(checks),missing=log['missing'],delay=int(spec['delay_ticks']*100),proof=sha(parent/'checks.csv'))
    return dict(version='1.2.25',preview=preview,panels=cards,shadow=sensor,course=course_data(root))

if __name__=='__main__':
    if not __debug__:raise RuntimeError('enable checks')
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('root',type=Path)
    p.add_argument('--preview',action='store_true')
    p.add_argument('--check',action='store_true')
    a=p.parse_args()
    data=validate(a.root,a.preview)
    output=json.dumps(data,ensure_ascii=False,indent=2)+'\n'
    if a.check:assert OUT.read_text()==output
    else:OUT.write_text(output)
    print(len(data['panels']),'standalone reports, no added combinations')
