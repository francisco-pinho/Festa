"""«Fruta Certa» (minigames/FruitFocus.ts): maçã, banana, laranja, uvas e caixa da fruta."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403

reset()
STEM = toon('#6b3a1f')
LEAF = toon('#4fb548')

# Frutas de desenho animado com cerca de 0,8 m, centradas na origem.



def maca():
    """Corpo achatado com covinha em cima, pé e folha."""
    apple = sphere('maca', 0.36, toon('#e8333c'), seg=20, rings=14, scale=(1, 0.9, 1))
    deform(apple, lambda x, y, z: (x, y - 0.07 * math.exp(-(x * x + z * z) / 0.012) * (1 if y > 0 else -0.6), z))
    return [apple, cyl('pe', 0.03, 0.04, 0.2, STEM, seg=6, at=(0.02, 0.33, 0), rot=(0, 0, -0.2)),
            sphere('folha', 0.1, LEAF, seg=8, rings=6, scale=(1.6, 0.35, 0.8), at=(0.13, 0.38, 0), rot=(0, 0, 0.35))]


def laranja():
    """Casca com poros (irregularidade leve), pé e folhinhas."""
    orange = sphere('laranja', 0.36, toon('#ff9a1f'), seg=20, rings=14)
    noise(orange, 0.008, freq=18, seed=4)
    return [orange, sphere('pe', 0.05, toon('#3f9a3a'), seg=8, rings=6, scale=(1, 0.6, 1), at=(0, 0.35, 0))] + [
        sphere('folha', 0.09, LEAF, seg=8, rings=6, scale=(1.5, 0.3, 0.7), at=(math.cos(a) * 0.1, 0.37, math.sin(a) * 0.1), rot=(0, -a, 0.3)) for a in (0.4, PI + 0.4)]


m = Model('maca')
m.add(*maca())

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

m = Model('laranja')
m.add(*laranja())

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

# Caixa da fruta (1.6 x 1 x 1.6, centrada): caixa da KayKit cheia de maçãs e laranjas.
m = Model('caixa')
m.add(kaykit('kaykit-restaurant/crate', fit=(1.6, 1, 1.6), at=(0, -0.5, 0)), receive=True)
m.add(box('enchimento', 1.36, 0.6, 1.36, toon('#3a2a1a'), at=(0, -0.15, 0), bevel=0), cast=False)
import random  # noqa: E402
random.seed(5)
for i in range(3):
    for j in range(3):
        at = (-0.44 + i * 0.44 + random.uniform(-0.03, 0.03), 0.3 + random.uniform(-0.05, 0.05), -0.44 + j * 0.44 + random.uniform(-0.03, 0.03))
        rot = (random.uniform(-0.4, 0.4), random.uniform(0, TAU), random.uniform(-0.4, 0.4))
        m.add(*(move(o, at, rot, 0.68) for o in ((laranja if (i + j) % 2 else maca)())), cast=False)

export('frutas')
