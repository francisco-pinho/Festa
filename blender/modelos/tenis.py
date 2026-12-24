"""Ténis (sports/tennis/TennisStage.ts): raquete (aro = slot a, cor da equipa), bola (com a costura),
campo (no lugar: piso, linhas, postes e fita da rede, placas, cadeira do árbitro e cesto de bolas),
bancada_30 e bancada_21 (degraus; o jogo põe e roda) e placar (moldura e postes; o ecrã é do código).
A rede (malha desenhada num canvas) fica no código."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403

reset()
HALF_W, HALF_L, NET_H, SERVICE = 5.5, 12, 0.95, 6.4
SINGLES_W = 5.5 - 1.37
BALL_R = 0.09

# Raquete (origem no fundo do cabo, mais ou menos na mão).
m = Model('raquete')
INK = toon('#2b1d3a')
m.add(cyl('cabo', 0.03, 0.03, 0.35, INK, seg=8, at=(0, 0.12, 0)))
m.add(cyl('punho', 0.036, 0.036, 0.2, toon('#f4f1e8'), seg=8, at=(0, 0.06, 0)))
m.add(cyl('tampa', 0.04, 0.036, 0.03, INK, seg=8, at=(0, -0.05, 0)))
for sx in (-1, 1):
    m.add(tube('garganta', [(0, 0.28, 0), (sx * 0.06, 0.33, 0), (sx * 0.12, 0.36, 0)], 0.018, team('a'), seg=6))
m.add(torus('aro', 0.17, 0.025, team('a'), seg=24, tseg=8, at=(0, 0.48, 0)))
m.add(disc('cordas', 0.16, basic('#ffffff', op=0.5, side='double'), seg=20, at=(0, 0.48, 0), rot=(PI / 2, 0, 0)), cast=False)
STR = toon('#f4f1e8')
for i in range(-3, 4):
    h = math.sqrt(max(0, 0.16 ** 2 - (i * 0.04) ** 2)) * 2
    m.add(box('corda', 0.006, h, 0.006, STR, at=(i * 0.04, 0.48, 0), bevel=0), cast=False)
    m.add(box('corda', h, 0.006, 0.006, STR, at=(0, 0.48 + i * 0.04, 0), bevel=0), cast=False)

# Bola (raio 1.6 × o da física, para se ver bem) com a costura branca.
m = Model('bola')
R = BALL_R * 1.6
m.add(sphere('bola', R, std('#d7f542', rough=0.6), seg=14, rings=10))
a, b = 0.75, 0.25
c = 2 * math.sqrt(a * b)
pts = []
for i in range(49):
    t = TAU * i / 48
    v = Vector((a * math.cos(t) + b * math.cos(3 * t), a * math.sin(t) - b * math.sin(3 * t), c * math.sin(2 * t))).normalized() * (R * 1.005)
    pts.append((v.x, v.y, v.z))
m.add(tube('costura', pts, 0.006, toon('#ffffff'), seg=4, caps=False), cast=False)

# Campo (no lugar).
m = Model('campo')
m.add(plane('envolvente', HALF_W * 2 + 8, HALF_L * 2 + 12, toon('#2f8a5a'), at=(0, -0.01, 0)), cast=False, receive=True)
m.add(plane('piso', HALF_W * 2 + 0.2, HALF_L * 2 + 0.2, toon('#3f7dc4'), at=(0, 0, 0)), cast=False, receive=True)
WHITE = toon('#ffffff')
T = 0.08


def line(w, l, x, z):
    m.add(plane('linha', w, l, WHITE, at=(x, 0.005, z)), cast=False)


for s in (-1, 1):
    line(HALF_W * 2, T, 0, s * HALF_L)
    line(T, HALF_L * 2, s * HALF_W, 0)
    line(T, HALF_L * 2, s * SINGLES_W, 0)
    line(SINGLES_W * 2, T, 0, s * SERVICE)
    line(T, 0.3, 0, s * (HALF_L - 0.15))
line(T, SERVICE * 2, 0, 0)
# Postes e fita da rede.
m.add(box('fita', HALF_W * 2 + 1.8, 0.08, 0.06, WHITE, at=(0, NET_H, 0), bevel=0.01))
for s in (-1, 1):
    m.add(cyl('poste', 0.06, 0.06, NET_H + 0.1, INK, seg=10, at=(s * (HALF_W + 0.9), (NET_H + 0.1) / 2, 0)))
    m.add(cyl('pe', 0.12, 0.14, 0.05, INK, seg=10, at=(s * (HALF_W + 0.9), 0.025, 0)))
    m.add(sphere('remate', 0.07, INK, seg=10, rings=6, at=(s * (HALF_W + 0.9), NET_H + 0.1, 0)))
# Placas de publicidade (os letreiros são do código).
for s in (-1, 1):
    for i in range(5):
        m.add(box('placa', 5, 0.9, 0.15, toon('#1d3b7a' if i % 2 else '#2f7dff'), at=(-10 + i * 5, 0.45, s * (HALF_L + 5.5)), bevel=0.03))
        for sx in (-1, 1):
            m.add(box('apoio', 0.08, 0.5, 0.4, toon('#1b2033'), at=(-10 + i * 5 + sx * 2.2, 0.25, s * (HALF_L + 5.5) + s * 0.25), bevel=0.01))
# Cadeira do árbitro (o árbitro senta-se a y = 2.3).
CX = HALF_W + 2.4
FRAME = toon('#2a3048')
GREY = toon('#8a8f99')
for sx in (-1, 1):
    for sz in (-1, 1):
        m.add(box('perna', 0.1, 2.2, 0.1, FRAME, at=(CX + sx * 0.4, 1.1, sz * 0.4), bevel=0.02))
for y in (0.6, 1.5):
    for sz in (-1, 1):
        m.add(box('travessa', 0.8, 0.06, 0.06, FRAME, at=(CX, y, sz * 0.4), bevel=0.01))
m.add(box('assento', 1.1, 0.15, 1.1, WHITE, at=(CX, 2.25, 0), bevel=0.04))
m.add(box('encosto', 0.12, 0.7, 1.0, WHITE, at=(CX + 0.5, 2.65, 0), bevel=0.03))
for sz in (-1, 1):
    m.add(box('braco', 0.8, 0.08, 0.08, FRAME, at=(CX + 0.1, 2.6, sz * 0.5), bevel=0.02))
for sx in (-1, 1):
    m.add(box('escada', 0.05, 2.2, 0.06, GREY, at=(CX + sx * 0.22, 1.1, 0.6), bevel=0.01))
for k in range(6):
    m.add(box('degrau', 0.44, 0.04, 0.08, GREY, at=(CX, 0.3 + k * 0.35, 0.62), bevel=0.01))
m.add(box('guarda_sol', 1.4, 0.06, 1.4, toon('#2f7dff'), at=(CX + 0.1, 3.6, 0), bevel=0.03))
m.add(cyl('haste', 0.03, 0.03, 0.95, GREY, seg=6, at=(CX + 0.55, 3.1, 0)))
# Cesto com bolas de reserva.
BX, BZ = HALF_W + 3.4, 1.2
m.add(cyl('cesto', 0.35, 0.3, 0.45, toon('#8a8f99', side='double'), seg=12, at=(BX, 0.23, BZ), open_=True), cast=False)
m.add(disc('fundo', 0.3, toon('#5a5f69'), seg=12, at=(BX, 0.02, BZ)), cast=False)
m.add(torus('aro', 0.35, 0.02, GREY, seg=16, tseg=6, at=(BX, 0.455, BZ), rot=(PI / 2, 0, 0)))
BALL = toon('#d7f542')
for i in range(6):
    m.add(sphere('bola', 0.11, BALL, seg=8, rings=6, at=(BX + (i % 3 - 1) * 0.15, 0.45, BZ + (i // 3 - 0.5) * 0.15)))


def stand(width):
    m = Model(f'bancada_{width}')
    for row in range(7):
        m.add(box('degrau', width, 0.8, 1.4, toon('#3b4466' if row % 2 else '#4a5480'), at=(0, 0.4 + row * 0.8, row * 1.4), bevel=0.03), receive=True)
        m.add(box('assento', width - 0.2, 0.07, 0.3, toon('#e8e2f0' if row % 2 else '#2f7dff'), at=(0, 0.835 + row * 0.8, row * 1.4 - 0.4), bevel=0.02), cast=False)
        for sx in (-1, 1):
            m.add(box('topo', 0.2, 0.8 + row * 0.8, 1.4, toon('#2a3048'), at=(sx * (width / 2 + 0.1), (0.8 + row * 0.8) / 2, row * 1.4), bevel=0.02))
    m.add(box('costas', width + 0.4, 1.4, 0.3, toon('#2a3048'), at=(0, 5.6 + 0.7, 6 * 1.4 + 0.85), bevel=0.04))


stand(int(HALF_L * 2 + 6))
stand(int(HALF_W * 2 + 10))

# Placar (origem no centro do ecrã): moldura e dois postes até ao chão (fica a y = 10.5).
m = Model('placar')
m.add(box('moldura', 14.6, 5, 0.4, toon('#1b2033'), at=(0, 0, -0.25), bevel=0.06))
for sx in (-1, 1):
    m.add(box('poste', 0.5, 8.2, 0.5, toon('#2a3048'), at=(sx * 5, -6.5, -0.4), bevel=0.04))

export('tenis')
