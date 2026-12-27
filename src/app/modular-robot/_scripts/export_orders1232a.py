"""Read the two separate final-controller simulation orders, independently of
the initial 72 routes. Run with ./study1232a/py from the research checkout.
The shared encoder produces anonymized display data and checks the scene hash.
"""
import gzip
import json
from pathlib import Path
import struct
import sys
import tempfile

HERE=Path(__file__).resolve()
ROOT=Path.cwd().resolve()
SOURCE=ROOT/'study1232a/final'
BATCH=ROOT/'study1232a/runs/final'
OUT=HERE.parents[4]/'public/modular-robot/journey/orders-v1232a'
sys.path[:0]=[str(SOURCE),str(SOURCE/'nav'),str(ROOT/'study1232/report')]
import run
from world import estate,kit,truck,actors
original=tuple(sys.path)
import web
sys.path[:]=original
from export_move1232a import scene, overview, VERSION

if not __debug__ or run.stamp()!=run.read(BATCH/'plan.json')['source']:
    raise ValueError('Wrong final source')
web.build=scene


def order(key):
    directory=BATCH/key/'final'
    ticket=run.read(directory/'order.json')
    tape=directory/'tape'
    app=ticket['app']
    meta=run.read(tape/'run.json')
    if (ticket['arm']!='final' or ticket['case']!=key or not app['sim_only']
            or ticket['files']!=run.sumfile(tape/'files.sha256.json')
            or ticket['sources']['policy']!=meta['source_sha256']
            or meta['source_sha256']!=run.read(BATCH/'plan.json')['source']):
        raise ValueError('Mismatched receipt')
    score=run.integrity(tape,meta['case'],meta['source_sha256'],False)
    if not score['simulated'] or (key=='complete' and (not score['success'] or app['units']!=['placed']*6)):
        raise ValueError('The simulated order was not delivered')
    if key=='moving' and not (score['halt_checked'] and score['termination']=='stopped_from_app'):
        raise ValueError('Unexpected app stop')
    name='order-'+key
    with tempfile.TemporaryDirectory() as scratch:
        note=web.export(tape,Path(scratch))
        raw=gzip.decompress((Path(scratch)/note['file']).read_bytes())
    size,=struct.unpack_from('<I',raw)
    header=json.loads(raw[4:4+size])
    if header['name']!='tape' or header['model']!=meta['model_sha256']:
        raise ValueError('Wrong model')
    header.update(version=VERSION,name=name)
    text=json.dumps(header,ensure_ascii=False,separators=(',',':')).encode()
    text+=b' '*(-len(text)%4)
    OUT.mkdir(exist_ok=True,parents=True)
    dest=OUT/(name+'.bin')
    dest.write_bytes(gzip.compress(struct.pack('<I',len(text))+text+raw[4+size:],mtime=0))
    case=dict(meta['case'],name=name,expect='deliver' if key=='complete' else 'stop')
    # A stop on a new operator command is not a stair stop in the initial protocol.
    row=overview(dict(case,expect='deliver'),score,dest)
    if key=='moving':
        row.update(expected='operator',matched=True)
    return dict(run=row,events={k:v for k,v in app['events'].items() if k in ('pause','resume','stop','dispatch')},
                requests=app['accepted'], missed=app['missed'],kg=header['load']['kg'],
                total=round(header['load']['total'],2),units=len(app['units']))


if __name__=='__main__':
    orders={k:order(k) for k in ('moving','complete')}
    data=dict(source=run.stamp(),**orders)
    (HERE.parents[1]/'_data/orders1232a.json').write_text(
        json.dumps(data,ensure_ascii=False,allow_nan=False,separators=(',',':'))+'\n')
