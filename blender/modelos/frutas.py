"""«Fruta Certa» (minigames/FruitFocus.ts): maçã, banana, laranja, uvas e caixa da fruta."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403

reset()
STEM = toon('#6b3a1f')
LEAF = toon('#4fb548')

# Frutas de desenho animado com cerca de 0,8 m, centradas na origem.

# Maçã: corpo achatado com covinha em cima, pé e folha.
m = Model('maca')
apple = sphere('maca', 0.36, toon('#e8333c'), seg=20, rings=14, scale=(1, 0.9, 1))
deform(apple, lambda x, y, z: (x, y - 0.07 * math.exp(-(x * x + z * z) / 0.012) * (1 if y > 0 else -0.6), z))
m.add(apple)
m.add(cyl('pe', 0.025, 0.035, 0.2, STEM, seg=6, at=(0.02, 0.33, 0), rot=(0, 0, -0.2)), cast=False)
m.add(sphere('folha', 0.1, LEAF, seg=8, rings=6, scale=(1.6, 0.35, 0.8), at=(0.13, 0.38, 0), rot=(0, 0, 0.35)), cast=False)

# Banana: gomo curvo e afilado, com pé e ponta escuros.
m = Model('banana')
L, R0, N = 1.15, 0.45, 24
prof = []
for i in range(N + 1):
    t = i / N
    y = -L / 2 + L * t
    r = 0.125 * (1 - abs(2 * t - 1) ** 3 * 0.75)
    prof.append((r, y))
prof[0] = (0, prof[0][1])
prof[-1] = (0, prof[-1][1])
ban = lathe('banana', prof, toon('#ffd84a'), seg=7, smooth=60)


def bend(x, y, z):
    a = y / R0
    rr = R0 + x
    return (rr * math.cos(a) - R0, rr * math.sin(a), z)


deform(ban, bend)
ban = place(ban, at=(0, 0.12, 0), rot=(0, 0, -PI / 2))
m.add(ban)
tip = lambda a: (R0 * math.cos(a) - R0, R0 * math.sin(a))  # noqa: E731
ex, ey = tip(L / 2 / R0)
m.add(cyl('pe', 0.03, 0.045, 0.12, STEM, seg=6, at=(ey, 0.12 - ex + 0.04, 0), rot=(0, 0, 0.6)), cast=False)
sx, sy = tip(-L / 2 / R0)
m.add(sphere('ponta', 0.03, toon('#4a3020'), seg=6, rings=4, at=(sy, 0.12 - sx, 0)), cast=False)

# Laranja: casca com poros (irregularidade leve), pé e folhinhas.
m = Model('laranja')
orange = sphere('laranja', 0.36, toon('#ff9a1f'), seg=20, rings=14)
noise(orange, 0.008, freq=18, seed=4)
m.add(orange)
m.add(sphere('pe', 0.05, toon('#3f9a3a'), seg=8, rings=6, scale=(1, 0.6, 1), at=(0, 0.35, 0)), cast=False)
for i in range(2):
    a = PI * i + 0.4
    m.add(sphere('folha', 0.09, LEAF, seg=8, rings=6, scale=(1.5, 0.3, 0.7), at=(math.cos(a) * 0.1, 0.37, math.sin(a) * 0.1), rot=(0, -a, 0.3)), cast=False)

# Cacho de uvas: bagos em filas, engaço e folha.
m = Model('uvas')
PURPLE = toon('#7a3fd1')
rows = [3, 3, 2, 1]
for row, n in enumerate(rows):
    for i in range(n):
        x = (i - (n - 1) / 2) * 0.2
        y = 0.25 - row * 0.19
        m.add(ico('bago', 0.12, PURPLE, sub=2, at=(x, y, (row % 2) * 0.06)))
        m.add(ico('bago', 0.11, PURPLE, sub=1, at=(x * 0.7, y - 0.05, -0.1)), cast=False)
m.add(cyl('engaco', 0.025, 0.035, 0.22, STEM, seg=6, at=(0, 0.42, 0)), cast=False)
m.add(sphere('folha', 0.14, toon('#3f9a3a'), seg=10, rings=6, scale=(1.4, 0.25, 1), at=(0.16, 0.45, 0), rot=(0, 0, 0.5)), cast=False)

# Caixa da fruta (1.6 x 1 x 1.6, centrada): ripas com folgas, cantos, fruta a espreitar.
m = Model('caixa')
PL = surf('planks', '#b8743f')
DARKW = surf('wood', '#8a5530')
m.add(box('fundo', 1.5, 0.08, 1.5, PL, at=(0, -0.46, 0)), receive=True)
for k in range(3):
    y = -0.3 + k * 0.32
    for s in (-1, 1):
        m.add(box('ripa', 1.6, 0.24, 0.06, PL, at=(0, y, s * 0.77), bevel=0.02))
        m.add(box('ripa', 0.06, 0.24, 1.48, PL, at=(s * 0.77, y, 0), bevel=0.02))
for sx in (-1, 1):
    for sz in (-1, 1):
        m.add(box('canto', 0.12, 1, 0.12, DARKW, at=(sx * 0.76, 0, sz * 0.76), bevel=0.02))
m.add(box('enchimento', 1.44, 0.7, 1.44, toon('#3a2a1a'), at=(0, -0.05, 0), bevel=0), cast=False)
FR = [toon('#e8333c'), toon('#ff9a1f'), toon('#ffd84a')]
import random  # noqa: E402
random.seed(5)
for i in range(4):
    for j in range(4):
        x, z = -0.54 + i * 0.36, -0.54 + j * 0.36
        m.add(sphere('fruta', 0.2, FR[(i + j * 2) % 3], seg=12, rings=8, at=(x + random.uniform(-0.04, 0.04), 0.38 + random.uniform(-0.04, 0.05), z)), cast=False)

export('frutas')
