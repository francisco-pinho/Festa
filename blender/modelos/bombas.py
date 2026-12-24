"""«Bombardeiro» (minigames/Bomber.ts): torre do bombardeiro e mira."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403

reset()
H = 6

# Torre (origem no chão; a de antes começava meio metro abaixo): tijolo, pedra em cima, ameias
# baixas, porta e janelas.
m = Model('torre')
BRICK = surf('brick', '#8d6e63')
STONE = surf('stone', '#5d4037')
m.add(cyl('torre', 1.6, 2.2, H, BRICK, seg=28, at=(0, H / 2 - 0.5, 0), bevel=0.03), receive=True)
m.add(cyl('base', 2.35, 2.45, 0.6, STONE, seg=28, at=(0, -0.2, 0), bevel=0.05), receive=True)
m.add(cyl('topo', 2.0, 1.7, 0.5, STONE, seg=28, at=(0, H - 0.25, 0), bevel=0.04), receive=True)
for i in range(12):
    a = TAU * i / 12
    if i % 2 == 0:
        m.add(box('ameia', 0.55, 0.35, 0.3, STONE, at=(math.cos(a) * 1.85, H + 0.17, math.sin(a) * 1.85), rot=(0, -a + PI / 2, 0), bevel=0.04))
    m.add(box('misula', 0.3, 0.3, 0.25, STONE, at=(math.cos(a) * 1.78, H - 0.6, math.sin(a) * 1.78), rot=(0, -a + PI / 2, 0), bevel=0.04))
# Porta virada para a arena (+z) e janelas estreitas.
m.add(box('porta', 0.9, 1.5, 0.2, surf('planks', '#6b4423', along='y'), at=(0, 0.25, 2.12), rot=(-0.07, 0, 0), bevel=0.04))
m.add(cyl('porta_arco', 0.45, 0.45, 0.2, surf('planks', '#6b4423', along='y'), seg=16, at=(0, 1.0, 2.07), rot=(PI / 2 - 0.07, 0, 0)))
for y, a in ((2.8, 0.6), (4.2, -0.5), (3.4, PI)):
    r = 2.2 - (y + 0.5) / H * 0.6 + 0.02
    m.add(box('janela', 0.3, 0.7, 0.12, basic('#1b1210'), at=(math.sin(a) * r, y, math.cos(a) * r), rot=(0, a, 0), bevel=0.02), cast=False)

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
