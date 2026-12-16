"""Build website site models from the reviewed 0.5.7 Drive archives.

Run with the research Python environment:
  python export_sites057.py RESEARCH_ROOT DIRECTORY_WITH_PINNED_ZIP_FILES
"""
import hashlib
import json
from pathlib import Path
import re
from tempfile import TemporaryDirectory
import zipfile

import numpy as np

import export_v126 as viewer


PINNED = json.loads(Path(__file__).with_name('sources_sites057.json').read_text())
OUT = viewer.OUT.parent / 'sites057'


def overview(cell):
    def simplify(xyz, indexes, normals, colors):
        if len(indexes) < 300:
            return xyz, indexes, normals, colors
        # Merge vertices within a display-space grid. Retain an original vertex
        # in each cell, with its original shade, and strip collapsed triangles.
        grid = np.floor(xyz / cell + .5).astype(np.int32)
        _, original, merged = np.unique(grid, axis=0, return_index=True, return_inverse=True)
        triangles = merged.reshape(-1)[indexes].reshape(-1, 3)
        valid = ((triangles[:, 0] != triangles[:, 1]) & (triangles[:, 1] != triangles[:, 2])
                 & (triangles[:, 2] != triangles[:, 0]))
        triangles = triangles[valid]
        if not len(triangles):
            return xyz, indexes, normals, colors
        _, unique = np.unique(np.sort(triangles, axis=1), axis=0, return_index=True)
        compact, triangles = np.unique(triangles[np.sort(unique)], return_inverse=True)
        selected = original[compact]
        return (xyz[selected], triangles.reshape(-1),
                None if normals is None else normals[selected],
                None if colors is None else colors[selected])
    return simplify


def extract_exterior(model, slug):
    nodes = model.g['nodes']
    if slug == 'eunma':
        model.g['scene'] = next(i for i, scene in enumerate(model.g['scenes']) if 'CHMv2 canopy tops' in scene['name'])
    scene = model.g['scenes'][model.g.get('scene', 0)]
    if slug == 'apgujeong':
        for root in scene['nodes']:
            node = nodes[root]
            if re.fullmatch(r'dong\d+_complete_v056', node.get('name', '')):
                node['children'] = [i for i in node['children'] if '_interior_' not in nodes[i]['name']]
    if slug == 'bangbae_grand_xi':
        interior = re.compile(r'(?:core_partitions|floor_slab|retained_reference_portal_frames|PUBLIC_PLAN_DETAIL|candidate_residential_plan_reference|REGISTERED_84A_CANDIDATE)')
        scene['nodes'] = [i for i in scene['nodes'] if not interior.search(nodes[i].get('name', ''))]
        buildings = next(nodes[i] for i in scene['nodes'] if nodes[i]['name'] == 'EIGHT_INDIVIDUAL_BUILDINGS')
        buildings['children'] = [i for i in buildings['children'] if re.fullmatch(r'T\d+', nodes[i]['name'])]
    if slug == 'olympic':
        excluded = {'306 turn review points', 'Route unloading and façade evidence', 'Native terrain route axes'}
        scene['nodes'] = [i for i in scene['nodes'] if nodes[i]['name'] not in excluded]


def export_model(archive, slug, source):
    mesh = viewer.Model(archive.read(source['model']))
    extract_exterior(mesh, slug)
    asset = 'site-v057-' + slug
    mesh.write(asset, overview(source['overviewCellM']) if 'overviewCellM' in source else None)
    with (viewer.OUT / (asset + '.bin')).open('rb') as handle:
        return {**source, 'asset': asset, 'assetSha256': hashlib.file_digest(handle, 'sha256').hexdigest()}


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(prefix='.sites057-', dir=OUT.parent) as tmp:
        viewer.OUT = Path(tmp)
        results = {}
        for slug, source in PINNED['sites'].items():
            path = viewer.DRIVE / source['archive']
            with path.open('rb') as handle:
                digest = hashlib.file_digest(handle, 'sha256').hexdigest()
            if digest != source['sha256']:
                raise ValueError(f'Unexpected archive checksum for {path.name}: {digest}')
            with zipfile.ZipFile(path) as archive:
                results[slug] = export_model(archive, slug, source)
                if 'views' in source:
                    results[slug]['views'] = [export_model(archive, slug + '_' + view['id'], view)
                                              for view in source['views']]
        # Do not publish a subset when a source archive or a model export fails.
        for output in sorted(viewer.OUT.glob('*.bin')):
            output.replace(OUT / output.name)
        metadata = viewer.DATA / 'sites057.json'
        with metadata.with_suffix('.tmp').open('w', encoding='utf-8') as handle:
            json.dump({**PINNED, 'sites': results}, handle, ensure_ascii=False, indent=2)
            handle.write('\n')
        metadata.with_suffix('.tmp').replace(metadata)


if __name__ == '__main__':
    main()
