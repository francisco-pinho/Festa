"""«Diferenças» (minigames/Differences.ts): brinquedos, estante, travessa, molduras e círculo."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403

reset()
COLS, ROWS = 4, 3
CELL_X, CELL_Y = 1.3, 1.2
PANEL_X = 3.2
C = team('a')  # cor do brinquedo (é ela que muda nas diferenças)
WHITE = toon('#ffffff')

m = Model('bola')
m.add(sphere('bola', 0.3, C, seg=24, rings=16))
m.add(torus('faixa', 0.3, 0.035, WHITE, seg=32, tseg=6, rot=(PI / 2, 0, 0)), cast=False)
m.add(sphere('brilho', 0.06, toon('#ffffff', e='#ffffff', ei=0.4), seg=8, rings=6, at=(-0.12, 0.16, 0.2), scale=(1, 0.6, 0.5)), cast=False)

m = Model('cubo')
m.add(box('cubo', 0.48, 0.48, 0.48, C, rot=(0.3, 0.6, 0), bevel=0.06, segs=3))
m.add(box('face', 0.32, 0.32, 0.5, WHITE, rot=(0.3, 0.6, 0), bevel=0.03), cast=False)

m = Model('cone')
m.add(cone('cone', 0.3, 0.6, C, seg=24, bevel=0.02))
m.add(cyl('faixa', 0.16, 0.2, 0.1, WHITE, seg=24, at=(0, -0.02, 0)), cast=False)
m.add(cyl('base', 0.33, 0.33, 0.05, C, seg=24, at=(0, -0.3, 0), bevel=0.015))

m = Model('lata')
m.add(cyl('lata', 0.24, 0.24, 0.55, C, seg=24, bevel=0.02))
for y in (-0.26, 0.26):
    m.add(torus('aro', 0.235, 0.02, toon('#c9ccd4'), seg=24, tseg=6, at=(0, y, 0), rot=(PI / 2, 0, 0)), cast=False)
m.add(cyl('rotulo', 0.245, 0.245, 0.22, WHITE, seg=24), cast=False)

m = Model('anel')
m.add(torus('anel', 0.25, 0.09, C, seg=32, tseg=12))
for i in range(6):
    a = TAU * i / 6
    m.add(box('confeito', 0.05, 0.015, 0.015, WHITE, at=(math.cos(a) * 0.25, math.sin(a) * 0.25, 0.085), rot=(0, 0, a), bevel=0), cast=False)

m = Model('pato')
m.add(sphere('corpo', 0.26, C, seg=20, rings=14, scale=(1.2, 0.9, 0.9)))
m.add(sphere('cabeca', 0.15, C, seg=16, rings=12, at=(0.22, 0.25, 0)))
m.add(cone('cauda', 0.1, 0.18, C, seg=10, at=(-0.32, 0.1, 0), rot=(0, 0, 0.9)))
m.add(cone('bico', 0.06, 0.14, toon('#ff8a3a'), seg=10, at=(0.4, 0.24, 0), rot=(0, 0, -PI / 2)))
for s in (-1, 1):
    m.add(sphere('olho', 0.025, toon('#111111'), seg=8, rings=6, at=(0.3, 0.3, s * 0.1)), cast=False)
    m.add(sphere('asa', 0.13, C, seg=12, rings=8, at=(-0.02, 0.04, s * 0.2), scale=(1.3, 0.6, 0.4)))

m = Model('joia')
gem = lathe('joia', [(0, -0.32), (0.32, 0.05), (0.22, 0.2), (0, 0.2)], C, seg=8, smooth=0)
m.add(gem)

# Estante (de um lado): fundo de tábuas, prateleiras e laterais. Origem no meio do fundo, à frente dele.
m = Model('estante')
W = COLS * CELL_X + 0.4
H = ROWS * CELL_Y + 0.4
m.add(box('fundo', W, H, 0.2, surf('planks', '#8a6a4a'), at=(0, 0, -0.1), bevel=0.03), receive=True)
for r in range(ROWS + 1):
    m.add(box('prateleira', W, 0.08, 0.6, surf('wood', '#b8844f'), at=(0, -ROWS * CELL_Y / 2 + r * CELL_Y - 0.02, 0.3), bevel=0.02), receive=True)
for s in (-1, 1):
    m.add(box('lado', 0.1, H, 0.62, surf('wood', '#9a6b3c', along='y'), at=(s * (W / 2 + 0.05), 0, 0.21), bevel=0.02))
m.add(box('topo', W + 0.3, 0.1, 0.7, surf('wood', '#9a6b3c'), at=(0, H / 2 + 0.05, 0.25), bevel=0.03))

# Travessa por baixo das duas estantes, com pés.
m = Model('travessa')
L = PANEL_X * 2 + COLS * CELL_X
m.add(box('travessa', L, 0.2, 0.2, surf('wood', '#6b4a2a'), bevel=0.03))
for x in (-L / 2 + 0.3, -0.0, L / 2 - 0.3):
    m.add(box('pe', 0.2, 1.3, 0.2, surf('wood', '#6b4a2a', along='y'), at=(x, -0.65, 0), bevel=0.03))

# Molduras dos jogadores (quatro tamanhos, para não ficarem por cima umas das outras); cor: slot a.
for i in range(4):
    inset = 0.04 + i * 0.07
    w, h = CELL_X - inset * 2, CELL_Y - inset * 2
    m = Model(f'moldura_{i}')
    for bw, bh, x, y in ((w, 0.07, 0, h / 2), (w, 0.07, 0, -h / 2), (0.07, h, -w / 2, 0), (0.07, h, w / 2, 0)):
        m.add(box('barra', bw, bh, 0.05, C, at=(x, y, 0), bevel=0.02), cast=False)
    for sx in (-1, 1):
        for sy in (-1, 1):
            m.add(sphere('canto', 0.06, C, seg=10, rings=6, at=(sx * w / 2, sy * h / 2, 0.01)), cast=False)

# Círculo de quem encontrou a diferença (cor: slot a).
m = Model('circulo')
m.add(torus('circulo', 0.5, 0.06, C, seg=40, tseg=8), cast=False)

export('diferencas')
