"""
Imagem rápida de um grupo de modelos (para ver se ficaram bem), com o Workbench do Blender:

    blender.exe -b blender/modelos/bolos.blend --python blender/modelos/previa.py -- saida.png [modelo]

Sem `modelo`, mostra todos lado a lado; com ele, só esse e mais de perto.
"""
import math
import sys

import bpy
from mathutils import Vector

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
out = argv[0] if argv else '//previa.png'
only = argv[1] if len(argv) > 1 else None

scene = bpy.context.scene
objs = [o for o in scene.objects if o.type == 'MESH']
if only:
    root = bpy.data.objects.get(only)
    keep = set()
    if root:
        stack = [root]
        while stack:
            o = stack.pop()
            keep.add(o)
            stack.extend(o.children)
    for o in objs:
        o.hide_render = o not in keep
    objs = [o for o in objs if o in keep]

pts = [o.matrix_world @ Vector(c) for o in objs for c in o.bound_box]
lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
mid = (lo + hi) / 2
size = max((hi - lo).length, 0.5)

cam = bpy.data.cameras.new('cam')
cam.lens = 50
co = bpy.data.objects.new('cam', cam)
scene.collection.objects.link(co)
d = Vector((0.7, -1.0, 0.8)).normalized()
co.location = mid + d * size * 1.7
co.rotation_euler = (mid - co.location).to_track_quat('-Z', 'Y').to_euler()
scene.camera = co

scene.render.engine = 'BLENDER_WORKBENCH'
sh = scene.display.shading
sh.light = 'STUDIO'
sh.color_type = 'MATERIAL'
sh.show_shadows = True
sh.show_cavity = True
sh.cavity_type = 'BOTH'
sh.show_object_outline = True
scene.render.resolution_x = 1400
scene.render.resolution_y = 1000
scene.render.film_transparent = False
scene.world = scene.world or bpy.data.worlds.new('w')
scene.render.filepath = out
bpy.ops.render.render(write_still=True)
