"""«Corrida no Gelo» (minigames/IceRace.ts): parede da pista, ilha de neve e meta (tudo no lugar)."""
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403

reset()
OA, OB = 14, 8.5
IA, IB = 7, 2.6

# Parede de fora: almofadas da KayKit, vermelhas e brancas à vez, todas do mesmo comprimento.
m = Model('parede')
WHITE = toon('#ffffff')
N = 40
fine = [(math.cos(k / 2000 * TAU) * (OA + 0.25), math.sin(k / 2000 * TAU) * (OB + 0.25)) for k in range(2001)]
arc = [0]
for p, q in zip(fine, fine[1:]):
    arc.append(arc[-1] + math.dist(p, q))
corners, k = [], 0
for i in range(N + 1):
    while k < 2000 and arc[k] < arc[-1] * i / N:
        k += 1
    corners.append(fine[k])
for i, ((x0, z0), (x1, z1)) in enumerate(zip(corners, corners[1:])):
    m.add(kaykit(f"kaykit-platformer/barrier_2x1x1{'_red' if i % 2 else ''}", fit=(math.hypot(x1 - x0, z1 - z0) + 0.08, 0.95, 0.5),
                 at=((x0 + x1) / 2, 0, (z0 + z1) / 2), rot=(0, -math.atan2(z1 - z0, x1 - x0), 0)), cast=False)

# Ilha de neve no meio (elipse IA x IB, 0.8 de altura): monte de neve com bordo arredondado,
# montinhos e pedras à volta.
m = Model('ilha')
SNOW = surf('snow', '#ffffff')
prof = [(0, 0.86), (0.6, 0.84), (0.9, 0.78), (0.97, 0.68), (1.0, 0.5), (1.02, 0.05), (1.0, 0)]
m.add(lathe('ilha', prof, SNOW, seg=64, scale=(IA, 1, IB), smooth=60), receive=True)
random.seed(11)
for i in range(7):
    x = -5.5 + i * 1.85 + random.uniform(-0.3, 0.3)
    z = random.choice((-1, 1)) * random.uniform(1.2, 1.8)
    lump = ico('montinho', random.uniform(0.35, 0.55), SNOW, sub=2, at=(x, 0.82, z), scale=(1.3, 0.55, 1))
    noise(lump, 0.05, freq=3, seed=i)
    m.add(lump, cast=False)
ROCK = surf('rock', '#8c93a3')
for i in range(10):
    t = i / 10 * TAU + random.uniform(-0.2, 0.2)
    rock = ico('pedra', random.uniform(0.18, 0.3), ROCK, sub=1, at=(math.cos(t) * IA * 1.02, 0.12, math.sin(t) * IB * 1.04), scale=(1.2, 0.7, 1))
    noise(rock, 0.04, freq=4, seed=20 + i)
    m.add(rock, cast=False)

# Meta aos quadrados, no lado de cá (entre a ilha e a parede).
m = Model('meta')
DARK = toon('#1d1433')
step = (OB - IB - 0.4) / 12
for k in range(12):
    for j in range(2):
        m.add(box('quadrado', 0.5, 0.02, 0.5, DARK if (k + j) % 2 else WHITE, at=(-0.25 + j * 0.5, 0.03, IB + 0.3 + k * step), bevel=0), cast=False)

export('gelo')
