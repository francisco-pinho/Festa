"""«Pesca de Baús» (minigames/Fishing.ts): pontão, estaca, cana de pesca e boia."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403

reset()

# Pontão: troço de 2 m de largura (o jogo repete-o em x e acerta a medida): tábuas da KayKit ao
# comprido (z) em cima de dois troncos.
m = Model('pontao')
for k in range(5):
    m.add(kaykit(f"kaykit-resources/Wood_Plank_{'ABACB'[k]}", fit=(0.385, 0.18, 3.2), at=((k - 2) * 0.4, -0.03, 0), rot=(0, PI * (k % 2), 0)), receive=True)
for z in (-1.25, 1.25):
    m.add(beam('kaykit-resources/Wood_Log_B', (-1, -0.17, z), (1, -0.17, z), 0.28))

# Estaca (2.4 de altura, centrada): tronco com corda atada.
m = Model('estaca')
m.add(beam('kaykit-resources/Wood_Log_B', (0, -1.2, 0), (0, 1.25, 0), 0.4))
ROPE = toon('#d8c08a')
for y in (0.88, 0.97):
    m.add(torus('corda', 0.19, 0.035, ROPE, seg=16, tseg=6, at=(0, y, 0), rot=(PI / 2, 0, 0)), cast=False)

# Cana de pesca (2.6 de comprido ao longo de y, centrada; ponta em +y): cabo de cortiça,
# carreto, anéis-guia e ponteira.
m = Model('cana')
ROD = toon('#3a2a1a')
m.add(cyl('vara', 0.022, 0.045, 2.6, ROD, seg=8))
m.add(cyl('cabo', 0.06, 0.065, 0.55, toon('#c89a62'), seg=10, at=(0, -0.95, 0), bevel=0.02))
m.add(cyl('remate', 0.07, 0.07, 0.06, toon('#2b2236'), seg=10, at=(0, -1.27, 0), bevel=0.015))
REEL = toon('#c9ced8')
m.add(cyl('carreto', 0.09, 0.09, 0.08, REEL, seg=16, at=(0.12, -0.62, 0), rot=(0, 0, PI / 2), bevel=0.02))
m.add(box('pe', 0.08, 0.03, 0.04, REEL, at=(0.06, -0.62, 0), bevel=0.01))
m.add(cyl('manivela', 0.012, 0.012, 0.1, toon('#2b2236'), seg=6, at=(0.18, -0.58, 0.05), rot=(PI / 2, 0, 0)), cast=False)
for i, y in enumerate((-0.2, 0.3, 0.75, 1.1)):
    r = 0.045 - i * 0.008
    m.add(torus('guia', r, 0.008, REEL, seg=12, tseg=4, at=(0.05 + r * 0.3, y, 0), rot=(0, PI / 2, 0)), cast=False)
m.add(sphere('ponteira', 0.03, toon('#ff3b5c'), seg=8, rings=6, at=(0, 1.3, 0)), cast=False)

# Boia (raio 0.16, centrada): metade de baixo vermelha, de cima branca, antena com ponta.
m = Model('boia')
RED = toon('#ff3b5c', e='#ff3b5c', ei=0.3)
m.add(sphere('boia', 0.16, RED, seg=14, rings=10), cast=False)
m.add(sphere('tampa', 0.1, toon('#ffffff'), seg=12, rings=8, at=(0, 0.12, 0)), cast=False)
m.add(torus('risca', 0.155, 0.02, toon('#ffffff'), seg=20, tseg=6, at=(0, 0.02, 0), rot=(PI / 2, 0, 0)), cast=False)
m.add(cyl('antena', 0.012, 0.016, 0.22, toon('#1b1033'), seg=6, at=(0, 0.3, 0)), cast=False)
m.add(sphere('ponta', 0.03, toon('#ffd23f', e='#ffd23f', ei=0.4), seg=8, rings=6, at=(0, 0.42, 0)), cast=False)

export('pesca')
