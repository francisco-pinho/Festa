"""Bowling (sports/bowling/BowlingStage.ts): pino, bola (slot a, com os furos), varredor, pista
(origem no x da pista; madeira = slot a, faixa da capota = slot b), retorno de bolas (origem no x),
sofás (no lugar) e sala (teto, faixas de luz, paredes, néons e máquinas de jogos, no lugar)."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403
from kit import _obj  # noqa: E402

reset()
LANE_HALF, GUTTER, LANE_LEN = 1.0, 0.36, 26
PIN_Z = -LANE_LEN
OIL_END = -LANE_LEN * 0.6
DECK_END = PIN_Z - 1.75
BALL_R = 0.22
LANE_STEP = 2 * (LANE_HALF + GUTTER) + 0.9
TOTAL = 4 - DECK_END
WIDE = LANE_HALF * 2 + GUTTER * 2


def to_game(o, M):
    """Aplica a transformação M (coordenadas do jogo) por cima da que a peça já tem."""
    o.matrix_world = C @ M @ CI @ o.matrix_world
    return o


def align_y(o, at, n):
    """Põe a peça (desenhada ao longo de y) em `at`, com o y virado para a direção `n` (jogo)."""
    R = Vector((0, 1, 0)).rotation_difference(Vector(n).normalized()).to_matrix().to_4x4()
    return to_game(o, Matrix.Translation(Vector(at)) @ R)


# Pino (0.76 de alto): perfil torneado branco com duas riscas vermelhas.
PROFILE = [(0, 0), (0.09, 0), (0.12, 0.08), (0.13, 0.18), (0.11, 0.3), (0.06, 0.42), (0.055, 0.48), (0.075, 0.56), (0.06, 0.64), (0, 0.66)]
PROFILE = [(r * 1.15, y * 1.15) for (r, y) in PROFILE]


def pin_r(y):
    for (r0, y0), (r1, y1) in zip(PROFILE, PROFILE[1:]):
        if y0 <= y <= y1 and y1 > y0:
            return r0 + (r1 - r0) * (y - y0) / (y1 - y0)
    return 0


m = Model('pino')
m.add(lathe('corpo', PROFILE, toon('#ffffff'), seg=18, smooth=60))
RED = toon('#ff3b5c')
for y in (0.5, 0.56):
    m.add(cyl('risca', pin_r(y + 0.015) + 0.004, pin_r(y - 0.015) + 0.004, 0.03, RED, seg=18, at=(0, y, 0), open_=True), cast=False)


def ball(model, mat, at=(0, 0, 0), seg=32, rings=20):
    """Bola com três furos (dois para os dedos e o do polegar)."""
    model.add(sphere('bola', BALL_R, mat, seg=seg, rings=rings, at=at))
    HOLE = toon('#14121c')
    for dx, dy in ((-0.045, 0.03), (0.045, 0.03), (0, -0.06)):
        n = Vector((dx / BALL_R, 0.55 + dy / BALL_R, 0.8)).normalized()
        p = Vector(at) + n * (BALL_R - 0.004)
        model.add(align_y(cyl('furo', 0.024 if dy < 0 else 0.02, 0.024 if dy < 0 else 0.02, 0.012, HOLE, seg=10), p, n), cast=False)


m = Model('bola')
ball(m, team('a'))

# Varredor (barra que limpa os pinos; origem no meio da barra).
m = Model('varredor')
DARK = toon('#30343c')
m.add(box('barra', WIDE, 0.25, 0.12, DARK, at=(0, 0, 0), bevel=0.03))
STRIPE = toon('#ffd23f')
for i in range(6):
    m.add(box('aviso', 0.18, 0.26, 0.13, STRIPE, at=(-WIDE / 2 + 0.3 + i * (WIDE - 0.6) / 5, 0, 0), bevel=0.01), cast=False)
for sx in (-1, 1):
    m.add(box('braco', 0.08, 0.9, 0.08, DARK, at=(sx * (WIDE / 2 - 0.05), 0.55, 0), bevel=0.02))

# Pista.
m = Model('pista')
zc = 4 - TOTAL / 2
m.add(box('madeira', LANE_HALF * 2, 0.2, TOTAL, team('a'), at=(0, -0.1, zc), bevel=0), cast=False, receive=True)
# Juntas das tábuas (riscas finas ao comprido).
JOINT = toon('#9c6b3a', op=0.35)
for i in range(1, 8):
    m.add(box('junta', 0.008, 0.002, TOTAL - 0.1, JOINT, at=(-LANE_HALF + i * 0.25, 0.001, zc), bevel=0), cast=False)
m.add(plane('oleo', LANE_HALF * 2 - 0.1, 4 - OIL_END, basic('#ffffff', op=0.07), at=(0, 0.004, (4 + OIL_END) / 2)), cast=False)
m.add(box('falta', LANE_HALF * 2, 0.01, 0.05, RED, at=(0, 0.005, 0), bevel=0), cast=False)
MARK = toon('#7a4a1f')
for i in range(-3, 4):
    m.add(cone('seta', 0.06, 0.25, MARK, seg=3, at=(i * 0.25, 0.01, -5 - abs(i) * 0.3), rot=(-PI / 2, -PI / 2, 0)), cast=False)
    m.add(disc('ponto', 0.035, MARK, seg=10, at=(i * 0.25, 0.006, -2)), cast=False)
m.add(box('aproximacao', WIDE + 0.6, 0.2, 4.5, toon('#f0c98f'), at=(0, -0.1, 6.25), bevel=0.02), cast=False, receive=True)
for i in range(-2, 3):
    m.add(disc('ponto', 0.03, MARK, seg=10, at=(i * 0.3, 0.004, 2.2)), cast=False)


def gutter(x):
    """Calha em meia-cana ao longo de z."""
    bm = bmesh.new()
    r, seg = GUTTER / 2, 12
    rows = []
    for z in (4, DECK_END):
        rows.append([bm.verts.new(V(x + r * math.cos(PI * j / seg), -0.02 - r * math.sin(PI * j / seg), z)) for j in range(seg + 1)])
    for j in range(seg):
        bm.faces.new((rows[0][j], rows[0][j + 1], rows[1][j + 1], rows[1][j]))
    o = _obj('calha', bm, toon('#9aa3ad', side='double'))
    return finish(o, 0, smooth=60)


WALL = toon('#3b2566')
for sx in (-1, 1):
    m.add(gutter(sx * (LANE_HALF + GUTTER / 2)), cast=False, receive=True)
    m.add(box('divisoria', 0.2, 0.35, TOTAL, WALL, at=(sx * (LANE_HALF + GUTTER + 0.1), 0.05, zc), bevel=0.03), receive=True)
    m.add(box('parede', 0.2, 1.2, 3.4, toon('#2a2a3a'), at=(sx * (LANE_HALF + GUTTER + 0.1), 0.6, PIN_Z - 0.9), bevel=0.03))
# Capota da máquina de pinos, faixa luminosa (slot b) e lâmpadas por baixo.
m.add(box('capota', WIDE + 0.4, 1.6, 3.6, toon('#1c1f2e'), at=(0, 3.1, PIN_Z - 1), bevel=0.05))
m.add(box('faixa', WIDE + 0.4, 0.5, 0.05, team('b'), at=(0, 2.55, PIN_Z + 0.83), bevel=0), cast=False)
BULB = toon('#fff1d6', e='#fff1d6', ei=1.2)
for i in range(7):
    m.add(sphere('lampada', 0.05, BULB, seg=8, rings=6, at=(-WIDE / 2 + 0.2 + i * (WIDE - 0.4) / 6, 2.28, PIN_Z + 0.82)), cast=False)
m.add(box('fosso', WIDE, 0.1, 2.4, toon('#0d0820'), at=(0, -0.85, DECK_END - 1.2), bevel=0), cast=False)
m.add(box('almofada', WIDE + 0.4, 2.2, 0.2, toon('#0b0b12'), at=(0, 0.6, DECK_END - 2.2), bevel=0.04))

# Retorno de bolas (origem no x): caixa, cúpula luminosa, calha e quatro bolas.
m = Model('retorno')
m.add(box('caixa', 0.7, 0.9, 1.4, toon('#3b3f6b'), at=(0, 0.45, 5.2), bevel=0.06))
dome = [(0.45 * math.cos(PI / 2 * i / 8), 0.45 * math.sin(PI / 2 * i / 8)) for i in range(9)]
dome[-1] = (0, dome[-1][1])
m.add(lathe('cupula', dome, toon('#ff6fb5', e='#ff6fb5', ei=0.3), seg=18, at=(0, 0.9, 5.2), smooth=80))
RAIL = toon('#8a8f99')
m.add(box('calha', 0.5, 0.15, 2.6, RAIL, at=(0, 0.6, 6.9), bevel=0.03))
for sx in (-1, 1):
    m.add(box('guarda', 0.05, 0.1, 2.6, RAIL, at=(sx * 0.24, 0.72, 6.9), bevel=0.01))
for z in (5.9, 7.9):
    m.add(cyl('pe', 0.05, 0.05, 0.55, RAIL, seg=8, at=(0, 0.27, z)))
for i, c in enumerate(['#3fa7ff', '#ff5a5f', '#4cd964', '#ffd23f']):
    ball(m, std(c, rough=0.15, metal=0.2), at=(0, 0.6 + BALL_R, 6 + i * 0.48), seg=20, rings=14)

# Sofás das duas filas (no lugar; os lugares sentados ficam a y = 0.45).
m = Model('sofas')
for row in (0, 1):
    z = 9 + row * 2.2
    c, cb = ('#5b3a8a', '#4a2f72') if row else ('#ff5a5f', '#d9434a')
    SEAT, BACK = toon(c), toon(cb)
    m.add(box('base', 9, 0.3, 0.9, BACK, at=(0, 0.15, z), bevel=0.04))
    for i in range(5):
        m.add(box('almofada', 1.74, 0.15, 0.84, SEAT, at=(-3.6 + i * 1.8, 0.375, z - 0.02), bevel=0.06))
    m.add(box('costas', 9, 0.9, 0.25, BACK, at=(0, 0.6, z + 0.5), bevel=0.06))
    for i in range(5):
        m.add(box('encosto', 1.74, 0.6, 0.1, SEAT, at=(-3.6 + i * 1.8, 0.72, z + 0.36), bevel=0.04))
    for sx in (-1, 1):
        m.add(box('braco', 0.25, 0.65, 0.95, BACK, at=(sx * 4.62, 0.33, z + 0.02), bevel=0.06))

# Sala: teto, faixas de luz, parede do fundo com néons, paredes laterais e máquinas de jogos.
m = Model('sala')
m.add(plane('teto', 40, 70, toon('#120a24'), at=(0, 7.5, -16), rot=(PI, 0, 0)), cast=False)
LIGHT = toon('#fff1d6', e='#fff1d6', ei=1)
z = 8
while z > PIN_Z - 2:
    m.add(box('luz', 14, 0.06, 0.25, LIGHT, at=(0, 7.4, z), bevel=0), cast=False)
    z -= 6
m.add(box('fundo', 40, 8, 0.4, toon('#24163f'), at=(0, 3.5, DECK_END - 2.6), bevel=0))
for sx, c in ((-1, '#3fd0ff'), (1, '#ffd23f')):
    m.add(box('neon', 14, 0.12, 0.05, toon(c, e=c, ei=1.2), at=(sx * 9, 4.6, DECK_END - 2.35), bevel=0), cast=False)
SIDE = toon('#2c1c52')
SCREEN = toon('#7fffd4', e='#7fffd4', ei=0.9)
INK = toon('#1b1430')
for sx in (-1, 1):
    m.add(box('lateral', 0.4, 8, 70, SIDE, at=(sx * (2.5 * LANE_STEP + 1.8), 3.5, -16), bevel=0))
    for i, c in enumerate(['#ff5a5f', '#3fa7ff', '#4cd964']):
        BODY = toon(c)
        parts = [
            box('movel', 0.9, 1.5, 0.8, BODY, at=(0, 0.75, 0), bevel=0.04),
            box('cabeca', 0.9, 0.55, 0.6, BODY, at=(0, 1.75, -0.1), bevel=0.04),
            box('letreiro', 0.8, 0.2, 0.04, toon('#fff1d6', e=c, ei=0.8), at=(0, 1.88, 0.21), bevel=0),
            quad('ecra', 0.6, 0.45, SCREEN, at=(0, 1.4, 0.41), rot=(-0.15, 0, 0)),
            box('painel', 0.9, 0.08, 0.35, INK, at=(0, 1.02, 0.5), rot=(0.25, 0, 0), bevel=0.02),
            cyl('manete', 0.015, 0.015, 0.12, INK, seg=6, at=(-0.2, 1.12, 0.52)),
            sphere('bola', 0.035, toon('#ff3b5c'), seg=8, rings=6, at=(-0.2, 1.19, 0.52)),
        ]
        for k, bc in enumerate(('#ffd23f', '#3fd0ff')):
            parts.append(cyl('botao', 0.03, 0.03, 0.03, toon(bc), seg=8, at=(0.08 + k * 0.12, 1.08, 0.5), rot=(0.25, 0, 0)))
        M = Matrix.Translation(Vector((sx * (2.5 * LANE_STEP + 1.1), -0.2, 8 + i * 1.3))) @ Matrix.Rotation(-sx * PI / 2, 4, 'Y')
        for p in parts:
            m.add(to_game(p, M), cast=p.name.startswith(('movel', 'cabeca')))

export('bowling')
