"""Golfe (sports/golf/GolfStage.ts): taco (origem no ombro; desce até à cabeça a y = -1.33), saco do
caddie, saída (caixa da saída e marcadores; origem no centro do topo do relvado) e bandeira (origem no
buraco: copo, mastro às riscas e pano). As bolas, o terreno e as setas da inclinação ficam no código."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403

reset()

# Taco.
m = Model('taco')
GRIP = toon('#2b2440')
STEEL = toon('#c0c6d0')
m.add(cyl('punho', 0.03, 0.026, 0.26, GRIP, seg=10, at=(0, -0.42, 0)))
m.add(cyl('tampa', 0.032, 0.032, 0.02, GRIP, seg=10, at=(0, -0.29, 0)))
for k in range(4):
    m.add(cyl('fita', 0.031, 0.031, 0.012, toon('#4a4566'), seg=10, at=(0, -0.33 - k * 0.055, 0)), cast=False)
m.add(cyl('vara', 0.012, 0.018, 0.82, STEEL, seg=8, at=(0, -0.94, 0)))
m.add(cyl('pescoco', 0.02, 0.014, 0.08, toon('#4a4f58'), seg=8, at=(0, -1.31, 0)))
m.add(box('cabeca', 0.22, 0.09, 0.1, toon('#4a4f58'), at=(-0.07, -1.33, 0), bevel=0.035))
m.add(box('face', 0.17, 0.06, 0.005, toon('#d0d5dd'), at=(-0.075, -1.33, 0.051), bevel=0), cast=False)

# Saco do caddie (origem no centro; o jogo põe-no às costas do caddie).
m = Model('saco')
BAG = toon('#d9434a')
m.add(cyl('saco', 0.2, 0.18, 0.9, BAG, seg=14))
m.add(cyl('boca', 0.215, 0.215, 0.08, toon('#f4f1e8'), seg=14, at=(0, 0.45, 0), bevel=0.02))
m.add(cyl('fundo', 0.19, 0.19, 0.08, toon('#2b2440'), seg=14, at=(0, -0.45, 0), bevel=0.02))
m.add(box('bolso', 0.2, 0.4, 0.08, toon('#b8343a'), at=(0, -0.05, 0.19), bevel=0.03))
m.add(tube('alca', [(0, 0.3, -0.2), (0, 0.1, -0.3), (0, -0.2, -0.22)], 0.025, toon('#2b2440'), seg=6))
HEADS = [(-0.08, 0.04, toon('#4a4f58')), (0.06, 0.07, toon('#c0c6d0')), (0.0, -0.08, toon('#2b2440'))]
for dx, dz, hm in HEADS:
    m.add(cyl('vara', 0.012, 0.012, 0.3, STEEL, seg=6, at=(dx, 0.58, dz)))
    m.add(sphere('cabeca', 0.06, hm, seg=10, rings=6, at=(dx, 0.74, dz), scale=(1.3, 0.8, 1)))

# Saída (origem no centro da caixa; o jogo põe-na à altura do terreno).
m = Model('saida')
m.add(box('relva', 4, 0.12, 4, toon('#6fbf55'), at=(0, 0, 0), bevel=0.04), cast=False, receive=True)
RED = toon('#ff3b5c')
for sx in (-1.4, 1.4):
    m.add(sphere('marcador', 0.15, RED, seg=12, rings=8, at=(sx, 0.16, 0.6)))
    m.add(cyl('base', 0.08, 0.1, 0.06, toon('#ffffff'), seg=10, at=(sx, 0.07, 0.6)), cast=False)
m.add(cyl('tee', 0.012, 0.006, 0.08, toon('#ffffff'), seg=6, at=(0, 0.1, 0)), cast=False)

# Bandeira (origem no buraco).
m = Model('bandeira')
m.add(disc('copo', 0.24, toon('#1b1033'), seg=20, at=(0, 0.08, 0)), cast=False)
m.add(ring('aro', 0.24, 0.27, toon('#ffffff'), seg=20, at=(0, 0.081, 0)), cast=False)
for k in range(8):
    m.add(cyl('mastro', 0.04, 0.04, 0.4, toon('#ff3b5c' if k % 2 else '#ffffff'), seg=8, at=(0, 0.2 + k * 0.4, 0)))
cloth = plane('pano', 1.1, 0.7, toon('#ff3b5c', side='double'), at=(0.55, 2.8, 0), rot=(PI / 2, 0, 0), sub=6)
deform(cloth, lambda x, y, z: (x, y + 0.06 * math.sin((x + 0.55) * 5) * (x + 0.55), z))
m.add(cloth, cast=False)

export('golfe')
