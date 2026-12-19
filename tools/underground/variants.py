"""Run in the v1 Blender master. Build an editable photo study from an existing pattern."""
import bpy, json, pathlib, sys, re
from mathutils import Vector
config=pathlib.Path(sys.argv[sys.argv.index('--')+1]).resolve()
job=json.loads(config.read_text())
key=job['id']
assert re.fullmatch('[a-z][a-z0-9-]{1,63}',key)
base=job['template']
assert base in {'tech','warm','force','wind','chain','bottle','lounge'}
assert job['source'] and job['license'] and job['assumptions'] and job['photos']
output=config.parent/key
output.mkdir(exist_ok=True)
scene=bpy.context.scene
bpy.ops.object.select_all(action='DESELECT')
parts=[]
for obj in list(scene.objects):
    if obj.type!='MESH':continue
    if obj.name.split('_')[0]!=base:
        obj.hide_set(True);obj.hide_render=True
        continue
    obj.hide_set(False);obj.hide_render=False;obj.select_set(True)
    parts.append(obj)
    if obj.parent:
        obj.parent.location.y+=2
        obj.parent.select_set(True)
    scale=job.get('scale',[1,1,1])
    for v in obj.data.vertices:
        for axis,k in enumerate(scale):v.co[axis]*=k
    for pixel in obj.data.color_attributes['Color'].data:
        old=''.join('%02x'%round(n*255) for n in pixel.color_srgb[:3])
        color=job['palette'].get(old)
        if color:
            assert re.fullmatch('[a-f0-9]{6}',color)
            pixel.color_srgb=tuple(int(color[n:n+2],16)/255 for n in (0,2,4))+(1,)
assert parts
for i,file in enumerate(job['photos']):
    img=bpy.data.images.load(str(config.parent/file));img.pack()
    obj=bpy.data.objects.new('Reference %d'%i,None);obj.empty_display_type='IMAGE';obj.data=img
    obj.location=(2.8*(i+1),1,1.2);obj.rotation_euler.x=1.570796;obj.empty_display_size=2.4
    bpy.context.collection.objects.link(obj)
bpy.context.view_layer.update()
corners=[o.matrix_world@Vector(corner) for o in parts for corner in o.bound_box]
lo=Vector(tuple(min(c[i] for c in corners) for i in range(3)))
hi=Vector(tuple(max(c[i] for c in corners) for i in range(3)))
center=(lo+hi)/2
scene.camera.location=center+Vector((2,-5,1.4))
scene.camera.rotation_euler=(center-scene.camera.location).to_track_quat('-Z','Y').to_euler()
scene.camera.data.ortho_scale=(hi-lo).length*1.1
scene.render.resolution_x=scene.render.resolution_y=256;scene.render.film_transparent=True
bpy.ops.wm.save_as_mainfile(filepath=str(output/(key+'.blend')),compress=True)
bpy.ops.export_scene.gltf(filepath=str(output/(key+'.glb')),use_selection=True,export_animations=False)
(output/'item.json').write_text(json.dumps({**job,'dimensions':list(hi-lo),'version':1,'status':'artist-review'},indent=2))
