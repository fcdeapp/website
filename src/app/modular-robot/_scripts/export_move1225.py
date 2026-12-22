"""Create public visual references, keeping the archived stage outcomes separate.

python export_move1225.py STUDY1225_RESULTS_DIRECTORY OLD_1222_PUBLIC_INDEX_JSON
No recorded trajectories or unit geometry are copied.
"""
import csv
import hashlib
import json
from pathlib import Path
import sys

HERE = Path(__file__).resolve().parent
V = HERE.parents[3] / "public/modular-robot/journey"
OUT = V / "v1225"
IDS = {
    34: ("김치냉장고", "Kimchi fridge", "L"),
    42: ("워시타워", "Washer-dryer tower", "L"),
    38: ("드럼 세탁기", "Front-load washer", "L"),
    57: ("3도어 옷장", "Three-door wardrobe", "S"),
    96: ("디지털피아노", "Digital piano", "S"),
    63: ("6칸 서랍장", "Six-drawer dresser", "S"),
    89: ("책장", "Bookcase", "U"),
    47: ("65형 TV", "65-inch TV", "U"),
    10: ("매트리스", "Mattress", "U"),
    76: ("책상", "Desk", "D"),
}


def main():
    src, old = map(Path, sys.argv[1:3])
    facts = src / "catalogue_extended.csv"
    catalog, matches = V / "v124/catalog/index.json", V / "v126/catalog.json"
    lifts = V / "v1220/lifts.json"
    sources = [facts, catalog, matches, lifts, old]
    data = dict(sha256=[hashlib.sha256(f.read_bytes()).hexdigest() for f in sources],
                products=[], lifts={}, trials={}, autonomousClaim=False)
    with facts.open(encoding="utf-8-sig") as f:
        rows = {int(v["item"][1:]):v for v in csv.DictReader(f)}
    for i, (ko, en, mode) in IDS.items():
        a = next(p for p in json.loads(catalog.read_text())["items"] if p["id"] == i)
        b = next(p for p in json.loads(matches.read_text())["products"] if p["id"] == i and p["primary"])
        c = rows[i]
        dims = [b[k+"_mm"] for k in ["width", "depth", "height"]]
        assert dims == a["dims_mm"] == [float(c[k+"_mm"]) for k in "xyz"]
        assert a["sku"] == b["sku"] == c["sku"]
        assert not b["mass_is_estimate"] and 0 < b["mass_kg"] == float(c["net_kg"]) <= 200
        data["products"].append(dict(id=i, code=c["item"], ko=ko, en=en, mode=mode, sku=a["sku"],
                                     mm=dims, origin=a["origin_mm"], kg=b["mass_kg"], massSource=c["source"]))
    for name, lift in json.loads(lifts.read_text())["sites"].items():
        data["lifts"][name] = {k:lift[k] for k in ("car", "door", "grade")}
    for row in json.loads(old.read_text()):
        route, code = row["key"].rsplit("__", 1)
        assert row["cls"] in ("일부 구간 통과", "실패")
        assert row["key"] not in data["trials"] and int(code[1:]) in IDS
        data["trials"][row["key"]] = dict(failure=row["first_failing_stage"], partial=row["cls"]=="일부 구간 통과",
                                         recorded=row["packaged"])
    assert len(data["trials"]) == 20 and len(data["lifts"]) == 9
    OUT.mkdir(exist_ok=True)
    (OUT / "items.json").write_text(json.dumps(data, ensure_ascii=False, indent=2)+"\n")


if __name__ == "__main__":
    main()
