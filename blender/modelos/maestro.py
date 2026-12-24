"""«Maestro» (minigames/Maestro.ts): estrado do maestro."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403

reset()

# Estrado (origem no chão; 0.7 de altura): tampo de tábuas, lado pintado com friso dourado,
# degrau à frente e corrimão curvo atrás do maestro.
m = Model('estrado')
PURPLE = '#7a3fd1'
m.add(cyl('tampo', 1.6, 1.6, 0.06, surf('planks', PURPLE, detail=0.8), seg=36, at=(0, 0.67, 0), bevel=0.02), receive=True)
m.add(cyl('lado', 1.6, 1.8, 0.64, surf('paint', PURPLE), seg=36, at=(0, 0.32, 0)), receive=True)
GOLD = toon('#ffd23f')
m.add(torus('friso', 1.61, 0.045, GOLD, seg=48, tseg=6, at=(0, 0.67, 0), rot=(PI / 2, 0, 0)), cast=False)
m.add(torus('friso2', 1.72, 0.035, GOLD, seg=48, tseg=6, at=(0, 0.2, 0), rot=(PI / 2, 0, 0)), cast=False)
m.add(box('degrau', 1.2, 0.34, 0.5, surf('planks', PURPLE, detail=0.8), at=(0, 0.17, 1.8), bevel=0.03), receive=True)
RAIL = toon('#e8e8e8')
arc = [(math.cos(a) * 1.4, 1.65, math.sin(a) * 1.4) for a in [PI * (7 / 6 + (2 / 3) * k / 24) for k in range(25)]]
m.add(tube('corrimao', arc, 0.04, RAIL, seg=8))
for k in (2, 6, 10):
    a = PI + PI * k / 12
    x, z = math.cos(a) * 1.4, math.sin(a) * 1.4
    m.add(cyl('pilar', 0.035, 0.035, 0.98, RAIL, seg=8, at=(x, 1.17, z)))

export('maestro')
