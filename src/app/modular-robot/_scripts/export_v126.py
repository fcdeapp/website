"""Export immutable v1.2.6 measurements and a separate current display catalogue.
Run with the research environment's Python, research root and a local Drive
staging directory (see sources_v126.json). No integration or controller runs.
"""
import base64
import csv
import gzip
import hashlib
import json
from pathlib import Path
import re
import struct
import sys
import zipfile

import numpy as np

HERE = Path(__file__).resolve()
OUT = HERE.parents[4] / 'public/modular-robot/journey/v126'
OUT.mkdir(parents=True, exist_ok=True)
DATA = HERE.parents[1] / '_data'
RESEARCH, DRIVE = [Path(p).resolve() for p in sys.argv[1:3]]
ENG = RESEARCH / 'engineering/v1.2.6'
ROOT = RESEARCH / 'simulation/results/v1.2.6'
SOURCES = json.loads(HERE.with_name('sources_v126.json').read_text())
SITES = ['bangbae_grand_xi','jamsil','mokdong','apgujeong','hannam','towerpalace','olympic','onebailey','eunma']


def drive(name):
    filename, digest = SOURCES[name]
    src = DRIVE / filename
    data = (src if src.exists() else DRIVE / name).read_bytes()
    assert hashlib.sha256(data).hexdigest() == digest, filename
    return data


def rows(path):
    with path.open(encoding='utf-8-sig') as f:
        return list(csv.DictReader(f))


def number(x):
    return float(x) if x else None


def encode(x):
    return json.dumps(x, ensure_ascii=False, allow_nan=False, separators=(',', ':')).encode()


def binary(name, header, *chunks):
    data = encode(header)
    data += b' ' * (-len(data) % 4)
    with (OUT / (name+'.bin')).open('wb') as f, gzip.GzipFile(fileobj=f, mode='wb', compresslevel=5, mtime=0) as stream:
        stream.write(struct.pack('<I', len(data)))
        stream.write(data)
        for chunk in chunks:
            stream.write(chunk)


def archive_checks():
    checks = json.loads((ENG / 'SOURCES_checks.json').read_text())
    for record in [*(s['package'] for s in checks['sites'].values()), *checks['products'].values()]:
        src = RESEARCH / record['file']
        with src.open('rb') as f:
            assert hashlib.file_digest(f,'sha256').hexdigest() == record['sha256'], src


def trials():
    archive_checks()
    sys.path.insert(0, str(RESEARCH / 'simulation'))
    from modular126 import viewer
    result = json.loads((ROOT/'summary.json').read_text())
    summary = {k: result[k] for k in ('route','dry','eligible','window','bench','transfer','truck','steps','H1','dry_controller','car_end')}
    summary['version'] = '1.2.6'
    summary['sites'] = {}
    access = rows(ENG/'outdoor/profiles.csv')
    flags = 0
    for s in result['sites']:
        site = s['site']
        item = {k:s[k] for k in ('route','dry','windows','shared')}
        item['indoor'] = re.search(r'v(\d+\.\d+\.\d+)', s['indoor'])[1]
        item['access'] = []
        for i in range(1,6):
            profiles = [x for x in access if x['site']==site and int(x['truck'][:2])==i]
            slopes = [float(p['peak_grade_wheelbase_pct']) for p in profiles if p['peak_grade_wheelbase_pct']]
            warnings = sum(bool(p['first_outline']) or p['steer_exceeds_estimate']=='True'
                           or (number(p['minimum_width_delta_m']) or 0)<0 for p in profiles)
            flags += warnings
            item['access'].append(dict(total=len(profiles),warnings=warnings,grade=round(max(slopes),2) if slopes else None))
        summary['sites'][site]=item
    assert len(access)==390 and flags==100, flags
    summary['warnings']=flags
    summary['deferred'] = {r['stage']:int(r['remaining']) for r in rows(ROOT/'remaining.csv')}
    cars = {r['key']:r for r in rows(ROOT/'runs/car_end.csv')}
    accepted = {r['key']:r for r in rows(ROOT/'runs/adjudicated.csv')}
    # 0.18 retained the same base GLBs already stored in the web catalog.
    # Compare every original byte before reusing the textured parts at runtime.
    originals=json.loads((OUT.parent/'v124/catalog/index.json').read_text())['items']
    with zipfile.ZipFile(RESEARCH/'simulation/environments/source_v126/furniture/deulso_furniture_100_v0.18.zip') as products:
        files=[n for n in products.namelist() if '/models/' in n and n.endswith('/model.glb')]
        assert len(files)==100
        import zlib
        for member in files:
            i=int(member.split('/')[-2][:3])
            packed=OUT.parent/'v124/catalog'/f'{i}.bin'
            assert zlib.decompress(packed.read_bytes())==products.read(member)
    runs = []
    records = [*viewer.records(ROOT,'runs'), *viewer.records(ROOT,'truck'), *viewer.transfers(ROOT)]
    for idx,record in enumerate(records):
        raw, xml, _ = record
        d = viewer.export(record, ROOT)
        key = d['key']
        if key in accepted:
            assert d['passed'] == (accepted[key]['passed']=='True'), key
        meta = {k:d[k] for k in ('number','goal','passed','duration','mode','mass','noise','peak','tilt','human','variant')}
        meta.update(site=raw.get('site'),tyre=raw['tyre'],truck=int(raw['truck'][:2]) if 'truck' in raw else None,
                    end=[float(cars[key][k+'_mm']) for k in ('front','back','side','roof')] if key in cars else None)
        runs.append(meta)
        model = viewer.mj.MjModel.from_xml_path(str(xml))
        def finish(name):
            if name.startswith('b:lift:'):
                return 'lift'
            if name.startswith('tyre'):
                return 'tyre'
            if name.startswith(('cap','swivel')):
                return 'hub'
            if name.startswith(('caster','pad','railpad','toepad')):
                return 'rubber'
            if name.startswith('T:'):
                if 'WHEEL' in name or 'flap' in name:
                    return 'rubber'
                if any(x in name for x in ('AXLE','CHASSIS','EQUIP','JAMB','GATE')):
                    return 'drive'
                return 'body'
            if name.startswith('floor:test_dock'):
                return 'paving'
            if name.startswith('floor:'):
                return 'plate'
            if name.startswith('ramp'):
                return 'drive'
            if name.startswith(('chassis','bar','post','rail','mast')):
                return 'enamel'
            return ''
        header = {k:d[k] for k in ('n','nb','item','labels','meshes')}

        header['finishes'] = [finish(model.geom(i).name) for i in range(model.ngeom)]
        item=originals[d['number']-1]
        assert item['id']==d['number']
        # Only dress a collision proxy with a whole product if the three
        # recorded dimensions agree. Keep disassembled variants as solids.
        for order in ((0,1,2),(1,2,0),(0,2,1),(2,1,0)):
            if np.allclose(np.array(item['dims_mm'])[list(order)],np.array(d['size'])*1000,atol=.5,rtol=0):
                header['cargo']=dict(id=d['number'],origin=item['origin_mm'],order=order,height=d['size'][2])
                break
        meta['skin']='cargo' in header
        binary('run-'+str(idx),header,*(base64.b64decode(d[k]) for k in ('timeline','states','geom')))
    assert len(runs)==259
    dry = [x for x in runs if x['goal']=='car' and x['tyre']=='dry' and not x['noise']]
    assert len(dry)==60 and sum(x['passed'] for x in dry)==21
    summary['reserved'] = sum(min(x['end'])>=15 for x in dry)
    assert summary['reserved']==11
    products = {}
    matrix = {}
    for p in rows(ROOT/'product_site.csv'):
        i = int(p['id'])
        products[i] = dict(mass=number(p['mass_kg']),source=p['mass_source'],name=p['product'])
        matrix.setdefault(p['site'],{})[i] = dict(status=p['status'],gap=number(p['clearance_mm']),deferred=p['reason']=='DEFERRED')
    ladder = {}
    for row in rows(ROOT/'ladder/summary.csv'):
        ladder.setdefault(row['rig'][:2],{})[row['id']]=row['status']
    assert len(products)==100 and sum(len(x) for x in matrix.values())==900
    (OUT/'trials.json').write_bytes(encode(dict(runs=runs,matrix=matrix,products=products,ladder=ladder)))
    (DATA/'v126.json').write_text(json.dumps(summary, ensure_ascii=False, indent=2)+'\n')
    print(len(runs),'replays')


class Model:
    """Read the model's active hierarchy only, keeping geometry, PBR and transforms."""
    def __init__(self, raw):
        assert raw[:4]==b'glTF'
        n=struct.unpack_from('<I',raw,12)[0]
        self.g=json.loads(raw[20:20+n])
        self.buf=memoryview(raw)[28+n:]

    def attr(self,i):
        a=self.g['accessors'][i]
        v=self.g['bufferViews'][a['bufferView']]
        dtype=np.dtype({5126:'<f4',5125:'<u4',5123:'<u2',5121:'u1'}[a['componentType']])
        size={'VEC2':2,'VEC3':3,'VEC4':4,'SCALAR':1}[a['type']]
        data=np.ndarray((a['count'],size),dtype,self.buf,v.get('byteOffset',0)+a.get('byteOffset',0),
                        (v.get('byteStride',size*dtype.itemsize),dtype.itemsize))
        return data.astype(float)/np.iinfo(dtype).max if a.get('normalized') else data

    def parts(self):
        from scipy.spatial.transform import Rotation
        def visit(i,parent):
            node=self.g['nodes'][i]
            if 'matrix' in node:
                mat=np.array(node['matrix']).reshape(4,4).T
            else:
                mat=np.eye(4)
                if 'rotation' in node:
                    mat[:3,:3]=Rotation.from_quat(node['rotation']).as_matrix()
                mat[:3,:3]*=node.get('scale',1)
                mat[:3,3]=node.get('translation',0)
            w=parent@mat
            if 'mesh' in node:
                yield node['mesh'],w
            for child in node.get('children',[]):
                yield from visit(child,w)
        for idx in self.g['scenes'][self.g.get('scene',0)]['nodes']:
            yield from visit(idx,np.eye(4))

    def write(self,name,simplify=None):
        from PIL import Image
        from io import BytesIO
        site=name.startswith('site-')
        instances={}
        for mesh,matrix in self.parts():
            instances.setdefault(mesh,[]).append(matrix)
        chunks,draws,images=[],[],{}
        count=0
        low,high=np.full(3,np.inf),np.full(3,-np.inf)
        for i,matrices in instances.items():
            for prim in self.g['meshes'][i]['primitives']:
                if prim.get('mode',4)!=4:
                    continue  # omit survey lines and isolated inspection points
                a=prim['attributes']
                xyz=self.attr(a['POSITION'])
                ix=self.attr(prim['indices']).ravel() if 'indices' in prim else np.arange(len(xyz))
                assert len(ix)%3==0 and ix.max()<len(xyz)
                m=self.g['materials'][prim['material']] if 'material' in prim else {}
                p=m.get('pbrMetallicRoughness',{})
                color=p.get('baseColorFactor',[1,1,1,1])
                metal=p.get('metallicFactor',.08 if site else .35)
                rough=p.get('roughnessFactor',.72 if site else .44)
                rgb=None
                if 'COLOR_0' in a:
                    rgb=self.attr(a['COLOR_0'])[:,:3].astype(float)
                    if rgb.max()>1: rgb/=255
                if 'baseColorTexture' in p and 'TEXCOORD_0' in a:
                    # Bake the facade palette into vertices, never ship source atlases.
                    image=self.g['textures'][p['baseColorTexture']['index']]['source']
                    if image not in images:
                        v=self.g['bufferViews'][self.g['images'][image]['bufferView']]
                        off=v.get('byteOffset',0)
                        images[image]=np.asarray(Image.open(BytesIO(self.buf[off:off+v['byteLength']])).convert('RGB'))
                    im=images[image]
                    u,v=(self.attr(a['TEXCOORD_0']).clip(0,1)*[im.shape[1]-1,im.shape[0]-1]).round().astype(int).T
                    rgb=(im[v,u]/255.)**2.2
                normals=self.attr(a['NORMAL']) if 'NORMAL' in a else None
                if simplify is not None:
                    xyz,ix,normals,rgb=simplify(xyz,ix,normals,rgb)
                    if not len(ix):
                        continue
                mats=np.asarray(matrices)
                corners=np.array(np.meshgrid(*zip(xyz.min(0),xyz.max(0)))).reshape(3,-1)
                box=mats[:,:3,:3]@corners+mats[:,:3,3:4]
                low=np.minimum(low,box.min((0,2)))
                high=np.maximum(high,box.max((0,2)))
                normal=normals is not None
                chunks.extend([mats.astype('<f4').tobytes(),xyz.astype('<f4').tobytes(),ix.astype('<u4').tobytes()])
                if normal:
                    chunks.append(normals.astype('<f4').tobytes())
                if rgb is not None:
                    chunks.append(np.column_stack([rgb.clip(0,1)*255,np.full(len(rgb),255)]).round().astype('u1').tobytes())
                pad='pad' if self.g['meshes'][i].get('name','').endswith('pad_part') else ''
                draws.append([len(mats),len(xyz),len(ix),normal,rgb is not None,color,metal,rough,pad])
                count+=len(ix)//3*len(mats)
        assert count and np.isfinite(low).all()
        binary(name,dict(draws=draws,lo=low.tolist(),hi=high.tolist()),*chunks)
        print(name,count,len(draws),np.round(high-low,2))


def catalog():
    from io import BytesIO
    with zipfile.ZipFile(BytesIO(drive('f.zip'))) as f:
        folder='deulso_furniture_100_v0.19_viewer/'
        metadata=json.loads(f.read(folder+'data/configurations.json'))
        products=[]
        for item in metadata:
            key=item['key']
            assert re.fullmatch(r'F\d{3}[\w-]*',key)
            orbit=f.read(folder+'orbit/'+key+'.js').decode()
            payload=base64.b64decode(orbit.split("'")[3],validate=True)
            buf=gzip.decompress(payload)
            n,l=struct.unpack_from('<II',buf)
            assert len(buf)==8+n*10+4*l and np.frombuffer(buf,'<u4',offset=8+10*n).max()<n
            (OUT/(key+'.bin')).write_bytes(payload)
            products.append({k:item[k] for k in ('key','id','sku','name','category','primary','state','state_ko','width_mm','depth_mm','height_mm','mass_kg','mass_is_estimate')})
        assert len(products)==147 and sum(x['primary'] for x in products)==100
    data=b''.join(drive('t.00'+str(i)) for i in range(1,4))
    assert hashlib.sha256(data).hexdigest()=='20ea183b814fd3c06f1b6cbac95f11ccf2f5588148af0d17d83060ff837cff03'
    with zipfile.ZipFile(BytesIO(data)) as f:
        folder='deulso_fleet_v0.9.0/'
        fleet=[]
        for v in csv.DictReader(f.read(folder+'vehicle_index.csv').decode('utf-8-sig').splitlines()):
            truck={'name':v['vehicle']}
            for pose in ('transport','deployed'):
                truck[pose]=[round(float(v[pose+'_all_'+axis+'_mm'])) for axis in 'XYZ']
                Model(f.read(folder+v['id']+'/'+pose+'.glb')).write(pose+v['id'][1])
            fleet.append(truck)
    (OUT/'catalog.json').write_bytes(encode(dict(products=products,fleet=fleet)))
    for file in sorted((ENG/'cad').glob('*.glb')):
        Model(file.read_bytes()).write(file.stem)


def sites():
    from io import BytesIO
    for n,slug in enumerate(SITES,1):
        if n==1:
            with zipfile.ZipFile(BytesIO(drive('s1.zip'))) as f:
                raw=f.read(next(k for k in f.namelist() if k.endswith('/bangbae_v056_site.glb')))
        else:
            raw=drive(f's{n}.glb')
        Model(raw).write('site-'+slug)



def seoul():
    """Project the city mesh into the existing Web Mercator road frame.
    Bake hillshade, roof heights and water. Keep horizontal and vertical scale equal.
    """
    from io import BytesIO
    from PIL import Image
    from scipy.spatial import cKDTree
    from scipy.ndimage import gaussian_filter, map_coordinates
    with zipfile.ZipFile(BytesIO(drive('city.zip'))) as f:
        model=Model(f.read(next(n for n in f.namelist() if n.endswith('.glb'))))
        (OUT/'attribution.txt').write_bytes(f.read(next(n for n in f.namelist() if n.endswith('LICENSES_AND_ATTRIBUTION.md'))))
    groups=model.g['meshes']
    terrain=model.attr(groups[0]['primitives'][0]['attributes']['POSITION'])
    # Use the native grid for the city model. Heights for gaps outside the
    # administrative boundary are clipped by the source terrain triangles.
    h,w=720,900
    grid=np.mgrid[0:h,0:w].reshape(2,-1).T[:,::-1]*42.-[18900,15120]
    tree=cKDTree(terrain[:,[0,2]])
    dist,idx=tree.query(grid)
    valid=dist.reshape(h,w)<42
    heights=terrain[idx,1].reshape(h,w)
    base=heights.copy()
    land=np.zeros((h,w),dtype='u1')
    for i,m in enumerate(groups[1:],1):
        for p in m['primitives']:
            v=model.attr(p['attributes']['POSITION'])
            x,y=((v[:,[0,2]]+[18900,15120])/42).round().astype(int).T
            ok=(x>=0)&(x<w)&(y>=0)&(y<h)
            x,y=x[ok],y[ok]
            if i>=10:
                np.maximum.at(heights,(y,x),v[ok,1])
            else:
                land[y,x]=1 if i<4 else 2
    # A textured elevation surface, not collision geometry.
    shade=np.stack([heights,base,land,valid],-1).astype('<f4')
    binary('seoul',dict(w=w,h=h,step=42),shade.tobytes())
    W,H=2800,4200
    longitude=((np.arange(W)/700+3491)/4096*360-180)
    latitude=np.degrees(np.arctan(np.sinh(np.pi*(1-2*(np.arange(H)/700+1584)/4096))))
    east=(longitude-126.978)*88350
    south=(37.5665-latitude)*110989
    yy,xx=np.gradient(gaussian_filter(base,1.2),42)
    relief=(np.clip((xx+yy)*.95,-.46,.46)-.12*np.minimum(1,base/300)-np.clip((heights-base)*.002,0,.115))
    relief[~valid]=0
    frame=map_coordinates(relief,np.meshgrid((south+15120)/42,(east+18900)/42,indexing='ij'),order=1)
    image=Image.fromarray(np.uint8(np.clip(164+frame*265,0,255)))
    image.save(OUT/'relief.webp',quality=91)



def electrical():
    from PIL import Image
    import xml.etree.ElementTree as ET
    src=RESEARCH/'electronics/v1.2.6'
    report=json.loads((src/'verification.json').read_text())
    assert report['version']=='1.2.6' and report['status']=='HOLD'
    assets=OUT/'hardware'
    assets.mkdir(exist_ok=True)
    wires=rows(src/'harness.csv')
    links=rows(src/'system_harness.csv')
    assert len(wires)==688 and len(links)==436
    types=['pod','monitor','encoder','df1','h1_base','h1_arm','h1_aux']
    for kind in types:
        svg,=(src/kind).glob('*.svg')
        root=ET.parse(svg).getroot()
        for e in root.iter():
            assert e.tag.split('}')[-1] not in ('script','foreignObject','image')
            assert not any(k.split('}')[-1].startswith('on') or k.endswith('href') for k in e.attrib)
        ET.register_namespace('', 'http://www.w3.org/2000/svg')
        (assets/(kind+'.svg')).write_bytes(ET.tostring(root,encoding='utf-8'))
        Image.open(svg.with_suffix('.png')).save(assets/(kind+'.webp'),quality=94)
    # Render enclosure views with the site finish library in render_v126.py.
    def extract(items,columns):
        return [[row[k] for k in columns.split()] for row in items]
    (assets/'wiring.json').write_bytes(encode(dict(
        pins=extract(wires,'board site header pin net remote_endpoint return_net population'),
        links=extract(links,'id site source sink function applies'))))



def aerial():
    """Simplify the nine current site meshes for the short road transitions.
    Keep the full GLB-derived models in the separate inspection view.
    """
    for slug in SITES:
        data=gzip.decompress((OUT/('site-'+slug+'.bin')).read_bytes())
        n=struct.unpack_from('<I',data)[0]
        meta=json.loads(data[4:n+4])
        offset=n+4
        def read(count,kind='<f4'):
            nonlocal offset
            a=np.frombuffer(data,dtype=kind,count=count,offset=offset)
            offset+=a.nbytes
            return a
        points,indices,colors=[],[],[]
        start=0
        for k,n,l,norm,rgb,color,metal,rough,*_ in meta['draws']:
            mats=read(16*k).reshape(k,4,4)
            xyz=read(n*3).reshape(n,3)
            ix=read(l,'<u4').reshape(-1,3)
            if norm: read(n*3)
            tint=read(n*4,'u1').reshape(n,4)[:,:3]/255 if rgb else 1
            if color[3]<.18: continue
            # Use twice the face area as a conservative distant-view filter.
            p=xyz[ix]
            area=np.linalg.norm(np.cross(p[:,1]-p[:,0],p[:,2]-p[:,0]),axis=1)
            cutoff={"eunma":1.35, "bangbae_grand_xi":.35, "apgujeong":.35}.get(slug,.05)
            keep=area*max(np.linalg.norm(mats[:,:3,:3],axis=1).max()**2,1.e-10)>cutoff
            if not keep.any():continue
            picked,faces=np.unique(ix[keep].ravel(),return_inverse=True)
            faces=faces.reshape(-1,3)
            rgb8=np.uint8(np.clip(tint*np.array(color[:3])*255,0,255))
            shades=rgb8[picked] if rgb else np.broadcast_to(rgb8,(len(picked),3))
            for mat in mats:
                loc=xyz[picked]@mat[:3,:3].T+mat[:3,3]
                points.append(loc[:,[0,2,1]]*[1,-1,1])
                indices.append(faces+start)
                colors.append(shades)
                start+=len(picked)
        pts=np.concatenate(points)
        # Weld only points in the same 10 cm cell with the same palette.
        rgb=np.concatenate(colors)
        cell=np.column_stack([np.round(pts*10),rgb]).astype('<i4')
        _,unique,inv=np.unique(np.ascontiguousarray(cell).view('V24').ravel(),return_index=True,return_inverse=True)
        faces=inv.ravel()[np.concatenate(indices)]
        faces=faces[(faces[:,0]!=faces[:,1])&(faces[:,1]!=faces[:,2])&(faces[:,2]!=faces[:,0])]
        p=pts[unique].astype('<f4')
        binary('aerial-'+slug,dict(n=len(p),l=faces.size),p.tobytes(),faces.astype('<u4').tobytes(),rgb[unique].tobytes())
        print(slug,len(p),len(faces),p.min(0),p.max(0))


if __name__=='__main__':
    for action in (trials,catalog,sites,seoul,electrical,aerial):
        if action.__name__ in sys.argv or len(sys.argv)==3:
            action()
