"""«Morteiros» (minigames/MortarMayhem.ts): base de pedra, ladrilho e obus."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403

reset()
T = 1.05
W = T * 3 + 0.3

# Base de cada jogador (origem no chão, no centro; tampo em y = 0.2): laje de pedra,
# rebordo de metal e rebites nos cantos.
m = Model('base')
m.add(box('laje', W, 0.3, W, surf('stone', '#6b5a48'), at=(0, 0.05, 0), bevel=0.04), receive=True)
METAL = toon('#4a4552')
for s in (-1, 1):
    m.add(box('rebordo', W + 0.06, 0.08, 0.08, METAL, at=(0, 0.17, s * (W / 2 + 0.01)), bevel=0.02), cast=False)
    m.add(box('rebordo', 0.08, 0.08, W + 0.06, METAL, at=(s * (W / 2 + 0.01), 0.17, 0), bevel=0.02), cast=False)
for sx in (-1, 1):
    for sz in (-1, 1):
        m.add(sphere('rebite', 0.07, toon('#c9ced8'), seg=8, rings=6, scale=(1, 0.6, 1), at=(sx * W / 2, 0.22, sz * W / 2)), cast=False)

# Ladrilho (centrado, 0.97 x 0.12): calçada com o material que pisca (slot a).
m = Model('ladrilho')
m.add(box('ladrilho', T - 0.08, 0.12, T - 0.08, team('a'), bevel=0.03), cast=False, receive=True)

# Obus (centrado, raio 0.22): corpo em gota, cinta, aletas na cauda e espoleta.
m = Model('obus')
SHELL = toon('#2b2733')
prof = [(0, -0.42), (0.06, -0.4), (0.09, -0.3), (0.16, -0.12), (0.21, 0.02), (0.22, 0.1), (0.19, 0.2), (0.12, 0.27), (0.05, 0.3), (0, 0.3)]
m.add(lathe('corpo', prof, SHELL, seg=16, smooth=60, at=(0, 0, 0), rot=(PI, 0, 0)))
m.add(torus('cinta', 0.215, 0.02, toon('#c9a24a'), seg=16, tseg=4, at=(0, -0.08, 0), rot=(PI / 2, 0, 0)), cast=False)
m.add(cyl('espoleta', 0.04, 0.06, 0.08, toon('#c9a24a'), seg=8, at=(0, -0.33, 0)), cast=False)
for i in range(4):
    a = TAU * i / 4
    m.add(prism('aleta', [(0.04, 0), (0.15, 0.04), (0.15, 0.16), (0.04, 0.2)], 0.015, SHELL, at=(0, 0.25, 0), rot=(0, a, 0), bevel=0), cast=False)

export('morteiro')
