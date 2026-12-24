"""«Corrida da Bandeira» (minigames/FlagRace.ts): pista, barreira e bandeira da meta."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403
import bmesh  # noqa: E402

reset()
START, FINISH = -14, 14
LANES = (-1.3, 1.3)
L = FINISH - START + 4
CX = (START + FINISH) / 2

# Pista (no lugar, origem no centro do mundo): duas faixas de tartã, linhas brancas,
# partida branca e meta aos quadrados.
m = Model('pista')
for z in LANES:
    m.add(box('faixa', L, 0.04, 2.2, surf('tartan', '#c8503a'), at=(CX, 0.02, z), bevel=0.01), cast=False, receive=True)
WHITE = toon('#ffffff')
for z in (-2.45, 0, 2.45):
    m.add(box('linha', L, 0.05, 0.08, WHITE, at=(CX, 0.03, z), bevel=0), cast=False)
m.add(box('partida', 0.25, 0.05, 4.9, WHITE, at=(START, 0.04, 0), bevel=0), cast=False)
DARK = toon('#1b1033')
n = 14
for i in range(n):
    for j in range(2):
        mat = DARK if (i + j) % 2 else WHITE
        m.add(box('meta', 0.125, 0.05, 4.9 / n, mat, at=(FINISH - 0.0625 + j * 0.125, 0.04, -2.45 + (i + 0.5) * 4.9 / n), bevel=0), cast=False)
# Números das faixas, pintados antes da partida.
for k, z in enumerate(LANES):
    m.add(text3d('numero', str(k + 1), 0.9, 0.01, WHITE, at=(START - 1.1, 0.045, z), rot=(-PI / 2, 0, 0)), cast=False)

# Barreira (no lugar, origem no chão, ao centro da faixa): trave às riscas, pés em L com contrapeso.
m = Model('barreira')
for i in range(6):
    w = 1.8 / 6
    m.add(box('trave', 0.1, 0.12, w, toon('#ffffff' if i % 2 else '#ff3b5c'), at=(0, 0.55, -0.9 + (i + 0.5) * w), bevel=0.015))
LEG = toon('#2b2236')
for sz in (-0.85, 0.85):
    m.add(box('perna', 0.08, 0.55, 0.08, LEG, at=(0, 0.28, sz), bevel=0.015))
    m.add(box('pe', 0.5, 0.05, 0.08, LEG, at=(0.18, 0.025, sz), bevel=0.015))
    m.add(box('peso', 0.12, 0.07, 0.12, toon('#c9ced8'), at=(0.38, 0.06, sz), bevel=0.02))

# Bandeira da meta (origem no pé do mastro): mastro com base e bola, pano a ondular.
m = Model('bandeira')
m.add(cyl('mastro', 0.06, 0.06, 3.2, toon('#e8e8e8'), seg=10, at=(0, 1.6, 0)))
m.add(cyl('base', 0.25, 0.3, 0.12, toon('#2b2236'), seg=16, at=(0, 0.06, 0), bevel=0.03))
m.add(sphere('bola', 0.1, toon('#ffd23f', e='#ffd23f', ei=0.3), seg=12, rings=8, at=(0, 3.25, 0)))
cloth = box('pano', 0.05, 0.8, 1.2, toon('#ffd23f'), at=(0, 2.75, 0.6), bevel=0)
# Pano subdividido para ondular (deform em coordenadas locais, antes de colocar).
bm = bmesh.new()
bm.from_mesh(cloth.data)
bmesh.ops.subdivide_edges(bm, edges=[e for e in bm.edges if abs((e.verts[0].co - e.verts[1].co).y) > 0.5], cuts=10, use_grid_fill=True)
bm.to_mesh(cloth.data)
bm.free()
deform(cloth, lambda x, y, z: (x + math.sin((z + 0.6) * 4.5) * 0.08 * (z + 0.6) / 1.2, y - (z + 0.6) * 0.06, z))
m.add(cloth, cast=False)

export('bandeira')
