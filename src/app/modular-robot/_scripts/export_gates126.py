"""Crop the 0.5.6 vehicle entrances for the 1.2.6 viewer.

Run like export_v126.py. An optional third argument selects one site slug.
Every frame is a rigid transform in metres. The short filming lanes below
are illustrative, not additional trial records or surveyed clearances.
"""
import csv
import io
import json
import re
import sys
import zipfile

import numpy as np

from export_v126 import Model, SITES, binary, drive


def source(i, north=False):
    archive = zipfile.ZipFile(io.BytesIO(drive('s1.zip' if i == 1 else f'g{i}.zip')))

    def get(suffix):
        names = [n for n in archive.namelist() if n.endswith(suffix)]
        assert len(names) == 1, (i, suffix, names)
        return archive.read(names[0])

    def rows(name):
        return csv.DictReader(get(name).decode('utf-8-sig').splitlines())

    def axis(row, x, y):
        return np.array([float(row[x]), float(row[y])])

    def frame(origin, direction):
        u = np.array(direction) / np.linalg.norm(direction)
        return np.array(origin), np.array([[u[0], -u[1], 0], [u[1], u[0], 0], [0, 0, 1]])

    # Each lane is [first, last, lateral offset] in the local +X frame.
    # Endpoints describe the visible road, including the truck's overhang.
    extra = []
    if i == 1:
        gate = next(r for r in rows('access_portal_coordinates_v053.csv') if r['gate_id'] == 'main_north_vehicle')
        basis = frame([*axis(gate,'site_x_m','site_y_m'),float(gate['model_display_z_m'])],
                      axis(gate,'inward_normal_x','inward_normal_y'))
        lanes = [[-14,22,-1.45],[-14,22,1.45]]
        raw = get('bangbae_v056_roads_and_entrances.glb')
        extra.append(get('bangbae_v056_site.glb'))
    elif i == 2:
        # The RM point and OSM centreline are separate. Use the start of
        # the route sample, not the curb gap as an inferred gate width.
        path = list(rows('scenarios/road_path_samples.csv'))
        basis = frame([*axis(path[0],'x','y'),float(path[0]['z'])],
                      axis(path[19],'x','y') - axis(path[1],'x','y'))
        # Rotate into the dash direction in MARK_dashed. The opposing
        # carriageways are separated by the mapped central reservation.
        p, r = basis
        basis = frame(p,(r @ [.273,-.962,0])[:2])
        lanes = [[-19,19,-18.2],[-13,19,-46.2]]
        raw = drive('s2.glb')
    elif i == 3:
        a = json.loads(get('west_scenario/anchor.json'))
        basis = np.array(a['local_origin_enu_m']), np.array(a['rotation_to_enu'])
        lanes = [[-13,8,.16],[-8,8,5.24]]
        # Only one state. Articulate the arm, bands and sign as a unit.
        raw = get('west_scenario/west_00.glb')
        extra.append(drive('s3.glb'))
    elif i == 4:
        raw = drive('s4.glb')
        parts = {name: xyz for name, xyz, _, _ in unpack(raw) if name.startswith('candidate_gate:')}
        arm = parts['candidate_gate:arm'].mean(0)[:2]
        v = arm - parts['candidate_gate:pedestal'].mean(0)[:2]
        basis = frame([*arm,.01],[-v[1],v[0]])
        # Closed candidate arm. Both journeys remain outside it.
        lanes = [[-16,-1.6,0],[-16,-1.6,0]]
    elif i == 5:
        gate = next(r for r in rows('metadata/gate_sources.csv') if r['id'] == 'JUSO_RM_22678')
        check = next(r for r in rows('roads_dem/gate_checks_056.csv') if r['id'] == gate['id'])
        path = [r for r in rows('roads_dem/stations_056.csv') if r['osm_way'] == check['closest_axis']]
        ref = min(path,key=lambda r:abs(float(r['station_m'])-float(check['closest_station_m'])))
        basis = frame([*axis(ref,'x_m','y_m'),float(ref['dem1m_z_m'])],
                      axis(ref,'x_m','y_m') - axis(path[0],'x_m','y_m'))
        lanes = [[-19,7,-2.65],[-19,7,.42]]
        raw = drive('s5.glb')
        extra.append(get('roads_dem/hannam_056_road_dem_review.glb'))
    elif i == 6:
        r = {r['id']:r for r in rows('access/gps_control.csv')}
        gate = r['north_under_mall_portal_ref']
        p = axis(gate,'x_m','y_m')
        basis = frame([*p,float(gate['z_project_TIN_model_m'])],p-axis(r['north_public_street_intersection_ref'],'x_m','y_m'))
        lanes = [[-8,12,-3.0],[-8,12,3.1]]
        raw = drive('s6.glb')
    elif i == 7:
        a = [r for r in rows('access/approach_1m.csv') if r['approach'] == 'YANGJAE_NORTH']
        basis = frame([*axis(a[20],'x','y'),float(a[20]['native_z'])],axis(a[20],'x','y')-axis(a[0],'x','y'))
        lanes = [[-18,19,-1.7],[-18,19,1.7]]
        raw = get('olympic_v056_gate_detail.glb')
        extra.append(drive('s7.glb'))
    elif i == 8:
        # The two photo-derived arches are NOT the WS/WN garage axes.
        # Follow the marked frontage road alongside W2, on opposing lanes.
        p = {r['gate']:np.array(json.loads(r['local_xy'])) for r in rows('v056/geo/gates.csv')}
        key = 'PLAN_MAIN_W1' if north else 'PLAN_MAIN_W2'
        basis = frame([*p[key],0],p['PLAN_MAIN_W1']-p['PLAN_MAIN_W2'])
        lanes = [[-23,23,4.7],[-23,23,10.9]]
        raw = get('v056/model/site.glb')
    elif i == 9:
        g = next(r for r in json.loads(get('roads/gate_frames.json'))['frames'] if r['gate']=='G03')
        transform = np.array(g['gate_local_z_up_to_site_z_up'])
        basis = transform[:3,3], transform[:3,:3]
        lanes = [[-12,21,-1.4],[-12,21,1.4]]
        raw = get('roads/roads_gates_v056.glb')
        extra.extend([drive('s9.glb'),get('sources/street/lane_reference_overlay.glb')])
    return basis, lanes, [raw, *extra]


def unpack(raw):
    model = Model(raw)
    names = {n['mesh']: n.get('name','') for n in model.g['nodes'] if 'mesh' in n}
    for i,w in model.parts():
        for p in model.g['meshes'][i]['primitives']:
            if p.get('mode',4) != 4:
                continue
            a = p['attributes']
            x = model.attr(a['POSITION']) @ w[:3,:3].T + w[:3,3]
            x = x[:,[0,2,1]] * [1,-1,1]
            idx = model.attr(p['indices']).reshape(-1,3) if 'indices' in p else np.arange(len(x)).reshape(-1,3)
            mat = model.g['materials'][p['material']] if 'material' in p else {}
            color = mat.get('pbrMetallicRoughness',{}).get('baseColorFactor',[1,1,1,1])
            tint = np.broadcast_to(color[:3],x.shape)
            if 'COLOR_0' in a:
                tint = tint * model.attr(a['COLOR_0'])[:,:3]
            yield names[i],x,idx,tint


def finish(i, n, context):
    """Exclude locator symbols, inspection overlays and duplicate terrain."""
    if i == 1:
        if context:
            if n=='Context_Graded_Display': return 'ground'
            if '_skin_' in n: return 'facade'
            if n.startswith('bangbae:site:streetTree'): return 'tree'
            return None
        if 'V053_main_north_vehicle' in n: return 'booth' if 'guardhouse' in n else 'post'
        if 'asphalt' in n: return 'road'
        if 'markings' in n: return 'paint'
        if 'paver' in n or 'curb' in n or 'paving' in n: return 'stone'
    if i == 2:
        if n in ('MARK_zebra','MARK_dashed'): return 'paint'
        if n.startswith('B5'): return 'facade'
        if n.startswith('TERRAIN'): return 'ground'
        if n.startswith('ROAD_'): return 'road' if 'road' in n else 'stone'
    if i == 3:
        if context:
            if n.startswith('D7'): return 'facade'
            if n.startswith('terrain55:site'): return 'ground'
            if n=='drive_nominal': return 'road'
            return None
        if 'asphalt' in n: return 'road'
        if 'glazing' in n: return 'glass'
        if 'arm_' in n or 'plate_' in n or n=='bands_red': return 'arm'
        if 'booth' in n and 'paint' not in n: return 'booth'
        if 'tiles' in n or 'curb' in n or 'rim' in n: return 'stone'
        if 'paint' in n: return 'paint'
        return 'metal'
    if i == 4:
        if n.startswith('candidate_gate:'): return 'barrier'
        if n.startswith('display:ground'): return 'ground'
        if n.startswith(('official:road','candidate_service:')): return 'road'
        if n.startswith(('candidate_kerb','candidate_sidewalk')): return 'stone'
        if n.startswith(('tree:', 'tree_crown:')): return 'tree'
        if n.startswith('crosswalk_paint'): return 'paint'
        if n.startswith('dong') and 'shafts' not in n: return 'facade'
    if i == 5:
        if n=='H56D_MARKINGS_2021_SYMBOL': return 'paint'
        if n=='H56D_FENCE_REFERENCE_SYMBOL': return 'boundary'
        if n.startswith('H1'): return 'facade'
        if n=='DEM_1m_Road': return 'road'
        if n in ('DEM_1m_Estate','DEM_1m_Outside'): return 'ground'
        if n.startswith('DEM_1m'): return 'stone'
    if i == 6:
        if n.startswith('blocks_'): return 'glass' if n in ('blocks_03','blocks_09','blocks_10') else 'facade'
        if n.startswith('podium_'): return 'canopy'
        if n.startswith('supports_'): return 'post'
        if n.startswith('road_faces'): return 'road'
        if n.startswith('paving'): return 'stone'
        if n.startswith('terrain'): return 'ground'
    if i == 7:
        if context:
            if n.startswith('SMAP2026'): return 'facade'
            return None
        if n=='YANGJAE_NORTH_native1m': return 'terrain'
        if n.startswith(('YANGJAE_NORTH_lane_', 'YANGJAE_NORTH_crossing_')): return 'paint'
    if i == 8:
        if n.startswith('GROUND_PLAN_MAIN'): return 'glass' if n.endswith('_glass') else 'arch'
        if n in ('ROAD_asphalt','ROAD_apron') or n.endswith('_approach'): return 'road'
        if n.startswith(('ROAD_lane','ROAD_zebra')): return 'paint'
        if n.startswith(('ROAD_', 'GROUND_PLAN20R')) or n.endswith('_island'): return 'stone'
        if n=='GROUND_site': return 'ground'
        if re.match('B1[0-9][0-9]_',n): return 'glass' if n.endswith('_glass') else 'facade'
    if i == 9:
        if context:
            if n.startswith('A058_'): return 'paint'
            if re.match('B[0-9]{2}F',n) and n.endswith(('_wall','_frame','_glass','_portal')): return 'facade'
            if n.startswith('eunma:gis:terrain'): return 'ground'
            if n.startswith('eunma:gis:mass'): return 'facade'
            return None
        if ':road:' in n: return 'road'
        if ':crossing:' in n: return 'paint'
        if any(s in n for s in (':walk:',':curb:',':paver:')): return 'stone'
    return None


def heights(triangles, points):
    """Vertical rays on the cropped road faces, not a bounding-box plane."""
    a,b,c = triangles.transpose(1,0,2)
    u,v = b-a,c-a
    det = u[:,0]*v[:,1]-u[:,1]*v[:,0]
    good = np.abs(det)>1e-8
    a,u,v,det = (k[good] for k in (a,u,v,det))
    result = []
    for x,y in points:
        dx,dy = x-a[:,0],y-a[:,1]
        s = (dx*v[:,1]-dy*v[:,0])/det
        t = (dy*u[:,0]-dx*u[:,1])/det
        z = (a[:,2]+s*u[:,2]+t*v[:,2])[(s>=-1e-5)&(t>=-1e-5)&(s+t<=1.00001)]
        result.append(z.max() if z.size else np.nan)
    return np.array(result)


def street_paint(loc, faces, zebra):
    """De-pixelate the 25 cm marking raster in the Songpa-daero frame.

    Retain the observed dash gaps and individual zebra bars. Widths are
    for display only. Never generate lane geometry from a Juso point.
    """
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    if zebra:
        edges = coo_matrix((np.ones(faces.size),(faces.ravel(),np.roll(faces,1,1).ravel())),
                           shape=(len(loc),len(loc)))
        count,labels = connected_components(edges,directed=False)
        marks = [loc[labels==i] for i in range(count)]
    else:
        marks = []
        # Parallel stroke fragments share the same transverse coordinate.
        v = loc[np.argsort(loc[:,1])]
        for row in np.split(v,np.where(np.diff(v[:,1])>.84)[0]+1):
            row = row[np.argsort(row[:,0])]
            marks.extend(np.split(row,np.where(np.diff(row[:,0])>.84)[0]+1))
    points = []
    for bar in marks:
        lo,hi = bar.min(0),bar.max(0)
        axis = int(zebra)
        if hi[axis]-lo[axis]<.8: continue
        if hi[1-axis]-lo[1-axis]>1.5: continue
        center = (lo+hi)/2
        size = (hi-lo)/2
        size[1-axis] = .235 if zebra else .075
        size[2] = 0
        points.extend(center+size*np.array([[-1,-1,0],[1,-1,0],[1,1,0],[-1,1,0]]))
    indices = np.arange(0,len(points),4)[:,None] + [0,1,2,0,2,3]
    return np.array(points),indices.reshape(-1,3),np.full((len(points),3),.79)


def export(i, slug):
    north = slug.endswith('-north')
    (origin, axes), lanes, files = source(i,north)
    assert np.allclose(axes.T @ axes, np.eye(3))
    groups = {}
    south = -78 if i==2 else -50  # include both Songpa-daero carriageways
    for layer, raw in enumerate(files):
        for n, xyz, faces, rgb in unpack(raw):
            kind = finish(i,n,layer)
            if not kind: continue
            loc = (xyz-origin) @ axes
            if (loc.min(0)>[53,50,65]).any() or (loc.max(0)<[-50,south,-8]).any(): continue
            if i==2 and kind=='paint':
                loc,faces,rgb=street_paint(loc,faces,n=='MARK_zebra')
            if i==7 and '_crossing_' in n:
                # These are footprint polygons, not continuous white paint.
                rgb=np.full_like(rgb,.24,dtype=float)
            triangles = loc[faces]
            keep = (triangles.min(1)<[53,50,65]).all(1) & (triangles.max(1)>[-50,south,-8]).all(1)
            if i==9 and n.startswith('A058_'):
                # A road marking overlay uses a different road vintage.
                # Clip away marks over turf, where no pavement is modeled.
                if not keep.any(): continue
                base=np.concatenate([a[c] for a,_,c in groups['road']])
                t=triangles[keep]
                keep[keep]=np.isfinite(heights(base,t[:,:,:2].reshape(-1,2))).reshape(-1,3).all(1)
            if not keep.any(): continue
            f = faces[keep]
            # Mounted stripe geometry is combined for three arms in the GLB.
            # Separate by lane, keeping the original pivots and vertices.
            if kind=='arm':
                y = loc[f].mean(1)[:,1]
                for key, mask in [('visitor',abs(y)<1.6),('exit',y>3),('resident',y<-2)]:
                    if mask.any(): groups.setdefault(key,[]).append((loc,rgb,f[mask]))
                continue
            if i==3 and layer:
                # Keep the booth section free of the coarser approach mesh.
                if kind=='road':
                    loc[:,2] = np.minimum(loc[:,2],-.03)
            if i==4 and n.startswith('candidate_service'): loc[:,2] += .008
            groups.setdefault(kind,[]).append((loc,rgb,f))
    # W1/W2 have a gap between the street tiles and the landscape edge.
    # A recessed neutral backing closes the seam without extending the road.
    if i==8:
        backing = np.array([[-49,-6,-.09],[49,-6,-.09],[49,3,-.09],[-49,3,-.09]])
        groups['stone'].append((backing,np.full((4,3),.56),np.array([[0,1,2],[0,2,3]])))
    chunks,draws = [],[]
    # Keep the elevation reference in front of its decal layer.
    for k in sorted(groups,key=lambda name: name=='paint'):
        parts = groups[k]
        xyz,colors,indices = [],[],[]
        count = 0
        for x,tint,f in parts:
            ids,inv = np.unique(f.ravel(),return_inverse=True)
            xyz.append(x[ids])
            colors.append(tint[ids])
            indices.append(inv.ravel()+count)
            count += len(ids)
        x = np.concatenate(xyz).astype('<f4')
        c = np.concatenate(colors)
        ix = np.concatenate(indices).astype('<u4')
        if k in ('road','terrain'):
            surface = x[ix].reshape(-1,3,3)
            if i==7:
                from collections import defaultdict
                tiles=defaultdict(list)
                for triangle in surface:
                    a,b=np.floor(triangle[:,:2].min(0)).astype(int)
                    last_u,last_v=np.floor(triangle[:,:2].max(0)).astype(int)
                    for u in range(a,last_u+1):
                        for v in range(b,last_v+1):
                            tiles[u,v].append(triangle)
                tiles={k:np.array(v) for k,v in tiles.items()}
        if i==7 and k=='paint':
            # Traffic overlays use a vertical display offset on the native
            # DEM. Drape on the same split triangles as the driving surface.
            for j,(x0,y0,_) in enumerate(x):
                u,v=int(np.floor(x0)),int(np.floor(y0))
                if (u,v) not in tiles: continue
                z=heights(tiles[(u,v)],[(x0,y0)])[0]
                if np.isfinite(z): x[j,2]=z+.009
        draws.append([k,count,len(ix)])
        assert c.shape==x.shape and ix.max()<count
        chunks.extend([x.tobytes(),ix.tobytes(),np.uint8(np.clip(np.rint(c*255),0,255)).tobytes(),bytes(-3*count%4)])
    if north: lanes=[]  # inspection only, no trajectory
    for lane in lanes:
        start,end,y = lane
        stations = np.linspace(start,end,max(61,int(np.ceil((end-start)*4))+1))
        z = heights(surface,np.column_stack((stations,np.full(len(stations),y))))
        valid = np.isfinite(z)
        print(slug,y,valid.sum(),len(z),'missing',stations[~valid][:4],'extent',round(np.nanmin(z),2),round(np.nanmax(z),2))
        # The closed-barrier scenario has a short road seam at the boundary.
        assert valid.all() or (i == 4 and valid.sum() >= len(z)-4)
        lane.append(np.interp(stations,stations[valid],z[valid]).round(4).tolist())
        sides = [heights(surface, np.column_stack((stations,np.full(len(stations),y+dy)))) for dy in (-.9,.9)]
        roll = np.arctan((sides[1]-sides[0])/1.8)
        lane.append(np.nan_to_num(roll).clip(-.14,.14).round(5).tolist())
    binary('gate-'+slug, dict(site=slug,version='0.5.6',surveyed=False,origin=origin.tolist(),
                             axes=axes.tolist(),lanes=lanes,draws=draws), *chunks)


if __name__ == '__main__':
    for i,site in enumerate(SITES,1):
        if len(sys.argv)==3 or site in sys.argv:
            export(i,site)
    if len(sys.argv)==3 or 'onebailey-north' in sys.argv:
        export(8,'onebailey-north')
