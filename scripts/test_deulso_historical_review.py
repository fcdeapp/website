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

# v1.2.7: planner combinations share drives. Coverage, cutoffs, and
# local entry/stop are distinct; they must never become end-to-end ratios.
cases=json.loads((P/"public/modular-robot/journey/v127/cases.json").read_text())["cases"]
for site, products in cases.items():
    g=G["v127-"+site]
    assert g["scope"]=="cabin127" and len(g["rows"])==93*5
    for item, methods in products.items():
        for method, decision in methods.items():
            row=lookup("v127-"+site,f"F{int(item):03d}/{method}")
            assert (row[3]!="not_run")==("uid" in decision)
            assert row[3]!="setdown"
one=[row for row in G["v127-onebailey"]["rows"] if row[0].endswith("/B5")]
assert len(one)==93 and len([row for row in one if row[3]!="not_run"])==55
assert collections.Counter((row[2],row[3]) for row in one)=={
    ("pass","cabin127"):45,("unknown","not_run"):38,("unknown","initial_overlap"):5,
    ("fail","hazard"):4,("fail","collision"):1,
}
assert lookup("v127-onebailey","F094/B5")[1:4]==["FAIL / TRACKING_STOP","fail","hazard"]
assert lookup("v127-diagnostics","scenarios/ae8b22a4439f0ae25d4b")[2:]==["undecided","tracking_cutoff",61.892]
assert len(G["v127-cold"]["rows"])==23 and len(G["v127-diagnostics"]["rows"])==51
ns={"keep":ns["keep"]}
exec(compile(ast.Module(body=[n for n in tree.body if isinstance(n,ast.FunctionDef) and n.name=="loaded127"],type_ignores=[]),"<lift-only outcome>", "exec"),ns)
v127=ns["loaded127"]
late={"outcome":"TRACKING_STOP","steps":400,"reasons":["end","stop","reserve","track"],"plane_mm":[-25,30,30,30,30],"tracking_mm":61.5}
assert v127(late)==("undecided","tracking_cutoff",61.5)
assert v127(dict(late, contacts=[(1,"wall","cargo")]))==("fail","collision",61.5)
assert v127(dict(late, ground=20))==("fail","support",61.5)
assert v127(dict(late, reasons=late["reasons"]+["slip"]))==("fail","hazard",61.5)
assert v127(dict(late, outcome="ARRIVED",reasons=["track"],plane_mm=[20]*5))==("pass","cabin127",61.5)
assert v127(dict(late, outcome="ARRIVED",reasons=["stop"],plane_mm=[20]*5))==("unknown","component_no_terminal",61.5)
assert v127(dict(late, outcome="ARRIVED",reasons=["reserve"]))==("fail","clearance",61.5)
print("PASS: all 4,185 v1.2.7 planner combinations link to source decisions; independent physical and tracking-only fixtures; no setdown claims.")
# Public research-data island: a logged contact or physical clearance is not a missing exit.
assert G["v1211-coBoarding"]["count"]=={"pass":14,"fail":5,"unknown":1}
assert lookup("v1211-coBoarding","eunma_latency_03")[2:4]==["fail","clearance"]
assert lookup("v1211-coBoarding","eunma_obs_H09_07")[2:4]==["fail","collision"]
assert lookup("v1211-coBoarding","eunma_obs_D01_11")[2:4]==["unknown","stop_evidence"]
assert lookup("v1211-drop","drop_f057_02")[2:4]==["fail","support"]
