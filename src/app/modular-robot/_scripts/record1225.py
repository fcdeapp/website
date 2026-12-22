"""Lock the two public recordings to independent campaigns. No private paths in JSON."""
from dataclasses import dataclass
from pathlib import Path
import hashlib
import json

HERE=Path(__file__).resolve().parents[1]
PUBLIC=HERE.parents[2]/'public/modular-robot/journey/v1225'


@dataclass(frozen=True)
class Record:
    code:str
    root:Path
    report:Path
    trial:Path
    target:Path
    manifest:Path
    first:int
    ticks:int

    @property
    def ends(self):
        return tuple(self.trial.name.split('--')[:2])


def pick(base:Path, desk=False):
    if desk:
        root=base/'dev/desk2'
        report=base/'results/joint_desk'
        plan=json.loads((base/'results/validation/desk/plan2.json').read_bytes())
        assert hashlib.sha256((report/'protocol.json').read_bytes()).hexdigest()==plan['protocol']
        assert plan['source']==json.loads((report/'protocol.json').read_bytes())['source_sha256']
        name=plan['cases'][0]['name']
        assert name=='apgujeong--bangbae_grand_xi--1981750715--ticket_live'
        return Record('F076',root,report,root/'orders/trials'/name,
                      PUBLIC/'desk',HERE/'_data/localMapDesk1225.json',4676,9507)
    root=base/'dev/look4'
    report=base/'results/contour_recheck'
    ev=json.loads((base/'results/spacing/summary.json').read_bytes())['orders'][0]
    name=ev['updated']['name']
    assert name=='onebailey--towerpalace--416995049--ticket_live'
    assert tuple(name.split('--')[:2])==(ev['src'],ev['dst'])
    return Record('F050',root,report,root/'recheck/trials'/name,
                  PUBLIC,HERE/'_data/localMap1225.json',ev['first_command'],11007)
