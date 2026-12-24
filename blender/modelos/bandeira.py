"""«Corrida da Bandeira» (minigames/FlagRace.ts): pista, barreira e bandeira da meta."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403
import bmesh  # noqa: E402

reset()
START, FINISH = -14, 14
LANES = (-1.3, 1.3)
L = FINISH - START + 4
CX = (START + FINISH) / 2

# Pista (no lugar, origem no centro do mundo): duas faixas de tartã, linhas brancas,
# partida branca e meta aos quadrados.
m = Model('pista')
for z in LANES:
    m.add(box('faixa', L, 0.04, 2.2, surf('tartan', '#c8503a'), at=(CX, 0.02, z), bevel=0.01), cast=False, receive=True)
WHITE = toon('#ffffff')
for z in (-2.45, 0, 2.45):
    m.add(box('linha', L, 0.05, 0.08, WHITE, at=(CX, 0.03, z), bevel=0), cast=False)
m.add(box('partida', 0.25, 0.05, 4.9, WHITE, at=(START, 0.04, 0), bevel=0), cast=False)
DARK = toon('#1b1033')
n = 14
for i in range(n):
    for j in range(2):
        mat = DARK if (i + j) % 2 else WHITE
        m.add(box('meta', 0.125, 0.05, 4.9 / n, mat, at=(FINISH - 0.0625 + j * 0.125, 0.04, -2.45 + (i + 0.5) * 4.9 / n), bevel=0), cast=False)
# Números das faixas, pintados antes da partida.
for k, z in enumerate(LANES):
    m.add(text3d('numero', str(k + 1), 0.9, 0.01, WHITE, at=(START - 1.1, 0.045, z), rot=(-PI / 2, 0, 0)), cast=False)

# Barreira (no lugar, origem no chão, ao centro da faixa): grade almofadada da KayKit.
m = Model('barreira')
m.add(kaykit('kaykit-platformer/railing_straight_padded_red', fit=(1.8, 0.62, 0.36), rot=(0, PI / 2, 0)))

# Bandeira da meta (origem no pé do mastro): a da KayKit, com o pano para +z.
m = Model('bandeira')
m.add(kaykit('kaykit-platformer/flag_C_yellow', rot=(0, PI, 0), scale=(1, 0.82, 1)))

export('bandeira')
