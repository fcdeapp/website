"""Pin the v0.19 web catalogue and the v0.20.0 F042 material delta.
No original data is edited. Prepare the corrected web GLB, and bind each
legacy viewer state by both its compressed and decoded hash. No pose swap.
python export_furniture020.py path/to/v019.zip path/to/correction.zip
"""
import hashlib,json,zipfile,zlib,gzip,sys
from pathlib import Path
def sha(b):return hashlib.sha256(b).hexdigest()
def split(b):
    assert b[:4]==b'glTF'
    at=20+int.from_bytes(b[12:16],'little')
    return json.loads(b[20:at]),b[at:]
def main(base,fix):
    root=Path(__file__).resolve().parents[4]/'public/modular-robot'
    j=root/'journey'
    out=j/'furniture020'
    out.mkdir(exist_ok=True)
    basehash=hashlib.file_digest(base.open('rb'),'sha256').hexdigest()
    archive=sha(fix.read_bytes())
    with zipfile.ZipFile(base) as b,zipfile.ZipFile(fix) as z:
        assert z.testzip() is None
        idx=json.loads((j/'v124/catalog/index.json').read_text())['items']
        states=json.loads((j/'v1220/state-finishes.json').read_text())['states']
        files={int(s.split('/')[-2][:3]):s for s in b.namelist() if '/models/' in s and s.endswith('/model.glb')}
        assert len(files)==100 and len(idx)==100
        for row in idx:
            i=row['id']
            model=b.read(files[i])
            assert model==zlib.decompress((j/f'v124/catalog/{i}.bin').read_bytes()),i
            assert sha(model)==row['glb_sha256'],i
        override=json.loads(z.read('F042-material-override.json'))
        assert override['canonical_form']=='F042' and override['product_sku']==next(p['sku']for p in idx if p['id']==42)=='W17KTA'
        mat=override['materials']['la_spaceblack']
        assert not mat['use_texture'] and not mat['grain'] and mat['texture'] is None
        binding=dict(sku='W17KTA',id=42,version='0.20.0',base='0.19',source=archive,catalog=basehash,
            modelsChecked=len(files),slot='la_spaceblack',finish=dict(family=mat['family'],rgb=mat['rgb'],
            metalness=mat['metalness_visual_assumed'],roughness=mat['roughness_visual_assumed'],grain=False),states={})
        for key,pin in override['targets'].items():
            a=files[42] if key=='F042' else next(n for n in b.namelist()if n.endswith('/glb/'+key+'.glb'))
            c=next(s for s in z.namelist() if s.endswith(a.split('/',1)[-1]))
            before=b.read(a);after=z.read(c)
            assert sha(before)==pin['base_glb_sha256'] and sha(after)==pin['corrected_glb_sha256']
            old,h=split(before);new,k=split(after)
            assert h==k and all(old[p]==new[p] for p in ('nodes','meshes','accessors','bufferViews','scenes'))
            assert [p['name'] for p,q in zip(old['materials'],new['materials'],strict=True) if p!=q]==[binding['slot']]
            geom=(j/f'v126/{key}.bin').read_bytes()
            assert states[key]['item']==42 and states[key]['sha256']==sha(geom)
            assert [51,53,56,'la_spaceblack'] in states[key]['finishes']
            binding['states'][key]=dict(base=sha(before),corrected=sha(after),viewer=sha(geom),decoded=sha(gzip.decompress(geom)))
            if key=='F042':(out/'W17KTA.bin').write_bytes(zlib.compress(after,9))
        assert len(binding['states'])==4
        (root/'furniture-020.js').write_text('// Automatically generated. Visual coating parameters are estimates.\nexport const coating='+json.dumps(binding,indent=2)+';\n')
        print('Verified',len(files),'base items and',len(binding['states']),'F042 variants',basehash)
if __name__=='__main__': main(*map(Path,sys.argv[1:]))
