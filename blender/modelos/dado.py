"""Dado de 6 faces (three/Dice.ts), de lado 1 (o tamanho vem da escala). Corpo almofadado (slot a),
molduras e rebites (slot b) e uma placa por face (slots p1..p6, com a textura do número desenhada
pelo jogo; UV 0..1 em cada placa). Cada placa fica na face que o jogo vira para cima com esse valor."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403
from kit import _obj, finish  # noqa: E402

reset()
PANEL = 0.32


def to_game(o, M):
    o.matrix_world = C @ M @ CI @ o.matrix_world
    return o


def rounded(h, r, n=8):
    """Quadrado de cantos redondos (meia-largura h, raio r), em sentido anti-horário, começando no canto (+,+)."""
    a = h - r
    pts = []
    for cx, cy, a0 in ((a, a, 0), (-a, a, PI / 2), (-a, -a, PI), (a, -a, PI * 1.5)):
        for i in range(n + 1):
            t = a0 + (PI / 2) * i / n
            pts.append((cx + r * math.cos(t), cy + r * math.sin(t)))
    return pts


def slab(name, pts, z0, z1, mat, hole=None):
    """Forma no plano xy do jogo, de z0 a z1 (frente em z1). `hole`: contorno de dentro (mesmo nº de pontos)."""
    bm = bmesh.new()
    n = len(pts)
    fo = [bm.verts.new(V(x, y, z1)) for x, y in pts]
    bo = [bm.verts.new(V(x, y, z0)) for x, y in pts]
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((fo[i], bo[i], bo[j], fo[j]))
    if hole is None:
        bm.faces.new(fo)
        bm.faces.new(list(reversed(bo)))
    else:
        fi = [bm.verts.new(V(x, y, z1)) for x, y in hole]
        bi = [bm.verts.new(V(x, y, z0)) for x, y in hole]
        for i in range(n):
            j = (i + 1) % n
            bm.faces.new((fi[j], bi[j], bi[i], fi[i]))
            bm.faces.new((fo[i], fo[j], fi[j], fi[i]))
            bm.faces.new((bo[j], bo[i], bi[i], bi[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return _obj(name, bm, mat)


def panel_uv(o):
    """UV pela posição (como o jogo fazia): u = x/(2P) + 0.5; v ao contrário (o glTF inverte o v)."""
    me = o.data
    uv = me.uv_layers.new(name='UVMap')
    for loop in me.loops:
        p = me.vertices[loop.vertex_index].co  # Blender (x, -z, y) → jogo x = p.x, y = p.z
        uv.data[loop.index].uv = (p.x / (2 * PANEL) + 0.5, 0.5 - p.z / (2 * PANEL))
    return o


# Rotação que põe a face com o valor virada para +y (igual ao UP_ROTATION do jogo).
UP = {
    1: Matrix.Rotation(PI / 2, 4, 'Z'),
    6: Matrix.Rotation(-PI / 2, 4, 'Z'),
    2: Matrix.Identity(4),
    5: Matrix.Rotation(PI, 4, 'X'),
    3: Matrix.Rotation(-PI / 2, 4, 'X'),
    4: Matrix.Rotation(PI / 2, 4, 'X'),
}
TO_TOP = Matrix.Rotation(-PI / 2, 4, 'X')

m = Model('dado')
CORE = team('a')
TRIM = team('b')
m.add(box('corpo', 1, 1, 1, CORE, bevel=0.2, segs=5, smooth=40))
# Moldura: 0.448–0.55 à frente da face (tapa a curva da aresta); o painel fica em 0.51–0.53.
outer = rounded(0.406, 0.146)
inner = rounded(0.284, 0.064)
for v in range(1, 7):
    M = UP[v].inverted() @ TO_TOP
    fr = slab('moldura', outer, 0.448, 0.55, TRIM, hole=inner)
    finish(fr, bevel=0.016, segs=3, smooth=35)
    m.add(to_game(fr, M))
    pn = slab('placa', rounded(PANEL, 0.1), 0.51, 0.53, team(f'p{v}'))
    panel_uv(pn)
    finish(pn, smooth=35)
    m.add(to_game(pn, M), cast=False)
# Rebites nos 8 cantos, entre as placas.
for x in (-1, 1):
    for y in (-1, 1):
        for z in (-1, 1):
            m.add(sphere('rebite', 0.055, TRIM, seg=12, rings=8, at=(x * 0.425, y * 0.425, z * 0.425)))

export('dado')
