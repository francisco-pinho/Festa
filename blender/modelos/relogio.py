"""«Salta o Ponteiro» (minigames/ClockHop.ts): mostrador com números e o ponteiro."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403

reset()
R = 4.2

# Mostrador (origem no chão; tampo a 0.3): caixa, face creme, números em relevo, traços e aro dourado.
m = Model('mostrador')
INK = toon('#2b1d3a')
m.add(cyl('caixa', R + 0.4, R + 0.6, 0.26, surf('wood', '#8a5530'), seg=64, at=(0, 0.13, 0), bevel=0.04), receive=True)
m.add(cyl('face', R + 0.35, R + 0.35, 0.04, toon('#fff8e8'), seg=64, at=(0, 0.28, 0)), receive=True)
for h in range(1, 13):
    a = h / 12 * TAU - PI / 2  # 12 lá atrás (−z), 3 à direita, 6 à frente
    x, z = math.cos(a) * (R + 0.4) * 0.8, math.sin(a) * (R + 0.4) * 0.8
    m.add(text3d('numero', str(h), 0.62, 0.04, INK, at=(x, 0.315, z), rot=(-PI / 2, 0, 0)), cast=False)
    tx, tz = math.cos(a) * (R + 0.4) * 0.94, math.sin(a) * (R + 0.4) * 0.94
    m.add(box('traco', 0.1, 0.03, 0.32, INK, at=(tx, 0.31, tz), rot=(0, -a + PI / 2, 0), bevel=0.01), cast=False)
for k in range(60):
    if k % 5 == 0:
        continue
    a = k / 60 * TAU - PI / 2
    tx, tz = math.cos(a) * (R + 0.4) * 0.95, math.sin(a) * (R + 0.4) * 0.95
    m.add(box('minuto', 0.04, 0.02, 0.14, INK, at=(tx, 0.305, tz), rot=(0, -a + PI / 2, 0), bevel=0), cast=False)
GOLD = surf('metal', '#c9a227', metal=0.8)
m.add(torus('aro', R + 0.5, 0.18, GOLD, seg=72, tseg=10, at=(0, 0.3, 0), rot=(PI / 2, 0, 0)))
m.add(torus('aro_fino', R + 0.25, 0.03, GOLD, seg=72, tseg=6, at=(0, 0.3, 0), rot=(PI / 2, 0, 0)), cast=False)

# Ponteiro (roda à volta de y na origem): barra vermelha até à borda, ponta em seta e pino dourado.
m = Model('ponteiro')
RED = toon('#ff3b5c')
m.add(box('barra', R, 0.28, 0.32, RED, at=(R / 2, 0.5, 0), bevel=0.06))
m.add(cone('ponta', 0.3, 0.6, RED, seg=4, at=(R + 0.1, 0.5, 0), rot=(0, 0, -PI / 2)))
m.add(box('contrapeso', 0.8, 0.22, 0.5, RED, at=(-0.55, 0.5, 0), bevel=0.08))
m.add(cyl('pino', 0.35, 0.35, 0.6, toon('#c9a227'), seg=24, at=(0, 0.45, 0), bevel=0.05))
m.add(sphere('pino_topo', 0.18, toon('#ffe27a'), seg=16, rings=10, at=(0, 0.78, 0)))
m.add(box('risca', R - 0.6, 0.04, 0.1, toon('#ffffff'), at=(R / 2 + 0.1, 0.645, 0), bevel=0.015), cast=False)

export('relogio')
