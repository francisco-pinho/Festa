"""«Puxa a Corda» (minigames/TugOfWar.ts): orla do buraco (lama, borda levantada, torrões) e as
linhas das equipas, no lugar. O chão com o buraco, as paredes em degradê e a corda ficam no código."""
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403

reset()
HOLE_R = 1.3
random.seed(7)

m = Model('buraco')
mud = ring('lama', HOLE_R, HOLE_R + 1.1, surf('dirt', '#6b4a2a', rough=0.5), seg=48, at=(0, 0.01, 0))


def ragged(x, y, z):
    r = math.hypot(x, z)
    if r < HOLE_R + 0.5:
        return x, y, z
    a = math.atan2(z, x)
    k = (r + 0.18 * math.sin(a * 5) + 0.1 * math.sin(a * 11 + 1)) / r
    return x * k, y, z * k


deform(mud, ragged)
m.add(mud, cast=False, receive=True)

lip = torus('orla', HOLE_R + 0.04, 0.11, surf('dirt', '#5a3b20'), seg=48, tseg=6)
deform(lip, lambda x, y, z: (x, y, z * 0.5))
place(lip, at=(0, 0.03, 0), rot=(PI / 2, 0, 0))
m.add(lip, cast=False)

# Torrões de terra e pedrinhas à volta.
for i in range(16):
    a = random.random() * TAU
    r = HOLE_R + 0.25 + random.random() * 1.1
    s = 0.08 + random.random() * 0.1
    clod = ico('torrao', s, toon('#5a3b20' if i % 3 else '#7a6a5a'), sub=0, at=(math.cos(a) * r, 0.04, math.sin(a) * r),
               rot=(random.random() * 3, random.random() * 3, 0), scale=(1, 0.6, 1))
    m.add(clod, cast=False)

# Linhas das equipas no chão (azul à esquerda, vermelha à direita).
for side, c in ((-1, '#2f7dff'), (1, '#ff3b5c')):
    m.add(box('linha', 0.15, 0.03, 3, toon(c), at=(side * (HOLE_R + 1.4), 0.02, 0), bevel=0.01), cast=False)

export('puxa')
