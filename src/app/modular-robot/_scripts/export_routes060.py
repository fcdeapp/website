"""Match route limitations to the exact exterior models in this build."""
import json
import argparse
import re
from pathlib import Path

HERE = Path(__file__).resolve().parent
DATA = HERE.parent / '_data'

def load(path):
    return json.loads(path.read_text())

def generate(root):
    report=load(root/'assets/sites060.json')
    geometries=load(DATA/'sites060.json')
    locks=load(HERE/'sources_sites060.json')
    assert report['source']==geometries['version']=='0.6.0'
    assert report['sites'].keys()==geometries['sites'].keys()==locks.keys()
    assert len(locks)==9 and report['ordered_pairs']==72 and report['field_join_eligible']==0
    notes={}
    for k,v in report['sites'].items():
        asset=geometries['sites'][k]
        assert v['model']==asset['sourceSha256']==locks[k]['modelSHA256']
        assert v['archive']==locks[k]['archiveSHA256']
        assert v['verified'] is False and v['records'] and v['ko'] and v['en']
        assert all(re.fullmatch('[a-f0-9]{64}',x['sha256']) for x in v['records'])
        notes[k]=[v['ko'],v['en']]
    return notes

if __name__=='__main__':
    if not __debug__:raise RuntimeError('enable assertions')
    parser=argparse.ArgumentParser()
    parser.add_argument('root',type=Path)
    parser.add_argument('--check',action='store_true')
    a=parser.parse_args()
    s=json.dumps(generate(a.root),ensure_ascii=False,indent=2)+'\n'
    target=DATA/'routes060.json'
    if a.check:assert s==target.read_text()
    else:target.write_text(s)
    print('9 site disclosures linked by model and archive SHA-256')
