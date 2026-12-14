"""Extract 72 directed road examples from the v0.4.6 or v0.5.0 archives.
Optional --tiles uses mapbox-vector-tile and Shapely on OpenFreeMap z12 PBFs.
"""
import argparse
from collections import defaultdict
import hashlib
import json
import math
from pathlib import Path
from zipfile import ZipFile

parser = argparse.ArgumentParser()
parser.add_argument("research", type=Path)
parser.add_argument("--tiles", type=Path)
parser.add_argument("--band", choices=["north","center","south"], default="center",
                    help="Export a neighbouring map band for portrait screens without rewriting routes")
parser.add_argument("--version",choices=["1.2.3","1.2.4"],default="1.2.3")
args = parser.parse_args()
tag="v"+args.version.replace(".","")
site_version="0.5.0" if tag=="v124" else "0.4.6"
verified = args.research / f"simulation/environments/source_{tag}/verified"
manifest = json.loads((args.research/f"engineering/v{args.version}/sources.json").read_text())
for entry in manifest:
    if entry["file"].endswith(("_v"+site_version+".zip","bangbae_v0.4.9.zip")):
        with (verified/entry["file"]).open("rb") as stream:
            assert hashlib.file_digest(stream, "sha256").hexdigest()==entry["sha256"],entry["file"]
out = Path(__file__).resolve().parents[4] / "public/modular-robot/journey"/tag
out.mkdir(parents=True, exist_ok=True)
aliases = {"bangbae":"bangbae_grand_xi"}
alts = dict(bangbae="reachable/computed/routes",eunma="connected/computed/routes",
            hannam="hannam_v044/routes",jamsil="jamsil_review/candidates",mokdong="alternative_eunma",
            olympic="drive_v044",onebailey="v044/candidate_paths",towerpalace="computed/eunma_alternative")


def project(point):
    lon,lat=point[:2]
    x=(lon+180)/360*4096
    y=(1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*4096
    return [round(350*(x-3491),2),round(350*(y-1586),2)]


def archive(key):
    version="0.4.9" if key=="bangbae" and tag=="v124" else site_version
    return ZipFile(verified/("deulso_"+key+"_v"+version+".zip"))


with archive("onebailey") as z:
    ends=json.loads(z.read("routes/endpoints.geojson"))["features"]
points={f["properties"]["key"]:project(f["geometry"]["coordinates"]) for f in ends}
routes={}
for origin in points:
    with archive(origin) as z:
        options=["computed/routes"]+([alts[origin]] if origin in alts else [])
        for member in options:
            geo=json.loads(z.read("routes/"+member+".geojson"))
            for f in geo.get("features",[geo]):
                p=f["properties"]
                key=p.get("route_id","mokdong__eunma").removesuffix("_ALT")
                a,b=key.split("__")
                if a!=origin or p.get("direction","out")!="out":
                    continue
                route=aliases.get(a,a)+"__"+aliases.get(b,b)
                if route in routes:
                    continue
                assert f["geometry"]["type"]=="LineString"
                path=[project(pt) for pt in f["geometry"]["coordinates"]]
                assert math.dist(points[a],path[0])<20 and math.dist(points[b],path[-1])<20
                assert max(math.dist(i,j) for i,j in zip(path,path[1:]))<95
                assert all(0<x<1400 and 0<y<700 for x,y in path)
                routes[route]=dict(m=round(p.get("distance_m") or p["length_m"]),alternate="eunma" in [a,b],
                                   points=path, source=member)
assert len(routes)==72
data=dict(version=args.version,apartment=site_version,points={aliases.get(k,k):pt for k,pt in points.items()},routes=routes,
          attribution="© OpenStreetMap contributors · ODbL 1.0",coordinates="Web Mercator z12, tile 3491/1586 NW, 350 units per tile")
if args.band == "center":
    (out/"seoul.json").write_text(json.dumps(data,separators=(",",":"))+"\n")
print("Directed paths",len(routes),"distance range",min(r["m"] for r in routes.values()),max(r["m"] for r in routes.values()))

if args.tiles:
    import mapbox_vector_tile
    from shapely.geometry import shape,box
    from shapely.affinity import affine_transform
    from shapely.ops import unary_union,linemerge

    layers=defaultdict(list)
    first_y={"north":1584, "center":1586, "south":1588}[args.band]
    for i in range(4):
        for j in range(2):
            tile=args.tiles/f"seoul-{3491+i}-{first_y+j}.pbf"
            decoded=mapbox_vector_tile.decode(tile.read_bytes(),default_options={"y_coord_down":True})
            for layer in ("water","landcover","landuse","transportation"):
                extent=decoded[layer]["extent"]
                for feature in decoded[layer]["features"]:
                    kind=feature["properties"].get("class")
                    if layer=="water" and kind in ("river","lake","pond"):
                        name="river"
                    elif layer=="landcover" and kind in ("wood","grass"):
                        name="forest" if kind=="wood" else "park"
                    elif layer=="landuse" and kind in ("park","pitch","cemetery","recreation_ground"):
                        name="park"
                    elif layer=="transportation" and kind in ("minor","primary","secondary","tertiary","motorway","trunk"):
                        name="avenue" if kind in ("primary","motorway","trunk") else "street"
                    else:
                        continue
                    g=shape(feature["geometry"])
                    if not g.is_valid:
                        g=g.buffer(0)
                    g=g.intersection(box(0,0,extent,extent))
                    if g.is_empty:
                        continue
                    r=350/extent
                    layers[name].append(affine_transform(g,[r,0,0,r,350*i,350*j]))

    def paths(g):
        def line(points):
            return "M"+" ".join(f"{x:.1f},{y:.1f}" for x,y in points)
        if g.geom_type=="Polygon":
            if g.area>3:
                yield line(g.exterior.coords)+"Z"
                for hole in g.interiors:
                    if hole.length>9:
                        yield line(hole.coords)+"Z"
        elif g.geom_type=="LineString":
            if g.length>2:
                yield line(g.coords)
        elif hasattr(g,"geoms"):
            for child in g.geoms:
                yield from paths(child)

    svg=['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1400 700">',
         '<title>Seoul · OpenFreeMap © OpenMapTiles · © OpenStreetMap contributors (ODbL)</title>',
         '<rect width="1400" height="700" fill="#eef0ea"/>']
    for layer,color in [("forest","#d5e4d2"),("park","#c5ddc9"),("street","#fff"),("river","#a7d2e1"),("avenue","#fff")]:
        geoms=layers[layer]
        if layer in ("street","avenue"):
            g=linemerge([line for p in geoms for line in getattr(p,"geoms",[p])
                         if line.geom_type=="LineString"]).simplify(.55)
            style=f'fill="none" stroke="{color}" stroke-width="{1 if layer=="street" else 2.2}" stroke-linejoin="round"'
        else:
            g=unary_union(geoms).simplify(.6)
            style=f'fill="{color}" fill-rule="evenodd"'
        svg.append(f'<path {style} d="'+"".join(paths(g))+'"/>')
    name="seoul.svg" if args.band=="center" else f"seoul-{args.band}.svg"
    (out/name).write_text("\n".join(svg+["</svg>"]))
