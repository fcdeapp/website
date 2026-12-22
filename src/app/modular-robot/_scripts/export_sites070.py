"""Exterior updates only. Existing site results and indoor references never change.
Usage: python export_sites070.py RESEARCH_ROOT SEGMENT_DIRECTORY [site ...]
The segment names are immaterial. Identify each by its SHA before joining.
"""
from pathlib import Path
import sys, json, re, hashlib
import export_sites060 as base
HERE=Path(__file__).resolve().parent
PINS=json.loads((HERE/'sources_sites070.json').read_text())
FALLBACK=json.loads((HERE.parent/'_data/sites060.json').read_text())['sites']
OUT=base.OUT.parent/'sites070'
CATALOG=HERE.parent/'_data/sites-display.json'
def files_in(folder):
    hashes={h for src in PINS.values() for h in src['inputs']}
    found={}
    for file in Path(folder).iterdir():
        if not file.is_file() or file.is_symlink() or file.stat().st_size<1_000_000:continue
        h=base.sha(file)
        if h in hashes:found[h]=file
    return found
def registry(out):
    bind={}
    for site,row in out['sites'].items():
        ver=row['version']
        assert ver in ('0.7.0','0.6.0')
        assert row['sourceSha256']==PINS.get(site,base.PIN[site])['modelSHA256']
        bind[site]=dict(version=ver,source=row['sourceSha256'],
            camera={k:row['street'][k] for k in ('target','azimuth','elevation','distance')})
        for item in (row,row['street']):
            path=OUT.parent/('sites'+ver.replace('.',''))/(item['asset']+'.bin')
            assert item['assetSha256']==base.sha(path) and path.stat().st_size==item['bytes']
    assert len(bind)==9
    (OUT.parent.parent/'exteriors-1226.js').write_text(
      '// export_sites070.py. Exterior geometry only, source identifiers are SHA-256.\nexport const exteriors='+
      json.dumps(bind,indent=2,ensure_ascii=False)+';\n')
    CATALOG.write_text(json.dumps(out,indent=2,ensure_ascii=False)+'\n')
def main():
    base.OUT=base.codec.OUT=OUT
    OUT.mkdir(exist_ok=True)
    files=files_in(sys.argv[2])
    selected=sys.argv[3:] or list(PINS)
    sites={k:dict(v,version='0.6.0') for k,v in FALLBACK.items() if k not in PINS}
    if CATALOG.exists():
        for k,v in json.loads(CATALOG.read_text())['sites'].items():
            if k in PINS and v['sourceSha256']==PINS[k]['modelSHA256']:sites[k]=v
    for site in selected:
        src=PINS[site]
        sites[site]=dict(base.export(site,src,files),version=src['version'])
    if set(sites)==set(FALLBACK):
        registry(dict(geometry='exterior',surveyed=False,sites={k:sites[k] for k in FALLBACK}))
if __name__=='__main__': main()
