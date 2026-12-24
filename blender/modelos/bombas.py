"""«Bombardeiro» (minigames/Bomber.ts): torre do bombardeiro e mira."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403

reset()
H = 6

# Torre da KayKit (origem no chão, porta para a arena): o chão de madeira lá em cima fica a y = H (onde está o bombardeiro).
m = Model('torre')
m.add(kaykit('kaykit-medieval/building_tower_base_red', scale=(4.4, H / 1.4, 4.4)), receive=True)

# Mira no chão (deitada; antes o jogo rodava o anel): anel, ponto e quatro traços.
m = Model('mira')
RED = toon('#ff3b5c', e='#ff3b5c', ei=0.6)
m.add(torus('anel', 0.9, 0.09, RED, seg=40, tseg=8, rot=(PI / 2, 0, 0)), cast=False)
m.add(disc('ponto', 0.18, RED, seg=20), cast=False)
for i in range(4):
    a = TAU * i / 4
    m.add(box('traco', 0.35, 0.04, 0.08, RED, at=(math.cos(a) * 0.62, 0.01, math.sin(a) * 0.62), rot=(0, -a, 0), bevel=0.02), cast=False)
    m.add(box('traco_fora', 0.25, 0.04, 0.08, RED, at=(math.cos(a) * 1.15, 0.01, math.sin(a) * 1.15), rot=(0, -a, 0), bevel=0.02), cast=False)

export('bombas')
