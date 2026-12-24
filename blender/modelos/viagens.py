"""Veículos das viagens no tabuleiro (stages/rideVehicles.ts): cabine do teleférico/elevador
(peças 'porta', 'lanterna', 'garra' e 'corda'), vagoneta da mina (peças 'caixa' e 'roda_0..3') e
carrinho da montanha-russa (peças 'barra' e 'roda_0..3'). Origem no ponto da curva; os carris
ficam 0.3 abaixo."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403

reset()
RAIL = -0.3
CABLE_ABOVE = 3


def wheels(m, mat, r, x, z, y, hub):
    i = 0
    for sx in (-1, 1):
        for sz in (-1, 1):
            w = cyl('roda', r, r, 0.14, mat, seg=14, at=(sx * x, y, sz * z), rot=(0, 0, PI / 2), bevel=0.02)
            c = cyl('cubo', r * 0.35, r * 0.35, 0.18, hub, seg=8, at=(sx * x, y, sz * z), rot=(0, 0, PI / 2))
            spoke = box('raio', 0.16, r * 1.6, 0.05, hub, at=(sx * x, y, sz * z), bevel=0)
            m.part(f'roda_{i}', w, c, spoke, pivot=(sx * x, y, sz * z))
            i += 1


# Cabine de ferro com lanterna, pendurada num braço que agarra o cabo; a porta da frente sobe.
m = Model('cabine')
F = -0.1
IRON = toon('#2f2f3a')
m.add(box('chao', 1.9, 0.2, 1.9, surf('wood', '#5a3a1e', along='x'), at=(0, F, 0), bevel=0.03), receive=True)
for i in range(6):
    t = -0.85 + i / 5 * 1.7
    for (x, z) in ((-0.9, t), (0.9, t), (t, -0.9)):
        m.add(box('grade', 0.07, 2.5, 0.07, IRON, at=(x, F + 1.35, z), bevel=0))
for sx in (-1, 1):
    for sz in (-1, 1):
        m.add(box('canto', 0.14, 2.6, 0.14, IRON, at=(sx * 0.93, F + 1.35, sz * 0.93), bevel=0.02))
for y in (F + 0.5, F + 1.6):
    for (x, z, w, d) in ((-0.9, 0, 0.06, 1.8), (0.9, 0, 0.06, 1.8), (0, -0.9, 1.8, 0.06)):
        m.add(box('travessa', w, 0.06, d, IRON, at=(x, y, z), bevel=0))
m.add(cone('telhado', 1.5, 0.7, toon('#5b3a8a'), seg=4, at=(0, F + 2.95, 0), rot=(0, PI / 4, 0)))
m.add(sphere('remate', 0.1, toon('#c9a227'), seg=10, rings=6, at=(0, F + 3.32, 0)))
m.add(box('aro', 2, 0.14, 2, IRON, at=(0, F + 2.6, 0), bevel=0.03))
m.part('lanterna', sphere('lanterna', 0.16, toon('#ffcf6a', e='#ffb347', ei=2), seg=12, rings=8, at=(0, F + 2.4, 0)), cast=False, pivot=(0, F + 2.4, 0))
m.add(cyl('braco', 0.06, 0.06, 1, IRON, seg=8, at=(0, F + 3.3 - 0.5 + 0.05, 0)))
m.part('garra', torus('garra', 0.2, 0.06, toon('#c9a227'), seg=16, tseg=6, at=(0, CABLE_ABOVE + 0.2, 0)),
       cyl('eixo', 0.05, 0.05, 0.2, IRON, seg=8, at=(0, CABLE_ABOVE + 0.2, 0), rot=(PI / 2, 0, 0)), pivot=(0, CABLE_ABOVE + 0.2, 0))
m.part('corda', cyl('corda', 0.035, 0.035, 1, toon('#1d1d24'), seg=6), cast=False)
door = [box('grade', 0.07, 2.5, 0.07, IRON, at=(-0.85 + i / 5 * 1.7, F + 1.35, 0.9), bevel=0) for i in range(6)]
door.append(box('travessa', 1.8, 0.08, 0.08, IRON, at=(0, F + 1.35, 0.9), bevel=0))
door.append(box('travessa', 1.8, 0.08, 0.08, IRON, at=(0, F + 0.3, 0.9), bevel=0))
m.part('porta', *door, pivot=(0, F + 1.35, 0.9))

# Vagoneta de mina: caixa de madeira com aros de ferro, rebites, rodas e uma lanterna à frente.
m = Model('vagoneta')
F = RAIL + 0.24 + 0.14
WOOD = surf('wood', '#7a5230', along='x')
IRON = toon('#3a3a44')
body = [box('fundo', 1.3, 0.12, 1.7, WOOD, at=(0, F, 0), bevel=0.02)]
for (x, z, w, d) in ((-0.7, 0, 0.12, 1.8), (0.7, 0, 0.12, 1.8), (0, -0.9, 1.5, 0.12), (0, 0.9, 1.5, 0.12)):
    body.append(box('lado', w, 0.75, d, WOOD, at=(x, F + 0.4, z), bevel=0.02))
    body.append(box('aro', w + 0.04, 0.1, d + 0.04, IRON, at=(x, F + 0.72, z), bevel=0.01))
    body.append(box('aro', w + 0.04, 0.08, d + 0.04, IRON, at=(x, F + 0.1, z), bevel=0.01))
for sx in (-1, 1):
    for k in range(4):
        body.append(sphere('rebite', 0.03, IRON, seg=6, rings=4, at=(sx * 0.77, F + 0.72, -0.6 + k * 0.4)))
body.append(sphere('lanterna', 0.14, toon('#ffcf6a', e='#ffa53a', ei=2), seg=12, rings=8, at=(0, F + 0.85, 0.98)))
body.append(box('suporte', 0.06, 0.2, 0.06, IRON, at=(0, F + 0.7, 0.97), bevel=0))
m.part('caixa', *body)
wheels(m, toon('#2b2b33'), 0.24, 0.62, 0.55, RAIL + 0.24, toon('#6b6b78'))

# Carrinho da montanha-russa: carroçaria vermelha, frente arredondada, banco e barra de segurança.
m = Model('carrinho')
F = RAIL + 0.18 + 0.12
RED = toon('#ff3b5c')
YEL = toon('#ffd23f')
m.add(box('corpo', 1.4, 0.6, 1.8, RED, at=(0, F + 0.2, 0), bevel=0.06))
nose = [(0.7 * math.sin(-PI / 2 + PI * i / 16), 0.7 * math.cos(-PI / 2 + PI * i / 16)) for i in range(17)]
m.add(prism('frente', nose, 0.6, RED, at=(0, F + 0.2, 0.9), rot=(PI / 2, 0, 0), bevel=0.04))
m.add(box('risca', 1.44, 0.12, 1.84, YEL, at=(0, F + 0.42, 0), bevel=0.02))
m.add(box('banco', 1.2, 0.5, 0.25, toon('#2b2440'), at=(0, F + 0.55, -0.75), bevel=0.06))
for sx in (-1, 1):
    m.add(sphere('farol', 0.1, toon('#fff7d6', e='#fff1c2', ei=1), seg=10, rings=6, at=(sx * 0.4, F + 0.25, 1.55)), cast=False)
wheels(m, toon('#9aa3ad'), 0.18, 0.66, 0.6, RAIL + 0.18, toon('#5a6068'))
bar = [cyl('barra', 0.06, 0.06, 1.3, YEL, seg=10, at=(0, F + 0.55, -0.25 + 0.55), rot=(0, 0, PI / 2))]
for sx in (-1, 1):
    bar.append(cyl('braco', 0.04, 0.04, 0.55, YEL, seg=8, at=(sx * 0.62, F + 0.55, -0.25 + 0.275), rot=(PI / 2, 0, 0)))
m.part('barra', *bar, pivot=(0, F + 0.55, -0.25))

export('viagens')
