"""Boxe (sports/boxing/BoxingStage.ts): luva (slot a = cor do lutador, o jogo fá-la brilhar),
ringue (no lugar: base, saia, escadas, postes, almofadas e cordas; as cordas da frente são os slots
a = vermelhas e b = branca, que o jogo torna transparentes), sino (origem a y = 1.05 sobre a mesa),
bancadas (no lugar, em degraus por baixo do público) e laço do árbitro. A lona com o logótipo
(desenhada num canvas) fica no código."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403

reset()
RING = 4.2
FLOOR = 0.51

# Luva (origem no centro do punho).
m = Model('luva')
m.add(sphere('punho', 0.17, team('a'), seg=18, rings=12, scale=(1, 1.05, 1.2)))
seam = torus('costura', 0.168, 0.008, toon('#ffffff'), seg=24, tseg=4, rot=(0, PI / 2, 0))
deform(seam, lambda x, y, z: (x * 1.21, y * 1.06, z))
m.add(seam, cast=False)
m.add(cyl('punho_branco', 0.11, 0.12, 0.12, toon('#ffffff'), seg=14, at=(0, -0.14, 0), bevel=0.02))
m.add(cyl('risca', 0.122, 0.122, 0.03, team('a'), seg=14, at=(0, -0.14, 0), open_=True), cast=False)

# Ringue (no lugar).
m = Model('ringue')
W = RING * 2 + 0.8
m.add(box('base', W, 0.5, W, toon('#2f3a8f'), at=(0, 0.25, 0), bevel=0.03), receive=True)
SKIRT = toon('#1f2766')
for s in (-1, 1):
    m.add(box('saia', W + 0.02, 0.3, 0.02, toon('#ffd23f'), at=(0, 0.35, s * (W / 2 + 0.01)), bevel=0), cast=False)
    m.add(box('saia', 0.02, 0.3, W + 0.02, toon('#ffd23f'), at=(s * (W / 2 + 0.01), 0.35, 0), bevel=0), cast=False)
# Escadas no canto azul.
for k in range(3):
    m.add(box('degrau', 1.2, 0.17, 0.4, SKIRT, at=(-RING + 0.4, 0.085 + k * 0.17, RING + 0.4 + 0.4 * (2 - k) + 0.2), bevel=0.02))
POST_COLORS = ['#ff3b5c', '#2f7dff', '#ffffff', '#ffffff']
CORNERS = [(1, 1), (-1, -1), (1, -1), (-1, 1)]
METAL = toon('#cfd3da')
for (cx, cz), c in zip(CORNERS, POST_COLORS):
    m.add(cyl('poste', 0.1, 0.1, 1.6, METAL, seg=12, at=(cx * RING, 1.3, cz * RING)))
    m.add(sphere('remate', 0.12, METAL, seg=10, rings=6, at=(cx * RING, 2.1, cz * RING)))
    m.add(box('almofada', 0.3, 1.1, 0.3, toon(c), at=(cx * (RING - 0.1), 1.25, cz * (RING - 0.1)), bevel=0.06))
RED, WHITE = toon('#ff3b5c'), toon('#ffffff')
for h in range(3):
    y = 0.95 + h * 0.3
    for (ax, az, rot) in ((0, -RING, 0), (RING, 0, PI / 2), (-RING, 0, PI / 2), (0, RING, 0)):
        front = az > 0
        mat = (team('b') if h == 1 else team('a')) if front else (WHITE if h == 1 else RED)
        m.add(cyl('corda', 0.035, 0.035, RING * 2, mat, seg=8, at=(ax, y, az), rot=(0, rot, PI / 2)), cast=not front)
    # Esticadores nos cantos.
    for (cx, cz) in CORNERS:
        m.add(cyl('esticador', 0.06, 0.06, 0.14, METAL, seg=8, at=(cx * (RING - 0.02), y, cz * (RING - 0.02))), cast=False)

# Sino (origem no centro da cúpula; o jogo abana-o em z).
m = Model('sino')
dome = [(0.28 * math.cos(PI / 2 * i / 8), 0.28 * math.sin(PI / 2 * i / 8)) for i in range(9)]
dome[-1] = (0, dome[-1][1])
m.add(lathe('cupula', dome, toon('#ffd23f', e='#7a5a00', ei=0.4), seg=20, smooth=80))
m.add(torus('aro', 0.28, 0.02, toon('#d9a520'), seg=20, tseg=6, rot=(PI / 2, 0, 0)))
m.add(cyl('pe', 0.05, 0.12, 0.25, toon('#6b4423'), seg=12, at=(0, -0.12, 0)))
m.add(sphere('botao', 0.05, toon('#d9a520'), seg=10, rings=6, at=(0, 0.3, 0)))
m.add(cyl('martelo_cabo', 0.015, 0.015, 0.3, toon('#6b4423'), seg=6, at=(0.35, -0.2, 0.1), rot=(0, 0, PI / 2)))
m.add(cyl('martelo', 0.04, 0.04, 0.1, toon('#3a3f47'), seg=8, at=(0.48, -0.2, 0.1)))

# Bancadas: quatro filas de degraus em cada lado (o público senta-se em d = RING + 2.6 + fila·1.1).
m = Model('bancadas')
STEP = toon('#2a1d4d')
STEP2 = toon('#352663')
L = RING * 2 + 12
for (dx, dz) in ((1, 0), (-1, 0), (0, 1), (0, -1)):
    for row in range(4):
        d = RING + 2.6 + row * 1.1
        top = -0.1 + row * 0.55
        if top <= 0:
            top = 0.04
        h = top + 0.2
        w, dd = (1.1, L) if dx else (L, 1.1)
        m.add(box('degrau', w, h, dd, STEP2 if row % 2 else STEP, at=(dx * d, top - h / 2, dz * d), bevel=0.02), receive=True)
    d = RING + 2.6 + 3 * 1.1 + 0.75
    w, dd = (0.3, L) if dx else (L, 0.3)
    m.add(box('costas', w, 2.6, dd, STEP, at=(dx * d, 1.1, dz * d), bevel=0.03))

# Laço do árbitro (origem no nó).
m = Model('laco')
INK = toon('#111111')
for s in (-1, 1):
    m.add(prism('asa', [(0, 0), (s * 0.15, 0.06), (s * 0.15, -0.06)], 0.06, INK, bevel=0.01))
m.add(box('no', 0.05, 0.06, 0.07, INK, bevel=0.01))

export('boxe')
