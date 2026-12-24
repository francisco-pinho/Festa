"""«Batata Quente» (minigames/HotPotato.ts): bomba com rastilho aceso."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403

reset()

# Bomba da KayKit (centrada no meio do corpo, raio 0.45): corpo com o material que pulsa (slot a),
# brilho, rastilho e faísca (peça 'faisca', o código fá-la pulsar).
m = Model('bomba')
m.add(kaykit('kaykit-platformer/bomb_A_red', scale=1.125, pick=lambda x, y, z, u, v: team('a') if v > 0.6 else None))
m.add(sphere('brilho', 0.1, toon('#ffffff', op=0.55), seg=10, rings=6, scale=(1, 0.6, 0.4), at=(-0.17, 0.24, 0.31), rot=(-0.6, 0, 0.5)), cast=False)
m.add(tube('rastilho', [(0, 0.66, 0), (0.01, 0.71, 0), (0.05, 0.75, -0.02)], 0.028, toon('#c9a77a'), seg=8), cast=False)
SPARK = toon('#ffb347', e='#ff7a1a', ei=2)
sp = [ico('faisca', 0.12, SPARK, sub=1, at=(0.05, 0.75, -0.02))]
for i in range(6):
    a = TAU * i / 6
    sp.append(cone('raio', 0.03, 0.14, SPARK, seg=4, at=(0.05 + math.cos(a) * 0.12, 0.75 + math.sin(a) * 0.12, -0.02), rot=(0, 0, a - PI / 2)))
m.part('faisca', *sp, cast=False, pivot=(0.05, 0.75, -0.02))

export('batata')
