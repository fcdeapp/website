"""Derive public, quantized dry-fit views from the local R1 and R2 CAD exports.

python src/app/modular-robot/_scripts/export_transport_assembly.py /path/to/modular-robot [--check]
Read-only with respect to the CAD. No dynamics, new geometry or hardware changes.
"""
import argparse
import gzip
import hashlib
import json
from pathlib import Path

import numpy as np

from export_assembly_meshes import Plate

OUT = Path(__file__).resolve().parents[4] / 'public/modular-robot/journey/assembly-r2'
BLUE = '3878BA'
R2 = {
    'frame': ('cad/R2_travel', (-.97, 1.4, .92)),
    'ground': ('post/R2_ground_long', (1.25, -.57, .36)),
    'roller': ('post/R2_roller_long', (1.25, -.57, .44)),
    'key': ('keyDrive/R2_key_182', (-.82, 1.1, .78)),
    'pad': ('cap/R2_pad_free', (.81, -.84, .68)),
    'dock': ('cad/R2_dock', (-.82, 1.26, .96)),
    'travel': ('cad/R2_travel', (-1.2, 1.05, .63)),
    'transfer': ('cad/R2_transfer', (.84, 1.66, .66)),
    'aboard': ('cad/R2_aboard', (-.76, 1.2, .95)),
}

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('repo', type=Path)
    parser.add_argument('--check', action='store_true')
    a = parser.parse_args()
    records = {}
    def store(name, data):
        if a.check:
            assert (OUT/name).read_bytes() == data, name
        else:
            OUT.mkdir(exist_ok=True, parents=True)
            (OUT/name).write_bytes(data)
    def save(key, plate, files, parts):
        mesh = plate.encode()
        # Fix gzip OS and time to allow comparisons across development platforms.
        blob = bytearray(gzip.compress(mesh, compresslevel=7, mtime=0))
        blob[9] = 255
        store(key+'.bin', blob)
        records[key] = {'source': {f.name:hashlib.sha256(f.read_bytes()).hexdigest() for f in files},
                        'parts':parts, 'meshSha256':hashlib.sha256(mesh).hexdigest()}
    def add(p, name, r, color, offset=(0,0,0)):
        i = np.asarray(r['i'] if 'i' in r else r['f']).reshape(-1,3)
        assert len(i) and i.min() >= 0 and i.max() < len(r['v'])
        assert len(color) == 6
        p.mesh(name, r['v'], i, color, shift=offset)

    cad = a.repo/'study1226/hardware/cad'
    pod = cad/'U0_pod.json'
    colors = cad/'views.json'
    palette = json.loads(colors.read_bytes())['palette']
    rows = json.loads(pod.read_bytes())
    for key in ['axle','drives','cover']:
        p = Plate(None, (1., .59, .57) if key=='axle' else (.61, -.94, 1.45))
        count = 0
        for r in rows:
            n, kind = r['n'], r['g']
            if kind == 'Retained_POD_IO':
                continue
            offset = (0,0,0)
            color = palette[r['c']]
            if key=='axle':
                if kind!='Carrier_reference' or not n.startswith('L_') or n in ('L_caster50','L_spring_gauge','L_belt'):
                    continue
                # Pull wheel and end plate along their common axis. No re-scaling.
                d = {'T01':60,'H01':60,'K01':60,'P01':93,'F01':112}.get(n[2:],0)
                offset = (0,d,0)
                if '_6004_' in n:
                    color = BLUE
            elif key=='drives':
                if kind not in ('Drive','Carrier_reference') or n in ('swivel','locator'):
                    continue
                if kind=='Drive' and ('BLF02AG' in n or 'PAG27' in n):
                    color = BLUE
            else:
                if kind=='Shield':
                    offset = (0,0,64)
                    color = BLUE
            add(p,n,r,color,offset)
            count += 1
            if key=='cover' and kind=='Shield':
                p.arrow(n)
        if key=='axle':
            p.arrow(source=(0,164,50),dest=(0,100,50),trim=.04)
        save(key,p,[pod,colors],count)

    for key, (filename,eye) in R2.items():
        path = a.repo/'study1227/design'/(filename+'.json')
        p = Plate(None,eye)
        count = 0
        for row in json.loads(path.read_bytes()):
            name = row['name']
            # Frame only, before fitting the moving post assemblies, batteries and keys.
            if key=='frame' and not name.startswith(('fixed__front_tie_', 'fixed__backbone_','fixed__slide_guide_','fixed__key_slide_')):
                continue
            color = row['c']
            if ((key=='frame' and '__front_tie_' in name) or
                (key in ('ground','roller') and ('__rack_' in name or 'pinion__' in name)) or
                (key=='pad' and 'head__' in name) or
                (key in ('key','dock') and name.startswith(('linear__','key__','receiver__')))):
                color = BLUE
            add(p,name,row,color)
            count += 1
        save(key,p,[path],count)
    store('views.json', (json.dumps({'units':'m','cadUnits':'mm','scope':'assembly views only','views':records},
                                   indent=2,sort_keys=True)+'\n').encode())
    print(len(records),'assembly views,',sum(r['parts'] for r in records.values()),'part instances')

if __name__=='__main__':
    main()
