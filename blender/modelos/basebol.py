"""Basebol (sports/baseball/BaseballStage.ts): bastão (origem no fundo do cabo), bola (com costuras),
boné (slot a = cor da equipa), campo (no lugar: monte, bases, linhas, caixas, postes, vedação e rede),
bancos das equipas (no lugar), bancada_28 e bancada_18 (degraus; o jogo põe e roda), torre de luz
(peça 'painel', o jogo vira-a para o campo) e placar (moldura e pernas; o ecrã é do código)."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403
from kit import _obj  # noqa: E402

reset()
F, FH = 95, 3.2
D = 19.4
MOUND_Z, PLATE_Z = -18, 0.3
TEAM_COLORS = ('#2f7dff', '#ff3b5c')
S2 = math.sqrt(2)

# Bastão.
m = Model('bastao')
m.add(cyl('pomo', 0.042, 0.042, 0.03, toon('#4a2f18'), seg=12, at=(0, 0.015, 0), bevel=0.01))
m.add(cyl('cabo', 0.025, 0.03, 0.4, toon('#6b4423'), seg=10, at=(0, 0.2, 0)))
m.add(cyl('fita', 0.031, 0.034, 0.2, toon('#1d1433'), seg=10, at=(0, 0.12, 0)))
m.add(cyl('corpo', 0.06, 0.035, 0.65, toon('#d9a566'), seg=14, at=(0, 0.72, 0)))
m.add(sphere('ponta', 0.06, toon('#d9a566'), seg=14, rings=6, at=(0, 1.045, 0), scale=(1, 0.35, 1)))
m.add(cyl('marca', 0.052, 0.05, 0.08, toon('#1d1433'), seg=14, at=(0, 0.8, 0), open_=True), cast=False)

# Bola com as duas costuras vermelhas.
m = Model('bola')
R = 0.12
m.add(sphere('bola', R, std('#ffffff', rough=0.5), seg=16, rings=12))
pts = []
a, b = 0.75, 0.25
c = 2 * math.sqrt(a * b)
for i in range(65):
    t = TAU * i / 64
    v = Vector((a * math.cos(t) + b * math.cos(3 * t), a * math.sin(t) - b * math.sin(3 * t), c * math.sin(2 * t))).normalized() * (R * 1.01)
    pts.append((v.x, v.y, v.z))
m.add(tube('costura', pts, 0.005, toon('#e63946'), seg=5, caps=False), cast=False)

# Boné (o jogo põe-no a y = 0.45 na cabeça).
m = Model('bone')
CAP = team('a')
dome = [(0.42 * math.cos(PI / 2 * i / 8), 0.42 * math.sin(PI / 2 * i / 8)) for i in range(9)]
dome[-1] = (0, dome[-1][1])
m.add(lathe('copa', dome, CAP, seg=18, smooth=80))
brim = [(0.3 * math.sin(-PI / 2 + PI * i / 12), 0.3 * math.cos(-PI / 2 + PI * i / 12)) for i in range(13)]
m.add(prism('pala', brim, 0.04, CAP, at=(0, 0.02, 0.32), rot=(PI / 2, 0, 0), bevel=0.01))
m.add(sphere('botao', 0.05, CAP, seg=10, rings=6, at=(0, 0.42, 0), scale=(1, 0.5, 1)))
m.add(torus('aba', 0.415, 0.025, CAP, seg=24, tseg=6, at=(0, 0.02, 0), rot=(PI / 2, 0, 0)))


def arc_wall(name, mat, r, h, y0, cx, cz, t0, t1, seg=64):
    """Parede em arco (como CylinderGeometry aberto: x = r·sin θ, z = r·cos θ)."""
    bm = bmesh.new()
    rows = []
    for y in (y0, y0 + h):
        rows.append([bm.verts.new(V(cx + r * math.sin(t0 + (t1 - t0) * i / seg), y, cz + r * math.cos(t0 + (t1 - t0) * i / seg))) for i in range(seg + 1)])
    for i in range(seg):
        bm.faces.new((rows[0][i], rows[0][i + 1], rows[1][i + 1], rows[1][i]))
    o = _obj(name, bm, mat)
    return finish(o, 0, smooth=60)


# Campo (no lugar).
m = Model('campo')
CLAY = toon('#c98b4f')
WHITE = toon('#ffffff')
m.add(cyl('monte', 2, 2.6, 0.3, CLAY, seg=24, at=(0, 0.15, MOUND_Z)), cast=False, receive=True)
m.add(box('borracha', 0.6, 0.05, 0.15, WHITE, at=(0, 0.32, MOUND_Z), bevel=0.01))
m.add(cyl('casa', 0.35, 0.35, 0.05, WHITE, seg=5, at=(0, 0.04, PLATE_Z - 0.3), rot=(0, -PI / 2, 0)), cast=False)
for (x, z) in ((D, -D), (0, -2 * D), (-D, -D)):
    m.add(box('base', 0.6, 0.1, 0.6, WHITE, at=(x, 0.06, z), rot=(0, PI / 4, 0), bevel=0.03))
for s in (-1, 1):
    # Linha de foul: da casa até ao poste, ao longo da linha das bases.
    m.add(box('linha', 0.15, 0.01, F, WHITE, at=(s * F / 2 / S2, 0.04, -F / 2 / S2), rot=(0, -s * PI / 4, 0), bevel=0), cast=False)
    # Caixa do batedor (contorno).
    bx, bz = s * 0.95, PLATE_Z - 0.2
    for dz in (-0.95, 0.95):
        m.add(box('caixa', 1.1, 0.01, 0.05, WHITE, at=(bx, 0.04, bz + dz), bevel=0), cast=False)
    for dx in (-0.55, 0.55):
        m.add(box('caixa', 0.05, 0.01, 1.9, WHITE, at=(bx + dx, 0.04, bz), bevel=0), cast=False)
    m.add(cyl('poste', 0.2, 0.2, 18, toon('#ffd23f', e='#7a5a00', ei=0.3), seg=12, at=(s * F / S2, 9, -F / S2)))
    m.add(box('rede_poste', 0.05, 6, 1.2, toon('#ffd23f', op=0.6), at=(s * F / S2, 12, -F / S2 + 0.7), rot=(0, s * PI / 4, 0), bevel=0), cast=False)
# Vedação com faixa amarela e prumos.
m.add(arc_wall('vedacao', toon('#245a8a', side='double'), F, FH, 0, 0, 0, PI - PI / 4, PI + PI / 4), receive=True)
m.add(arc_wall('faixa', toon('#ffd23f', side='double'), F + 0.02, 0.25, FH - 0.125, 0, 0, PI - PI / 4, PI + PI / 4))
POST = toon('#1b3f63')
for i in range(19):
    t = PI - PI / 4 + (PI / 2) * i / 18
    m.add(cyl('prumo', 0.12, 0.12, FH, POST, seg=8, at=((F + 0.15) * math.sin(t), FH / 2, (F + 0.15) * math.cos(t))))
# Rede atrás da casa, com postes e corrimão.
m.add(arc_wall('rede', basic('#cfd3da', op=0.18, side='double'), 14, 6, 0, 0, -4, -PI / 4, PI / 4, seg=24), cast=False)
NETP = toon('#3b4466')
for i in range(5):
    t = -PI / 4 + (PI / 2) * i / 4
    m.add(cyl('poste_rede', 0.1, 0.1, 6.2, NETP, seg=8, at=(14 * math.sin(t), 3.1, -4 + 14 * math.cos(t))))
m.add(tube('corrimao', [(14.02 * math.sin(-PI / 4 + PI / 2 * i / 24), 6.1, -4 + 14.02 * math.cos(-PI / 4 + PI / 2 * i / 24)) for i in range(25)], 0.07, NETP, seg=6))

# Bancos das equipas (no lugar).
m = Model('bancos')
DUG = toon('#2a3048')
for s, col in ((-1, TEAM_COLORS[0]), (1, TEAM_COLORS[1])):
    x = s * 17.5
    m.add(box('abrigo', 9, 2.4, 2.4, DUG, at=(x, 1.2, 9.6), bevel=0.05))
    m.add(box('interior', 8.4, 1.8, 0.05, toon('#151a2a'), at=(x, 1.1, 8.38), bevel=0), cast=False)
    m.add(box('telhado', 9.4, 0.25, 3, toon(col), at=(x, 2.5, 9.2), bevel=0.05))
    m.add(box('beiral', 9.4, 0.12, 0.08, toon('#ffffff'), at=(x, 2.42, 7.72), bevel=0.01), cast=False)
    m.add(box('banco', 8, 0.35, 0.6, toon('#8a5a32'), at=(x, 0.18, 8.5), bevel=0.04))
    for k in range(4):
        m.add(cyl('capacete', 0.17, 0.17, 0.12, toon(col), seg=12, at=(x - 3 + k * 2, 0.42, 8.5)))


def stand(width):
    m = Model(f'bancada_{width}')
    for row in range(6):
        m.add(box('degrau', width, 0.9, 1.6, toon('#3b4466' if row % 2 else '#4a5480'), at=(0, 0.45 + row * 0.9, row * 1.6), bevel=0.03), receive=True)
        m.add(box('assento', width - 0.2, 0.08, 0.35, toon('#e8e2f0' if row % 2 else '#ffd23f'), at=(0, 0.94 + row * 0.9, row * 1.6 - 0.45), bevel=0.02), cast=False)
        for sx in (-1, 1):
            m.add(box('topo', 0.2, 0.9 + row * 0.9, 1.6, toon('#2a3048'), at=(sx * (width / 2 + 0.1), (0.9 + row * 0.9) / 2, row * 1.6), bevel=0.02))
    m.add(box('costas', width + 0.4, 1.6, 0.3, toon('#2a3048'), at=(0, 5.4 + 0.8, 5 * 1.6 + 0.95), bevel=0.04))
    m.add(box('corrimao', width, 0.08, 0.08, toon('#c0c8d0'), at=(0, 1.0, -0.78), bevel=0.02), cast=False)
    for i in range(int(width // 3) + 1):
        m.add(cyl('pilarete', 0.04, 0.04, 0.55, toon('#c0c8d0'), seg=6, at=(-width / 2 + 0.2 + i * (width - 0.4) / (width // 3), 0.72, -0.78)), cast=False)


stand(28)
stand(18)

# Torre de luz (o painel roda à volta do seu centro, a y = 35).
m = Model('torre')
GREY = toon('#8a8f99')
m.add(cyl('poste', 0.6, 0.9, 34, GREY, seg=12, at=(0, 17, 0)))
m.add(cyl('sapata', 1.3, 1.5, 0.6, toon('#6b707a'), seg=12, at=(0, 0.3, 0), bevel=0.05))
panel = [box('painel', 8, 4, 0.6, toon('#fff7d6', e='#fff1c2', ei=1), at=(0, 35, 0), bevel=0.05),
         box('caixilho', 8.4, 4.4, 0.3, GREY, at=(0, 35, -0.4), bevel=0.04)]
LAMP = toon('#ffffff', e='#ffffff', ei=1.5)
for i in range(4):
    for j in range(2):
        panel.append(cyl('lampada', 0.55, 0.55, 0.12, LAMP, seg=14, at=(-3 + i * 2, 35 - 0.95 + j * 1.9, 0.32), rot=(PI / 2, 0, 0)))
m.part('painel', *panel, pivot=(0, 35, 0))

# Placar: moldura, pernas e travessa (o ecrã com o desenho é do código, à frente da moldura).
m = Model('placar')
FRAME = toon('#1b2033')
m.add(box('moldura', 42, 22, 1, FRAME, at=(0, 0, -0.6), bevel=0.1))
m.add(box('topo', 30, 2, 1.2, toon('#245a8a'), at=(0, 12, -0.6), bevel=0.1))
LEG = toon('#2a3048')
for sx in (-12, 12):
    m.add(box('perna', 1.5, 16, 1.5, LEG, at=(sx, -18, -0.6), bevel=0.05))
m.add(box('travessa', 24, 1, 1, LEG, at=(0, -16, -0.6), bevel=0.05))

export('basebol')
