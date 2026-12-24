"""«Apanhada» (minigames/Tag.ts): parede (26 m em x), pilar (raio 1; o jogo escala x/z pelo raio) e
barra giratória (origem no eixo do pilar do meio)."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403

reset()
HALF = 12
BAR_LEN = 7.5

# Parede (origem no chão, no meio): tijolo com capa de pedra por cima.
m = Model('parede')
L = HALF * 2 + 2
m.add(box('tijolo', L, 1, 0.6, surf('brick', '#c98b4f'), at=(0, 0.5, 0), bevel=0.02), receive=True)
m.add(box('capa', L, 0.12, 0.72, surf('stone', '#b8b2a8'), at=(0, 1.06, 0), bevel=0.03))

# Pilar (raio 1, 2.4 de alto): sapata, fuste a afunilar, anéis e capitel.
m = Model('pilar')
STONE = surf('stone', '#9aa3ad')
TRIM = surf('stone', '#7d8690')
m.add(cyl('sapata', 1.18, 1.22, 0.24, TRIM, seg=20, at=(0, 0.12, 0), bevel=0.03))
m.add(cyl('fuste', 1, 1.1, 2.4, STONE, seg=20, at=(0, 1.2, 0)), receive=True)
m.add(cyl('anel', 1.06, 1.06, 0.1, TRIM, seg=20, at=(0, 0.9, 0)))
m.add(cyl('anel', 1.03, 1.03, 0.1, TRIM, seg=20, at=(0, 1.8, 0)))
m.add(cyl('capitel', 1.14, 1.02, 0.22, TRIM, seg=20, at=(0, 2.45, 0), bevel=0.03))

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
