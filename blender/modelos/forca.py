"""«Força Certa» (minigames/RightForce.ts): bola do jogador (rola; riscas para se ver a rodar)."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403

reset()

# Bola (raio 0.35, centrada): cor do jogador (slot a) com duas riscas brancas cruzadas e brilho.
m = Model('bola')
m.add(sphere('bola', 0.35, team('a'), seg=20, rings=14))
WHITE = toon('#ffffff')
m.add(torus('risca', 0.352, 0.03, WHITE, seg=32, tseg=6, rot=(0, PI / 2, 0)), cast=False)
m.add(torus('risca2', 0.352, 0.03, WHITE, seg=32, tseg=6, rot=(0, PI / 2, PI / 2)), cast=False)
m.add(sphere('brilho', 0.08, toon('#ffffff', op=0.5), seg=8, rings=6, scale=(1, 0.6, 0.4), at=(-0.13, 0.21, 0.2), rot=(-0.6, 0, 0.5)), cast=False)

export('forca')
