"""«Batata Quente» (minigames/HotPotato.ts): bomba com rastilho aceso."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403

reset()

# Bomba (centrada no meio do corpo, raio 0.45): corpo com o material que pulsa (slot a), brilho,
# cinta metálica, gargalo, rastilho enrolado e faísca (peça 'faisca', o código fá-la pulsar).
m = Model('bomba')
m.add(sphere('corpo', 0.45, team('a'), seg=22, rings=16))
m.add(sphere('brilho', 0.1, toon('#ffffff', op=0.55), seg=10, rings=6, scale=(1, 0.6, 0.4), at=(-0.17, 0.24, 0.31), rot=(-0.6, 0, 0.5)), cast=False)
METAL = toon('#6b6f78')
m.add(cyl('gargalo', 0.14, 0.14, 0.2, METAL, seg=12, at=(0, 0.45, 0), bevel=0.02))
m.add(torus('aro', 0.15, 0.025, METAL, seg=14, tseg=6, at=(0, 0.54, 0), rot=(PI / 2, 0, 0)), cast=False)
pts = [(0, 0.54, 0), (0.02, 0.6, 0.02), (0.07, 0.63, 0.0), (0.08, 0.68, -0.03), (0.05, 0.72, -0.02)]
m.add(tube('rastilho', pts, 0.022, toon('#c9a77a'), seg=6), cast=False)
SPARK = toon('#ffb347', e='#ff7a1a', ei=2)
sp = [ico('faisca', 0.12, SPARK, sub=1, at=(0.05, 0.75, -0.02))]
for i in range(6):
    a = TAU * i / 6
    sp.append(cone('raio', 0.03, 0.14, SPARK, seg=4, at=(0.05 + math.cos(a) * 0.12, 0.75 + math.sin(a) * 0.12, -0.02), rot=(0, 0, a - PI / 2)))
m.part('faisca', *sp, cast=False, pivot=(0.05, 0.75, -0.02))

export('batata')
