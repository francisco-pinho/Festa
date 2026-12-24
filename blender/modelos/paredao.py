"""«Buraco na Parede» (minigames/WallHole.ts): chão de azulejo com o xadrez (no lugar, numa só peça).
As paredes ficam no código: os blocos têm o comprimento dos buracos de cada vez."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403

reset()
HALF = 8

m = Model('chao')
m.add(box('laje', HALF * 2, 1, HALF * 2, surf('tiles', '#9ad0ff', rough=0.5), at=(0, -0.5, 0), bevel=0.03), cast=False, receive=True)
DARK = surf('tiles', '#7fbdf0', rough=0.5)
for i in range(-HALF + 1, HALF, 2):
    for j in range(-HALF + 1, HALF, 2):
        if ((i + j) // 2) % 2 == 0:
            continue
        m.add(box('xadrez', 2, 0.02, 2, DARK, at=(i, 0.01, j), bevel=0), cast=False, receive=True)

export('paredao')
