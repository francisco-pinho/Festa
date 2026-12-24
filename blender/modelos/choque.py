"""«Foge ao Choque» (minigames/ShockDodge.ts): cerca elétrica, torre do meio e faísca."""
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403

reset()
R, POLE_R, SPARK_R = 7.5, 0.7, 0.35
random.seed(9)

# Cerca elétrica (no lugar): 28 postes com isoladores e dois cabos amarelos, placas de aviso.
m = Model('cerca')
POST = surf('metal', '#5a5f6b', along='y')
INS = toon('#ffffff')
for i in range(28):
    a = i / 28 * TAU
    x, z = math.cos(a) * (R + 0.2), math.sin(a) * (R + 0.2)
    m.add(cyl('poste', 0.08, 0.1, 1, POST, seg=8, at=(x, 0.5, z)))
    m.add(sphere('tampa', 0.09, toon('#3a3f4a'), seg=8, rings=4, scale=(1, 0.6, 1), at=(x, 1.0, z)), cast=False)
    for y in (0.45, 0.85):
        m.add(cyl('isolador', 0.06, 0.06, 0.08, INS, seg=8, at=(x * 1.004, y, z * 1.004)), cast=False)
for y in (0.45, 0.85):
    m.add(torus('cabo', R + 0.2, 0.035, toon('#ffd23f'), seg=96, tseg=6, at=(0, y, 0), rot=(PI / 2, 0, 0)), cast=False)
for i in range(4):
    a = i / 4 * TAU + PI / 4
    x, z = math.cos(a) * (R + 0.25), math.sin(a) * (R + 0.25)
    m.add(box('aviso', 0.5, 0.36, 0.03, toon('#ffd23f'), at=(x, 0.65, z), rot=(0, -a + PI / 2, 0), bevel=0.02), cast=False)
    m.add(prism('raio', [(-0.04, 0.12), (0.06, 0.12), (0.0, 0.01), (0.07, 0.01), (-0.05, -0.14), (0.0, -0.02), (-0.07, -0.02)], 0.01, toon('#1b1033'),
                at=(x * 0.997, 0.65, z * 0.997), rot=(0, -a - PI / 2, 0), bevel=0), cast=False)

# Torre do meio (origem no chão): poste de metal com bobina de anéis, braços com isoladores e
# a bola que brilha antes de disparar (slot a).
m = Model('torre')
MET = surf('metal', '#6b7280', along='y')
m.add(cyl('base', 0.95, 1.05, 0.25, surf('metal', '#4a4f5c'), seg=20, at=(0, 0.125, 0), bevel=0.04), receive=True)
m.add(cyl('poste', 0.25, POLE_R, 3, MET, seg=16, at=(0, 1.5, 0)))
COIL = toon('#c98a3a')
for k in range(9):
    y = 1.0 + k * 0.17
    r = POLE_R - (POLE_R - 0.25) * (y / 3) + 0.04
    m.add(torus('bobina', r, 0.04, COIL, seg=20, tseg=6, at=(0, y, 0), rot=(PI / 2, 0, 0)), cast=False)
ARM = surf('metal', '#6b7280')
for s in (0, 1):
    m.add(box('braco', 1.6, 0.12, 0.12, ARM, at=(0, 2.6, 0), rot=(0, s * PI / 2, 0), bevel=0.03))
    for e in (-1, 1):
        x, z = (e * 0.8, 0) if s == 0 else (0, e * 0.8)
        m.add(cyl('isolador', 0.08, 0.1, 0.18, INS, seg=10, at=(x, 2.75, z)), cast=False)
        m.add(sphere('ponta', 0.08, toon('#c9ced8'), seg=8, rings=6, at=(x, 2.9, z)), cast=False)
m.add(torus('anel', 0.42, 0.06, toon('#c9ced8'), seg=24, tseg=8, at=(0, 2.95, 0), rot=(PI / 2, 0, 0)), cast=False)
m.add(sphere('bola', 0.55, team('a'), seg=20, rings=14, at=(0, 3.3, 0)), cast=False)

# Faísca (centrada): miolo a brilhar e raios em ziguezague.
m = Model('faisca')
m.add(ico('miolo', SPARK_R, toon('#fff7a0', e='#ffd23f', ei=1), sub=2), cast=False)
BOLT = toon('#7fe3ff', e='#3fa7ff', ei=1)
for i in range(4):
    yaw, pitch = random.uniform(0, TAU), random.uniform(-0.8, 0.8)
    d = (math.cos(yaw) * math.cos(pitch), math.sin(pitch), math.sin(yaw) * math.cos(pitch))
    pts = []
    for k in range(-3, 4):
        t = k / 3 * 0.6
        jitter = 0.07 if k % 2 else -0.07
        pts.append((d[0] * t + jitter * d[2], d[1] * t + jitter, d[2] * t - jitter * d[0]))
    m.add(tube('raio', pts, 0.025, BOLT, seg=4), cast=False)

export('choque')
