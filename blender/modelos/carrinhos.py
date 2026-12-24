"""«Carrinhos de Choque» (minigames/BumperCars.ts): carrinho com balões e a barreira da pista."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403

reset()
HX, HZ = 9, 6

# Carrinho (origem no chão, frente para +z): carroçaria na cor do jogador (slot a), para-choques
# de borracha à volta, volante, faróis, mastro com os três balões («balao_0/1/2», slot b).
m = Model('carrinho')
BODY = team('a')
DARK = toon('#2b2733')
m.add(box('carro', 1.4, 0.45, 1.8, BODY, at=(0, 0.4, 0), bevel=0.12))
m.add(box('capo', 1.2, 0.18, 0.6, BODY, at=(0, 0.66, 0.5), rot=(-0.25, 0, 0), bevel=0.06))
m.add(box('costas', 1.1, 0.6, 0.2, BODY, at=(0, 0.85, -0.7), bevel=0.08))
m.add(box('assento', 0.95, 0.12, 0.6, toon('#1b1b24'), at=(0, 0.66, -0.35), bevel=0.05), cast=False)
bump = torus('parachoques', 1.0, 0.16, DARK, seg=36, tseg=10, at=(0, 0.25, 0), rot=(PI / 2, 0, 0))
deform(bump, lambda x, y, z: (x * 0.82, y * 1.05, z))
m.add(bump)
m.add(cyl('volante_eixo', 0.03, 0.03, 0.35, toon('#8a8a99'), seg=8, at=(0, 0.85, 0.35), rot=(-0.6, 0, 0)), cast=False)
m.add(torus('volante', 0.18, 0.03, DARK, seg=20, tseg=6, at=(0, 0.98, 0.25), rot=(-0.6, 0, 0)), cast=False)
for sx in (-0.42, 0.42):
    m.add(sphere('farol', 0.09, toon('#fff7c2', e='#ffe680', ei=0.5), seg=12, rings=8, at=(sx, 0.5, 0.9), scale=(1, 1, 0.5)), cast=False)
m.add(cyl('mastro', 0.03, 0.03, 1.4, toon('#c0c8d0'), seg=8, at=(0, 1.4, -0.8)), cast=False)
m.add(sphere('mastro_bola', 0.05, toon('#ffd23f'), seg=10, rings=6, at=(0, 2.1, -0.8)), cast=False)
# Balões: cada um com o seu fio até ao mastro (o jogo abana-os em x).
for i in range(3):
    x = (i - 1) * 0.42
    y = 2.15 + (0.25 if i == 1 else 0)
    ball = lathe('balao', [(0, -0.36), (0.05, -0.33), (0.22, -0.2), (0.28, 0.0), (0.25, 0.18), (0.14, 0.3), (0, 0.34)], team('b'), seg=18, smooth=180, at=(x, y, -0.8))
    knot = cone('no', 0.04, 0.06, team('b'), seg=8, at=(x, y - 0.37, -0.8), rot=(PI, 0, 0))
    string = tube('fio', [(x, y - 0.38, -0.8), (x * 0.6, y - 0.55, -0.8), (0, 2.08, -0.8)], 0.008, toon('#ffffff'), seg=4)
    m.part(f'balao_{i}', ball, knot, string, pivot=(x, y, -0.8))

# Barreira à volta da pista (2 × HX por 2 × HZ): borracha amarela com riscas pretas e postes.
m = Model('barreira')
RAIL = surf('rubber', '#ffd23f')
for w, d, x, z in ((HX * 2 + 1.4, 0.4, 0, HZ + 0.5), (HX * 2 + 1.4, 0.4, 0, -HZ - 0.5), (0.4, HZ * 2 + 1, HX + 0.5, 0), (0.4, HZ * 2 + 1, -HX - 0.5, 0)):
    m.add(box('borda', w, 0.6, d, RAIL, at=(x, 0.3, z), bevel=0.12))
    along_x = w > d
    n = int((w if along_x else d) / 1.2)
    for k in range(n):
        t = -0.5 + (k + 0.5) / n
        px, pz = (x + t * w, z) if along_x else (x, z + t * d)
        m.add(box('risca', 0.3 if along_x else d + 0.02, 0.62, d + 0.02 if along_x else 0.3, toon('#1b1b24'), at=(px, 0.3, pz), bevel=0.05), cast=False)
for sx in (-1, 1):
    for sz in (-1, 1):
        m.add(cyl('poste', 0.3, 0.32, 0.9, toon('#ff3b5c'), seg=16, at=(sx * (HX + 0.5), 0.45, sz * (HZ + 0.5)), bevel=0.06))
        m.add(sphere('topo', 0.2, toon('#ffffff', e='#ffffff', ei=0.3), seg=12, rings=8, at=(sx * (HX + 0.5), 0.95, sz * (HZ + 0.5))), cast=False)

export('carrinhos')
