"""Import only the v0.27.0 picker previews from a locally extracted furniture release.

Usage: python3 import_furniture027.py /path/to/deulso_furniture_100_v0.27.0_full [--check]
The public metadata is shared with the 1.2.6 study. Never modify its
catalogue or any simulation files here. Fail on a discrepancy before copying.
"""
import argparse
import hashlib
import json
from pathlib import Path
import re

JOURNEY = Path(__file__).resolve().parents[4] / "public/modular-robot/journey"
RELEASE_SUMS = "074afe9a2f4a2a6c57597815dccc97eb186b8a38fa3b4028e99f12d705af346c"


def export(source: Path, check: bool):
    sums = (source / "SHA256SUMS.txt").read_bytes()
    if hashlib.sha256(sums).hexdigest() != RELEASE_SUMS:
        raise ValueError("Expected the furniture v0.27.0 checksum list")
    hashes = {name: sha for sha, name in (ln.split(maxsplit=1) for ln in sums.decode().splitlines())}

    def verified(name):
        data = (source / name).read_bytes()
        if hashlib.sha256(data).hexdigest() != hashes[name]:
            raise ValueError(f"Checksum mismatch for {name}")
        return data

    release = json.loads(verified("visual_v027/manifest.json"))
    products = json.loads(verified("data/products.json"))
    configs = json.loads(verified("data/configurations.json"))
    if (release["version"], len(products), len(configs)) != ("0.27.0", 100, 147):
        raise ValueError("Unexpected furniture release")
    if products != [p for p in configs if p["primary"]] or {p["id"] for p in products} != set(range(1, 101)):
        raise ValueError("Expected one primary configuration per product")
    by_key = {p["key"]: p for p in configs}
    public = json.loads((JOURNEY / "v126/catalog.json").read_bytes())["products"]
    if len(public) != 147 or len(by_key) != 147 or {p["key"] for p in public} != set(by_key):
        raise ValueError("The public and release configurations differ")

    previews = {}
    for row in public:
        key = row["key"]
        if not re.fullmatch(r"F[0-9]{3}(?:_[a-z0-9_]+)?", key):
            raise ValueError(key)
        if row != {field: by_key[key][field] for field in row}:
            raise ValueError(f"Conflicting public metadata for {key}")
        state = json.loads(verified(f"visual_v027/states/{key}.json"))
        if (state["key"], state["id"]) != (key, row["id"]):
            raise ValueError(f"Unexpected model for {key}")
        previews[key] = verified(f"previews/{key}.webp")

    dest = JOURNEY / "furniture-v027"
    if not check:
        dest.mkdir(exist_ok=True)
    for key, data in previews.items():
        target = dest / f"{key}.webp"
        if not check and not target.exists():
            target.write_bytes(data)
        if target.read_bytes() != data:
            raise ValueError(f"Conflicting preview {target.name}")
    print(f'v{release["version"]} · {len(products)} products · {len(previews)} states and previews verified')


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    export(args.source, args.check)
