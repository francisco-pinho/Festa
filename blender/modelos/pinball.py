"""«Pinball» (minigames/Pinball.ts): mesa, bumpers, raquete, tampa e bola."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403

reset()
R = 8.5
HOLE, PADDLE = 0.36, 0.3

# Mesa (origem no chão; tampo de feltro em y = 1.01): corpo de madeira, feltro, friso de metal
# por fora e luzinhas à volta.
m = Model('mesa')
m.add(cyl('corpo', R + 0.6, R + 0.9, 1, surf('wood', '#2a1f45', rough=0.45), seg=64, at=(0, 0.5, 0), bevel=0.06), receive=True)
m.add(disc('feltro', R, surf('felt', '#3a6fd8'), seg=64, at=(0, 1.01, 0)), cast=False, receive=True)
m.add(torus('friso', R + 0.62, 0.06, surf('metal', '#c9ced8', metal=0.8), seg=96, tseg=6, at=(0, 1.0, 0), rot=(PI / 2, 0, 0)), cast=False)
LIGHT = toon('#fff4c2', e='#ffd23f', ei=0.9)
for i in range(32):
    a = TAU * i / 32
    m.add(sphere('luz', 0.08, LIGHT, seg=8, rings=6, at=(math.cos(a) * (R + 0.78), 0.5, math.sin(a) * (R + 0.78))), cast=False)
# Estrelas pintadas no feltro.
for i in range(6):
    a = TAU * i / 6 + PI / 6
    rr = 5.6
    pts = []
    for k in range(10):
        b = TAU * k / 10
        rad = 0.35 if k % 2 == 0 else 0.15
        pts.append((math.cos(b) * rad, math.sin(b) * rad))
    m.add(prism('estrela', pts, 0.01, toon('#ffd23f'), at=(math.cos(a) * rr, 1.015, math.sin(a) * rr), rot=(PI / 2, 0, 0), bevel=0), cast=False)


def bumper(name, r):
    """Bumper (centrado; 0.7 de altura): saia de metal, anel cor-de-rosa a brilhar, borracha e tampa."""
    m = Model(name)
    PINK = toon('#ff6fb5', e='#ff6fb5', ei=0.4)
    m.add(cyl('saia', r * 1.08, r * 1.12, 0.14, surf('metal', '#9aa3ad', metal=0.6), seg=28, at=(0, -0.28, 0), bevel=0.02))
    m.add(cyl('anel', r, r, 0.42, PINK, seg=28, at=(0, -0.02, 0), bevel=0.03))
    m.add(torus('borracha', r * 1.0, 0.07, toon('#2b2236'), seg=28, tseg=8, at=(0, -0.12, 0), rot=(PI / 2, 0, 0)), cast=False)
    m.add(cyl('tampa', r * 0.6, r * 0.75, 0.16, toon('#ffffff', e='#ffffff', ei=0.3), seg=24, at=(0, 0.27, 0), bevel=0.04), cast=False)
    m.add(sphere('topo', r * 0.3, toon('#ffd23f', e='#ffd23f', ei=0.5), seg=14, rings=8, scale=(1, 0.5, 1), at=(0, 0.35, 0)), cast=False)


bumper('bumper_grande', 1.1)
bumper('bumper', 0.8)

# Raquete (centrada; ao longo de x): barra na cor do jogador (slot a), borracha à frente e pontas.
m = Model('raquete')
L = 2 * PADDLE * (R - 0.5)
m.add(box('barra', L, 0.5, 0.35, team('a'), bevel=0.08))
m.add(box('borracha', L - 0.2, 0.18, 0.08, toon('#1b1033'), at=(0, 0, -0.2), bevel=0.03), cast=False)
for sx in (-1, 1):
    m.add(cyl('ponta', 0.2, 0.2, 0.54, toon('#ffffff'), seg=14, at=(sx * L / 2, 0, 0), bevel=0.04))

# Tampa do buraco de quem saiu (centrada; ao longo de x): chapa de metal com riscas de aviso.
m = Model('tampa')
W = 2 * HOLE * R
m.add(box('chapa', W, 0.6, 0.4, surf('metal', '#9aa3ad'), bevel=0.05))
n = 9
for i in range(n):
    x = -W / 2 + (i + 0.5) * W / n
    m.add(prism('risca', [(-0.18, -0.2), (0.02, -0.2), (0.18, 0.2), (-0.02, 0.2)], 0.02, toon('#ffd23f' if i % 2 else '#1b1033'), at=(x, 0, -0.21), bevel=0), cast=False)
for sx in (-1, 1):
    m.add(sphere('rebite', 0.05, toon('#c9ced8'), seg=8, rings=6, at=(sx * (W / 2 - 0.15), 0.2, -0.2)), cast=False)

# Bola (raio 0.4): metal claro com brilho.
m = Model('bola')
m.add(sphere('bola', 0.4, toon('#d9dde3', e='#ffffff', ei=0.15), seg=20, rings=14))
m.add(sphere('brilho', 0.1, toon('#ffffff', op=0.6), seg=8, rings=6, scale=(1, 0.6, 0.4), at=(-0.15, 0.25, 0.25), rot=(-0.6, 0, 0.5)), cast=False)

export('pinball')
