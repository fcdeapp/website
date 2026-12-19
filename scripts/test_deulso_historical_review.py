#!/usr/bin/env python3
import collections,json,pathlib
P=pathlib.Path(__file__).resolve().parents[1]
D=P/"src/app/modular-robot/_data"
catalog=json.loads((D/"historical-verdicts.json").read_text())
G={g["id"]:g for g in catalog["groups"]}
assert len(G)==len(catalog["groups"])
for g in G.values():
    assert len({r[0] for r in g["rows"]})==len(g["rows"]),g["id"]
    assert collections.Counter(r[2] for r in g["rows"])==g["count"],g["id"]
    for k,old,code,why,mm in g["rows"]:
        assert not (code=="fail" and why in ("tracking_cutoff","pre_sensor","blocked_no_arrival")),(g["id"],k)
        assert mm is None or mm>=0,(g["id"],k)
def lookup(group,id):
    return next(r for r in G[group]["rows"] if r[0]==id)
for m,count in [('original',129),('revised',153)]:
    g=G["v129-sweep-"+m]
    assert len(g["rows"])==1089 and g["count"]["undecided"]==936 and g["count"]["pass"]==count
    assert all((r[1]=="TRACKING_STOP" and r[2]=="undecided" and r[4] is None) for r in g["rows"] if r[3]=="pre_sensor")
assert G["v129-sweep-original"]["count"]["unknown"]==24
assert sum(len(G["v129-transfer-"+m]["rows"]) for m in "AB")==70
assert G["v129-scout-O4"]["count"] and len(G["v129-scout-O4"]["rows"])==27
m=G["v1219-moves"]
assert len(m["stages"])==9 and len(m["rows"])==142 and len(m["cells"])==142
assert all(len(r)==9 for r in m["cells"].values())
assert m["count"]=={"pass":125,"fail":10,"undecided":7}
assert [r[0] for r in m["rows"]]==[r["key"] for r in json.loads((D/"v1219.json").read_text())["moves"]["rows"]]
assert collections.Counter(r[2] for r in m["rows"] if r[1].endswith("TRACKING_STOP"))=={"fail":3,"undecided":7}
assert lookup("f038","drive-original")[2:]==["undecided","tracking_cutoff",60.1]
assert lookup("f038","drive-contact-fixed")[2:]==["undecided","tracking_cutoff",61.6]
assert lookup("f038","hannam-wall-minus60")[2]=="fail"
assert lookup("f038","usd-replay")[2]=="unknown"
assert G["v1218-fixture"]["count"] and len(G["v1218-fixture"]["rows"])==204
assert G["v1219-fixture"]["count"] and len(G["v1219-fixture"]["rows"])==241
# Isolated criterion fixtures, without adding them to the web archive.
# 181.98 mm is from the separate Round 19 safety test; the positive terminal
# fields below are deliberately synthetic, not its measured outcome.
import ast, math
tree=ast.parse((P/"scripts/deulso_historical_review.py").read_text())
symbols={"keep","move_verdict"}
ns={"math":math}
exec(compile(ast.Module(body=[n for n in tree.body if isinstance(n,ast.FunctionDef) and n.name in symbols],type_ignores=[]),"<isolated criterion functions>","exec"),ns)
verdict=ns["move_verdict"]
complete={"phase_reached":"done","checks":dict.fromkeys(("placed_on_floor","placed_upright","putdown_toes_released","putdown_item_off_rails","robots_clear_of_item","no_building_contact","tilt_within_limit","solver_clean","placement_within_25mm"),True)}
assert verdict(complete,{},set(),set(),181.98)==("pass","setdown",181.98)
assert verdict(complete,{},set(),{"building_contact"},4.9)==("fail","collision",4.9)
assert verdict({"phase_reached":"route"},{"kind":"TRACKING_STOP"},set(),set(),60.01)==("undecided","tracking_cutoff",60.01)
print(f"PASS: {len(G)} groups; {sum(len(g['rows']) for g in G.values())} indexed rows; row IDs, scope, denominators and negative controls.")
