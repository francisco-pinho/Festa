"""«Plataformas que Caem» (minigames/FallingTiles.ts): azulejo hexagonal e racha."""
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403

reset()
HEX = 1.05

# (create_cone põe o 1.º vértice em +x; o CylinderGeometry põe-no em +z: roda-se 30°.)
# Azulejo (centro a meio da altura, 0.5): tampo com o material da equipa (slot a), rebordo,
# e um bloco de rocha por baixo que se vê quando cai.
m = Model('azulejo')
m.add(cyl('tampo', HEX * 0.96, HEX * 0.9, 0.5, team('a'), seg=6, rot=(0, PI / 6, 0), bevel=0.05, smooth=20), receive=True)
ROCK = toon('#4a3a36')
rock = cyl('rocha', HEX * 0.86, HEX * 0.35, 0.45, ROCK, seg=6, at=(0, -0.45, 0), rot=(0, PI / 6, 0), rings=3)
noise(rock, 0.06, freq=2.5, seed=3)
m.add(rock, cast=False)

# Racha: risca escura em ziguezague com dois ramos (deitada, 1.68 de comprido).
m = Model('racha')
DARK = toon('#3a2a22')
random.seed(7)


def strip(name, pts, w):
    top = [(x, z + w / 2) for x, z in pts]
    bot = [(x, z - w / 2) for x, z in reversed(pts)]
    return prism(name, top + bot, 0.04, DARK, rot=(PI / 2, 0, 0), bevel=0)


n = 9
main = [(-0.84 + 1.68 * i / (n - 1), (random.random() - 0.5) * 0.12 if 0 < i < n - 1 else 0) for i in range(n)]
m.add(strip('racha', main, 0.07), cast=False)
m.add(strip('ramo', [main[3], (main[3][0] + 0.12, 0.2), (main[3][0] + 0.2, 0.32)], 0.04), cast=False)
m.add(strip('ramo2', [main[6], (main[6][0] - 0.06, -0.18), (main[6][0] + 0.04, -0.3)], 0.04), cast=False)

export('azulejos')
