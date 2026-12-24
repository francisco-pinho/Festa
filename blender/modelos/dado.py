"""Dado de 6 faces (three/Dice.ts), de lado 1 (o tamanho vem da escala): corpo de cantos redondos, um botão
redondo em cada face e o número em relevo (letra Lilita One, a dos números do tabuleiro), com uma cor por
número. É tudo um só material (slot a): o u das UV aponta para a coluna da cor na tira que o jogo cria
(0 = corpo, 1 = botões, 2 a 7 = números 1 a 6; ver COLORS em Dice.ts)."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403
from kit import _obj  # noqa: E402

reset()

COLUMNS = 8
LILITA = bpy.data.fonts.load(os.path.join(HERE, 'fontes', 'lilita-one.ttf'))

# Face de cada valor no jogo: normal e para onde fica o cimo do número (UP_ROTATION de Dice.ts).
FACES = {
    1: ((1, 0, 0), (0, 0, -1)),
    6: ((-1, 0, 0), (0, 0, -1)),
    2: ((0, 1, 0), (0, 0, -1)),
    5: ((0, -1, 0), (0, 0, 1)),
    3: ((0, 0, 1), (0, 1, 0)),
    4: ((0, 0, -1), (0, -1, 0)),
}


def paint(o, column):
    """Todas as UV da peça no meio da coluna da cor."""
    for uv in (o.data.uv_layers.active or o.data.uv_layers.new(name='UVMap')).data:
        uv.uv = ((column + 0.5) / COLUMNS, 0.5)
    return o


def body(power=6.5, half=0.487, cuts=9):
    """Cubo inchado: |x|^n + |y|^n + |z|^n = 1 (n maior = mais quadrado)."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=2)
    bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=cuts, use_grid_fill=True)
    for v in bm.verts:
        p = Vector([math.tan(c * PI / 4 * 0.92) / math.tan(PI / 4 * 0.92) for c in v.co])
        v.co = p / sum(abs(c) ** power for c in p) ** (1 / power) * half
    for f in bm.faces:
        f.smooth = True
    return _obj('corpo', bm, team('a'))


def button(r=0.352, z0=0.42, z1=0.503, bevel=0.02, seg=36):
    """Disco com a borda arredondada, virado para +z (sem fundo, que fica dentro do corpo)."""
    bm = bmesh.new()
    profile = [(r + 0.01, z0)] + [(r - bevel + bevel * math.cos(a), z1 - bevel + bevel * math.sin(a)) for a in (0.1, PI / 4, PI / 2)]
    rings = [[bm.verts.new((k * math.cos(TAU * i / seg), k * math.sin(TAU * i / seg), z)) for i in range(seg)] for k, z in profile]
    for a, b in zip(rings, rings[1:]):
        for i in range(seg):
            bm.faces.new((a[i], a[(i + 1) % seg], b[(i + 1) % seg], b[i])).smooth = True
    bm.faces.new(rings[-1])
    return _obj('botao', bm, team('a'))


def digit(value, size=0.76, z0=0.49, height=0.05, bevel=0.008):
    """O número em relevo, ao centro e virado para +z."""
    cu = bpy.data.curves.new('numero', 'FONT')
    cu.body = str(value)
    cu.font = LILITA
    cu.size = size
    cu.extrude = height / 2
    cu.offset = -0.01
    cu.bevel_depth = bevel
    cu.bevel_resolution = 0
    cu.resolution_u = 3
    tmp = bpy.data.objects.new('txt', cu)
    bpy.context.scene.collection.objects.link(tmp)
    me = bpy.data.meshes.new_from_object(tmp.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(tmp, do_unlink=True)
    bpy.data.curves.remove(cu)
    bm = bmesh.new()
    bm.from_mesh(me)
    bpy.data.meshes.remove(me)
    # As costas ficam dentro do botão.
    bm.normal_update()
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.normal.z < -0.5], context='FACES')
    xs, ys = [v.co.x for v in bm.verts], [v.co.y for v in bm.verts]
    bmesh.ops.translate(bm, verts=bm.verts, vec=(-(min(xs) + max(xs)) / 2, -(min(ys) + max(ys)) / 2, z0 + height / 2))
    return _obj('numero', bm, team('a'))


m = Model('dado')
m.add(paint(body(), 0))
for value, (normal, up) in FACES.items():
    n, u = V(*normal), V(*up)
    turn = Matrix((u.cross(n), u, n)).transposed().to_4x4()
    for o, column in ((button(), 1), (digit(value), 1 + value)):
        o.matrix_world = turn
        m.add(paint(o, column))

export('dado')
