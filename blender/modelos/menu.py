"""«Menu de Memória» (minigames/MemoryMenu.ts): fatia de pizza, gelado, donut e bandeja.
O hambúrguer vem do pack KayKit Restaurant (food_burger)."""
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403

reset()
random.seed(3)

# Comida de desenho animado com cerca de 1 m de largura, assente em y = 0.

# Fatia de pizza (bico para -z): massa, queijo com pingos, borda e rodelas de chouriço.
m = Model('pizza')
arc = [(0.75 * math.sin(t), 0.75 * math.cos(t)) for t in [(-PI / 6) + (PI / 3) * k / 10 for k in range(11)]]
m.add(prism('massa', [(0, 0)] + arc, 0.06, toon('#e8b24a'), at=(0, 0.03, -0.4), rot=(PI / 2, 0, 0), bevel=0.01))
cheese = [(0, 0.04)] + [(x * 0.95, y * 0.95) for x, y in arc]
m.add(prism('queijo', cheese, 0.05, toon('#ffcf5a'), at=(0, 0.08, -0.4), rot=(PI / 2, 0, 0), bevel=0.015))
for k in (2, 5, 8):
    x, y = arc[k]
    m.add(sphere('pingo', 0.05, toon('#ffcf5a'), seg=8, rings=6, scale=(1, 1.6, 0.8), at=(x * 0.93, 0.02, y * 0.93 - 0.4)), cast=False)
crust = [(x * 1.0, 0.1, y - 0.4) for x, y in arc]
m.add(tube('borda', crust, 0.07, toon('#c98a3a'), seg=8))
for x, z in ((0, 0.05), (-0.12, -0.2), (0.13, -0.15), (0.02, -0.38)):
    m.add(cyl('chourico', 0.08, 0.08, 0.03, toon('#d6452f'), seg=12, at=(x, 0.12, z), bevel=0.01), cast=False)

# Gelado: cone com riscas de bolacha, bola com escorrido, cereja com pé.
m = Model('gelado')
m.add(cone('cone', 0.24, 0.65, toon('#e0a860'), seg=16, at=(0, 0.33, 0), rot=(PI, 0, 0)))
for y in (0.2, 0.38, 0.54):
    r = 0.24 * y / 0.65
    m.add(torus('risca', r + 0.005, 0.012, toon('#b9803f'), seg=16, tseg=4, at=(0, y, 0), rot=(PI / 2, 0, 0)), cast=False)
m.add(torus('borda', 0.25, 0.04, toon('#c98f4a'), seg=20, tseg=6, at=(0, 0.66, 0), rot=(PI / 2, 0, 0)))
PINK = toon('#ff9ecb')
m.add(sphere('bola', 0.29, PINK, seg=18, rings=12, at=(0, 0.74, 0)))
drip = torus('escorrido', 0.27, 0.06, PINK, seg=20, tseg=6, at=(0, 0.66, 0), rot=(PI / 2, 0, 0))
deform(drip, lambda x, y, z: (x, y, z - max(0, math.sin(math.atan2(y, x) * 5)) * 0.05))
m.add(drip, cast=False)
m.add(sphere('cereja', 0.07, toon('#e8333c'), seg=10, rings=8, at=(0, 1.05, 0)))
m.add(tube('pe', [(0, 1.1, 0), (0.02, 1.17, 0), (0.06, 1.21, 0)], 0.01, toon('#3f7a2a'), seg=4), cast=False)

# Donut: massa, cobertura azul com bordo ondulado e confetes.
m = Model('donut')
m.add(torus('massa', 0.32, 0.15, toon('#c98a4a'), seg=24, tseg=12, at=(0, 0.15, 0), rot=(PI / 2, 0, 0)))
glaze = torus('cobertura', 0.32, 0.125, toon('#5ab4ff'), seg=24, tseg=12, at=(0, 0.2, 0), rot=(PI / 2, 0, 0))
deform(glaze, lambda x, y, z: (x, y, z - 0.03 * (1 + math.sin(math.atan2(y, x) * 9)) if z < 0 else z))
m.add(glaze)
COLORS = ['#ffffff', '#ff3b5c', '#ffd23f', '#4cd964', '#b36bff']
for i in range(18):
    a = random.uniform(0, TAU)
    rr = 0.32 + random.uniform(-0.08, 0.08)
    m.add(capsule('confete', 0.012, 0.05, toon(COLORS[i % len(COLORS)]), seg=6, at=(math.cos(a) * rr, 0.335, math.sin(a) * rr), rot=(PI / 2, random.uniform(0, TAU), 0)), cast=False)

# Bandeja (2.6 x 0.55, centrada, tampo em y = -0.02): tabuleiro com rebordo.
m = Model('bandeja')
COL = 0.6
W = COL * 4 + 0.2
TRAY = toon('#7a8a99')
m.add(box('tabuleiro', W, 0.06, 0.55, TRAY, at=(0, -0.05, 0), bevel=0.02), cast=False)
for sz in (-1, 1):
    m.add(box('rebordo', W, 0.08, 0.04, toon('#5f6d7a'), at=(0, 0.0, sz * 0.27), bevel=0.015), cast=False)
for sx in (-1, 1):
    m.add(box('rebordo', 0.04, 0.08, 0.55, toon('#5f6d7a'), at=(sx * W / 2, 0.0, 0), bevel=0.015), cast=False)

export('menu')
