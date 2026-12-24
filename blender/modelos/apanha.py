"""«Apanhada» (minigames/Tag.ts): parede (26 m em x), pilar (raio 1; o jogo escala x/z pelo raio) e
barra giratória (origem no eixo do pilar do meio)."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403

reset()
HALF = 12
BAR_LEN = 7.5

# Parede (origem no chão, no meio): balaustrada da KayKit, com colunas à vez.
m = Model('parede')
L = HALF * 2 + 2
for k in range(7):
    key, h, d = ('barrier', 1.12, 0.6) if k % 2 else ('barrier_column', 1.45, 0.8)
    m.add(kaykit(f'kaykit-dungeon/{key}', fit=(L / 7, h, d), at=((k - 3) * L / 7, 0, 0)), receive=True)

# Pilar da KayKit (o fuste fica com ~1 de raio; 2.56 de alto).
m = Model('pilar')
m.add(kaykit('kaykit-dungeon/pillar', fit=(2.6, 2.56, 2.6)), receive=True)

# Barra giratória: braço laranja com riscas de aviso, ponteira e rodinha no fim.
m = Model('barra')
m.add(box('braco', BAR_LEN, 0.5, 0.5, toon('#ff5a1f', e='#ff5a1f', ei=0.2), at=(BAR_LEN / 2 + 0.6, 0.6, 0), bevel=0.05))
INK = toon('#1d1433')
for i in range(5):
    m.add(box('risca', 0.4, 0.52, 0.52, INK, at=(1.4 + i * 1.4, 0.6, 0), bevel=0.02), cast=False)
m.add(box('ponteira', 0.2, 0.6, 0.6, INK, at=(BAR_LEN + 0.65, 0.6, 0), bevel=0.05))
m.add(box('forqueta', 0.3, 0.3, 0.1, INK, at=(BAR_LEN + 0.2, 0.3, 0.12), bevel=0.02))
m.add(box('forqueta', 0.3, 0.3, 0.1, INK, at=(BAR_LEN + 0.2, 0.3, -0.12), bevel=0.02))
m.add(cyl('roda', 0.22, 0.22, 0.14, toon('#3a3f47'), seg=16, at=(BAR_LEN + 0.2, 0.22, 0), rot=(PI / 2, 0, 0), bevel=0.02))

export('apanha')
