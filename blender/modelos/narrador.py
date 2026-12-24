"""Narrador (audio/NarratorPortrait.ts): microfone de mão (origem onde a mão o agarra) e laço amarelo
ao pescoço (origem no nó)."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403

reset()

# Microfone: cabo escuro com botão, aro metálico e cabeça de rede.
m = Model('microfone')
DARK = toon('#2b2b38')
METAL = toon('#c0c6d0')
m.add(cyl('cabo', 0.04, 0.03, 0.32, DARK, seg=14, at=(0, 0.12, 0), bevel=0.008))
m.add(cyl('ponta', 0.03, 0.022, 0.02, DARK, seg=12, at=(0, -0.05, 0)))
m.add(box('botao', 0.025, 0.05, 0.02, toon('#ff3b5c'), at=(0, 0.14, 0.036), bevel=0.006))
m.add(cyl('aro', 0.052, 0.042, 0.05, METAL, seg=16, at=(0, 0.29, 0), bevel=0.008))
grille = sphere('rede', 0.08, toon('#9aa2ae'), seg=18, rings=12, at=(0, 0.33, 0))
m.add(grille)
for i in range(4):
    a = i / 4 * PI
    m.add(torus('fio', 0.081, 0.004, METAL, seg=20, tseg=4, at=(0, 0.33, 0), rot=(0, a, 0)))
m.add(torus('cinta', 0.081, 0.006, METAL, seg=20, tseg=4, at=(0, 0.33, 0), rot=(PI / 2, 0, 0)))

# Laço amarelo: duas asas e o nó.
m = Model('laco')
YEL = toon('#ffd23f')
for s in (-1, 1):
    m.add(prism('asa', [(s * 0.02, 0), (s * 0.17, 0.075), (s * 0.15, 0), (s * 0.17, -0.075)], 0.05, YEL, bevel=0.012))
m.add(box('no', 0.05, 0.06, 0.06, toon('#f2b81f'), bevel=0.015))

export('narrador')
