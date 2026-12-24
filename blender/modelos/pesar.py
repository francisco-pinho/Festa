"""«Pesa os Sacos» (minigames/WeighBags.ts): balança (origem no chão, no centro do prato) e saco
(1 de largura e de alto, origem no fundo; o jogo estica-o à medida que enche)."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403

reset()

# Balança: base com mostrador, pés, coluna e prato com rebordo (topo do prato em y = 1.12).
m = Model('balanca')
m.add(box('base', 1.3, 0.25, 1.1, surf('tread', '#5a6b7d', scale=0.5), at=(0, 0.145, 0), bevel=0.04))
FOOT = toon('#2b333d')
for sx in (-1, 1):
    for sz in (-1, 1):
        m.add(cyl('pe', 0.08, 0.1, 0.04, FOOT, seg=10, at=(sx * 0.52, 0.02, sz * 0.42)))
METAL = surf('metal', '#9aa6b2', along='y')
m.add(cyl('coluna', 0.1, 0.1, 0.8, METAL, seg=12, at=(0, 0.67, 0)))
m.add(cyl('anel', 0.16, 0.18, 0.08, METAL, seg=12, at=(0, 0.31, 0), bevel=0.02))
m.add(cyl('suporte', 0.3, 0.12, 0.06, METAL, seg=16, at=(0, 1.04, 0)))
PLATE = surf('metal', '#c0c8d0', local=True)
m.add(cyl('prato', 0.75, 0.72, 0.08, PLATE, seg=28, at=(0, 1.08, 0), bevel=0.02))
m.add(torus('rebordo', 0.74, 0.03, PLATE, seg=32, tseg=6, at=(0, 1.12, 0), rot=(PI / 2, 0, 0)))
# Mostrador à frente da base (o ponteiro é só decoração).
m.add(cyl('mostrador', 0.17, 0.17, 0.03, toon('#f4f1e8'), seg=20, at=(0, 0.15, 0.56), rot=(PI / 2, 0, 0)), cast=False)
m.add(torus('aro', 0.17, 0.02, toon('#2b333d'), seg=20, tseg=6, at=(0, 0.15, 0.57)), cast=False)
m.add(box('ponteiro', 0.02, 0.13, 0.01, toon('#e63946'), at=(0.03, 0.19, 0.58), rot=(0, 0, -0.5), bevel=0), cast=False)

# Saco de serapilheira atado em cima (pano local: estica com o saco).
m = Model('saco')
prof = [(0, 0), (0.32, 0.01), (0.46, 0.12), (0.5, 0.36), (0.47, 0.6), (0.36, 0.8), (0.16, 0.93), (0.08, 0.98),
        (0.08, 1.02), (0.15, 1.08), (0.12, 1.12), (0, 1.12)]
sack = lathe('saco', prof, surf('fabric', '#c9a26b', local=True, scale=0.6), seg=18, smooth=60)
noise(sack, 0.015, freq=4, seed=2)
m.add(sack)
m.add(torus('atilho', 0.095, 0.03, toon('#8a6a3a'), seg=14, tseg=6, at=(0, 1.0, 0), rot=(PI / 2, 0, 0)))

export('pesar')
