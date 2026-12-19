#!/usr/bin/env python3
"""Build the old-archive site matrix without rerunning archived trials."""
import argparse,json,hashlib,re
from collections import Counter,defaultdict
from pathlib import Path
P=Path(__file__).resolve().parents[1]
DATA=P/"src/app/modular-robot/_data"
PUB=P/"public/modular-robot"
a=argparse.ArgumentParser()
a.add_argument("--robot",type=Path,default=Path.home()/"Projects/modular-robot")
a.add_argument("--audit",type=Path)
A=a.parse_args()
sources={}
def read(p,base=P):
 b=p.read_bytes();sources[str(p.relative_to(base))]=hashlib.sha256(b).hexdigest()
 return json.loads(b)
def web(f):return read(DATA/(f+".json"))
def pub(f):return read(PUB/(f+".json"))
sites=[
 ["apgujeong","압구정 현대","Apgujeong"],["bangbae_grand_xi","방배그랑자이","Bangbae"],
 ["eunma","은마아파트","Eunma"],["hannam","한남더힐","Hannam"],["jamsil","잠실주공5","Jamsil"],
 ["mokdong","목동7단지","Mokdong"],["olympic","올림픽선수촌","Olympic"],
 ["onebailey","래미안 원베일리","One Bailey"],["towerpalace","타워팰리스","Tower Palace"],
]
site_ids={s[0] for s in sites}
def safe_site(s):
 return next((k for k in site_ids if s==k or re.search(r"(?<![a-z])"+re.escape(k)+r"(?![a-z])",str(s))),None)
versions=set()
obs=defaultdict(lambda:defaultdict(Counter))
cohorts={}
def stamp(v,site,kind,n=1):
 versions.add(v)
 if site in site_ids:obs[v][site][kind]+=n
def add_cohort(id,ko,en,scope,s_en):
 cohorts[id]={"id":id,"label":[ko,en],"scope":[scope,s_en],"data":{}}
def add(id,v,site,name,old,code,reason,datum=''):
 if site not in site_ids:return
 versions.add(v)
 cohorts[id]["data"].setdefault(v,{}).setdefault(site,[]).append([name,old,code,reason,datum])
for mass in (85,150,200):
 add_cohort(f"pickup-{mass}",f"침대 인양·85° 정지 · {mass} kg",f"Bed pickup and 85° hold · {mass} kg",
  "같은 명목 하중의 침실 바닥 인양·기울임 시험. 버전별 장비·접촉 모델의 차이는 남습니다. 반출이나 현장 성공률과 비교하지 않습니다.",
  "Bedroom pickup and tilt under the same nominal load. Equipment and contact models vary by release. Not removal or field performance.")
add_cohort("pickup-104","침대 인양·85° 정지 · 1.0.4","Bed pickup and 85° hold · 1.0.4","v1.0.4 자체 침실 시험. 이후 세대의 하중별 기록과는 구분합니다.","The v1.0.4 bedroom trial is separated from the later load-specific family.")
add_cohort("v104-window","창문→지상 · 준비 창/원본 창","Window to ground · prepared/original glazing","v1.0.4 방배 단독 대조. 아래 계산의 두 조건은 별도이며 준비 창과 원본 창을 한 비율로 섞지 않습니다.","v1.0.4 Bangbae ablation. Prepared and original glazing are separate conditions.")
# Keep window cases selectable separately so they never share a denominator.
for k,n,e in [("prepared","준비 창","Prepared glazing"),("original","원본 창","Original glazing")]:
 add_cohort("window-"+k,"창문→지상 · "+n,"Window to ground · "+e,"방배 v1.0.4 모형의 특정 창호 조건. 9단지 전체나 실측 성공률로 확대하지 않습니다.","A specific v1.0.4 Bangbae model condition, not a nine-site or surveyed result.")
del cohorts["v104-window"]
for method,n,e in [("original","기존 제어","Original controller"),("revised","수정 제어","Revised controller")]:
 add_cohort("door-"+method,"F057 승강기 진입 · "+n,"F057 lift entry · "+e,"v1.2.9의 1.8m 본격자. 첫 10ms에 기록이 끝난 행과 센서 대기·보류는 분모에 넣지 않습니다.","v1.2.9 1.8 m primary grid. First-10-ms truncations and detector holds are excluded.")
for k,n,e in [("census","건조 본시험","dry census"),("repeat","마모 반복","worn repeat")]:
 add_cohort("move-"+k,"실내 9구간 운반 · "+n,"Nine indoor phases · "+e,"v1.2.19의 동일 시험군. 인양부터 층간 이동과 바닥 안착까지이며 트럭·도로·실물은 별개입니다.","One v1.2.19 cohort. Pickup through indoor floors and setdown; truck, street, and field performance are separate.")
add_cohort("street-journey","실제 단지 전체 이사","Entire move between real sites","실제 양 단지와 도로 연결, 고정, 인계가 모두 확인된 동일 평가군이 없습니다. 시험되지 않은 결과를 0%로 표시하지 않습니다.","No equivalent suite verifies both real buildings, road links, securement, and all transfers. Missing results are not zero.")
evo=web("evolution")
review={g["id"]:{r[0]:r for r in g["rows"]} for g in web("historical-verdicts")["groups"]}
for x in evo["cases"]:
 v=x["version"];site=x["site"]
 stamp(v,site,"evo-"+x["mode"])
 if x["mode"]!="pickup" or site not in site_ids:continue
 folder=A.robot/"simulation/results"/("v"+v)/site/"pickup"
 p=folder/"result.json"
 if not p.is_file():continue
 r=read(p,A.robot)
 if r.get("mass_kg") not in (85,150,200) or r.get("scope")!="Continuous floor pickup then 85-degree rotation/hold":continue
 old=r["status"]+(" / "+r["failure"] if r.get("failure") else "")
 bad=r.get("failure")
 if bad in ("SELF_COLLISION","ENVIRONMENT_COLLISION") and r.get("events"): code="fail"; why="forbidden"
 elif bad in ("BASE_TILT","CLAMP_SLIP"):code="fail";why="support"
 elif bad=="ROLL_TARGET_NOT_REACHED" and r.get("elapsed_sim_s",0)>0:code="fail";why="goal"
 elif r["status"]=="PASS" and r.get("stage")=="hold" and 82<=r.get("actual_roll_deg",0)<=88 and r.get("actual_lift_m",0)>0 and r.get("base_tilt_peak_deg",8)<=7 and r.get("clamp_gap_peak_m",1)<=.04 and not r.get("events"):
  code="pass";why="pickup"
 else:code="unknown";why="unconfirmed"
 add(f"pickup-{int(r['mass_kg'])}",v,site,x["id"],old,code,why,f"{r.get('actual_roll_deg',0):.2f}°")
v104=web("v104")
for x in v104["cases"]:
 v="1.0.4";stamp(v,x["site"],"pickup" if x["kind"]=="pickup" else "window")
 vcode=review["v104"][x["id"]]
 r=x["result"]
 if x["kind"]=="pickup":
  if r.get("actual_roll_deg",0)>=84 and not r.get("collisions") and vcode[2]=="pass":
   add("pickup-104",v,x["site"],x["id"],vcode[1],"pass","pickup",f"{r['actual_roll_deg']:.2f}°")
 else:add("window-prepared" if x.get("prepared") else "window-original",v,x["site"],x["id"],vcode[1],vcode[2],"prepared" if vcode[2]=="pass" else "forbidden")
stamp("1.0.2",None,"fixture")
# This coverage lane only records that an archived native file exists; it never makes it a pass or a comparable datapoint.
for folder in (A.robot/"simulation/results").glob("v1.*"):
 if not re.fullmatch(r"v1\.\d+\.\d+",folder.name):continue
 for site in sorted(site_ids):
  site_root=folder/site
  if site_root.is_dir():
   n=sum(1 for result in site_root.glob("*/result.json") if result.is_file())
   if n:stamp(folder.name[1:],site,"native-indexed",n)
for x in pub("apartments/index")["sites"]:
 stamp("1.0.3",x["id"],"building",x["total"])
for v in ("122","123","124"):
 for x in web("v"+v)["sites"]:stamp("1.2."+v[-1],x["site"],"site")
for site in pub("journey/v125/replay")["cases"]:stamp("1.2.5",site,"exit")
for x in pub("journey/v126/trials")["runs"]:stamp("1.2.6",safe_site(x.get("site")),"bench")
for site,x in pub("journey/v127/cases")["cases"].items():stamp("1.2.7",site,"config",sum(map(len,x.values())))
for x in pub("journey/v128/trials"):stamp("1.2.8",x["site"],"controller")
raw129=pub("journey/v129/index")
for name,arr in raw129.items():
 if not isinstance(arr,list):continue
 for x in arr:
  stamp("1.2.9",x["site"],name)
  if name=="sweep" and x["distance"]==1.8:
   r=review["v129-sweep-"+x["method"]][x["asset"]]
   add("door-"+x["method"],"1.2.9",x["site"],x["asset"],r[1],r[2],r[3])
for name,arr in pub("journey/v1210/index").items():
 if not isinstance(arr,list):continue
 for x in arr:stamp("1.2.10",safe_site(x.get("site")),name)
b=web("research_bench")
for k in ("v1211","v1211Pickup","v1211Drop"):
 a=b[k]
 for x in a.get("rows",[]) if isinstance(a,dict) else []:stamp("1.2.11",safe_site(x.get("site")),k)
for x in web("v1212a")["rows"]:stamp("1.2.12-a",safe_site(x.get("site")),"fixture")
for version,folder in [("1.2.13-a","1213a"),("1.2.14-a","1214a"),("1.2.15","1215"),("1.2.16","1216"),("1.2.17","1217"),("1.2.18","1218")]:
 b=web("v"+folder)
 stamp(version,safe_site(b.get("site")),"fixture",len(b.get("cases",b.get("rows",b.get("replays",[])))))
move=web("v1219")
for x in move["moves"]["rows"]:
 v="1.2.19";stamp(v,x["site"],"move")
 if x["suite"] in ("census","repeat"):
  r=review["v1219-moves"][x["key"]]
  add("move-"+x["suite"],v,x["site"],x["key"],r[1],r[2],r[3],"")
# These two comparison suites were stored specifically as matched cases, not reconstructed scores.
import csv
add_cohort("carrier-paired","승강기 카 안착 · 아홉 단지 60쌍","Lift-car containment · 60 pairs across all nine sites",
 "v1.2.6 원 경로와 v1.2.7 끝점 보정. 같은 가구·건조 바닥·시드·건물·경사판·제어기에서 다섯 면의 최소 여유 15mm에 못 미치면 실패입니다. 차량·현장 연결은 시험 범위 밖입니다.",
 "v1.2.6 original path versus v1.2.7 terminal correction. Same furniture, dry floor, seeds, buildings, plates, and controller. Five-face clearance below 15 mm fails this test; no street or field claim.")
pairedfile=A.robot/"research/results/paired.csv"
b=pairedfile.read_bytes();sources[str(pairedfile.relative_to(A.robot))]=hashlib.sha256(b).hexdigest()
paired=list(csv.DictReader(b.decode("utf-8-sig").splitlines()))
pairkeys=defaultdict(set)
for x in paired:pairkeys[x["key"]].add(x["method"])
assert len(paired)==120 and len(pairkeys)==60 and all(v=={"original","projected"} for v in pairkeys.values())
assert {x["site"] for x in paired}==site_ids and all(x["controller"]=="True" for x in paired)
for x in paired:
 v="1.2.6" if x["method"]=="original" else "1.2.7"
 stamp(v,x["site"],"paired-car")
 gap=min(float(x[k]) for k in ("front","back","left","right","roof"))
 assert abs(gap-float(x["gap_mm"]))<1e-6
 code="pass" if x["ok"]=="True" and gap>=15 else "fail" if gap<15 else "unknown"
 add("carrier-paired",v,x["site"],x["key"],"CONTROLLER PASS / "+("CLEARANCE PASS" if x["ok"]=="True" else "CLEARANCE MISS"),
     code,"entry_scope" if code=="pass" else "clearance" if code=="fail" else "unconfirmed",f"{gap:.2f} mm")
add_cohort("b66-rigs","타워팰리스 B66 · F003 장비 비교","Tower Palace B66 · F003 matched rig test",
 "같은 B66 객실(깊이 2.365m), F003, 문턱 5mm, 마찰 0.82, 속도 0.14m/s, 3개 시드를 맞춘 구간입니다. 공통 범위는 승강기에서의 운반뿐입니다.",
 "Same B66 car (2.365 m deep), F003, 5 mm sill, friction .82, 0.14 m/s and three matched seeds. Only the shared lift-transport stage is compared.")
rig_versions={"rig_1213a":"1.2.13-a","rig_1217":"1.2.17","rig_1218":"1.2.18"}
rig_rows=[x for x in read(A.robot/"study1218/results/summary.json",A.robot)["rows"] if x["suite"]=="rigs" and x["id"] in rig_versions]
assert len(rig_rows)==9 and all({r["seed"] for r in rig_rows if r["id"]==k}=={851,852,853} for k in rig_versions)
for x in rig_rows:
 v=rig_versions[x["id"]];m=x["metrics"];stamp(v,"towerpalace","paired-b66")
 code="fail" if m.get("contacts") else "pass" if x["status"]=="ROUND_TRIP_COMPLETE" and x["passed"] and not x["missed"] else "unknown"
 add("b66-rigs",v,"towerpalace",x["key"],x["status"],code,"entry_scope" if code=="pass" else "forbidden" if code=="fail" else "unconfirmed")
add_cohort("f038-recheck","타워팰리스 F038 · 30m 승강기 재검증","Tower Palace F038 · 30 m lift recheck",
 "바퀴·잡음·시드·카 가속도가 같은 20쌍만 비교합니다. 승강기 하강·도착 후 배치의 모형 비교이며 새 버전의 정차 위치·치수는 달라졌습니다. 현장·트럭·도로를 포함하지 않습니다.",
 "The 20 pairs match tyres, noise, seed, and car acceleration. This compares simulated descent and placement; stop geometry changed. No field, truck, or street evidence.")
path=A.robot/"study1210a/runs/summary.csv"
raw=path.read_bytes();sources[str(path.relative_to(A.robot))]=hashlib.sha256(raw).hexdigest()
old=list(csv.DictReader(raw.decode("utf-8-sig").splitlines()))
new=[x for x in read(A.robot/"study1219/results/move/summary.json",A.robot)["rows"] if x["case"]["suite"]=="recheck_1210a"]
def pair(x):return x["tyre"],str(x["noise"]).lower(),int(x["seed"]),float(x["car_accel"])
assert len(old)==len(new)==20 and {pair(x) for x in old}=={pair(x["case"]) for x in new}
for x in old:
 stamp("1.2.10-a","towerpalace","paired-f038")
 code="pass" if x["passed"]=="True" and x["phase_reached"]=="done" and not x["failed_checks"] and not x["failure"] else "unknown"
 add("f038-recheck","1.2.10-a","towerpalace",x["key"],"PASS" if x["passed"]=="True" else "FAIL",code,"setdown" if code=="pass" else "unconfirmed")
for x in new:
 assert x["case"]["site"]=="towerpalace" and x["case"]["item"]==38
 row=review["v1219-moves"][x["key"]]
 add("f038-recheck","1.2.19","towerpalace",x["key"],row[1],row[2],row[3])
for site in web("v1220")["kerb"]:stamp("1.2.20",safe_site(site),"geometry")
for v,fn in [("1.2.21","study1221"),("1.2.22","study1222")]:
 path=A.robot.parent/("modular-robot-wt-v"+v.replace(".","")+"-opus")/fn/"results/summary.json"
 if path.is_file():
  b=read(path,path.parents[2]);stamp(v,None,"segment")
  if isinstance(b.get("chains"),list):
   for row in b["chains"]:
    for field in ("origin","destination","site","from","to"):
     if site:=safe_site(row.get(field)):stamp(v,site,"segment")
# 1.2.22 route endpoints explicitly named by the F038 published article and source comparison.
for site in ("bangbae_grand_xi","hannam"):stamp("1.2.22",site,"F038")
def order(v):return tuple(int(n) for n in re.findall(r"\d+",v))+(v,)
OUT=DATA/"past-site-results.json"
value={"sites":sites,"versions":sorted(versions,key=order),"coverage":obs,"cohorts":list(cohorts.values())}
OUT.write_text(json.dumps(value,ensure_ascii=False,separators=(",",":"))+"\n")
if A.audit:A.audit.write_text(json.dumps({"source_hashes":sources,"cohorts":{k:{v:{s:dict(Counter(x[2] for x in rows))for s,rows in vs.items()}for v,vs in d["data"].items()}for k,d in cohorts.items()}},ensure_ascii=False,indent=2)+"\n")
print(len(versions),"versions;",len(sites),"sites;",len(cohorts),"separate cohorts",len(sources),"source files")
