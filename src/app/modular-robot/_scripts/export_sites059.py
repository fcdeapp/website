"""Site data 0.5.9 (Bangbae 0.5.10) and Seoul 0.9.0 for the website.

Run with the research Python environment:
  python export_sites059.py RESEARCH_ROOT DIRECTORY_WITH_THE_V1219_ARCHIVES

The 0.5.9 releases are cumulative. Each still ships the whole-site 0.5.7 exterior model that the website shows,
and adds smaller review models (gates, facades, benches). For every site the 0.5.7 model is exported again from
the 0.5.9 archive. When the result is byte-identical to the published 0.5.7 asset, that asset is kept and only the
source record changes. Otherwise a new asset site-v059-<slug> is written. The Seoul city summary is rebuilt from
the 0.9.0 overview with the same sampling as the 0.1.0 one and written as seoul-v090.
"""
import gzip
import hashlib
import json
from pathlib import Path
import struct
import sys
from tempfile import TemporaryDirectory
import zipfile

import numpy as np

HERE = Path(__file__).resolve().parent
RESEARCH, DRIVE = [Path(p).resolve() for p in sys.argv[1:3]]
sys.argv = [sys.argv[0], str(RESEARCH), str(DRIVE)]
import export_v126 as viewer                                    # noqa: E402
import export_sites057 as s057                                  # noqa: E402

OUT = viewer.OUT.parent/"sites059"
DATA = HERE.parents[0]/"_data"
SOURCES = json.loads((RESEARCH/"study1219/inputs/sources.json").read_text())
ARCHIVES = dict(eunma="EUNMA_v0.5.9_SITE.zip", onebailey="DEULSO_OneBailey_v0.5.9.zip", olympic="DEULSO_Olympic_Village_v0.5.9_01_BASE.zip",
                towerpalace="DEULSO_TowerPalace_I_v0.5.9.zip", hannam="DEULSO_HannamTheHill_v0.5.9.zip", apgujeong="DEULSO_ApgujeongHyundai_12_v0.5.9.zip",
                mokdong="DEULSO_Mokdong7_v0.5.9.zip", jamsil="DEULSO_Jamsil5_v0.5.9.zip", bangbae_grand_xi="DEULSO_BangbaeGrandXi_v0.5.9_LEGACY_SITE.zip")      # 0.5.10 ships the site model in this unchanged 0.5.9 archive
SEOUL = "DEULSO_Seoul_v0.9.0_OVERVIEW_01.zip"


def pinned(name):
    """Archive path and the SHA-256 recorded by the research ingest (study1219/inputs/sources.json)."""
    row = next(r for r in SOURCES["files"] if r["file"] == name)
    path = next(DRIVE.rglob(name))
    with path.open("rb") as f:
        digest = hashlib.file_digest(f, "sha256").hexdigest()
    if digest != row["sha256"]:
        raise SystemExit(f"{name}: {digest} differs from the research record")
    return path, row


def member(z, wanted):
    """The 0.5.7 model inside a cumulative 0.5.9 archive, at its own path or under a release folder."""
    names = z.namelist()
    if wanted in names:
        return wanted
    tail = [n for n in names if n.endswith("/"+wanted) or n.endswith(wanted.split("/")[-1])]
    if len(tail) > 1:
        raise SystemExit(f"{wanted}: {len(tail)} matches")
    return tail[0] if tail else None


def sites():
    old = json.loads((DATA/"sites057.json").read_text())
    out = {}
    with TemporaryDirectory(prefix=".sites059-", dir=OUT.parent) as tmp:
        viewer.OUT = Path(tmp)
        for slug, prior in old["sites"].items():
            path, row = pinned(ARCHIVES[slug])
            with zipfile.ZipFile(path) as z:
                if member(z, prior["model"]) is None:
                    # The release replaced its whole-site model by review models. The 0.5.7 model stays on the page, labelled as such.
                    out[slug] = dict(prior, release=path.name, releaseSha256=row["sha256"], version=row["version"], sameAs057=None, overviewFrom="0.5.7",
                                     releaseModels=sorted(n for n in z.namelist() if n.endswith(".glb"))[:12])
                    print(slug, path.name, "no 0.5.7 model inside: the 0.5.7 asset stays", flush=True)
                    continue
                src = dict(prior, model=member(z, prior["model"]))
                views = []
                for v in prior.get("views", []):
                    views.append(dict(v, model=member(z, v["model"])))
                fresh = s057.export_model(z, slug, {k: v for k, v in src.items() if k not in ("asset", "assetSha256", "views")})
                same = fresh["assetSha256"] == prior["assetSha256"]
                entry = dict(prior, archive=path.name, sha256=row["sha256"], version=row["version"], model=src["model"], sameAs057=same)
                if not same:
                    asset = "site-v059-"+slug
                    (Path(tmp)/(fresh["asset"]+".bin")).replace(OUT/(asset+".bin"))
                    entry.update(asset=asset, assetSha256=fresh["assetSha256"])
                if views:
                    kept = []
                    for v, p in zip(views, prior["views"]):
                        f = s057.export_model(z, slug+"_"+v["id"], {k: x for k, x in v.items() if k not in ("asset", "assetSha256")})
                        kept.append(dict(p, model=v["model"], sameAs057=f["assetSha256"] == p["assetSha256"]))
                        if f["assetSha256"] != p["assetSha256"]:
                            asset = "site-v059-"+slug+"_"+v["id"]
                            (Path(tmp)/(f["asset"]+".bin")).replace(OUT/(asset+".bin"))
                            kept[-1].update(asset=asset, assetSha256=f["assetSha256"])
                    entry["views"] = kept
                out[slug] = entry
                print(slug, path.name, "same as 0.5.7" if same else "new asset", flush=True)
    return out


def shade(path):
    """The (h, w, 4) float grid of a city summary: roof height, terrain height, land class, valid."""
    raw = gzip.decompress(path.read_bytes())
    n = struct.unpack("<I", raw[:4])[0]
    head = json.loads(raw[4:4+n])
    return np.frombuffer(raw[4+n:], "<f4").reshape(head["h"], head["w"], 4)


def against(new, old):
    """What changed between two city summaries sampled on the same grid."""
    a, b = shade(new), shade(old)
    valid = a[..., 3] > 0
    d = np.abs(a[..., 0]-b[..., 0])[valid]
    moved = d[d > .5]
    return dict(version="0.1.0", sameTerrain=bool(np.array_equal(a[..., 1], b[..., 1])), sameLand=bool(np.array_equal(a[..., 2], b[..., 2])),
                sameCells=bool(np.array_equal(a[..., 3], b[..., 3])), roofChanged=int(moved.size), roofChangedShare=round(float(moved.size/valid.sum()), 4),
                roofChangeMedianM=round(float(np.median(moved)), 2) if moved.size else 0., roofChangeMaxM=round(float(moved.max()), 1) if moved.size else 0.)


def seoul():
    """export_v126.seoul() on the 0.9.0 overview: the same 42 m grid, roof heights from every building tile."""
    from io import BytesIO
    from scipy.spatial import cKDTree
    path, row = pinned(SEOUL)
    with zipfile.ZipFile(path) as f:
        model = viewer.Model(f.read(next(n for n in f.namelist() if n.endswith(".glb"))))
    groups = model.g["meshes"]
    terrain = model.attr(groups[0]["primitives"][0]["attributes"]["POSITION"])
    h, w = 720, 900
    grid = np.mgrid[0:h, 0:w].reshape(2, -1).T[:, ::-1]*42.-[18900, 15120]
    dist, idx = cKDTree(terrain[:, [0, 2]]).query(grid)
    valid = dist.reshape(h, w) < 42
    heights = terrain[idx, 1].reshape(h, w)
    base = heights.copy()
    land = np.zeros((h, w), dtype="u1")
    for i, m in enumerate(groups[1:], 1):
        for p in m["primitives"]:
            v = model.attr(p["attributes"]["POSITION"])
            x, y = ((v[:, [0, 2]]+[18900, 15120])/42).round().astype(int).T
            ok = (x >= 0) & (x < w) & (y >= 0) & (y < h)
            x, y = x[ok], y[ok]
            if i >= 10:
                np.maximum.at(heights, (y, x), v[ok, 1])
            else:
                land[y, x] = 1 if i < 4 else 2
    shade = np.stack([heights, base, land, valid], -1).astype("<f4")
    viewer.OUT = OUT
    viewer.binary("seoul-v090", dict(w=w, h=h, step=42), shade.tobytes())
    with (OUT/"seoul-v090.bin").open("rb") as f:
        digest = hashlib.file_digest(f, "sha256").hexdigest()
    return dict(version=row["version"], archive=path.name, sha256=row["sha256"], asset="seoul-v090", assetSha256=digest, meshes=len(groups),
                cells=int(valid.sum()), roofCells=int((heights-base > 2).sum()), against=against(OUT/"seoul-v090.bin", OUT.parent/"v126/seoul.bin"))


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    old = json.loads((DATA/"sites057.json").read_text())
    page = dict(version="0.5.9", bangbae="0.5.10", drive=old["drive"], overviewModel="0.5.7", sites=sites(), seoul=seoul())
    page["sameAs057"] = sum(bool(e["sameAs057"]) for e in page["sites"].values())
    (DATA/"sites059.json").write_text(json.dumps(page, ensure_ascii=False, indent=2)+"\n")
    print(json.dumps(page["seoul"]), page["sameAs057"], "of 9 re-exported byte-identical")


if __name__ == "__main__":
    main()
