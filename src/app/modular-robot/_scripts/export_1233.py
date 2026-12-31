"""Export public measurements from the four frozen review folders. No sensor payloads or source paths."""
import array, base64, csv, json, sys
from pathlib import Path

A, B, C, D = map(Path, sys.argv[1:])  # A/review, B/release_metrics, C/review, D/results
root = Path(__file__).resolve().parents[1]
out = root.parents[2] / 'public/modular-robot/trials-1233'
out.mkdir(parents=True, exist_ok=True)

def read(path):
    with path.open(encoding='utf-8-sig') as f:
        return list(csv.DictReader(f))

def save(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, allow_nan=False, separators=(',', ':'))+'\n')

def public(name, rows):
    with (out / (name+'.csv')).open('w', encoding='utf-8-sig',newline='') as f:
        writer = csv.DictWriter(f, rows[0].keys(),lineterminator='\n')
        writer.writeheader()
        writer.writerows(rows)

def values(row, fields):
    return {k:round(float(row[k]), 4) for k in fields.split()}

def keyed(rows):
    result = {int(x['order']):x for x in rows}
    assert len(result)==len(rows)
    return result

def mm(v):
    return round(float(v),3)

def replay(run, phases):
    text=(A/'traces'/ (run['id']+'.js')).read_text()
    trace=json.loads(text.split('(',1)[1].rstrip(');\n '))
    assert trace['id']==run['id'] and trace['n']==int(run['frames'])==int(phases[-1]['end'])
    data=array.array('i')
    data.frombytes(base64.b64decode(trace['poses']))
    if sys.byteorder!='little':
        data.byteswap()
    cols=trace['columns']
    assert len(data)==trace['n']*len(cols)
    idx=[cols.index(k) for k in ['x','y','yaw','loadX','loadY','loadYaw']]
    steps=[]
    for ph in phases:
        start,end=int(ph['begin']),int(ph['end'])
        assert trace['dictionary']['phase'][data[start*len(cols)+cols.index('phase')]]==ph['phase']
        steps.append(dict(name=ph['phase'],start=start,end=end,**values(ph,'path_m peak_jack_N min_base_mm over100'),
                          points=[[i]+[data[i*len(cols)+j] for j in idx] for i in sorted(set(range(start,end,10))|{end-1})]))
    save(out/(run['item']+'.json'),dict(key=run['item'],steps=steps,
        frame=[round(v*1000) for v in trace['frame'][:2]],cargo=[round(v*1000) for v in trace['size'][:2]],
        maps=[l['polygons'] for l in trace['layers']]))

runs=sorted(read(A/'tables/trials.csv'),key=lambda r:r['item'])
phases=read(A/'tables/phases.csv')
base=keyed([r for r in runs if r['order']])
survey=read(A/'tables/grid.csv')
assert len(runs)==62 and len(survey)==936 and len(base)==9
assert {(r['src'],r['dst'],r['load']) for r in survey if r['decision']=='simulation_only'}=={(r['origin'],r['destination'],r['load']) for r in runs}
trips=[]
for r in runs:
    assert r['status'] in ['pass','fail'] and int(r['rechecked'])==1
    trips.append(dict(id=r['item'],load=r['load'],origin=r['origin'],destination=r['destination'],seed=r['seed'],
                      placement_mm=mm(r['placement_mm']) if r['status']=='pass' else None,status=r['status'],
                      **values(r,'seconds robot_path_m truck_path_m slip_mm peak_line_N physical_steps late_count raw_first_settling_loss_ms wheel_loss_ms bad_contacts')))
    replay(r,[p for p in phases if p['id']==r['id']])
public('a',trips)
public('screen',[{k:r[k] for k in ['src','dst','load','label','decision','margin_mm']} for r in survey])
b=keyed([r for r in read(B/'missions.csv') if r['tag'].startswith('face33_')])
c=keyed(read(C/'transport.csv'))
versions=['r18','r19b','r19c']
d=[keyed(read(D/'nominal'/(v+'_all')/'routes.csv')) for v in versions]
pairs=keyed(read(B/'pairs.csv'))
spans=read(B/'phase_spans.csv')
orders=[]
for n,r in sorted(base.items()):
    br,cr=b[n],c[n]
    def signature(row, fields):
        return tuple(row[k] for k in fields.split())
    key=signature(r,'origin destination load seed')
    assert key==signature(br,'origin target kit seed')==signature(cr,'result.case.src result.case.dst kit seed')
    assert all(key==signature(v[n],'from_site to_site kit seed') for v in d)
    assert br['termination']=='finish_signal' and cr['result.delivered']=='True'
    def placement(x,done):
        return mm(x['placement_mm']) if done else None
    series=[placement(v[n],v[n]['delivered']=='True') for v in d]
    orders.append(dict(id=n,load=r['load'],origin=r['origin'],destination=r['destination'],
        mm=[placement(r,r['status']=='pass'),mm(br['placement_mm']),mm(cr['result.score.placement_mm']),series[2]],
        earlier=series[:2],pad=mm(cr['result.mechanics.pad_min_mm']),outside=int(cr['pads.excess_001_mm.ms']),
        duration=[float(r['seconds']),float(br['seconds']),float(cr['result.score.time_s']),float(d[-1][n]['transport_seconds'])],
        strap=values(br,'max_truck_N min_truck_N slip_mm max_jack_N peak_torque_Nm over_100ms'),
        prior=values(pairs[n],'reference_own_intrusion_mm candidate_own_intrusion_mm reference_placement_mm candidate_placement_mm delta_seconds') if n in pairs else None,
        stages=[dict(name=p['phase'],**values(p,'exposure_s peak_Nm jack_N over_100ms')) for p in spans if p['tag']==br['tag']],
        wheels=values(d[-1][n],'episodes longest_ms pair_loss_ms placement_deg')))
save(root/'_data/orders1233.json',orders)
public('orders',[dict(order=r['id'],load=r['load'],origin=r['origin'],destination=r['destination'],
    **dict(zip(['A_mm','B_mm','C_mm','D_R19c_mm','D_R18_mm','D_R19b_mm'],r['mm']+r['earlier'])),
    **dict(zip(['A_elapsed_s','B_elapsed_s','C_elapsed_s','D_R19c_elapsed_s'],r['duration'])),C_pad_mm=r['pad'],C_overhang_gt_0_01_ms=r['outside'],**r['strap']) for r in orders])
public('b-phases',[dict(order=r['id'],**p) for r in orders for p in r['stages']])
def match(r):
    return tuple(r[k] for k in ('controller','id','event','tag'))
settle={match(r):r for r in read(C/'settling.csv')}
faults=[]
for r in read(C/'braking.csv'):
    s=settle[match(r)]
    assert s['candidate.source']==r['candidate.source']
    faults.append(dict(controller=r['controller'],scene=r['id'],event=r['event'],module=r['module'],cut_ms=r['cut_ms'],
                  g7f_mm=round(float(r['previous.peak_mm']),6),peak_mm=round(float(r['candidate.peak_mm']),6),
                  g7f_ms=int(s['previous.settle_ms']),settled_ms=int(s['candidate.settle_ms'])))
assert len(faults)==208
public('c-stops',faults)
brakes=[]
for r in sorted(read(D/'braking/secured/all1/summary.csv'),key=lambda r:int(r['order'])):
    brakes.append(dict(order=int(r['order']),line=int(r['line']),passed=r['stopped']=='True',
        mm=round(float(r['frame_max_displacement_mm']),2),**{k:mm(r[k+'_peak_last_3000_mm_s']) for k in ['frame','parcel','truck']}))
public('d-braking',[dict(order=r['order'],line=r['line'],passed=r['passed'],frame_mm=r['mm'],frame_mm_s=r['frame'],cargo_mm_s=r['parcel'],truck_mm_s=r['truck']) for r in brakes])
incidents=read(D/'report/incidents/r19c/index.csv')
public('d-incidents',[{k:r[k] for k in ['kind','name','group','met','termination','arrival','failed']} for r in incidents])
assert len(incidents)==53 and sum(r['met']=='True' for r in incidents)==49
save(root/'_data/trials1233.json',dict(trips=trips,brakes=brakes))
