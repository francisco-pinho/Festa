"""«Ponte Rápida» (minigames/BridgeWork.ts): tábuas, margem, postes e bandeira da meta."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403

reset()

# Tábua (0.92 × 0.14 × 1.5), centrada: madeira com pregos e as pontas gastas. Duas cores.
for name, c in (('tabua_a', '#b8844f'), ('tabua_b', '#a8743f')):
    m = Model(name)
    wood = surf('wood', c, along='z')
    t = box('tabua', 0.92, 0.14, 1.5, wood, bevel=0.035)
    noise(t, 0.008, 6.0, seed=len(name))
    m.add(t, receive=True)
    for sx in (-0.3, 0.3):
        for sz in (-0.62, 0.62):
            m.add(cyl('prego', 0.025, 0.025, 0.02, toon('#5b5f66'), seg=8, at=(sx, 0.075, sz)), cast=False)
    m.add(box('travessa', 0.18, 0.08, 1.4, surf('wood', '#7a4a22', along='z'), at=(0, -0.1, 0), bevel=0.02))

# Margem (0.3 × 0.25 × 9): rebordo de terra com pedras.
m = Model('margem')
m.add(box('margem', 0.3, 0.25, 9, surf('dirt', '#c9a26b'), bevel=0.06), cast=False)
for i in range(14):
    z = -4.2 + i * 0.65 + ((i * 37) % 7) * 0.03
    r = ico('pedra', 0.1 + ((i * 13) % 5) * 0.015, surf('rock', '#8d8478'), sub=1, at=(((i * 17) % 3 - 1) * 0.06, 0.12, z), scale=(1.2, 0.7, 1))
    noise(r, 0.02, 4, seed=i)
    m.add(r, cast=False)

# Poste da corda (origem no chão, 1.1 de altura) com corda enrolada no topo.
m = Model('poste')
p = cyl('poste', 0.07, 0.08, 1.1, surf('wood', '#7a4a22', along='y'), seg=10, at=(0, 0.55, 0), bevel=0.015)
m.add(p)
m.add(cone('topo', 0.075, 0.08, surf('wood', '#7a4a22', along='y'), seg=10, at=(0, 1.14, 0)))
for k in range(3):
    m.add(torus('corda', 0.085, 0.018, toon('#c8a46a'), seg=16, tseg=6, at=(0, 0.88 + k * 0.035, 0), rot=(PI / 2, 0, 0)), cast=False)

# Bandeira da meta: mastro branco (1.7) e pano ondulado na cor da equipa (slot a). Origem no chão.
m = Model('bandeira')
m.add(cyl('mastro', 0.04, 0.04, 1.7, toon('#ffffff'), seg=10, at=(0, 0.85, 0)))
m.add(sphere('bola', 0.07, toon('#ffd23f'), seg=10, rings=6, at=(0, 1.74, 0)))
cloth = box('pano', 0.03, 0.4, 0.6, team('a'), at=(0, 1.4, 0.3), bevel=0.01)
deform(cloth, lambda x, y, z: (x + 0.05 * math.sin(z * 9), y, z))
m.add(cloth, cast=False)

export('ponte')
