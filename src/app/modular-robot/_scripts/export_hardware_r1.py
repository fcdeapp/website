"""Export only R1 display meshes, public drawings and the static review numbers.

python3 src/app/modular-robot/_scripts/export_hardware_r1.py /path/to/study1226/hardware
Requires the local CAD exports and the site's installed Sharp dependency.
No source STEP, routing, paths, experiment files, credentials or camera logs enter this projection.
"""
import argparse,csv,json,hashlib,gzip,subprocess,io
from pathlib import Path
import numpy as np
from export_assembly_meshes import Plate
U=Path(__file__).resolve().parent.parent
B=U.parents[2]
D=B/'public/modular-robot/journey/hardware1226'
ORDER=('carrier','pod','joint','box','wiring','pickup','under')
def read(p):return json.loads(p.read_bytes())
def digest(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def csvrows(p):
    with p.open(newline='') as f:return list(csv.DictReader(f))
def keep(k,name,row):
    n=row['n']
    if k in ('carrier','pickup','under'):
        if name=='U0_pod':
            return (n.startswith(('R1_motor_panel','R1_pan','fixed_ring','locator','swivel')) or
              n.endswith(('_T01','_H01','_P01','_F01','_caster50','_spindle')))
        if name=='U0_cassette':return row['g'] in ('Tray','Cover','Wiring','Fasteners')
    return True
def box(v):
    v=np.array(v)
    low=v.min(axis=0);high=v.max(axis=0)
    # Keep only the package envelope for purchased electronics, not detailed library assets.
    side=[(0,2,3,1),(4,5,7,6),(0,1,5,4),(2,6,7,3),(0,4,6,2),(1,3,7,5)]
    points=np.array([[x,y,z]for z in (low[2],high[2])for y in (low[1],high[1])for x in (low[0],high[0])])
    v=np.concatenate([points[list(ind)] for ind in side])
    f=[[4*i+a for a in t]for i in range(6)for t in ((0,1,2),(2,3,0))]
    return v,f
def board(n,row):
    if n=='U0_cassette' and row['g'] in ('HOLD_IO','FRAME_IO') and '_PCB' not in row['n']:return True
    return n=='U0_pod' and row['g']=='Retained_POD_IO' and row['c'] in ('white','ink','board')
def main(h):
    data=h/'cad';vdir=h/'validation'
    D.mkdir(exist_ok=True,parents=True)
    files={k:read(data/(k+'.json')) for k in ('U0_frame','U0_pod','U0_cassette','F050_reference')}
    layout=read(data/'views.json')
    check=read(vdir/'blender.json')
    assert check['sha256']==digest(h/'DEULSO_U0_1225_R1.blend')
    views={}
    for m in layout['views']:
        k=m['id'];assert k in ORDER and k not in views
        assert check['views'][k]['visible_parts']==len(m['parts'])
        plate=Plate(None,m['eye'])
        for i,(name,index,tag,offset) in enumerate(m['parts']):
            row=files[name][index]
            if not keep(k,name,row):continue
            vert,face=(box(row['v']) if board(name,row) else (row['v'],row['f']))
            plate.mesh(str(i),vert,face,layout['palette'][row['c']],placement=offset)
        body=plate.encode()
        out=D/(k+'.bin')
        out.write_bytes(gzip.compress(body,compresslevel=7,mtime=0))
        views[k]={'bytes':out.stat().st_size,'sha256':digest(out),'parts':len(plate.positions)}
        print(k,views[k]['parts'],views[k]['bytes'],flush=True)
    assert tuple(views)==ORDER
    script="""const sharp=require('sharp');
    (async()=>{ for(const [pn,q] of JSON.parse(process.argv[1])){
        const im=sharp(pn);
        const {width,height}=await im.metadata();
        if(width<800||height<800) throw Error('Missing source resolution');
        await im.webp({quality:91,effort:5}).toFile(q);
    }})().catch(e=>{console.error(e);process.exitCode=1})"""
    subprocess.run(['node','-e',script,json.dumps([[str(h/'renders'/(a+'.png')),str(D/(a+'.webp'))]
                  for a in (*ORDER,'hold_io','frame_io')])],cwd=B,check=True)
    for k,v in views.items():
        v['poster']=digest(D/(k+'.webp'))
    boards=read(vdir/'boards.json')
    for row in boards['board_variants'].values():
        assert all(row[i]==0 for i in ('erc','drc','unconnected','parity'))
    opt=read(vdir/'optics.json')
    assert opt['sha'][next(p for p in opt['sha'] if p.endswith('.blend'))]==check['sha256']
    z=[read(vdir/('installed_'+p+'.json'))for p in ('pickup','loaded')]
    assert all(not x['overlap_mm3'] for x in z)
    def pairs(k):
        tab=csvrows(vdir/('witness_'+k+'.csv'))
        return {tuple(row[c] for c in ('pair','pitch_deg','roll_deg','yaw_deg','jack_mm')):float(row['overlap_mm3'])>.0001 for row in tab}
    a,b=pairs('initial'),pairs('revised')
    assert a.keys()<=b.keys() and not any(b.values())
    arm=next(x for x in csvrows(vdir/'section.csv')if x['case']=='target200_75pct_1p5' and x['section']=='taper')
    out=dict(revision='1.2.25-R1',scope='static CAD and electrical checks',motionTest=False,orderReleased=False,views=views,
        electronics=dict(boards=list(boards['board_variants']),channels=len(csvrows(h/'interfaces/receivers.csv')),
           sizeMm=boards['board_outline_mm'],kicad=boards['kicad'],bends=read(vdir/'board_fit.json')['first_bends']),
        fit=dict(paired=len(a),before=sum(a.values()),after=sum(b[q]for q in a),extra=len(b)-len(a),
            pickupGap=z[0]['pad_gap_mm']['P_pad'],lift=z[1]['jack_mm'],clearance=z[1]['foot_clearance_mm']),
        visibility=dict(empty=opt['empty']['intercepted'],emptyN=opt['empty']['total'],loaded=opt['loaded']['intercepted'],
              baseN=opt['loaded']['emitted']['base'],base=opt['loaded']['returns']['base'],fanN=sum(opt['loaded']['emitted']['fan'+str(i)]for i in [7,12,16])),
        structural=dict(assumedSupportN=round(float(arm['support_N'])),jackLimitN=1050))
    (D/'review.json').write_text(json.dumps(out,indent=2)+'\n')
    (U/'_data'/'hardware-r1.json').write_bytes((D/'review.json').read_bytes())
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('folder',type=Path);main(p.parse_args().folder.resolve())
