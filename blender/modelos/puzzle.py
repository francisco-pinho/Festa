"""«Puzzle» (minigames/Jigsaw.ts): cavalete do quadro e moldura do cursor."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403

reset()
N, TILE, BY = 3, 0.62, 2.6
W = N * TILE + 0.3

# Cavalete (origem no chão, no meio do jogador; quadro em z = -0.9): quadro com moldura,
# pernas em A por trás, perna de trás, travessa de cima e prateleira com pincéis.
m = Model('cavalete')
WOOD = surf('wood', '#6b4a2a')
WOODY = surf('wood', '#6b4a2a', along='y')
m.add(box('quadro', W, W, 0.12, WOOD, at=(0, BY, -0.9), bevel=0.02))
for sy in (-1, 1):
    m.add(box('moldura', W + 0.12, 0.08, 0.16, surf('wood', '#4e3420', along='x'), at=(0, BY + sy * (W / 2 + 0.02), -0.88), bevel=0.02))
for sx in (-1, 1):
    m.add(box('moldura', 0.08, W + 0.2, 0.16, surf('wood', '#4e3420', along='y'), at=(sx * (W / 2 + 0.02), BY, -0.88), bevel=0.02))
    m.add(tube('perna', [(sx * 0.95, 0, -1.0), (sx * 0.28, 3.95, -1.02)], 0.06, WOODY, seg=8))
m.add(tube('perna_tras', [(0, 3.75, -1.05), (0, 0, -1.9)], 0.055, WOODY, seg=8))
m.add(box('travessa', 0.5, 0.12, 0.14, WOOD, at=(0, BY + W / 2 + 0.1, -0.86), bevel=0.02))
m.add(box('prateleira', W + 0.3, 0.06, 0.26, WOOD, at=(0, BY - W / 2 - 0.08, -0.8), bevel=0.02))
for i, c in enumerate(('#ff3b5c', '#2f7dff', '#ffd23f')):
    x = -0.6 + i * 0.22
    m.add(cyl('pincel', 0.02, 0.025, 0.4, toon('#c89a62'), seg=6, at=(x, BY - W / 2 - 0.03, -0.72), rot=(0, 0, PI / 2 - 0.15)), cast=False)
    m.add(cone('ponta', 0.03, 0.08, toon(c), seg=6, at=(x + 0.23, BY - W / 2 - 0.0, -0.72), rot=(0, 0, -PI / 2 - 0.15)), cast=False)
m.add(box('lata', 0.16, 0.18, 0.16, toon('#c9ced8'), at=(0.7, BY - W / 2 + 0.04, -0.75), bevel=0.02), cast=False)

# Moldura do cursor (peça de TILE x TILE, centrada): barras douradas com cantos redondos.
m = Model('cursor')
GOLD = toon('#ffd23f')
for (w, h, x, y) in ((TILE, 0.06, 0, TILE / 2), (TILE, 0.06, 0, -TILE / 2), (0.06, TILE, -TILE / 2, 0), (0.06, TILE, TILE / 2, 0)):
    m.add(box('barra', w, h, 0.04, GOLD, at=(x, y, 0), bevel=0.012), cast=False)
for sx in (-1, 1):
    for sy in (-1, 1):
        m.add(sphere('canto', 0.05, GOLD, seg=10, rings=6, scale=(1, 1, 0.6), at=(sx * TILE / 2, sy * TILE / 2, 0)), cast=False)

export('puzzle')
