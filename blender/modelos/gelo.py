"""«Corrida no Gelo» (minigames/IceRace.ts): parede da pista, ilha de neve e meta (tudo no lugar)."""
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403

reset()
OA, OB = 14, 8.5
IA, IB = 7, 2.6

# Parede de fora: 64 tábuas às cores, postes a cada 8 e corrimão azul por cima.
m = Model('parede')
RED, WHITE = toon('#ff3b5c'), toon('#ffffff')
for i in range(64):
    t = i / 64 * TAU
    ry = -math.atan2(math.sin(t) * OA, math.cos(t) * OB) + PI / 2
    m.add(box('tabua', 1.5, 0.9, 0.25, RED if i % 2 else WHITE, at=(math.cos(t) * (OA + 0.2), 0.45, math.sin(t) * (OB + 0.2)), rot=(0, ry, 0), bevel=0.04), cast=False)
    if i % 8 == 0:
        m.add(box('poste', 0.22, 1.15, 0.36, toon('#2f7dff'), at=(math.cos(t) * (OA + 0.32), 0.57, math.sin(t) * (OB + 0.32)), rot=(0, ry, 0), bevel=0.04), cast=False)
rail = [(math.cos(i / 96 * TAU) * (OA + 0.25), 0.95, math.sin(i / 96 * TAU) * (OB + 0.25)) for i in range(97)]
m.add(tube('corrimao', rail, 0.07, toon('#2f7dff'), seg=8, caps=False), cast=False)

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
