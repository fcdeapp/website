#!/usr/bin/env python3
import json,pathlib
root=pathlib.Path(__file__).resolve().parents[1]
v=json.loads((root/"src/app/modular-robot/_data/past-site-results.json").read_text())
co={x["id"]:x["data"] for x in v["cohorts"]}
assert len(v["sites"])==9 and len(set(v["versions"]))==len(v["versions"])
def counts(group,version):
 bag=[x for rows in co[group][version].values() for x in rows];return (sum(x[2]=="pass" for x in bag),sum(x[2]=="fail" for x in bag),len(bag))
assert all(counts("b66-rigs",x)==(3,0,3) for x in ("1.2.13-a","1.2.17","1.2.18"))
assert all(counts("f038-recheck",x)==(20,0,20) for x in ("1.2.10-a","1.2.19"))
assert counts("door-original","1.2.9")== (129,0,1089)
assert counts("door-revised","1.2.9")== (153,0,1089)
assert counts("carrier-paired","1.2.6")== (11,49,60)
assert counts("carrier-paired","1.2.7")== (55,5,60)
assert not co["street-journey"]
assert not co["move-census"]["1.2.19"].get("mokdong") and not co["move-repeat"]["1.2.19"].get("jamsil")
assert not set(co["pickup-85"])&set(co["pickup-150"])
assert not set(co["pickup-150"])&set(co["pickup-200"])
print(f"PASS: {len(v['versions'])} releases × 9 sites, {len(co)} scopes, matched comparison identities and n=0 protection")
