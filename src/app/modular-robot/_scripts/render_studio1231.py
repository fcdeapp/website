"""Render only the web views from a read-only copy of the Blender assembly.

blender -b -Y /tmp/assembly.blend -t 2 -P render_studio1231.py -- /tmp/out test
Modes: test (preview), gallery (five design views), studio (37 intro poses).
The sensor bracket illustration is supplied separately. Never save the .blend.
"""
import os
import sys
from pathlib import Path
import bpy

folder, mode = sys.argv[sys.argv.index('--')+1:]
folder = Path(folder)
folder.mkdir(parents=True, exist_ok=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.use_denoising = True
if os.environ.get('STUDIO_METAL'):
    devices = bpy.context.preferences.addons['cycles'].preferences
    devices.compute_device_type = 'METAL'
    devices.refresh_devices()
    if not any(d.type=='METAL' for d in devices.devices):
        raise RuntimeError('No Metal device')
    for device in devices.devices:
        device.use = device.type == 'METAL'
    scene.cycles.device = 'GPU'
scene.render.threads_mode = 'FIXED'
scene.render.threads = 2
scene.render.resolution_percentage = 100
scene.view_settings.look = 'Medium High Contrast'
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGBA'
scene.render.use_persistent_data = True
scene.render.image_settings.compression = 20
objects = bpy.data.objects


def render(label, camera, frame, width, height, samples):
    path = folder/(label+'.png')
    if path.exists():
        return
    scene.camera = objects[camera]
    scene.frame_set(frame)
    scene.cycles.samples = samples
    scene.render.resolution_x, scene.render.resolution_y = width,height
    scene.render.filepath = str(path)
    print('Rendering',label,frame,flush=True)
    bpy.ops.render.render(write_still=True)


def cutaway(view):
    for obj in objects:
        if obj.type != 'MESH':
            continue
        group = obj.users_collection[0].name if obj.users_collection else ''
        hide = False
        if view in ('module','centre') and group.startswith('Frame / '):
            hide = group[8:] in ('Rails','Fasteners','Optical_mounts','Optics','Shield','Centre')
        if view == 'module' and group.startswith('P2 / '):
            hide = group.endswith(('Shield','Lift','Frame_side','Cable')) or obj.name.endswith(('turning_plate','P2 pan'))
        if view == 'centre' and obj.name in ('hub_lid','P_battery_cover','N_battery_cover','battery_protection'):
            hide = True
        obj.hide_render = hide or (view == 'below' and obj.name == 'floor')


if mode == 'gallery':
    for view in ('robot','module','centre','below','turned'):
        cutaway(view)
        render(view,view,360 if view=='turned' else 1,1400,900,24)
elif mode in ('test','studio'):
    # Use keyed lift and steering positions. Keep the camera fixed relative
    # to the chassis as the existing page moves the rig across the viewport.
    scene.render.film_transparent = True
    objects['floor'].is_shadow_catcher = True
    camera = objects['robot']
    camera.data.lens = 56
    scene.frame_set(1)
    base = camera.location.copy()
    for i in range(37):
        if mode == 'test' and i not in (0,36):
            continue
        f = round(1+i*159/12 if i<=12 else 160+(i-12)*50/12 if i<=24 else 210+(i-24)*40/12)
        scene.frame_set(f)
        camera.location = base+objects['ROBOT'].location
        if mode == 'test':
            render('preview'+str(i),'robot',f,720,480,6)
        else:
            render(f'{i:02d}','robot',f,*((2100,1400,24) if not i else (1152,768,10)))
else:
    raise ValueError(mode)
