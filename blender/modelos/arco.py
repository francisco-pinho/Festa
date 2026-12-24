"""«Tiro ao Alvo» (minigames/Marksman.ts): seta, poste do alvo, pistas, fardo de palha e mastro."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403

reset()
SHOOT_X, TARGET_X = -6, 6
LANES = (-1.8, 1.8)

# Seta da KayKit (a apontar para -z, centrada na haste), penas na cor do jogador (slot a).
m = Model('seta')
m.add(kaykit('kaykit-adventurers/arrow_bow', at=(0, 0, -0.09), rot=(0, PI, 0), scale=(1.5, 1.5, 1.08), pick=lambda x, y, z, u, v: team('a') if u < 0.25 else None), cast=False)

# Poste do alvo (origem no chão): tronco com tripé de escoras.
m = Model('poste')
LOG = 'kaykit-resources/Wood_Log_B'
WOODY = surf('wood', '#7a5230', along='y')
m.add(beam(LOG, (0, 0, 0), (0, 1.6, 0), 0.24))
for i in range(3):
    a = TAU * i / 3 + PI / 6
    m.add(beam(LOG, (math.cos(a) * 0.55, 0, math.sin(a) * 0.55), (0, 0.8, 0), 0.14))

# Pistas de terra (no lugar) com a linha de tiro e estacas com corda a separar.
m = Model('pistas')
for z in LANES:
    m.add(box('pista', TARGET_X - SHOOT_X + 2, 0.04, 2.2, surf('dirt', '#c9a26b'), at=((TARGET_X + SHOOT_X) / 2, 0.02, z), bevel=0.01), cast=False, receive=True)
m.add(box('linha', 0.15, 0.05, 7, toon('#ffffff'), at=(SHOOT_X + 0.9, 0.05, 0), bevel=0), cast=False)
ROPE = toon('#e8d6a8')
xs = [SHOOT_X + 1.5 + i * 2.4 for i in range(5)]
for x in xs:
    m.add(cyl('estaca', 0.05, 0.06, 0.6, WOODY, seg=6, at=(x, 0.3, 0)))
    m.add(sphere('topo', 0.06, toon('#ff3b5c'), seg=8, rings=6, at=(x, 0.62, 0)), cast=False)
m.add(tube('corda', [(x, 0.5 - (0.06 if i % 2 else 0), 0) for i, x in enumerate([xs[0], (xs[0] + xs[1]) / 2, xs[1], (xs[1] + xs[2]) / 2, xs[2], (xs[2] + xs[3]) / 2, xs[3], (xs[3] + xs[4]) / 2, xs[4]])], 0.015, ROPE, seg=5), cast=False)

# Fardo de palha (deitado ao longo de z, raio 0.7, 1.3 de comprido, centrado) com duas cintas.
m = Model('fardo')
m.add(cyl('fardo', 0.7, 0.7, 1.3, team('a'), seg=18, rot=(PI / 2, 0, 0), bevel=0.08, segs=2), receive=True)
for z in (-0.35, 0.35):
    m.add(torus('cinta', 0.705, 0.025, toon('#8b5a2b'), seg=24, tseg=4, at=(0, 0, z)), cast=False)

# Mastro das bandeirinhas (origem no chão, 5 de altura): o da KayKit, sem o pano.
m = Model('mastro')
m.add(kaykit('kaykit-platformer/flag_C_yellow', scale=(1.2, 5.05 / 4.06, 1.2), pick=lambda x, y, z, u, v: False if v > 0.6 and y > 0.5 else None))

export('arco')
