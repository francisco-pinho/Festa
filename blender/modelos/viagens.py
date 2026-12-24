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
    """Rodas grossas e facetadas, com aro, cubo e parafusos (peças 'roda_0'..'roda_3')."""
    i = 0
    for sx in (-1, 1):
        for sz in (-1, 1):
            c = (sx * x, y, sz * z)
            parts = [cyl('roda', r, r, 0.2, mat, seg=12, at=c, rot=(0, 0, PI / 2), bevel=0.04),
                     cyl('jante', r * 0.66, r * 0.66, 0.23, hub, seg=12, at=c, rot=(0, 0, PI / 2), bevel=0.02),
                     cyl('cubo', r * 0.28, r * 0.28, 0.3, mat, seg=8, at=c, rot=(0, 0, PI / 2), bevel=0.02)]
            for k in range(4):
                a = k * PI / 2 + PI / 4
                parts.append(cyl('parafuso', r * 0.1, r * 0.1, 0.26, mat, seg=6, at=(c[0], c[1] + math.sin(a) * r * 0.46, c[2] + math.cos(a) * r * 0.46), rot=(0, 0, PI / 2)))
            m.part(f'roda_{i}', *parts, pivot=c)
            i += 1


# Cabine de ferro com lanterna, pendurada num braço que agarra o cabo; a porta da frente sobe.
m = Model('cabine')
F = -0.1
IRON = toon('#4a5155')
BRASS = toon('#d9a441')
ROOF = toon('#5b3a8a')
m.add(kaykit('kaykit-dungeon/floor_wood_small', at=(0, F - 0.06, 0), fit=(1.9, 0.16, 1.9)), receive=True)
m.add(box('aro_baixo', 2.06, 0.18, 2.06, IRON, at=(0, F - 0.05, 0), bevel=0.05), receive=True)
for i in range(1, 5):
    t = -0.9 + i / 5 * 1.8
    for (x, z) in ((-0.92, t), (0.92, t), (t, -0.92)):
        m.add(cyl('grade', 0.05, 0.05, 2.5, IRON, seg=6, at=(x, F + 1.35, z)))
for sx in (-1, 1):
    for sz in (-1, 1):
        m.add(box('canto', 0.2, 2.6, 0.2, IRON, at=(sx * 0.93, F + 1.35, sz * 0.93), bevel=0.05))
        for y in (0.2, 2.45):
            m.add(box('chapa', 0.28, 0.24, 0.28, BRASS, at=(sx * 0.93, F + y, sz * 0.93), bevel=0.05))
for y in (F + 0.55, F + 1.6):
    for (x, z, w, d) in ((-0.92, 0, 0.12, 1.8), (0.92, 0, 0.12, 1.8), (0, -0.92, 1.8, 0.12)):
        m.add(box('travessa', w, 0.13, d, IRON, at=(x, y, z), bevel=0.03))
m.add(box('aro', 2.12, 0.2, 2.12, IRON, at=(0, F + 2.6, 0), bevel=0.05))
m.add(lathe('telhado', [(1.62, 2.58), (1.66, 2.68), (1.5, 2.78), (0.8, 3.02), (0.2, 3.3), (0, 3.32)], ROOF, seg=4, smooth=20, at=(0, F, 0), rot=(0, PI / 4, 0)))
m.add(box('rufo', 0.44, 0.16, 0.44, BRASS, at=(0, F + 3.26, 0), bevel=0.05))
m.part('lanterna', kaykit('kaykit-halloween/lantern_hanging', at=(0, F + 2.62, 0), scale=0.45, pick=lambda x, y, z, u, v: toon('#ffcf6a', e='#ffb347', ei=1.6) if v >= 0.75 else None), cast=False, pivot=(0, F + 2.5, 0))
m.add(cyl('braco', 0.09, 0.09, 1, IRON, seg=8, at=(0, F + 3.3 - 0.5 + 0.05, 0)))
m.part('garra', torus('garra', 0.22, 0.09, BRASS, seg=12, tseg=6, at=(0, CABLE_ABOVE + 0.2, 0), smooth=30),
       cyl('eixo', 0.08, 0.08, 0.26, IRON, seg=8, at=(0, CABLE_ABOVE + 0.2, 0), rot=(PI / 2, 0, 0)),
       box('raio', 0.4, 0.07, 0.1, BRASS, at=(0, CABLE_ABOVE + 0.2, 0), bevel=0.02), pivot=(0, CABLE_ABOVE + 0.2, 0))
m.part('corda', cyl('corda', 0.045, 0.045, 1, toon('#3a3a44'), seg=6), cast=False)
door = [cyl('grade', 0.05, 0.05, 2.45, IRON, seg=6, at=(-0.9 + i / 5 * 1.8, F + 1.35, 0.92)) for i in range(1, 5)]
for y in (0.3, 1.35, 2.4):
    door.append(box('travessa', 1.68, 0.13, 0.12, IRON, at=(0, F + y, 0.92), bevel=0.03))
door.append(box('fecho', 0.26, 0.34, 0.18, BRASS, at=(0, F + 1.35, 0.95), bevel=0.05))
m.part('porta', *door, pivot=(0, F + 1.35, 0.9))

# Vagoneta de mina: o caixote de madeira da KayKit com aros de ferro, rebites, rodas e uma lanterna à frente.
m = Model('vagoneta')
F = RAIL + 0.24 + 0.14
body = [kaykit('kaykit-restaurant/crate', at=(0, F - 0.06, 0), fit=(1.6, 0.84, 1.96))]
for y, h in ((0.74, 0.15), (0.06, 0.15)):
    for (x, z, w, d) in ((-0.79, 0, 0.12, 2.06), (0.79, 0, 0.12, 2.06), (0, -0.97, 1.7, 0.12), (0, 0.97, 1.7, 0.12)):
        body.append(box('aro', w, h, d, IRON, at=(x, F + y, z), bevel=0.03))
for sx in (-1, 1):
    for k in range(4):
        body.append(sphere('rebite', 0.05, toon('#8d999e'), seg=8, rings=6, at=(sx * 0.855, F + 0.74, -0.72 + k * 0.48), scale=(0.5, 1, 1)))
    body.append(sphere('rebite', 0.05, toon('#8d999e'), seg=8, rings=6, at=(sx * 0.5, F + 0.74, 1.03), scale=(1, 1, 0.5)))
    body.append(box('eixo', 0.14, 0.14, 1.6, IRON, at=(sx * 0.45, F - 0.1, 0), bevel=0.03))
body.append(kaykit('kaykit-tools/lantern', at=(0, F + 0.82, 0.92), scale=0.42, pick=lambda x, y, z, u, v: toon('#ffcf6a', e='#ffa53a', ei=1.4) if 0.3 < u < 0.36 and v >= 0.75 else None))
m.part('caixa', *body)
wheels(m, toon('#4a5155'), 0.24, 0.66, 0.58, RAIL + 0.24, toon('#8d999e'))

# Carrinho da montanha-russa: carroçaria aberta e arredondada, banco acolchoado e barra de segurança.
m = Model('carrinho')
F = RAIL + 0.18 + 0.12
RED = toon('#ff3b5c')
YEL = toon('#ffd23f')
SEAT = toon('#3b3560')
m.add(box('chao', 1.3, 0.16, 2.0, toon('#4a5155'), at=(0, F, 0), bevel=0.05))
for sx in (-1, 1):
    m.add(prism('lado', [(-0.98, -0.02), (0.95, -0.02), (0.95, 0.5), (0.3, 0.44), (-0.45, 0.62), (-0.98, 0.72)], 0.18, RED, at=(sx * 0.66, F, 0), rot=(0, -PI / 2, 0), bevel=0.06, segs=3))
    m.add(prism('risca', [(-0.9, 0.16), (0.95, 0.16), (0.95, 0.3), (-0.9, 0.34)], 0.24, YEL, at=(sx * 0.66, F, 0), rot=(0, -PI / 2, 0), bevel=0.04))
nose = [(0.74 * math.sin(-PI / 2 + PI * i / 10), 0.74 * math.cos(-PI / 2 + PI * i / 10)) for i in range(11)]
m.add(prism('frente', nose, 0.52, RED, at=(0, F + 0.24, 0.85), rot=(PI / 2, 0, 0), bevel=0.12, segs=3))
m.add(prism('risca', [(x * 1.04, y * 1.04) for x, y in nose], 0.14, YEL, at=(0, F + 0.23, 0.85), rot=(PI / 2, 0, 0), bevel=0.04))
m.add(kaykit('kaykit-platformer/star_yellow', at=(0, F + 0.52, 1.12), rot=(-PI / 2, 0, 0), scale=0.42))
m.add(box('tras', 1.5, 0.74, 0.2, RED, at=(0, F + 0.36, -0.94), bevel=0.08, segs=3))
m.add(box('assento', 1.14, 0.16, 0.7, SEAT, at=(0, F + 0.1, -0.5), bevel=0.06))
m.add(box('costas', 1.14, 0.76, 0.22, SEAT, at=(0, F + 0.5, -0.8), bevel=0.09, segs=3))
for sx in (-1, 1):
    m.add(cyl('aro_farol', 0.17, 0.17, 0.14, YEL, seg=10, at=(sx * 0.4, F + 0.3, 1.46), rot=(PI / 2, 0, 0), bevel=0.03))
    m.add(sphere('farol', 0.13, toon('#fff7d6', e='#fff1c2', ei=1), seg=10, rings=6, at=(sx * 0.4, F + 0.3, 1.52)), cast=False)
wheels(m, toon('#4a5155'), 0.18, 0.7, 0.6, RAIL + 0.18, YEL)
bar = [capsule('barra', 0.085, 1.16, YEL, seg=8, at=(0, F + 0.58, -0.25 + 0.55), rot=(0, 0, PI / 2))]
for sx in (-1, 1):
    bar.append(cyl('braco', 0.06, 0.06, 0.55, YEL, seg=8, at=(sx * 0.62, F + 0.57, -0.25 + 0.275), rot=(PI / 2, 0, 0)))
    bar.append(sphere('eixo', 0.1, IRON, seg=8, rings=6, at=(sx * 0.62, F + 0.56, -0.25)))
m.part('barra', *bar, pivot=(0, F + 0.55, -0.25))

export('viagens')
