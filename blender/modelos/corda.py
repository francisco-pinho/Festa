"""«Saltar à Corda» (minigames/JumpRope.ts): poste onde a corda está presa."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403

reset()
HAND_Y = 3.4

# Poste (origem no chão; o eixo da corda fica em y = HAND_Y): tronco, base com estacas,
# bola de madeira e aros de ferro.
m = Model('poste')
WOODY = surf('wood', '#8b5a2b', along='y')
H = HAND_Y + 0.4
m.add(cyl('poste', 0.16, 0.2, H, WOODY, seg=12, at=(0, H / 2, 0), bevel=0.03))
m.add(cyl('base', 0.36, 0.42, 0.16, surf('wood', '#6e4524', along='x'), seg=12, at=(0, 0.08, 0), bevel=0.04), receive=True)
for i in range(4):
    a = TAU * i / 4 + PI / 4
    m.add(box('escora', 0.08, 0.5, 0.1, WOODY, at=(math.cos(a) * 0.3, 0.22, math.sin(a) * 0.3), rot=(0, -a, 0.6), bevel=0.02))
m.add(sphere('bola', 0.28, surf('wood', '#8b5a2b'), seg=16, rings=12, at=(0, HAND_Y, 0)))
IRON = toon('#4a4552')
m.add(torus('aro', 0.285, 0.03, IRON, seg=24, tseg=6, at=(0, HAND_Y, 0), rot=(PI / 2, 0, 0)), cast=False)
m.add(torus('aro2', 0.2, 0.03, IRON, seg=20, tseg=6, at=(0, HAND_Y - 0.65, 0), rot=(PI / 2, 0, 0)), cast=False)

export('corda')
