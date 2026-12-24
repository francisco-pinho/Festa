"""«Apanha a Galinha» (minigames/ChickenChase.ts): galinha (patas «leg» mexem) e a cerca redonda."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403

reset()
R = 8

# Galinha (origem no chão, frente para +z).
m = Model('galinha')
WHITE = toon('#fbfaf5')
RED = toon('#e8333c')
YEL = toon('#ffb21e')
m.add(sphere('corpo', 0.42, WHITE, seg=24, rings=16, at=(0, 0.55, 0), scale=(1, 0.85, 1.2)))
m.add(sphere('peito', 0.3, WHITE, seg=18, rings=12, at=(0, 0.7, 0.25), scale=(1, 1.1, 1)))
m.add(sphere('cabeca', 0.22, WHITE, seg=18, rings=12, at=(0, 0.95, 0.38)))
for i, (z, s) in enumerate(((0.3, 0.07), (0.38, 0.085), (0.46, 0.07))):
    m.add(sphere('crista', s, RED, seg=10, rings=8, at=(0, 1.16 + (0.02 if i == 1 else 0), z), scale=(0.6, 1, 1)))
m.add(sphere('barbela', 0.06, RED, seg=10, rings=8, at=(0, 0.8, 0.55), scale=(0.8, 1.3, 0.8)))
m.add(cone('bico', 0.07, 0.18, YEL, seg=10, at=(0, 0.93, 0.62), rot=(PI / 2, 0, 0)))
# Cauda em leque (três penas) e asas.
for k, a in enumerate((-0.35, 0, 0.35)):
    m.add(sphere('pena', 0.16, WHITE, seg=12, rings=8, at=(math.sin(a) * 0.12, 0.85, -0.52), rot=(-0.9, 0, a), scale=(0.45, 1.4, 0.4)))
for side in (-1, 1):
    m.add(sphere('asa', 0.25, WHITE, seg=14, rings=10, at=(side * 0.38, 0.6, -0.02), rot=(0.2, 0, side * 0.25), scale=(0.3, 0.7, 1.1)))
    m.add(sphere('olho', 0.035, toon('#1b1033'), seg=8, rings=6, at=(side * 0.12, 1.0, 0.55)), cast=False)
    m.add(sphere('olho_brilho', 0.012, toon('#ffffff'), seg=6, rings=4, at=(side * 0.12 + 0.01, 1.012, 0.58)), cast=False)
    # Pata: perna e três dedos; roda à volta da anca (o jogo mexe-lhe em rotation.x).
    leg = cyl('perna', 0.03, 0.03, 0.32, YEL, seg=8, at=(side * 0.14, 0.16, 0))
    toes = [box('dedo', 0.03, 0.025, 0.14, YEL, at=(side * 0.14 + math.sin(a) * 0.05, 0.012, math.cos(a) * 0.05), rot=(0, a, 0), bevel=0.01) for a in (-0.5, 0, 0.5)]
    m.part('leg', leg, *toes, pivot=(side * 0.14, 0.3, 0))

# Cerca de madeira à volta (raio R + 0.3): 40 estacas com bico e duas travessas.
m = Model('cerca')
POST = surf('wood', '#a0703c', along='y')
RAIL = surf('wood', '#a0703c')
for i in range(40):
    a = TAU * i / 40
    x, z = math.cos(a) * (R + 0.3), math.sin(a) * (R + 0.3)
    m.add(box('estaca', 0.16, 0.9, 0.16, POST, at=(x, 0.45, z), rot=(0, -a, 0), bevel=0.025))
    m.add(cone('bico', 0.115, 0.14, POST, seg=4, at=(x, 0.97, z), rot=(0, -a + PI / 4, 0)))
for y in (0.35, 0.75):
    m.add(torus('travessa', R + 0.3, 0.05, RAIL, seg=96, tseg=6, at=(0, y, 0), rot=(PI / 2, 0, 0)), cast=False)

export('galinha')
