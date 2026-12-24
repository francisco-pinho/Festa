"""«Vólei de Praia» (minigames/BeachVolley.ts): bola, poste, rede (comprimento 1, o jogo estica) e toalha."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403

reset()
NET_H = 2.6

# Bola de vólei (raio 0.4): gomos brancos com duas faixas (amarela e azul) que se cruzam.
m = Model('bola')
m.add(sphere('bola', 0.4, toon('#ffffff'), seg=28, rings=18))
m.add(torus('faixa', 0.4, 0.06, toon('#ffd23f'), seg=36, tseg=8), cast=False)
m.add(torus('faixa2', 0.4, 0.06, toon('#3fa7ff'), seg=36, tseg=8, rot=(0, PI / 2, 0)), cast=False)
# Costuras dos gomos.
for a in (PI / 4, -PI / 4):
    m.add(torus('costura', 0.402, 0.008, toon('#c9ccd4'), seg=36, tseg=4, rot=(PI / 2, a, 0)), cast=False)

# Poste da rede (origem no chão): tubo pintado, base pesada e esticador.
m = Model('poste')
PAINT = surf('paint', '#e8e8e8')
h = NET_H + 0.2
m.add(
    cyl('poste', 0.1, 0.1, h, PAINT, seg=16, at=(0, h / 2, 0), bevel=0.02),
    cyl('base', 0.24, 0.3, 0.16, toon('#3a3a4a'), seg=20, at=(0, 0.08, 0), bevel=0.03),
    cyl('topo', 0.12, 0.12, 0.06, toon('#ff3b5c'), seg=16, at=(0, h + 0.02, 0), bevel=0.02),
    cyl('aro', 0.12, 0.12, 0.08, toon('#ff3b5c'), seg=16, at=(0, NET_H, 0), bevel=0.02),
    cyl('aro2', 0.12, 0.12, 0.08, toon('#ff3b5c'), seg=16, at=(0, NET_H - 1, 0), bevel=0.02),
)
m.add(box('manivela', 0.04, 0.04, 0.22, toon('#8a8a99'), at=(0.12, 1.2, 0), bevel=0.01), cast=False)

# Rede: 1 m de comprimento (em z; o jogo estica), malha de cordas, fita branca em cima e corda em baixo.
# Origem à altura da fita (y = NET_H no jogo).
m = Model('rede')
CORD = toon('#f4f1ea')
for i in range(9):
    y = -0.08 - i * 0.11
    m.add(box('fio', 0.02, 0.012, 1.0, CORD, at=(0, y, 0), bevel=0), cast=False)
for k in range(11):
    z = -0.5 + k * 0.1
    m.add(box('fio_v', 0.02, 0.92, 0.01, CORD, at=(0, -0.52, z), bevel=0), cast=False)
m.add(box('fita', 0.08, 0.12, 1.0, toon('#ffffff'), at=(0, 0, 0), bevel=0.02), cast=False)
m.add(box('corda', 0.04, 0.04, 1.0, toon('#3a3a4a'), at=(0, -1.0, 0), bevel=0.01), cast=False)

# Toalha de praia (1 × 1.9) com riscas e franjas; cor: slot a.
m = Model('toalha')
m.add(box('toalha', 1.0, 0.03, 1.9, team('a'), at=(0, 0, 0), bevel=0.01), cast=False)
for z in (-0.6, 0.6):
    m.add(box('risca', 1.0, 0.032, 0.14, toon('#ffffff'), at=(0, 0.002, z), bevel=0.005), cast=False)
for z in (-0.97, 0.97):
    for i in range(9):
        m.add(box('franja', 0.025, 0.01, 0.07, toon('#ffffff'), at=(-0.44 + i * 0.11, -0.005, z + (0.03 if z > 0 else -0.03)), bevel=0), cast=False)
m.add(cyl('enrolado', 0.08, 0.08, 0.9, team('a'), seg=14, at=(0, 0.08, -0.85), rot=(0, 0, PI / 2), bevel=0.02), cast=False)

export('volei')
