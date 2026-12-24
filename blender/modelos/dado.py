"""Dado de 6 faces (three/Dice.ts), de lado 1 (o tamanho vem da escala): o dado numerado da KayKit
(Board Game Bits, D6_C). A KayKit tem os números noutra ordem (ao espelho da nossa), por isso as UV
das 6 faces são trocadas: cada face mostra o valor que o jogo lá espera, direito. Slot a: o jogo põe
a textura dos números (dice_blue.png / dice_yellow.png do pack, com os números mais claros)."""
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403

reset()

o = kaykit('kaykit-boardgame/D6_C_blue', team('a'), keep_uv=True)
o.data.transform(Matrix.Scale(1 / 0.75, 4))  # lado 0.75 → 1
me = o.data
uv = me.uv_layers.active.data


def g(v):
    """Blender → jogo."""
    return Vector((v.x, v.z, -v.y))


# Face de cada valor no jogo: normal e para onde fica o cimo do número (UP_ROTATION de Dice.ts).
WANT = {
    1: ((1, 0, 0), (0, 0, -1)),
    6: ((-1, 0, 0), (0, 0, -1)),
    2: ((0, 1, 0), (0, 0, -1)),
    5: ((0, -1, 0), (0, 0, 1)),
    3: ((0, 0, 1), (0, 1, 0)),
    4: ((0, 0, -1), (0, -1, 0)),
}

# As faces planas (2 triângulos cada) com o número: na fila de cima da textura (1 a 6, 128 px cada).
faces = {}
for p in me.polygons:
    n = g(p.normal)
    ax = max(range(3), key=lambda i: abs(n[i]))
    if abs(n[ax]) < 0.99:
        continue
    li = list(p.loop_indices)
    cu = sum(uv[i].uv.x for i in li) / len(li)
    cv = sum(uv[i].uv.y for i in li) / len(li)
    if (1 - cv) * 1024 > 128:
        continue
    key = tuple(round(c) for c in n)
    faces.setdefault(key, {'digit': int(cu * 1024 // 128) + 1, 'polys': []})['polys'].append(p.index)
assert len(faces) == 6 and sorted(f['digit'] for f in faces.values()) == [1, 2, 3, 4, 5, 6], faces


def frame(nrm, up):
    n = Vector(nrm)
    u = Vector(up)
    return n * 0.5, u.cross(n), u  # centro, direita, cima (vista de fora)


def pos(i):
    return g(me.vertices[me.loops[i].vertex_index].co)


# Mapa afim (a, b) → UV de cada número, tirado da face onde a KayKit o pôs.
maps = {}
for nrm, f in faces.items():
    li = [i for pi in f['polys'] for i in me.polygons[pi].loop_indices]
    # Cimo do número nesta face: para onde cresce o v (a imagem tem o cimo em v = 1 no Blender).
    p = me.polygons[f['polys'][0]]
    l0, l1, l2 = list(p.loop_indices)[:3]
    e1, e2 = pos(l1) - pos(l0), pos(l2) - pos(l0)
    d1, d2 = uv[l1].uv - uv[l0].uv, uv[l2].uv - uv[l0].uv
    det = d1.x * d2.y - d2.x * d1.y
    up = ((e2 * d1.x - e1 * d2.x) / det).normalized()
    up = tuple(round(c) for c in up)
    c, r, u = frame(nrm, up)
    A = np.array([[(pos(i) - c).dot(r), (pos(i) - c).dot(u), 1] for i in li])
    B = np.array([tuple(uv[i].uv) for i in li])
    maps[f['digit']] = np.linalg.lstsq(A, B, rcond=None)[0]

for value, (nrm, up) in WANT.items():
    c, r, u = frame(nrm, up)
    for pi in faces[tuple(nrm)]['polys']:
        for i in me.polygons[pi].loop_indices:
            a = np.array([(pos(i) - c).dot(r), (pos(i) - c).dot(u), 1])
            uv[i].uv = tuple(a @ maps[value])

m = Model('dado')
m.add(o)
export('dado')
