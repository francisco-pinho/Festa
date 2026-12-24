"""«Não Olhes» (minigames/LookAway.ts): seta com contorno e estrado do solitário."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403

reset()

# Seta (a apontar para cima, centrada): corpo na cor da direção (slot a) e contorno escuro
# (cópia maior, só com as faces de trás).
m = Model('seta')
PTS = [(-0.17, -0.5), (0.17, -0.5), (0.17, 0.05), (0.42, 0.05), (0, 0.55), (-0.42, 0.05), (-0.17, 0.05)]
PTS = [(x * 1.1, y * 1.08) for x, y in PTS]
m.add(prism('seta', PTS, 0.22, team('a'), bevel=0.04, segs=2), cast=False)
m.add(place(prism('contorno', PTS, 0.22, basic('#1d1433', side='back'), bevel=0.04, segs=2), scale=1.12), cast=False)

# Estrado (origem no chão; 0.5 de altura): tampo de tábuas, lado pintado, friso dourado,
# degrau à frente e luzinhas à volta.
m = Model('estrado')
BLUE = '#2f7dff'
m.add(cyl('tampo', 1.3, 1.3, 0.06, surf('planks', BLUE, detail=0.8), seg=32, at=(0, 0.47, 0), bevel=0.02), receive=True)
m.add(cyl('lado', 1.3, 1.5, 0.44, surf('paint', BLUE), seg=32, at=(0, 0.22, 0)), receive=True)
m.add(torus('friso', 1.31, 0.04, toon('#ffd23f'), seg=40, tseg=6, at=(0, 0.47, 0), rot=(PI / 2, 0, 0)), cast=False)
m.add(box('degrau', 1.0, 0.24, 0.45, surf('planks', BLUE, detail=0.8), at=(0, 0.12, 1.45), bevel=0.03), receive=True)
LIGHT = toon('#fff4c2', e='#ffd23f', ei=0.8)
for i in range(16):
    a = TAU * i / 16
    m.add(sphere('luz', 0.05, LIGHT, seg=8, rings=6, at=(math.cos(a) * 1.42, 0.25, math.sin(a) * 1.42)), cast=False)

export('olhar')
