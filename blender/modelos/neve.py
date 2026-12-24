"""«Bolas de Neve» (minigames/Snowballs.ts): bolas (grande e pequena, com contorno), margens de
neve e montanhas do fundo (no lugar)."""
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403

reset()
W, TOP, BOTTOM = 11, -12, 12
SLOPE_LEN, SLOPE_H = 30, 14
random.seed(4)


def snowball(name, color, seed):
    """Bola de neve de raio 1 (o jogo escala): bola irregular, montinhos e contorno escuro (faces de trás)."""
    m = Model(name)
    mat = toon(color, e=color, ei=0.12)
    ball = ico('bola', 1, mat, sub=3)
    noise(ball, 0.05, freq=2.2, seed=seed)
    m.add(ball)
    for i in range(5):
        a, b = random.uniform(0, TAU), random.uniform(-0.6, 0.9)
        d = (math.cos(a) * math.cos(b), math.sin(b), math.sin(a) * math.cos(b))
        m.add(ico('montinho', random.uniform(0.18, 0.28), mat, sub=1, at=(d[0] * 0.92, d[1] * 0.92, d[2] * 0.92)), cast=False)
    m.add(ico('contorno', 1.07, basic('#1d3557', side='back'), sub=3), cast=False)


snowball('bola_grande', '#ffffff', 1)
snowball('bola_pequena', '#9fd3ff', 2)

# Margens do campo (as duas, no lugar): cordões de neve irregulares.
m = Model('margens')
SNOW = surf('snow', '#e4ecff')
L = BOTTOM - TOP + 4
for side in (-1, 1):
    bank = box('margem', 1, 1.4, L, SNOW, at=(side * (W + 1.2), 0.2, (TOP + BOTTOM) / 2), bevel=0.3, segs=3)
    import bmesh  # noqa: E402
    bm = bmesh.new()
    bm.from_mesh(bank.data)
    bmesh.ops.subdivide_edges(bm, edges=[e for e in bm.edges if abs((e.verts[0].co - e.verts[1].co).y) > 2], cuts=40, use_grid_fill=True)
    bm.to_mesh(bank.data)
    bm.free()
    noise(bank, 0.12, freq=0.9, seed=10 + side)
    m.add(bank, receive=True)

# Montanhas do fundo (no lugar): rocha irregular e neve no cimo.
m = Model('montanhas')
ROCK = surf('rock', '#8a95a8', scale=3)
CAPS = surf('snow', '#ffffff', scale=3)
for i in range(7):
    h = 22 + ((i * 37) % 14)
    r = 14 + (i % 3) * 4
    x, y, z = -45 + i * 15, h / 2 + SLOPE_H - 4, TOP - SLOPE_LEN - 20 - (i % 2) * 10
    mtn = cyl('montanha', 0.6, r, h, ROCK, seg=9, at=(x, y, z), rings=5)
    noise(mtn, 1.6, freq=0.12, seed=30 + i)
    m.add(mtn, cast=False)
    cap = cyl('neve', 0.5, r * 0.47, h * 0.45, CAPS, seg=9, at=(x, y + h * 0.28, z), rings=3)
    noise(cap, 1.0, freq=0.12, seed=30 + i)
    m.add(cap, cast=False)

export('neve')
