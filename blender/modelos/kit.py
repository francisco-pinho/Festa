"""
Kit para modelar os objetos do jogo no Blender (ver docs/BLENDER-MODELOS.md).

Cada grupo (um minijogo, um desporto, um tema de tabuleiro…) é um script em blender/modelos/ que
começa com `from kit import *`, cria os modelos e acaba com `export('nome')`:

    "C:/Program Files/Blender Foundation/Blender 5.3/blender.exe" -b --factory-startup \
        --python blender/modelos/bolos.py

Isso grava blender/modelos/<nome>.blend (para abrir e mexer no Blender) e
apps/web/public/models/festa/<nome>.glb (o que o jogo carrega).

Medidas e posições estão nas coordenadas do jogo (three.js): x para a direita, y para cima e
z para a câmara. O kit converte para o Blender (z para cima). Ângulos em radianos, como no jogo.

Materiais: o jogo não usa as cores do Blender tal e qual. Cada material leva, nas propriedades
(`festa`), a receita do material do jogo (toon, superfície com textura, básico…), e o jogo cria o
mesmo material que usava antes: o aspeto cartoon fica igual em todo o lado. A cor do Blender serve
só para se ver no Blender.

Estilo KayKit: como nos packs (e nas personagens), as cores lisas (`toon`, e as superfícies pintadas,
de madeira, metal ou pedra) vêm todas de uma só imagem com degradés verticais — claro em cima, escuro
em baixo (`paleta.py`). As cores próximas de uma da KayKit usam essa; as outras ganham um degradé
igual, com a cor pedida. Para peças inteiras dos packs, `kaykit('kaykit-city/bench')`.

Cada modelo é uma raiz (um empty com o nome do modelo) com as peças lá dentro. As peças paradas
juntam-se numa só malha (menos chamadas de desenho); as que o jogo mexe (`part(..., keep=True)`)
ficam soltas com o nome que o código procura.
"""
import json
import math
import os
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector

import paleta

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
PACKS = os.path.join(ROOT, 'apps', 'web', 'public', 'models')
OUT = os.path.join(PACKS, 'festa')

TAU = math.pi * 2
PI = math.pi

# three (x, y, z) → Blender (x, −z, y)
C = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
CI = C.inverted()


def V(x, y=0.0, z=0.0):
    """Ponto nas coordenadas do jogo → Blender."""
    return Vector((x, -z, y))


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    _mats.clear()


# ── Materiais ──────────────────────────────────────────


_mats = {}


def _hex(c):
    c = c.lstrip('#')
    if len(c) == 3:
        c = ''.join(ch * 2 for ch in c)
    return '#' + c.lower()


def _srgb_to_lin(v):
    return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4


def material(spec, preview=None):
    """Material com a receita `spec` (dict) para o jogo. `preview`: cor para ver no Blender."""
    key = json.dumps(spec, sort_keys=True, separators=(',', ':'))
    m = _mats.get(key)
    if m:
        return m
    name = spec.get('t', 'm') + '_' + (spec.get('k', '') + '_' if spec.get('k') else '') + spec.get('c', '').lstrip('#')
    if spec.get('o') or spec.get('e') or spec.get('op') is not None or spec.get('u'):
        name += '_' + str(len(_mats))
    m = bpy.data.materials.new(name)
    m['festa'] = key
    col = _hex(preview or spec.get('c') or '#cccccc')
    r, g, b = (_srgb_to_lin(int(col[i:i + 2], 16) / 255) for i in (1, 3, 5))
    m.diffuse_color = (r, g, b, spec.get('op', 1.0))
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get('Principled BSDF')
    if bsdf:
        bsdf.inputs['Base Color'].default_value = (r, g, b, 1)
        if spec.get('e'):
            ec = _hex(spec['e'])
            bsdf.inputs['Emission Color'].default_value = tuple(_srgb_to_lin(int(ec[i:i + 2], 16) / 255) for i in (1, 3, 5)) + (1,)
            bsdf.inputs['Emission Strength'].default_value = spec.get('ei', 1.0)
        if spec.get('op') is not None:
            bsdf.inputs['Alpha'].default_value = spec['op']
    if spec['t'] in ('pal', 'pack'):
        path = paleta.PNG if spec['t'] == 'pal' else os.path.join(PACKS, *spec['k'].split('/'))
        tex = m.node_tree.nodes.new('ShaderNodeTexImage')
        tex.image = bpy.data.images.load(path, check_existing=True)
        m.node_tree.links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
    _mats[key] = m
    return m


def toon(c, e=None, ei=None, op=None, unique=False, side=None):
    """Material toon do jogo (materials.ts: toon/toonUnique). `e`/`ei`: brilho próprio; `op`: transparência."""
    s = {'t': 'toon', 'c': _hex(c)}
    if e:
        s['e'] = _hex(e)
        s['ei'] = 1.0 if ei is None else ei
    if op is not None:
        s['op'] = op
    if unique:
        s['u'] = 1
    if side:
        s['side'] = side
    return material(s)


# Superfícies que a KayKit pinta com a paleta (as outras têm desenho: tijolo, tábuas, azulejo, neve…).
PALETTE_KINDS = {'wood', 'metal', 'paint', 'rubber', 'rock', 'clay', 'fabric', 'stone'}


def surf(kind, c, tex=False, **opts):
    """Material com textura (surfaces.ts: surface(kind, cor, opts)). As de PALETTE_KINDS passam a cor da
    paleta, como na KayKit; `tex=True` fica com a textura (chãos e paredes grandes)."""
    if kind in PALETTE_KINDS and not tex:
        return toon(c)
    s = {'t': 'surface', 'k': kind, 'c': _hex(c)}
    if opts:
        s['o'] = opts
    return material(s)


def basic(c, op=None, side=None):
    """Material sem luz (MeshBasicMaterial): brasas, buracos escuros."""
    s = {'t': 'basic', 'c': _hex(c)}
    if op is not None:
        s['op'] = op
    if side:
        s['side'] = side
    return material(s)


def std(c, rough=0.5, metal=0.0, e=None, ei=None, op=None):
    """MeshStandardMaterial simples."""
    s = {'t': 'std', 'c': _hex(c), 'r': rough, 'm': metal}
    if e:
        s['e'] = _hex(e)
        s['ei'] = 1.0 if ei is None else ei
    if op is not None:
        s['op'] = op
    return material(s)


def packmat(image):
    """Material com a textura de um pack (ex.: 'kaykit-city/citybits_texture.png'), como os modelos do pack no jogo."""
    return material({'t': 'pack', 'k': image}, preview='#ffffff')


def team(slot='a'):
    """Cor da equipa/jogador, posta pelo código (o jogo troca este material)."""
    return material({'t': 'slot', 'k': slot, 'c': '#ff00ff'}, preview='#ff3bd5')


# ── Malhas ─────────────────────────────────────────────


def _palette(o):
    """Passa as faces de cor lisa (`toon` sem brilho nem transparência) para a imagem da paleta: cada face
    fica na coluna da sua cor e o v segue a altura da peça (claro em cima, escuro em baixo)."""
    me = o.data
    cells, back = {}, {}
    for i, slot in enumerate(o.material_slots):
        spec = json.loads(slot.material.get('festa', '{}')) if slot.material else {}
        if spec.get('t') == 'toon' and not set(spec) - {'t', 'c', 'side'}:
            cells[i] = paleta.cell(spec['c'])
            back[i] = material({'t': 'pal', **({'side': spec['side']} if 'side' in spec else {})}, preview='#ffffff')
        elif spec.get('t') == 'slot' and not me.uv_layers:
            cells[i] = None  # cor da equipa: o jogo põe o degradé em cinzentos (props.ts, slotMap)
    if not cells:
        return
    uv = (me.uv_layers.active or me.uv_layers.new(name='UVMap')).data
    zs = [(o.matrix_world @ v.co) for v in me.vertices]
    if not zs:
        return
    lo, hi = min(p.z for p in zs), max(p.z for p in zs)
    wide = max(max(p.x for p in zs) - min(p.x for p in zs), max(p.y for p in zs) - min(p.y for p in zs), 1e-6)
    h = max(hi - lo, 1e-6)
    amp = max(0.3, min(1.0, h / wide * 2.5))  # peças baixas (chãos, placas): degradé curto, à volta da cor
    for p in me.polygons:
        if p.material_index not in cells:
            continue
        c = cells[p.material_index]
        for i in p.loop_indices:
            t = (zs[me.loops[i].vertex_index].z - lo) / h
            t = 0.35 + (0.65 - t) * amp * 0.94
            uv[i].uv = paleta.uv(c, t) if c is not None else (0.5, 1 - min(1, max(0, t)))
    for i, m in back.items():
        o.material_slots[i].material = m
    # Várias cores passam a um só material: uma só chamada de desenho.
    first = {}
    remap = {}
    for i, slot in enumerate(o.material_slots):
        remap[i] = first.setdefault(slot.material.name if slot.material else None, i)
    if any(k != v for k, v in remap.items()):
        for p in me.polygons:
            p.material_index = remap[p.material_index]


def _obj(name, bm, mat):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    if mat is not None:
        mats = mat if isinstance(mat, (list, tuple)) else [mat]
        for m in mats:
            me.materials.append(m)
    return o


def _bevel(o, width, segments=2, angle=None):
    if width <= 0:
        return o
    mod = o.modifiers.new('bevel', 'BEVEL')
    mod.width = width
    mod.segments = segments
    mod.limit_method = 'ANGLE'
    mod.angle_limit = math.radians(angle if angle is not None else 35)
    mod.harden_normals = False
    mod.use_clamp_overlap = True
    return o


def _smooth(o, angle=35):
    me = o.data
    for p in me.polygons:
        p.use_smooth = True
    try:
        with bpy.context.temp_override(object=o, active_object=o, selected_objects=[o], selected_editable_objects=[o]):
            bpy.ops.object.shade_smooth_by_angle(angle=math.radians(angle), keep_sharp_edges=True)
    except Exception:
        pass
    return o


def _apply(o):
    """Aplica modificadores (malha final, pronta a exportar)."""
    if not o.modifiers:
        return o
    deps = bpy.context.evaluated_depsgraph_get()
    ev = o.evaluated_get(deps)
    me = bpy.data.meshes.new_from_object(ev)
    old = o.data
    o.modifiers.clear()
    o.data = me
    if old.users == 0:
        bpy.data.meshes.remove(old)
    return o


def finish(o, bevel=0.0, segs=2, smooth=35, angle=None):
    if bevel:
        _bevel(o, bevel, segs, angle)
        _apply(o)
    if smooth:
        _smooth(o, smooth)
    return o


def kaykit(key, mat=None, at=(0, 0, 0), rot=(0, 0, 0), scale=None, skip=(), keep_uv=False, fit=None, pick=None):
    """Um modelo de um pack (ex.: 'kaykit-city/bench'), numa só malha, com as UV e a textura do pack.
    `mat` troca o material (ex.: team('a')). `at`/`rot`/`scale` como em `place`. `skip`: nós do
    modelo a deixar de fora (ex.: a porta de uma parede com porta). `keep_uv`: com `mat`, fica com as
    UV do pack (quando o jogo põe uma textura feita para elas, ex.: o dado).
    `fit=(largura, altura, fundo)`: estica o modelo para essas medidas e passa a origem para o centro da
    base (None num eixo: segue a escala dos outros). `pick(x, y, z, u, v)`: recebe o centro de cada face
    (nas medidas do pack) e o sítio dela na imagem (v 0 em cima), e diz o material dela (ex.: team('a') nas luzes), None para a deixar como está ou
    False para a tirar."""
    pack, name = key.split('/')
    ext = 'glb' if pack.startswith('kenney') else 'gltf'
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(PACKS, pack, f'{name}.{ext}'))
    new = [o for o in bpy.data.objects if o not in before]
    bpy.context.view_layer.update()
    meshes = [o for o in new if o.type == 'MESH' and o.name.split('.')[0] not in skip]
    for o in meshes:
        mw = o.matrix_world.copy()
        o.parent = None
        o.matrix_world = mw
        for slot in o.material_slots:
            img = next((n.image for n in (slot.material.node_tree.nodes if slot.material and slot.material.node_tree else [])
                        if n.type == 'TEX_IMAGE' and n.image), None)
            slot.material = mat if mat is not None else packmat(os.path.relpath(bpy.path.abspath(img.filepath), PACKS).replace(os.sep, '/')) if img else slot.material
    for o in new:
        if o not in meshes:
            bpy.data.objects.remove(o)
    o = _join(meshes, name)
    if mat is not None and not keep_uv:
        while o.data.uv_layers:
            o.data.uv_layers.remove(o.data.uv_layers[0])
    if pick:
        _pick(o, pick)
    if fit:
        lo = [min(v.co[k] for v in o.data.vertices) for k in range(3)]
        hi = [max(v.co[k] for v in o.data.vertices) for k in range(3)]
        o.data.transform(Matrix.Translation((-(lo[0] + hi[0]) / 2, -(lo[1] + hi[1]) / 2, -lo[2])))
        size = (hi[0] - lo[0], hi[2] - lo[2], hi[1] - lo[1])  # no jogo: x, y, z
        ks = [f / d for f, d in zip(fit, size) if f is not None]
        scale = tuple(sum(ks) / len(ks) if f is None else f / max(d, 1e-6) for f, d in zip(fit, size))
    return place(o, at, rot, scale)


def _pick(o, fn):
    """Material novo nas faces escolhidas por `fn`, com o v a seguir a altura delas (degradé dos slots)."""
    me = o.data
    uv = me.uv_layers.active.data
    groups, cut = {}, []
    for p in me.polygons:
        c = p.center
        u, v = (sum(uv[i].uv[k] for i in p.loop_indices) / len(p.loop_indices) for k in (0, 1))
        m = fn(c.x, c.z, -c.y, u, 1 - v)
        if m is False:
            cut.append(p.index)
        elif m:
            groups.setdefault(m.name, (m, []))[1].append(p)
    for m, polys in groups.values():
        me.materials.append(m)
        zs = [me.vertices[i].co.z for p in polys for i in p.vertices]
        lo, h = min(zs), max(max(zs) - min(zs), 1e-6)
        for p in polys:
            p.material_index = len(me.materials) - 1
            for i in p.loop_indices:
                uv[i].uv = (0.5, (me.vertices[me.loops[i].vertex_index].co.z - lo) / h)
    if cut:
        bm = bmesh.new()
        bm.from_mesh(me)
        bm.faces.ensure_lookup_table()
        bmesh.ops.delete(bm, geom=[bm.faces[i] for i in cut], context='FACES')
        bm.to_mesh(me)
        bm.free()


def place(o, at=(0, 0, 0), rot=(0, 0, 0), scale=None):
    """Põe a peça em `at` com a rotação `rot` (Euler XYZ do jogo, radianos)."""
    r3 = Matrix.Rotation(rot[0], 4, 'X') @ Matrix.Rotation(rot[1], 4, 'Y') @ Matrix.Rotation(rot[2], 4, 'Z')
    s3 = Matrix.Identity(4)
    if scale is not None:
        sx, sy, sz = (scale, scale, scale) if isinstance(scale, (int, float)) else scale
        s3 = Matrix.Diagonal((sx, sy, sz, 1))
    m3 = Matrix.Translation(Vector(at)) @ r3 @ s3
    o.matrix_world = C @ m3 @ CI
    return o


def move(o, at=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1)):
    """Muda uma peça já posta (por cima do que ela tinha): escala, roda e desloca, nas medidas do jogo."""
    r3 = Matrix.Rotation(rot[0], 4, 'X') @ Matrix.Rotation(rot[1], 4, 'Y') @ Matrix.Rotation(rot[2], 4, 'Z')
    k = (scale, scale, scale) if isinstance(scale, (int, float)) else scale
    o.matrix_world = C @ Matrix.Translation(Vector(at)) @ r3 @ Matrix.Diagonal((*k, 1)) @ CI @ o.matrix_world
    return o


def beam(key, p0, p1, w, h=None, mat=None):
    """Tábua ou tronco de um pack (comprido em z) esticado de `p0` a `p1`, com `w` de largura e `h` de altura."""
    a, d = Vector(p0), Vector(p1) - Vector(p0)
    h = w if h is None else h
    o = kaykit(key, mat, at=(0, -h / 2, 0), fit=(w, h, d.length))
    r3 = Vector((0, 0, 1)).rotation_difference(d.normalized()).to_matrix().to_4x4()
    o.matrix_world = C @ Matrix.Translation(a + d / 2) @ r3 @ CI @ o.matrix_world
    return o


def box(name, w, h, d, mat, at=(0, 0, 0), rot=(0, 0, 0), bevel=0.03, segs=2, smooth=35):
    """Caixa (largura x, altura y, fundo z), centrada, cantos boleados."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(w, d, h), verts=bm.verts)
    o = _obj(name, bm, mat)
    finish(o, min(bevel, w / 2.2, h / 2.2, d / 2.2) if bevel else 0, segs, smooth)
    return place(o, at, rot)


def cyl(name, rt, rb, h, mat, seg=24, at=(0, 0, 0), rot=(0, 0, 0), bevel=0.0, segs=2, smooth=35, open_=False, rings=1):
    """Cilindro/tronco de cone ao longo de y (como CylinderGeometry), centrado."""
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=not open_, cap_tris=False, segments=seg, radius1=rb, radius2=rt, depth=h)
    if rings > 1:
        edges = [e for e in bm.edges if abs(e.verts[0].co.z - e.verts[1].co.z) > 1e-6]
        bmesh.ops.subdivide_edges(bm, edges=edges, cuts=rings - 1, use_grid_fill=False)
    o = _obj(name, bm, mat)
    finish(o, bevel, segs, smooth, angle=50)
    return place(o, at, rot)


def cone(name, r, h, mat, seg=24, at=(0, 0, 0), rot=(0, 0, 0), bevel=0.0, smooth=35):
    return cyl(name, 0.0, r, h, mat, seg, at, rot, bevel=bevel, smooth=smooth)


def sphere(name, r, mat, seg=24, rings=16, at=(0, 0, 0), rot=(0, 0, 0), scale=None, smooth=180):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=r)
    o = _obj(name, bm, mat)
    finish(o, 0, smooth=smooth)
    return place(o, at, rot, scale)


def ico(name, r, mat, sub=2, at=(0, 0, 0), rot=(0, 0, 0), scale=None, smooth=180):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r)
    o = _obj(name, bm, mat)
    finish(o, 0, smooth=smooth)
    return place(o, at, rot, scale)


def torus(name, R, r, mat, seg=32, tseg=12, at=(0, 0, 0), rot=(0, 0, 0), arc=TAU, smooth=180):
    """Toro deitado no plano xy do jogo (como TorusGeometry: o buraco olha para z)."""
    bm = bmesh.new()
    full = abs(arc - TAU) < 1e-6
    n = seg if full else seg + 1
    rings = []
    for i in range(n):
        a = arc * i / seg
        ring = []
        for j in range(tseg):
            b = TAU * j / tseg
            x = (R + r * math.cos(b)) * math.cos(a)
            y = (R + r * math.cos(b)) * math.sin(a)
            z = r * math.sin(b)
            ring.append(bm.verts.new((x, z, y)))  # jogo (x, y, z) com z do toro → profundidade
        rings.append(ring)
    for i in range(seg):
        a, b2 = rings[i], rings[(i + 1) % n]
        for j in range(tseg):
            bm.faces.new((a[j], a[(j + 1) % tseg], b2[(j + 1) % tseg], b2[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    o = _obj(name, bm, mat)
    finish(o, 0, smooth=smooth)
    return place(o, at, rot)


def lathe(name, profile, mat, seg=24, at=(0, 0, 0), rot=(0, 0, 0), smooth=50, scale=None):
    """Sólido de revolução à volta de y. `profile`: [(raio, y), …] de baixo para cima."""
    bm = bmesh.new()
    rings = []
    for (r, y) in profile:
        if r <= 1e-6:
            rings.append([bm.verts.new((0, 0, y))])
            continue
        rings.append([bm.verts.new((r * math.cos(TAU * i / seg), r * math.sin(TAU * i / seg), y)) for i in range(seg)])
    for a, b in zip(rings, rings[1:]):
        if len(a) == 1 and len(b) == 1:
            continue
        if len(a) == 1:
            for i in range(seg):
                bm.faces.new((a[0], b[i], b[(i + 1) % seg]))
        elif len(b) == 1:
            for i in range(seg):
                bm.faces.new((a[i], b[0], a[(i + 1) % seg]))
        else:
            for i in range(seg):
                bm.faces.new((a[i], a[(i + 1) % seg], b[(i + 1) % seg], b[i]))
    # Tampas planas onde o perfil não fecha.
    if len(rings[0]) > 1:
        bm.faces.new(list(reversed(rings[0])))
    if len(rings[-1]) > 1:
        bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    o = _obj(name, bm, mat)
    finish(o, 0, smooth=smooth)
    return place(o, at, rot, scale)


def capsule(name, r, length, mat, seg=20, at=(0, 0, 0), rot=(0, 0, 0)):
    """Cápsula ao longo de y (como CapsuleGeometry(r, length))."""
    prof = []
    n = 6
    for i in range(n + 1):
        a = -PI / 2 + (PI / 2) * i / n
        prof.append((r * math.cos(a), -length / 2 + r * math.sin(a)))
    for i in range(n + 1):
        a = (PI / 2) * i / n
        prof.append((r * math.cos(a), length / 2 + r * math.sin(a)))
    prof[0] = (0, prof[0][1])
    prof[-1] = (0, prof[-1][1])
    return lathe(name, prof, mat, seg, at, rot, smooth=180)


def prism(name, pts, depth, mat, at=(0, 0, 0), rot=(0, 0, 0), bevel=0.02, segs=2, smooth=35):
    """Forma 2D `pts` [(x, y), …] no plano xy do jogo, com espessura `depth` em z (centrada)."""
    bm = bmesh.new()
    front = [bm.verts.new((x, depth / 2, y)) for (x, y) in pts]
    back = [bm.verts.new((x, -depth / 2, y)) for (x, y) in pts]
    bm.faces.new(front)
    bm.faces.new(list(reversed(back)))
    n = len(pts)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((front[i], back[i], back[j], front[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    o = _obj(name, bm, mat)
    finish(o, bevel, segs, smooth)
    return place(o, at, rot)


def plane(name, w, d, mat, at=(0, 0, 0), rot=(0, 0, 0), sub=0):
    """Plano deitado (largura x, fundo z), virado para cima."""
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=sub + 1, y_segments=sub + 1, size=0.5)
    bmesh.ops.scale(bm, vec=(w, d, 1), verts=bm.verts)
    o = _obj(name, bm, mat)
    return place(o, at, rot)


def quad(name, w, h, mat, at=(0, 0, 0), rot=(0, 0, 0)):
    """Plano de pé (como PlaneGeometry: largura x, altura y, virado para +z)."""
    bm = bmesh.new()
    vs = [bm.verts.new(V(x, y, 0)) for (x, y) in ((-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2))]
    bm.faces.new(vs)
    o = _obj(name, bm, mat)
    return place(o, at, rot)


def disc(name, r, mat, seg=32, at=(0, 0, 0), rot=(0, 0, 0)):
    """Círculo deitado virado para cima (como CircleGeometry rodado −90° em x)."""
    bm = bmesh.new()
    bmesh.ops.create_circle(bm, cap_ends=True, cap_tris=True, segments=seg, radius=r)
    o = _obj(name, bm, mat)
    return place(o, at, rot)


def ring(name, r0, r1, mat, seg=32, at=(0, 0, 0), rot=(0, 0, 0)):
    """Anel deitado virado para cima (como RingGeometry rodado −90° em x)."""
    bm = bmesh.new()
    inner = [bm.verts.new((r0 * math.cos(TAU * i / seg), r0 * math.sin(TAU * i / seg), 0)) for i in range(seg)]
    outer = [bm.verts.new((r1 * math.cos(TAU * i / seg), r1 * math.sin(TAU * i / seg), 0)) for i in range(seg)]
    for i in range(seg):
        j = (i + 1) % seg
        bm.faces.new((inner[i], outer[i], outer[j], inner[j]))
    o = _obj(name, bm, mat)
    return place(o, at, rot)


def tube(name, pts, r, mat, seg=10, at=(0, 0, 0), rot=(0, 0, 0), caps=True):
    """Tubo ao longo dos pontos `pts` [(x, y, z), …] do jogo."""
    bm = bmesh.new()
    P = [Vector(V(*p)) for p in pts]
    rings = []
    for i, p in enumerate(P):
        t = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized()
        up = Vector((0, 0, 1)) if abs(t.z) < 0.9 else Vector((1, 0, 0))
        n1 = t.cross(up).normalized()
        n2 = t.cross(n1).normalized()
        rings.append([bm.verts.new(p + (n1 * math.cos(TAU * k / seg) + n2 * math.sin(TAU * k / seg)) * r) for k in range(seg)])
    for a, b in zip(rings, rings[1:]):
        for k in range(seg):
            bm.faces.new((a[k], a[(k + 1) % seg], b[(k + 1) % seg], b[k]))
    if caps:
        bm.faces.new(list(reversed(rings[0])))
        bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    o = _obj(name, bm, mat)
    finish(o, 0, smooth=60)
    return place(o, at, rot)


def deform(o, fn):
    """Mexe nos vértices: fn(x, y, z) → (x, y, z), nas coordenadas do jogo (locais da peça)."""
    for v in o.data.vertices:
        x, y, z = v.co.x, v.co.z, -v.co.y
        nx, ny, nz = fn(x, y, z)
        v.co = Vector((nx, -nz, ny))
    o.data.update()
    return o


def noise(o, amp, freq=3.0, seed=0, keep_bottom=False):
    """Irregularidade suave (pedras, troncos, bolos feitos à mão)."""
    import mathutils.noise as N
    off = Vector((seed * 13.1, seed * 7.7, seed * 3.3))
    minz = min(v.co.z for v in o.data.vertices) if keep_bottom else None
    for v in o.data.vertices:
        if keep_bottom and v.co.z <= minz + 1e-4:
            continue
        d = N.noise_vector(v.co * freq + off)
        v.co += d * amp
    o.data.update()
    return o


FONT = os.path.join(HERE, 'fontes', 'fredoka-bold.ttf')
_font = None


def text3d(name, body, size, depth, mat, at=(0, 0, 0), rot=(0, 0, 0), align='CENTER', bevel=0.0):
    """Texto em relevo (letra Fredoka, a do jogo), de pé no plano xy do jogo e virado para +z."""
    global _font
    if _font is None:
        _font = bpy.data.fonts.load(FONT)
    cu = bpy.data.curves.new(name, 'FONT')
    cu.body = body
    cu.font = _font
    cu.size = size
    cu.extrude = depth / 2
    cu.bevel_depth = bevel
    cu.align_x = align
    cu.align_y = 'CENTER'
    cu.resolution_u = 4
    tmp = bpy.data.objects.new(name + '_txt', cu)
    bpy.context.scene.collection.objects.link(tmp)
    deps = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(tmp.evaluated_get(deps))
    bpy.data.objects.remove(tmp, do_unlink=True)
    bpy.data.curves.remove(cu)
    # O texto do Blender fica deitado (xy) a olhar para +z do Blender: põe-se de pé, virado para +z do jogo.
    me.transform(Matrix.Rotation(PI / 2, 4, 'X'))
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    if mat is not None:
        me.materials.append(mat)
    return place(o, at, rot)


# ── Modelos ────────────────────────────────────────────

_models = []


class Model:
    """Um modelo do jogo: raiz com o nome `name` e peças lá dentro."""

    def __init__(self, name, **extras):
        self.name = name
        self.root = bpy.data.objects.new(name, None)
        self.root.empty_display_size = 0.3
        bpy.context.scene.collection.objects.link(self.root)
        for k, v in extras.items():
            self.root[k] = v
        self.static = []
        self.kept = []
        _models.append(self)

    def add(self, *objs, cast=True, receive=False):
        """Peças paradas (juntam-se numa malha no fim)."""
        for o in objs:
            o['cast'] = 1 if cast else 0
            o['receive'] = 1 if receive else 0
            self.static.append(o)
        return objs[0] if len(objs) == 1 else objs

    def part(self, name, *objs, cast=True, receive=False, pivot=(0, 0, 0)):
        """Peça que o código procura pelo nome (mexe, troca de cor, esconde…). `pivot`: origem (jogo)."""
        for o in objs:
            o['cast'] = 1 if cast else 0
            o['receive'] = 1 if receive else 0
        bpy.context.view_layer.update()
        for o in objs:
            _palette(o)
        o = _join(list(objs), name)
        o.name = name
        o.data.name = name
        o['part'] = name
        # Origem no pivô (as peças foram desenhadas nas coordenadas do modelo).
        pv = V(*pivot)
        o.data.transform(Matrix.Translation(-pv))
        o.matrix_world = Matrix.Translation(pv)
        o['cast'] = objs[0]['cast']
        o['receive'] = objs[0]['receive']
        o.parent = self.root
        self.kept.append(o)
        return o

    def group(self, name, pivot=(0, 0, 0)):
        """Grupo vazio com nome (para pôr peças soltas dentro, ou só marcar um ponto)."""
        e = bpy.data.objects.new(name, None)
        e.empty_display_size = 0.1
        e['part'] = name
        bpy.context.scene.collection.objects.link(e)
        e.matrix_world = Matrix.Translation(V(*pivot))
        e.parent = self.root
        return e

    def close(self):
        # Peças paradas: juntam-se por (sombra, recebe) — o jogo lê isto de cada nó.
        buckets = {}
        bpy.context.view_layer.update()
        for o in self.static:
            _palette(o)
            buckets.setdefault((o['cast'], o['receive']), []).append(o)
        for i, ((cast, rec), objs) in enumerate(sorted(buckets.items())):
            o = _join(objs, f'{self.name}_corpo{i or ""}')
            o['cast'] = cast
            o['receive'] = rec
            o.parent = self.root
        return self


def _join(objs, name):
    if len(objs) == 1:
        o = objs[0]
        o.name = name
        bpy.context.view_layer.update()
        mw = o.matrix_world.copy()
        o.data.transform(mw)
        o.matrix_world = Matrix.Identity(4)
        return o
    bpy.context.view_layer.update()
    # O join só guarda as UV se todas as peças tiverem a mesma camada.
    uvs = any(o.data.uv_layers for o in objs)
    for o in objs:
        if uvs:
            (o.data.uv_layers.active or o.data.uv_layers.new()).name = 'UVMap'
        o.data.transform(o.matrix_world)
        o.matrix_world = Matrix.Identity(4)
    target = objs[0]
    with bpy.context.temp_override(active_object=target, selected_editable_objects=objs, selected_objects=objs, object=target):
        bpy.ops.object.join()
    target.name = name
    return target


def export(name):
    """Grava o .blend (modelos lado a lado, para se verem) e o .glb do jogo."""
    for m in _models:
        m.close()
    # Lado a lado no Blender, em filas (o jogo põe cada modelo na origem).
    bpy.context.view_layer.update()
    sizes = []
    for m in _models:
        pts = [d.matrix_world @ Vector(c) for d in m.root.children_recursive if d.type == 'MESH' for c in d.bound_box]
        if pts:
            sizes.append((min(p.x for p in pts), max(p.x for p in pts), min(p.y for p in pts), max(p.y for p in pts)))
        else:
            sizes.append((-0.5, 0.5, -0.5, 0.5))
    total = sum(b - a for a, b, _, _ in sizes) + 0.6 * len(sizes)
    row_w = max(max(b - a for a, b, _, _ in sizes), math.sqrt(total * 6))
    x = y = row_d = 0.0
    for m, (x0, x1, y0, y1) in zip(_models, sizes):
        if x > 0 and x + (x1 - x0) > row_w:
            x, y, row_d = 0.0, y + row_d + 0.8, 0.0
        m.root.location = Vector((x - x0, y - y0, 0))
        x += (x1 - x0) + 0.6
        row_d = max(row_d, y1 - y0)
    for o in bpy.data.objects:
        if o.type == 'MESH':
            o.data.validate()
    os.makedirs(OUT, exist_ok=True)
    paleta.save()
    for img in bpy.data.images:
        if img.filepath and os.path.basename(img.filepath) == 'paleta.png':
            img.reload()
    blend = os.path.join(HERE, f'{name}.blend')
    bpy.ops.wm.save_as_mainfile(filepath=blend, compress=True)
    glb = os.path.join(OUT, f'{name}.glb')
    bpy.ops.export_scene.gltf(
        filepath=glb,
        export_format='GLB',
        export_extras=True,
        export_yup=True,
        export_apply=True,
        export_materials='EXPORT',
        export_image_format='NONE',
        export_normals=True,
        export_texcoords=True,  # só as malhas com UV (ex.: placas do dado, onde o jogo põe o número)
        export_tangents=False,
        export_animations=False,
        export_cameras=False,
        export_lights=False,
    )
    tris = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in bpy.data.objects if o.type == 'MESH')
    print(f'[festa] {name}: {len(_models)} modelos, {tris} triângulos → {glb}')
