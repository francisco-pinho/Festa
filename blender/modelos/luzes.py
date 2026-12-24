"""«Luz Veloz» (minigames/LightSpeed.ts): painel das lâmpadas e lâmpada."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403

reset()
CY = 3.3
SPOT = [(-0.7, 0.75), (0.05, 0), (-0.7, -0.75), (-1.45, 0), (1.2, 0.45), (1.2, -0.55)]

# Painel (origem no chão, no centro do painel; painel em y = 3.3): caixa de metal com moldura,
# parafusos, casquilhos das lâmpadas, divisória e duas pernas com pés.
m = Model('painel')
MET = surf('metal', '#2b2236', metal=0.3)
METY = surf('metal', '#2b2236', metal=0.3, along='y')
m.add(box('painel', 3.9, 2.4, 0.25, MET, at=(0, CY, 0), bevel=0.04))
TRIM = toon('#ffd23f')
for sy in (-1, 1):
    m.add(box('friso', 3.9, 0.08, 0.06, TRIM, at=(0, CY + sy * 1.12, 0.13), bevel=0.015), cast=False)
for sx in (-1, 1):
    m.add(box('friso', 0.08, 2.32, 0.06, TRIM, at=(sx * 1.91, CY, 0.13), bevel=0.015), cast=False)
    for sy in (-1, 1):
        m.add(sphere('parafuso', 0.045, toon('#c9ced8'), seg=8, rings=4, scale=(1, 1, 0.5), at=(sx * 1.75, CY + sy * 0.98, 0.13)), cast=False)
m.add(box('divisoria', 0.05, 1.9, 0.04, toon('#4a4458'), at=(0.62, CY, 0.13), bevel=0), cast=False)
RING = toon('#c9ced8')
for x, y in SPOT:
    m.add(torus('casquilho', 0.35, 0.03, RING, seg=24, tseg=6, at=(x, CY + y, 0.14)), cast=False)
    m.add(cyl('fundo', 0.33, 0.33, 0.02, toon('#1b1033'), seg=24, at=(x, CY + y, 0.13), rot=(PI / 2, 0, 0)), cast=False)
for sx in (-1, 1):
    m.add(box('perna', 0.16, 2.2, 0.16, METY, at=(sx * 1.2, 1.1, 0), bevel=0.03))
    m.add(box('pe', 0.5, 0.08, 0.6, MET, at=(sx * 1.2, 0.04, 0), bevel=0.03), receive=True)

# Lâmpada (raio 0.32, centrada): vidro com o material que acende (slot a) e rosca para trás.
m = Model('lampada')
m.add(sphere('vidro', 0.32, team('a'), seg=18, rings=12), cast=False)
m.add(cyl('rosca', 0.16, 0.18, 0.16, toon('#c9ced8'), seg=12, at=(0, 0, -0.3), rot=(PI / 2, 0, 0), bevel=0.02), cast=False)
m.add(sphere('brilho', 0.07, toon('#ffffff', op=0.5), seg=8, rings=6, scale=(1, 0.6, 0.4), at=(-0.13, 0.15, 0.25)), cast=False)

export('luzes')
