"""«Labirinto Gémeo» (minigames/TwinMaze.ts): chão do labirinto, muro (um troço; tijolo na cor da
equipa = slot a), estrela da saída e bola (slot a, com uma risca para se ver a rolar)."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403

reset()
W, H, C, WALL = 7, 7, 1.4, 0.16
BALL_R = 0.3

# Chão (origem no centro, topo em y = 0): laje de pedra com rebordo.
m = Model('chao')
SW, SD = W * C + 0.6, H * C + 0.6
m.add(box('laje', SW, 0.3, SD, surf('stone', '#e8dcc0'), at=(0, -0.15, 0), bevel=0.04), cast=False, receive=True)
TRIM = surf('stone', '#b8a98a')
for sz in (-1, 1):
    m.add(box('rebordo', SW + 0.2, 0.36, 0.14, TRIM, at=(0, -0.12, sz * (SD / 2 + 0.05)), bevel=0.03), cast=False)
for sx in (-1, 1):
    m.add(box('rebordo', 0.14, 0.36, SD, TRIM, at=(sx * (SW / 2 + 0.05), -0.12, 0), bevel=0.03), cast=False)

# Muro (um troço ao longo de x; origem no chão, no meio): tijolo da equipa e capa de pedra.
m = Model('muro')
m.add(box('tijolo', C + WALL, 0.62, WALL, team('a'), at=(0, 0.31, 0), bevel=0.01))
m.add(box('capa', C + WALL + 0.02, 0.08, WALL + 0.06, toon('#efe6d0'), at=(0, 0.66, 0), bevel=0.02))

# Estrela da saída (de pé, centrada; o jogo roda-a em y).
m = Model('estrela')
pts = []
for i in range(10):
    a = PI / 2 + i / 10 * TAU
    r = 0.18 if i % 2 else 0.42
    pts.append((math.cos(a) * r, math.sin(a) * r))
m.add(prism('estrela', pts, 0.12, toon('#ffd23f', e='#ffb21e', ei=0.4), bevel=0.02))

# Bola (raio 0.3): cor da equipa e uma risca branca à volta.
m = Model('bola')
m.add(sphere('bola', BALL_R, team('a'), seg=20, rings=14))
m.add(torus('risca', BALL_R * 0.995, 0.035, toon('#ffffff'), seg=28, tseg=6), cast=False)

export('labirinto')
