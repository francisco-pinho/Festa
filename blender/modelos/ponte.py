"""«Ponte Rápida» (minigames/BridgeWork.ts): tábuas, margem, postes e bandeira da meta."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403

reset()

# Tábua (0.92 × 0.14 × 1.5), centrada: madeira com pregos e as pontas gastas. Duas cores.
for name, pair in (('tabua_a', 'BA'), ('tabua_b', 'AC')):
    m = Model(name)
    for sx, k in zip((-1, 1), pair):
        m.add(kaykit(f'kaykit-resources/Wood_Plank_{k}', fit=(0.45, 0.14, 1.5), at=(sx * 0.232, -0.07, 0)), receive=True)
        for sz in (-0.55, 0.55):
            m.add(cyl('prego', 0.03, 0.03, 0.02, toon('#5b5f66'), seg=8, at=(sx * 0.232, 0.075, sz)), cast=False)
    for sz in (-0.55, 0.55):
        m.add(box('travessa', 0.92, 0.08, 0.16, surf('wood', '#7a4a22', along='x'), at=(0, -0.1, sz), bevel=0.02))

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
m.add(beam('kaykit-resources/Wood_Log_B', (0, 0, 0), (0, 1.15, 0), 0.2))
for k in range(3):
    m.add(torus('corda', 0.1, 0.022, toon('#c8a46a'), seg=16, tseg=6, at=(0, 0.84 + k * 0.042, 0), rot=(PI / 2, 0, 0)), cast=False)

# Bandeira da meta (origem no chão): pano e base na cor da equipa (slot a), pano para +z.
m = Model('bandeira')
m.add(kaykit('kaykit-platformer/flag_A_blue', scale=0.85, rot=(0, PI, 0), pick=lambda x, y, z, u, v: team('a') if v > 0.6 else None))

export('ponte')
