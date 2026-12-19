#!/usr/bin/env python3
"""Produce catalog from read-only archived web data and matching native results. No sim runs."""
import argparse, collections, csv, hashlib, io, json, math, re
from pathlib import Path

CLI=argparse.ArgumentParser()
CLI.add_argument("--robot",type=Path,default=Path.home()/"Projects/modular-robot")
CLI.add_argument("--output",type=Path)
CLI.add_argument("--audit",type=Path)
A=CLI.parse_args()
ROOT=Path(__file__).resolve().parents[1]
DATA=ROOT/"src/app/modular-robot/_data"
PUB=ROOT/"public/modular-robot"
OUT=A.output or DATA/"historical-verdicts.json"
groups=[]
sources={}
def read(root, filename):
    p=root/filename
    raw=p.read_bytes()
    sources[("web:" if root in (DATA,PUB) else "robot:")+str(filename)]=hashlib.sha256(raw).hexdigest()
    return json.loads(raw)
def web(f): return read(DATA,f+".json")
def public(f): return read(PUB,f+".json")
def native(f): return read(A.robot,f)
def seq(x):
    if isinstance(x,list): return enumerate(x)
    if isinstance(x,dict): return x.items()
    return []
def val(x,fallback="—"):
    return str(x) if x not in (None,"") else fallback
def keep(code, reason, mm=None):
    return code,reason,(round(mm,3) if isinstance(mm,(float,int)) and not isinstance(mm,bool) and math.isfinite(mm) and mm>=0 else None)
def legacy_bool(x):
    return "PASS" if x is True else "FAIL" if x is False else val(x)
def group(key, ko, en, scope, fn, rows):
    parsed=[]
    for i,x in seq(rows):
        k,old,value=fn(i,x)
        if isinstance(old,bool):old=legacy_bool(old)
        c,r,d=value
        parsed.append([str(k),val(old),c,r,d])
    if not parsed: return
    ids=[x[0] for x in parsed]
    repeats=collections.Counter(ids)
    seen=collections.Counter()
    for row in parsed:
        k=row[0]
        if repeats[k]>1:
            seen[k]+=1
            row[0]=f"{k} / {seen[k]}"
    assert len({r[0] for r in parsed})==len(parsed)
    groups.append(dict(id=key,ko=ko,en=en,scope=scope,count=dict(collections.Counter(r[2] for r in parsed)),rows=parsed))
def bench_unknown(status):
    if status in ("PERSON_CONTACT","ENVIRONMENT_COLLISION","SELF_COLLISION","MATTRESS_DROPPED","BASE_TILT","LOAD_UNSTABLE","POWER_LOSS_POSE_NOT_HELD","PAIR_SPLAYED","CARRIAGE_SPLAYED"):
        return keep("fail","hazard")
    return keep("unknown","insufficient")
def passive(reason="geometry"):
    return lambda _,x:keep("unknown",reason)
def record(i,x,k=None,old=None,new=None):
    return k or x.get("id") or x.get("key") or x.get("asset") or x.get("uid") or str(i+1),old if old is not None else x.get("status",x.get("result",x.get("passed"))),new or keep("unknown","insufficient")
def shape(i,x):
    return record(i,x,new=keep("unknown","geometry"))
def component(x, absolute=False):
    if x.get("collisions") and isinstance(x["collisions"],list):
        return keep("fail","collision")
    return keep("pass","component") if absolute else keep("unknown","insufficient")

evidence=web("evidence")
group("v102","v1.0.2 침대 사례","v1.0.2 bed cases","screen",lambda i,x: record(i,x,x["scene"]+"/"+str(x["case"])+"/"+str(i+1),x["screening"],keep("unknown","geometry")),evidence["cases"])
base102=native("simulation/results/v102/model_audit.json")
for p in (A.robot/"simulation/results/v102").glob("v102_bed*.json"):
    raw=native(p.relative_to(A.robot).as_posix())
    group("v102-native","v1.0.2 침대 실내 회전","v1.0.2 bed rotation","bench",
          lambda i,x:record(i,x,"85kg / 65°",str(x.get("status",x.get("passed","RECORDED"))),keep("unknown","component_no_terminal")),[raw])
latest=web("latest")
for part,ko,en,scope in [("building","실내 운반","building transport","bench"),("geometry","형상 선별","geometry screen","screen")]:
    group("v103-"+part,"v1.0.3 "+ko,"v1.0.3 "+en,scope,lambda i,x:record(i,x,val(x["furniture"])+"/"+val(x.get("design"),str(i+1)),new=keep("unknown","geometry" if part=="geometry" else "component_no_terminal")),latest[part])
v104=web("v104")
def earlier104(i,x):
    p=x["result"]; old=p["status"]
    if p.get("collisions") and p.get("failure")=="ENVIRONMENT_COLLISION": new=keep("fail","collision")
    elif old=="END_TO_END_PASS" and p.get("final_stage")=="ground_arrival" and not p.get("collisions") and x.get("prepared"):
        new=keep("pass","prepared")
    elif old=="PICKUP_TILT_PASS" and p.get("actual_roll_deg",0)>=84 and not p.get("collisions"): new=keep("pass","pickup_scope")
    else: new=keep("unknown","insufficient")
    return record(i,x,old=old,new=new)
group("v104","v1.0.4 인양·창호 반출","v1.0.4 lifting and window removal","bench",earlier104,v104["cases"])
group("v104-window","v1.0.4 단지별 창호 검사","v1.0.4 window aperture checks","screen",
      lambda i,x:record(i,x,x["site"],x["original"]+" / "+x["prepared"],keep("unknown","geometry")),v104["windows"])

def evolved(i,x):
    p=x["result"]; st=p["status"]; failure=p.get("failure"); known=str(failure or st)
    if p.get("dynamic_executed") is False or known in ("INITIAL_VOLUME_COLLISION","PLANNED_ROUTE_BLOCKED","NO_OBSERVED_SAFE_SWEEP","INSUFFICIENT_DEPTH","HANDOFF_STROKE_LIMIT","LADDER_REACH_LIMIT","WARDROBE_ACQUISITION_UNRESOLVED"):
        result=keep("unknown","not_run")
    elif known in ("SELF_COLLISION","ENVIRONMENT_COLLISION","POWER_LOSS_POSE_NOT_HELD","BASE_TILT") and x.get("recorded") is not False:
        result=keep("fail","collision" if "COLLISION" in known else "hazard")
    elif known=="POSTURE_OR_TRACKING_TIMEOUT":
        result=keep("unknown","mixed_timeout")
    elif known=="SAFE_HOLD":result=keep("unknown","stop_evidence")
    elif known in ("DRIVE_STALLED","LADDER_DESCENT_BLOCKED","WINDOW_APPROACH_STALLED","ROLL_TARGET_NOT_REACHED") and x.get("recorded"):
        result=keep("fail","goal")
    elif st=="END_TO_END_PASS" and p.get("final_stage")=="ground_arrival" and p.get("collisions")==[]:
        result=keep("pass","prepared" if x.get("assumedPlacement") else "component")
    else:result=keep("unknown","component_no_terminal" if st in ("PASS","END_TO_END_PASS","COMPONENT_PASS") else "insufficient")
    return record(i,x,old=st+(" / "+failure if failure else ""),new=result)
evo=web("evolution")
for version,a in __import__("itertools").groupby(sorted(evo["cases"],key=lambda e:e["version"]),key=lambda e:e["version"]):
    group("evo-"+version,"v"+version+" 설계별 시험","v"+version+" design tests","bench",evolved,list(a))

hardware=web("hardware-trials")
def nested_lists(root,prefix=""):
    if isinstance(root,list):
        if root and all(isinstance(a,dict) for a in root):
            yield prefix,root
    elif isinstance(root,dict):
        for k,v in root.items():
            yield from nested_lists(v,prefix+"/"+k)
for version,block in hardware.items():
    for path,rows in nested_lists(block):
        group("hardware-"+version+path,"v"+version+" 하드웨어 · "+path.rsplit("/",1)[-1],"v"+version+" hardware · "+path.rsplit("/",1)[-1],"bench",lambda i,x:record(i,x,str(i+1)+" / "+val(x.get("trial") or x.get("case") or x.get("name")),new=keep("unknown","insufficient")),rows)
apt_index=public("apartments/index")
for site,row in seq(apt_index["sites"]):
    slug=row.get("id") or row.get("slug") or site
    d=public("apartments/"+slug)
    def apartment(i,x):
        k=x["furniture"]
        st=x["status"]
        return record(i,x,k,st,keep("unknown","not_run" if st.startswith("NO_") else "component_no_terminal"))
    group("apt-"+slug,"단지 v1.0.3 · "+d["name"],"Site v1.0.3 · "+slug,"bench",apartment,d["cases"])
    group("apt-screens-"+slug,"단지 형상 검사 · "+d["name"],"Site geometry · "+slug,"screen",lambda i,x:record(i,x,str(i+1)+" / "+val(x.get("furniture")),x.get("status"),keep("unknown","geometry")),d["screens"])

# Older releases are displayed as stage summaries; never roll them into one pass rate.
for f in ("v122","v123","v124","v125"):
    d=web(f); v="v1.2."+f[-1]
    for key,ko,en,scope in [("sites","단지 반출","site exits","bench"),("loading","트럭 개구부","truck apertures","screen"),("placements","사다리 배치","ladder placements","screen"),("descents","사다리 하강","ladder descents","bench")]:
        def old125(i,x):
            return record(i,x,"/".join([val(x.get("site",x.get("truck",x.get("vehicle","")))),val(x.get("cargo",x.get("opening",x.get("bed",i+1)))),str(i+1)]),
                          x.get("indoor",x.get("clear",x.get("reached","RECORDED"))),keep("unknown","geometry" if scope=="screen" else "component_no_terminal"))
        group(f+"-"+key,v+" "+ko,v+" "+en,scope,old125,d.get(key,[]))
    for k in ("bench","bench_200kg","wardrobe_121mm","cargo_at_20mm","totals","reach","conditions"):
        if isinstance(d.get(k),dict):
            a=[{"id":key,"status":v} for key,v in d[k].items() if isinstance(v,(str,int,float,bool))]
            group(f+"-aggregate-"+k,v+" 요약 · "+k,v+" summary · "+k,"aggregate",lambda i,x:record(i,x,new=keep("unknown","aggregate")),a)
v125=public("journey/v125/replay")
def exit125(i,x):
    if x.get("obstruction"): new=keep("fail","collision")
    elif x.get("passed") and x.get("gap",0)>0 and x.get("trailing_edge_past_door_m",0)>0 and x.get("peakWheel",0)>0:
        new=keep("pass","exit_scope")
    else:new=keep("unknown","component_no_terminal")
    return record(i,x,i,x.get("passed"),new)
group("v125-replay","v1.2.5 침실 반출","v1.2.5 bedroom exit","bench",exit125,v125["cases"])
v126=public("journey/v126/trials")
group("v126-runs","v1.2.6 공개 시험","v1.2.6 published runs","bench",lambda i,x:record(i,x,val(x["number"]),x["passed"],keep("unknown","component_no_terminal")),v126["runs"])
group("v126-ladder","v1.2.6 사다리 형상 선별","v1.2.6 ladder screening","screen",lambda i,x:record(i,x,new=keep("unknown","geometry")),[{"id":vehicle+"/F"+item.zfill(3),"status":code} for vehicle,items in v126["ladder"].items() for item,code in items.items()])

v127=public("journey/v127/cases")
v127_measurements=public("journey/v127/measurements")
v127_prefix="simulation/results/v1.2.7/"
v127_checksum={}
for line in (A.robot/"SHA256SUMS_v127.txt").read_text().splitlines():
    if line:
        digest, path=line.split("  ",1)
        v127_checksum[path]=digest
def checked127(path):
    raw=(A.robot/path).read_bytes()
    digest=hashlib.sha256(raw).hexdigest()
    if digest!=v127_checksum.get(path):
        raise ValueError("v1.2.7 checksum mismatch: "+path)
    sources["robot:"+path]=digest
    return raw
def csv127(path):
    return list(csv.DictReader(io.StringIO(checked127(path).decode("utf-8-sig"))))
def loaded127(raw):
    """Final cabin/run scope only. Do not infer missing route, parking or support evidence."""
    diagnostic=raw.get("tracking_mm")
    archived=raw.get("outcome")
    reasons=set(raw.get("reasons",[]))
    # An overlapping start is an invalid placement, not dynamic transport evidence.
    if raw.get("initial"):
        return keep("unknown","initial_overlap",diagnostic)
    if raw.get("contacts") or raw.get("pod_contact"):
        return keep("fail","collision",diagnostic)
    if raw.get("ground"):
        return keep("fail","support",diagnostic)
    if reasons.intersection(("slip","tilt","force")):
        return keep("fail","hazard",diagnostic)
    # Reserve at an unfinished pose is not evidence of motion being unable to finish.
    if archived=="TRACKING_STOP":
        return keep("undecided","tracking_cutoff",diagnostic)
    if archived!="ARRIVED" or raw.get("warnings") or not raw.get("steps"):
        return keep("unknown","insufficient",diagnostic)
    gap=raw.get("plane_mm",[])
    if len(gap)!=5:
        return keep("unknown","insufficient",diagnostic)
    if min(gap)<15:
        return keep("fail","clearance",diagnostic)
    # 'stop' is just endpoint position error in this source, not a measured ability to brake.
    # Without a positive terminal record, drop neither the distinction nor the evidence requirement.
    if reasons-{"track"}:
        return keep("unknown","component_no_terminal",diagnostic)
    return keep("pass","cabin127",diagnostic)
joined127=csv127("research/results/joined.csv")
assert len(joined127)==4185
joined_index127={(r["site"],r["id"],r["method"]):r for r in joined127}
assert len(joined_index127)==len(joined127)
uid_results127={}
def linked127(uid,path,measurements=v127_measurements):
    obj=uid_results127.get(uid)
    if obj is not None:
        assert obj[0]==path
        return obj[1]
    raw=json.loads(checked127(v127_prefix+path+"/result.json"))
    m=measurements[uid]
    assert m["reasons"]==raw["reasons"] and m["passed"]==raw["passed"]
    assert all(abs(a-b)<=0.000501 for a,b in zip(m["clear"],raw["plane_mm"])) and len(m["clear"])==len(raw["plane_mm"])==5
    uid_results127[uid]=path,raw
    return raw
def transfer127(site,x):
    item,method=x["id"].split("/")
    archived=joined_index127[(site,str(int(item[1:])),method)]
    assert archived["status"]==x["status"] and (archived["uid"] or None)==x.get("uid")
    if not archived["uid"]:
        return record(0,x,x["id"],x["status"],keep("unknown","not_run"))
    uid=archived["uid"]
    raw=linked127(uid,archived["source"]+"/"+uid)
    assert raw["site"]==site and raw["id"]==int(item[1:])
    assert archived["passed"]==str(raw["passed"]) and archived["outcome"]==raw["outcome"]
    return record(0,x,x["id"],legacy_bool(raw["passed"])+" / "+raw["outcome"],loaded127(raw))
for site,furniture in v127["cases"].items():
    a=[{**row,"id":f"F{int(i):03d}/{design}"} for i,options in furniture.items() for design,row in options.items()]
    assert len(a)==93*5
    group("v127-"+site,"v1.2.7 승강기 모의 진입 · "+site,"v1.2.7 simulated lift entry · "+site,"cabin127",lambda i,x:transfer127(site,x),a)
assert len(uid_results127)==1245
cold127={r["uid"]:r for r in csv127("research/results/cold.csv")}
assert len(cold127)==len(v127["cold"])==23
def cold_case127(i,x):
    row=cold127[x["uid"]]
    assert row["site"]==x["site"] and int(row["id"])==x["id"] and int(row["k"])==x["k"]
    raw=linked127(x["uid"],row["source"]+"/"+x["uid"])
    assert row["passed"]==str(raw["passed"])
    return record(i,x,x["uid"],legacy_bool(raw["passed"])+" / "+raw["outcome"],loaded127(raw))
group("v127-cold","v1.2.7 냉장고 받침 배치","v1.2.7 refrigerator support layouts","cabin127",cold_case127,v127["cold"])
diagnostics127=public("journey/v127/diagnostics")
for root in ("scenarios","scenarios/followup","portal_r1","chair"):
    for p in (A.robot/v127_prefix/root).glob("*/result.json"):
        key=root+"/"+p.parent.name
        uid=hashlib.sha256(("v127/"+key).encode()).hexdigest()[:20]
        d=next((item for item in diagnostics127 if item["uid"]==uid),None)
        if d:
            linked127(uid,key,{uid:d})
def other_case127(i,x):
    raw=uid_results127[x["uid"]][1]
    assert x["passed"]==raw["passed"]
    status=loaded127(raw)
    if status[0]=="pass" and x["group"]!="chair":
        status=keep("pass","component",raw["tracking_mm"])
    return record(i,x,x["group"]+"/"+x["uid"],legacy_bool(raw["passed"])+" / "+raw["outcome"],status)
group("v127-diagnostics","v1.2.7 복도·출입구·받침","v1.2.7 corridors, doorways and supports","bench",other_case127,diagnostics127)
assert len(uid_results127)==1314
group("v127-doors","v1.2.7 출입구 폭 검토","v1.2.7 doorway geometry","screen",
 lambda i,x:record(i,x,x["site"]+"/"+x["name"]+"/"+str(i+1),x["mode"],keep("unknown","geometry")),public("journey/v127/doors"))

def scout(i,x):
    status=x["result"]
    if x.get("contact") is True or status=="PERSON_CONTACT": n=keep("fail","collision")
    elif status in ("SUCCESS","ARRIVED","EXITED","AT_STANDOFF") and x.get("passed",x.get("success")) is True and x.get("contact") is False:
        n=keep("pass","scout_only")
    elif status in ("WAIT_HELP","NO_REFERENCE","NO_FRONTIER","AMBIGUOUS"):n=keep("unknown","stop_evidence")
    elif status=="TIMEOUT":n=keep("unknown","mixed_timeout")
    else:n=keep("unknown","component_no_terminal")
    return record(i,x,x.get("asset") or x.get("uid"),status,n)
def v128_row(i,x):
    x={**x,"uid":x.get("uid") or str(i+1)}
    # No max tracking error unless explicitly documented for this sequence.
    return scout(i,x)
v128=public("journey/v128/trials")
for key,ls in __import__("itertools").groupby(sorted(v128,key=lambda x:x["batch"]),key=lambda x:x["batch"]):
    group("v128-"+val(key),"v1.2.8 · "+val(key),"v1.2.8 · "+val(key),"bench",v128_row,list(ls))

v129=public("journey/v129/index")
def tracking129(i,x):
    old=x["result"]; err=None  # archive error is final-target error, not a peak
    if old=="TRACKING_STOP":
        n=keep("undecided","pre_sensor" if x.get("seconds")==.01 and x.get("samples")==1 else "tracking_cutoff",err)
    elif old=="ARRIVED" and x["passed"]:n=keep("pass","entry_scope",err)
    elif old=="BLOCKED":n=keep("unknown","blocked_no_arrival",err)
    else:n=keep("unknown","insufficient",err)
    return record(i,x,x["asset"],old,n)
for k in ("sweep","transfer"):
    for method,ls in __import__("itertools").groupby(sorted(v129[k],key=lambda x:(x["method"],x["distance"]!=1.8 if k=="sweep" else False)),key=lambda x:(x["method"],x["distance"]!=1.8 if k=="sweep" else False)):
        name=("격자 "+("보조" if method[1] else "본 시험") if k=="sweep" else "인계")+" · "+method[0]
        en=("Grid "+("supplement" if method[1] else "primary") if k=="sweep" else "Handoff")+" · "+method[0]
        group("v129-"+k+"-"+method[0]+("-supplement" if method[1] else ""),"v1.2.9 "+name,"v1.2.9 "+en,"bench",tracking129,list(ls))
for method,ls in __import__("itertools").groupby(sorted(v129["scout"],key=lambda x:x["method"]),key=lambda x:x["method"]):
    group("v129-scout-"+method,"v1.2.9 탐색 "+method,"v1.2.9 scout "+method,"bench",scout,list(ls))

v1210=public("journey/v1210/index")
v1210_data=web("v1210")
def r1210(i,x):
    k=x.get("asset") or x.get("id") or x.get("trial") or str(i+1)+"/"+val(x.get("scenario") or x.get("site"))
    old=x.get("state",x.get("outcome",x.get("terminal",x.get("result",x.get("classification")))))
    cl=x.get("classification")
    contact=any(x.get(p) is True or isinstance(x.get(p),(int,float)) and x[p]>0 for p in ("baseContact","loadContact","contactMs"))
    if cl in ("INVALID_PLACEMENT","INVALID_START") or old=="INITIAL_OVERLAP":
        n=keep("unknown","not_run",x.get("peakTrackMm"))
    elif cl=="DOOR_FIXTURE":n=keep("unknown","fixture",x.get("peakTrackMm"))
    elif old=="CONTACT" or contact:n=keep("fail","collision",x.get("peakTrackMm"))
    elif old=="TRACKING_STOP":n=keep("undecided","tracking_cutoff",x.get("peakTrackMm"))
    elif old in ("ARRIVED","EXITED","STANDOFF","SUCCESS") and (x.get("passed") is True or x.get("success") is True):
        n=keep("pass","entry_scope",x.get("peakTrackMm"))
    elif old=="SUPPORT_REQUEST" and x.get("halt") is True and x.get("baseContact")==0 and x.get("loadContact")==0:
        n=keep("safe","recorded_stop",x.get("peakTrackMm"))
    else:n=keep("unknown","stop_evidence" if old in ("SUPPORT_REQUEST","REQUEST_HELP","WAIT","WAIT_SENSOR","STOP_CLOSED","BLOCKED") else "insufficient",x.get("peakTrackMm"))
    return record(i,x,k,old,n)
for key in ("paired","align","exit","gate","link","elevator","portal","truck","street","scout"):
    names={"paired":("비교 주행","paired drive"),"align":("정렬 인계","alignment handoff"),"exit":("승강기 하차","lift exit"),"gate":("버튼·진입","panel and entry"),"link":("센서 링크","sensor link"),"elevator":("승강기 제어","lift control"),"portal":("현관","entrance"),"truck":("트럭 접근","truck approach"),"street":("도로 모형","street model"),"scout":("스카우트","scout")}
    n,e=names[key]
    group("v1210-"+key,"v1.2.10 "+n,"v1.2.10 "+e,"bench",r1210,v1210[key])
group("v1210-coverage","v1.2.10 전체 구간 커버리지","v1.2.10 route coverage","screen",
      lambda i,x:record(i,x,x["site"]+"/"+str(x["step"]),x["status"],keep("unknown","not_run")),v1210_data["stageMatrix"])
bench=web("research_bench")
for release in ("v1210a","v1210b"):
    def b1210(i,x):
        old=x.get("state",x.get("phaseReached","RECORDED")); k=x.get("id") or x.get("key") or x.get("trial") or x.get("asset")
        fails=x.get("gates_failed",[])
        mm=max((x.get(y) or 0 for y in ("peak_track_align_mm","peak_track_board_mm","peak_track_exit_mm")),default=0) or None
        if old in ("CONTACT","BUILDING_CONTACT") or (x.get("buildingHits") or 0)>0 or "no_building_contact" in fails:
            v=keep("fail","collision",mm)
        elif x.get("passed") and old=="EXITED" and not fails:v=keep("pass","exit_scope",mm)
        elif x.get("passed") and old=="done" and not fails:v=keep("pass","component",mm)
        elif "TRACKING_STOP" in str(x.get("failure")):v=keep("undecided","tracking_cutoff",mm)
        else:v=keep("unknown","insufficient",mm)
        return record(i,x,k or str(i+1),old,v)
    group(release,"v1.2.10-"+release[-1]+" 실험 지그","v1.2.10-"+release[-1]+" test fixture","bench",b1210,bench[release]["rows"])

v1211=web("v1211")
def r1211(i,x):
    old=x.get("state",legacy_bool(x.get("passed")))
    gates=x.get("gates_failed") or []
    fail=set(gates.split("|") if isinstance(gates,str) else gates)
    if old=="CONTACT" or (x.get("wall_contacts") or 0)>0 or "no_robot_frame_contact" in fail: n=keep("fail","collision")
    elif "inter_robot_gap" in fail and isinstance(x.get("min_inter_robot_mm"),(int,float)) and x["min_inter_robot_mm"]<20:n=keep("fail","clearance")
    elif x.get("toe_released") is False or "toe_released" in fail:n=keep("fail","support")
    elif x.get("passed") and not fail:
        n=keep("pass","pickup_scope" if "lifted_mm" in x else "setdown" if x.get("toe_released") else "exit_scope")
    elif old=="BLOCKED":n=keep("unknown","stop_evidence")
    else:n=keep("unknown","insufficient")
    return record(i,x,x["trial"],old,n)
for key,n,e in [("coBoarding","공동 승·하차","co-boarding"),("pickup","인양","pickup"),("drop","내려놓기","setdown")]:
    group("v1211-"+key,"v1.2.11 "+n,"v1.2.11 "+e,"bench",r1211,v1211[key]["rows"])
def r1212(i,x):
    o=x["outcome"]
    if o=="CONTACT" and x.get("contact_pairs") or "FORBIDDEN" in o.upper():n=keep("fail","collision")
    elif x.get("cleared_plane") is True and x.get("passed") and not x.get("solver_warnings"):n=keep("pass","entry_scope")
    elif x.get("passed") and ("BLOCK" in o.upper() or "WAIT" in o.upper()) and not x.get("contact_pairs"):n=keep("safe","recorded_stop")
    else:n=keep("unknown","component_no_terminal")
    return record(i,x,x["suite"]+"/"+x["id"],o,n)
v1212=web("v1212a")
group("v1212a","v1.2.12-a 문턱·접촉 시험","v1.2.12-a sill and contact trials","bench",r1212,v1212["rows"])
web1213=web("v1213a")
native1213=native("study1213a/results/summary.json")["rows"]
assert set((r["suite"],r["id"]) for r in web1213["cases"])<=set((r["suite"],r["id"]) for r in native1213)
def r1213(i,x):
    st=x["status"]
    if st=="CONTACT" and x["contacts"]: n=keep("fail","collision")
    elif st in ("MATTRESS_DROPPED","LOAD_UNSTABLE","PAIR_SPLAYED","CARRIAGE_SPLAYED","LOCK_SLIP"):n=keep("fail","hazard")
    elif st in ("ABORTED_SAFE_FLOOR","WAIT_HALL") and not x.get("contacts") and not x.get("missed"):n=keep("safe","recorded_stop")
    elif st in ("EXITED","ARRIVED","UPRIGHT_CONFIRMED","DELIVERED") and not x.get("missed") and not x.get("contacts") and x.get("solver_ok"):
        n=keep("pass","component" if st!="DELIVERED" else "setdown")
    else:n=keep("unknown","stop_evidence")
    return record(i,x,x["key"],st,n)
group("v1213a","v1.2.13-a 고장·문 통과 (시드별)","v1.2.13-a faults and crossing (per seed)","bench",r1213,native1213)
group("v1213a-checks","v1.2.13-a 수치·재현성 검사","v1.2.13-a numerical and reproducibility checks","screen",
      lambda i,x: (str(i),val(x,"REFERENCE"),keep("unknown","fixture")),web1213.get("numericalCheck",[]))
COMPLETE={"DELIVERED_FIXTURE","DELIVERED_TEST_FIXTURE","COMPACT_CYCLE_COMPLETE","OCCUPANCY_HOLD_THEN_COMPLETE","R05_HOLD_THEN_COMPLETE","ROUND_TRIP_COMPLETE","OTHER_FLOOR_COMPLETE"}
def fixture(i,x):
    st=x["status"]; m=x["metrics"]; ca=m.get("contacts",[])
    if st=="CONTACT" and ca:n=keep("fail","collision")
    elif st in ("SOCKET_SLIP","MATTRESS_DROPPED","LOAD_UNSTABLE"):n=keep("fail","hazard")
    elif st in COMPLETE and m.get("release_confirmed") is True and (m.get("floor_support_N") or 0)>0 and not ca and m.get("solver_ok") is True and not x.get("missed"):
        n=keep("pass","setdown")
    elif st in ("CABIN_FIT_BLOCKED","APPROACH_CLOSING_BLOCKED","DOOR_CLOSING_BLOCKED") and not ca and m.get("release_confirmed") is True and (m.get("floor_support_N") or 0)>0:
        n=keep("safe","setdown_stop")
    elif st=="H1_RETURNED" and not ca and x.get("passed") and m.get("solver_ok"):n=keep("pass","scout_only")
    elif st in ("STUCK_AT_SILL","STUCK","TIME_LIMIT") and m.get("steps",0)>0:n=keep("fail","goal")
    else:n=keep("unknown","stop_evidence")
    return record(i,x,x.get("key") or x["id"],st,n)
for release,label,en in [("1214a","체결 지그","fastening fixture"),("1215","고정핀 시험","locking pin"),("1216","문 통과·제동","door crossing and braking"),("1217","소형 승강기","compact lift"),("1218","체결·승강기","fastening and lift"),("1219","크래들·승강기","cradle and lift")]:
    d=web("v"+release)
    f="study"+release+"/results/"+("rig/" if release=="1219" else "")+"summary.json"
    a=native(f)["rows"]
    w=(d["rig"] if release=="1219" else d).get("rows",(d["rig"] if release=="1219" else d).get("replays",[]))
    native_ids={r.get("key") or r["id"] for r in a}
    present={r.get("key") or r["id"] for r in w}
    if not present<=native_ids:
        print("Web-only conditions",release,sorted(present-native_ids))
    group("v"+release+"-fixture","v1.2."+release[3:]+" "+label,"v1.2."+release[3:]+" "+en,"bench",fixture,a)
    if w:
        # Only truly unlinked display IDs, not counted again within native denominator.
        group("v"+release+"-display","v1.2."+release[3:]+" 재생 조건","v1.2."+release[3:]+" replay-only conditions","replay",
              lambda i,x:record(i,x,new=keep("unknown","replay")), [r for r in w if (r.get("key") or r["id"]) not in native_ids])
    if release=="1214a":
        group("v1214a-coverage","v1.2.14-a 출발·도착·트럭 조합","v1.2.14-a origin, destination and truck coverage","screen",
           lambda i,x:record(i,x,x["origin"]+"/"+x["destination"]+"/"+x["vehicle"],x["full_trip_closed"],keep("unknown","not_run")),d["coverage"]["routes"])

# Closed phases here are actual native v1.2.19 test boundaries, not road or truck stages.
STAGES=[
    ("lift","인양","Lift",("settle","lift")),
    ("load","프레임 인계","Load transfer",("enter","lower","away")),
    ("route","복도 운반","Hallway",("route",)),
    ("park","카 진입·정지","Cabin park",("park",)),
    ("car","승강기 하강","Lift travel",("car",)),
    ("exit","하차·도착","Exit and approach",("exit","arrive")),
    ("handover","반입 지그 인계","Delivery transfer",("insert","handover")),
    ("leave","운반대 분리","Carrier withdrawal",("leave",)),
    ("setdown","바닥 안착","Floor setdown",("setdown","clear","done")),
]
PHASES={phase:j for j,(_,_,_,phases) in enumerate(STAGES) for phase in phases}
phase_cells={}
def move_verdict(a, stat, failures, hard, mm):
    if hard: decision=keep("fail","collision" if hard & {"building_contact","robot_tool_contact","robot_item_contact","item_tool_contact"} else "hazard",mm)
    elif {"car_full_containment_15mm","car_travel_contained"} & failures:decision=keep("fail","clearance",mm)
    elif stat.get("kind")=="TRACKING_STOP":decision=keep("undecided","tracking_cutoff",mm)
    elif stat.get("kind")=="INITIAL_OVERLAP":decision=keep("unknown","not_run",mm)
    elif failures & {"putdown_toes_released","placed_on_floor","putdown_item_off_rails","robots_clear_of_item","pickup_loaded_all_pods","no_item_floor_while_carried"}:
        decision=keep("fail","support",mm)
    elif failures & {"placed_upright","tilt_within_limit","slip_within_25mm","no_pod_drag","putdown_frames_closed","item_still_while_clearing"}:
        decision=keep("fail","hazard",mm)
    elif a["phase_reached"]=="done" and not stat and all(a["checks"].get(k) is True for k in ("placed_on_floor","placed_upright","putdown_toes_released","putdown_item_off_rails","robots_clear_of_item","no_building_contact","tilt_within_limit","solver_clean","placement_within_25mm")):
        decision=keep("pass","setdown",mm)
    else:decision=keep("unknown","insufficient",mm)
    return decision

def native_move(i,x):
    import numpy as np
    key=x["key"]
    p="study1219/results/move/runs/"+key
    a=native(p+"/result.json")
    assert (a["passed"],a["phase_reached"],a["failed_checks"])==(x["passed"],x["phase"],x["failed"])
    stat=a.get("failure") or {}; failures=set(a.get("failed_checks",[]))
    counts=(a.get("contacts") or {}).get("counts",{})
    first=(a.get("contacts") or {}).get("first",{})
    hard=set(k for k,n in counts.items() if n and k in ("building_contact","item_floor","pod_drag","robot_tool_contact","robot_item_contact","item_tool_contact"))
    end=PHASES.get(a["phase_reached"],-1)
    maxima={}
    with np.load(A.robot/(p+"/replay.npz"),allow_pickle=False) as f:
        cols=f["columns"].tolist(); t=f["signals"]; labels=f["phases"].tolist(); error=t[:,cols.index("track_err_mm")]; which=t[:,cols.index("phase")].astype(int)
        for j,(_,_,_,names) in enumerate(STAGES):
            mask=np.isin(which,[labels.index(n) for n in names if n in labels])
            good=error[mask & np.isfinite(error)]
            if len(good):maxima[j]=float(np.max(good))
    if stat.get("kind")=="TRACKING_STOP" and end>=0 and isinstance(stat.get("error_mm"),(int,float)):
        maxima[end]=max(maxima.get(end,0),stat["error_mm"])
    mm=max(maxima.values(),default=None)
    decision=move_verdict(a,stat,failures,hard,mm)
    hazard_at={}
    for name in hard:
        phase=first.get(name,{}).get("phase")
        j=PHASES.get(phase,end)
        if j>=0:hazard_at[j]=("fail","collision" if name in ("building_contact","robot_tool_contact","robot_item_contact","item_tool_contact") else "hazard")
    checks_at={
        0:("pickup_lifted",),1:("pickup_toes_released","pickup_loaded_all_pods"),
        2:(),3:("car_full_containment_15mm",),4:("car_travel_contained",),
        5:(),6:("putdown_frames_closed","putdown_item_off_rails"),7:(),
        8:("placed_on_floor","placed_upright","placement_within_25mm","putdown_toes_released","robots_clear_of_item","item_still_while_clearing"),
    }
    for j, fields in checks_at.items():
        failed=failures.intersection(fields)
        if failed and j not in hazard_at:
            hazard_at[j]=("fail","clearance" if j in (3,4) else "support" if failed & {"placed_on_floor","putdown_toes_released","putdown_item_off_rails","robots_clear_of_item","pickup_loaded_all_pods"} else "goal")
    cells=[]
    for j,item in enumerate(STAGES):
        if j in hazard_at: c,r=hazard_at[j]
        elif j>end or j not in maxima:c,r="unknown","not_run"
        elif j==end and stat.get("kind")=="TRACKING_STOP":c,r="undecided","tracking_cutoff"
        elif j<end and all(a["checks"].get(f) is True for f in checks_at[j]):c,r="pass","component"
        elif j==8 and decision[0]=="pass":c,r="pass","setdown"
        else:c,r="unknown","insufficient"
        cells.append(list(keep(c,r,maxima.get(j))))
    phase_cells[key]=cells
    old=legacy_bool(x["passed"])+(f" / {stat['kind']}" if stat.get("kind") else "")
    return record(i,x,key,old,decision)

v1219=web("v1219")
group("v1219-moves","v1.2.19 실내 9구간 운반","v1.2.19 nine indoor phases","bench",native_move,v1219["moves"]["rows"])
groups[-1]["stages"]=[[k,ko,en] for k,ko,en,_ in STAGES]
groups[-1]["cells"]=phase_cells

short_sites={"apgujeong":("압구정","Apgujeong"),"bangbae_grand_xi":("방배그랑자이","Bangbae"),
             "eunma":("은마","Eunma"),"hannam":("한남더힐","Hannam"),"jamsil":("잠실","Jamsil"),
             "mokdong":("목동","Mokdong"),"olympic":("올림픽선수촌","Olympic"),
             "onebailey":("원베일리","One Bailey"),"towerpalace":("타워팰리스","Tower Palace")}
def short_move(row):
    a,b=short_sites.get(row["site"],(row["site"],row["site"]))
    item=f" F{row['item']:03d}"
    repeat=row["suite"]=="repeat"
    return [a+item+(" · 마모" if repeat else ""),b+item+(" · worn" if repeat else "")]
groups[-1]["names"]={row["key"]:short_move(row) for row in v1219["moves"]["rows"]}

# F038 public article: the archived setup is not the later privately queued experiments.
FROOT=A.robot.parent/"modular-robot-wt-f038-verify/f038verify/results/physx"
def physread(f):return read(FROOT,f)
recorded_physics=[]
for n,ko,en,folder in [
    ("drive-original","현재 모델","Original port","queue4/drive_orig"),
    ("drive-contact-fixed","고정띠 접촉 복구","Strap contact restored","queue4/drive_fix"),
    ("hold-original","정지, 수정 전","Hold, original","queue3/hold_orig"),
    ("hold-fixed","정지, 수정 후","Hold, strap contact restored","queue3/hold_fix"),
]:
    src=physread(folder+"/summary.json")
    hold=n.startswith("hold"); failure=(src.get("first_failure") or {}).get("reason","")
    carry=src.get("carry_in") or src.get("park_hold") or src.get("hold") or {}
    diag=carry.get("track_worst_mm")
    if hold and diag is None:diag=21.5 if n.endswith("original") else 9.2
    outcome=keep("unknown","stationary",diag) if hold else keep("undecided","tracking_cutoff",diag) if "tracking" in failure.lower() else keep("unknown","insufficient",diag)
    recorded_physics.append((n,ko,en,src["status"],outcome))
# These values are existing published text; the linked native result folders contain the primary A/B and holds only.
recorded_physics.extend([
 ("solver-friction","솔버 255/32, 마찰 2배","Solver 255/32, 2× friction","STOP 0.69 s",keep("undecided","tracking_cutoff",60)),
 ("stiffness-1e5","접촉 강성 10⁵ N/m","Contact stiffness 10⁵ N/m","WHEEL_CONTACT STOP 0.12 s",keep("unknown","wheel_gate")),
 ("stiffness-1e6","접촉 강성 10⁶ N/m","Contact stiffness 10⁶ N/m","STOP 1.15 s",keep("undecided","tracking_cutoff",61)),
 ("stiffness-1e7","접촉 강성 10⁷ N/m","Contact stiffness 10⁷ N/m","STOP 1.16 s",keep("undecided","tracking_cutoff",61)),
 ("hannam-original","한남 승강기 반입, 작업자 보조","Hannam lift entry, assisted","ASSISTED PASS",keep("pass","assisted")),
 ("hannam-wall-minus60","한남 벽 60mm 이동 대조","Hannam wall offset 60 mm","WALL CONTACT",keep("fail","collision")),
 ("stationary-truck","5톤 정차 트럭의 상·정차·하차","Stationary 5-ton truck load–hold–unload","STATIONARY ROUND TRIP",keep("pass","stationary_truck")),
 ("usd-replay","USD 자세 165/6,591","USD replay of 165/6,591 poses","165 / 6591",keep("unknown","replay")),
])
group("f038","F038 방배→한남 · MuJoCo / PhysX / USD","F038 Bangbae–Hannam · MuJoCo / PhysX / USD","mixed",
      lambda i,x:(x[0],x[3],x[4]),recorded_physics)
groups[-1]["names"]={i:[ko,en] for i,ko,en,*_ in recorded_physics}

# Dataset/route audit is deliberately not scored as an integrated dynamics run.
v1220=web("v1220")
group("v1220-sites","v1.2.20 단지 형상·승강기","v1.2.20 site geometry and lift models","screen",
      lambda i,x:(str(i),val(x.get("status") if isinstance(x,dict) else None,"REFERENCE"),keep("unknown","geometry")),v1220["kerb"])
group("v1220-releases","v1.2.20 경계 연결 자료","v1.2.20 boundary and release inventory","screen",
      lambda i,x:(str(i),val(x.get("status") if isinstance(x,dict) else None,"REFERENCE"),keep("unknown","not_run")),v1220["releases"])
groups.sort(key=lambda g:(g["id"]!="v1219-moves",g["id"]!="f038",not any(s in g["id"] for s in ("1219","1218","129")),g["id"]))
OUT.write_text(json.dumps({"schema":1,"groups":groups},ensure_ascii=False,separators=(",",":"))+"\n")

counts={g["id"]:{"rows":len(g["rows"]),**g["count"]} for g in groups}
samples={g["id"]:[r for r in g["rows"] if r[0] in ("drive-original","drive-contact-fixed","hannam-wall-minus60","usd-replay","repeat__worn_noise__olympic__F096__29001","repeat__worn_noise__hannam__F096__29001","census__dry_noise__apgujeong__F057__19057")] for g in groups if g["id"] in ("v1219-moves","f038")}
if A.audit:A.audit.write_text(json.dumps(dict(sources=sources,groups=counts,samples=samples),ensure_ascii=False,indent=2)+"\n")
print(len(groups),"groups,",sum(v["rows"] for v in counts.values()),"registered rows")
print("F038 and 1.2.19",counts.get("f038"),counts.get("v1219-moves"))
print("Primary 1.2.9",counts.get("v129-sweep-original"),counts.get("v129-sweep-revised"))
