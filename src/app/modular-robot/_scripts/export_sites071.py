"""Exterior of the estates that have a v0.7.1 archive. The other estates keep their files and versions.
Usage: python export_sites071.py RESEARCH_ROOT SEGMENT_DIRECTORY [site ...]
Same steps as export_sites070.py: segments are identified by SHA-256, then joined in the pinned order.
"""
from pathlib import Path
import sys, json
import export_sites060 as base
import export_sites070 as last
HERE=Path(__file__).resolve().parent
PINS=json.loads((HERE/'sources_sites071.json').read_text())
OUT=base.OUT.parent/'sites071'
VERSIONS=('0.6.0','0.7.0','0.7.1')
def registry(out):
    bind={}
    for site,row in out['sites'].items():
        ver=row['version'];assert ver in VERSIONS
        pin={**{k:v['modelSHA256'] for k,v in base.PIN.items()},**{k:v['modelSHA256'] for k,v in last.PINS.items()},**{k:v['modelSHA256'] for k,v in PINS.items()}}
        assert row['sourceSha256']==pin[site]
        bind[site]=dict(version=ver,source=row['sourceSha256'],camera={k:row['street'][k] for k in ('target','azimuth','elevation','distance')})
        for item in (row,row['street']):
            path=OUT.parent/('sites'+ver.replace('.',''))/(item['asset']+'.bin')
            assert item['assetSha256']==base.sha(path) and path.stat().st_size==item['bytes']
    assert len(bind)==9
    (OUT.parent.parent/'exteriors-1226.js').write_text(
      '// export_sites071.py. Exterior geometry only, source identifiers are SHA-256.\nexport const exteriors='+
      json.dumps(bind,indent=2,ensure_ascii=False)+';\n')
    last.CATALOG.write_text(json.dumps(out,indent=2,ensure_ascii=False)+'\n')
def main():
    base.OUT=base.codec.OUT=OUT
    OUT.mkdir(exist_ok=True)
    last.PINS,keep=PINS,last.PINS
    files=last.files_in(sys.argv[2]);last.PINS=keep
    out=json.loads(last.CATALOG.read_text())
    for site in sys.argv[3:] or list(PINS):
        out['sites'][site]=dict(base.export(site,PINS[site],files),version=PINS[site]['version'])
    registry(out)
if __name__=='__main__': main()
