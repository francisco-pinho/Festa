"""«Picos Fantasma» (minigames/SpookySpikes.ts): espigão, calha (1 m em x, o jogo estica), barra de
fantasmas (1 m em x) e poste. Os fantasmas da barra são o modelo de fantasmas.py."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403

reset()

# Espigão (origem no chão, por cima da calha): base, colar e ponta de ferro velho.
m = Model('espigao')
IRON = toon('#c9c2d6')
DARK = toon('#6d6480')
m.add(cyl('base', 0.17, 0.2, 0.06, DARK, seg=6, at=(0, 0.13, 0), bevel=0.01))
m.add(cyl('colar', 0.13, 0.15, 0.08, DARK, seg=6, at=(0, 0.2, 0), bevel=0.01))
m.add(cone('ponta', 0.13, 0.5, IRON, seg=6, at=(0, 0.48, 0)))
m.add(cone('bico', 0.035, 0.08, toon('#f2eefa'), seg=6, at=(0, 0.69, 0)), cast=False)

# Calha (1 m em x; 0.1 de alto): tábua escura com duas réguas de ferro ao comprido.
m = Model('calha')
m.add(box('tabua', 1, 0.1, 0.5, toon('#2e2638'), at=(0, 0.05, 0), bevel=0), cast=False)
for sz in (-1, 1):
    m.add(box('regua', 1, 0.04, 0.06, toon('#4a3f5c'), at=(0, 0.12, sz * 0.21), bevel=0), cast=False)

# Barra de fantasmas (1 m em x; à altura da cabeça): névoa translúcida com faixas mais claras.
m = Model('barra')
m.add(box('nevoa', 1, 0.5, 0.4, toon('#d9d2ff', e='#6b4bd1', ei=0.35, op=0.75), at=(0, 1.75, 0), bevel=0), cast=False)
for sy in (-1, 1):
    m.add(box('faixa', 1, 0.06, 0.42, toon('#efe9ff', e='#8a6bff', ei=0.5, op=0.85), at=(0, 1.75 + sy * 0.2, 0), bevel=0), cast=False)

# Poste (origem no chão; pilar de 2.1) com uma abóbora acesa em cima, da KayKit.
m = Model('poste')
m.add(kaykit('kaykit-halloween/pillar', fit=(0.44, 2.1, 0.44)))
m.add(kaykit('kaykit-halloween/pumpkin_orange_jackolantern', fit=(0.56, 0.5, 0.52), at=(0, 2.05, 0)))

export('picos')
