"""«Tiro ao Alvo» (minigames/Marksman.ts): seta, poste do alvo, pistas, fardo de palha e mastro."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403

reset()
SHOOT_X, TARGET_X = -6, 6
LANES = (-1.8, 1.8)

# Seta (a apontar para -z, centrada na haste): haste, ponta de metal, penas na cor do jogador
# (slot a) e entalhe.
m = Model('seta')
WOOD = toon('#7a5230')
m.add(cyl('haste', 0.03, 0.03, 1.1, WOOD, seg=6, rot=(PI / 2, 0, 0)), cast=False)
m.add(cone('ponta', 0.08, 0.22, toon('#c9ccd4'), seg=4, at=(0, 0, -0.65), rot=(-PI / 2, 0, 0)), cast=False)
m.add(cyl('casquilho', 0.04, 0.035, 0.06, toon('#8e939e'), seg=6, at=(0, 0, -0.55), rot=(PI / 2, 0, 0)), cast=False)
for i in range(3):
    a = TAU * i / 3
    m.add(prism('pena', [(0, -0.13), (0, 0.13), (0.11, 0.08), (0.11, -0.1)], 0.012, team('a'), at=(0, 0, 0.44), rot=(PI / 2, a, 0), bevel=0), cast=False)
m.add(cyl('entalhe', 0.04, 0.04, 0.05, toon('#1d1433'), seg=6, at=(0, 0, 0.56), rot=(PI / 2, 0, 0)), cast=False)

# Poste do alvo (origem no chão): poste de madeira com tripé de escoras.
m = Model('poste')
WOODY = surf('wood', '#7a5230', along='y')
m.add(cyl('poste', 0.1, 0.1, 1.6, WOODY, seg=10, at=(0, 0.8, 0)))
for i in range(3):
    a = TAU * i / 3 + PI / 6
    m.add(tube('escora', [(math.cos(a) * 0.55, 0, math.sin(a) * 0.55), (0, 0.75, 0)], 0.05, WOODY, seg=6))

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

# Mastro das bandeirinhas (origem no chão, 5 de altura): base, mastro e bola.
m = Model('mastro')
m.add(cyl('mastro', 0.08, 0.1, 5, toon('#ffffff'), seg=10, at=(0, 2.5, 0)))
m.add(cyl('base', 0.25, 0.3, 0.15, toon('#2b2236'), seg=12, at=(0, 0.075, 0), bevel=0.03))
m.add(sphere('bola', 0.13, toon('#ffd23f'), seg=10, rings=8, at=(0, 5.05, 0)))

export('arco')
