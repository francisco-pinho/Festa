"""Pormenores dos tabuleiros (stages/boardExtras.ts). Origem e medidas como o jogo as usava.

- passaro (tamanho 1; o jogo escala; peças 'asa_e' e 'asa_d' batem em z; a = cor), chama_pequena
  (base na origem; o jogo estica e roda), nenufar e nenufar_flor (raio 0.6).
- ilha: guarda_sol (a = riscas, b = toalha), farol (sem o feixe de luz), caranguejo, tocha_tiki
  (a chama e o brilho são postos pelo jogo).
- vulcão: pedra_lava (raio 1; a = cor), basalto (altura 1, base na origem), fumarola, prancha (a),
  poste_corda.
- parque: fonte_centro (coluna e taças; a bacia mede-se no jogo), torre_queda (a = lâmpada) e
  torre_assento, barco_pirata (peça 'baloico', baloiça em z), mastro_bandeiras.
- cidade: terraco_murete (prédios de 4.2), ar_condicionado, antena (a = luz a piscar), painel
  (moldura; o ecrã é do jogo), vaso, pilar_monorail (9 de altura), carruagem e carruagem_frente.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403
from kit import _obj, finish  # noqa: E402

reset()


def stripes(o, n, count=2):
    for p in o.data.polygons:
        c = p.center
        a = math.atan2(-c.y, c.x)
        p.material_index = int(((a + PI) / TAU) * n) % count
    return o


def top_mat(o, index=1):
    for p in o.data.polygons:
        if p.normal.z > 0.9:
            p.material_index = index
    return o


WHITE = toon('#ffffff')
GOLD = toon('#ffd23f')

# ── Comum ───────────────────────────────────────────────

m = Model('passaro')
BIRD = team('a')
m.add(sphere('corpo', 0.22, BIRD, seg=12, rings=8, scale=(0.8, 0.7, 1.8)), cast=False)
m.add(sphere('cabeca', 0.12, BIRD, seg=10, rings=8, at=(0, 0.06, 0.36)), cast=False)
m.add(cone('bico', 0.04, 0.12, toon('#ffb347'), seg=6, at=(0, 0.05, 0.5), rot=(PI / 2, 0, 0)), cast=False)
m.add(prism('cauda', [(-0.1, 0), (0.1, 0), (0.16, -0.2), (-0.16, -0.2)], 0.03, BIRD, at=(0, 0, -0.36), rot=(PI / 2, 0, 0), bevel=0.005), cast=False)
WING = [(0, 0.19), (0.55, 0.14), (1, 0.02), (1, -0.08), (0.55, -0.12), (0, -0.19)]
m.part('asa_e', prism('asa', WING, 0.04, BIRD, rot=(PI / 2, 0, 0), bevel=0.008), cast=False)
m.part('asa_d', prism('asa', [(-x, y) for x, y in WING], 0.04, BIRD, rot=(PI / 2, 0, 0), bevel=0.008), cast=False)

m = Model('chama_pequena')
m.add(lathe('fora', [(0, 0), (0.12, 0.06), (0.16, 0.16), (0.12, 0.3), (0.05, 0.42), (0, 0.5)], toon('#ff8a1a', e='#ff6a00', ei=1.6), seg=10, smooth=180), cast=False)
m.add(lathe('dentro', [(0, -0.02), (0.09, 0.05), (0.08, 0.18), (0, 0.32)], toon('#ffe680', e='#ffd23f', ei=2), seg=8, smooth=180), cast=False)


def pad(name):
    bm = bmesh.new()
    c = bm.verts.new(V(0, 0, 0))
    ring = []
    for i in range(17):
        th = 0.4 + (TAU - 0.5) * i / 16
        ring.append(bm.verts.new(V(0.6 * math.cos(th), 0, -0.6 * math.sin(th))))
    for i in range(16):
        bm.faces.new((c, ring[i], ring[i + 1]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    o = _obj(name, bm, toon('#4fa83d'))
    for p in o.data.polygons:
        if p.normal.z < 0:
            p.flip()
    return o


m = Model('nenufar')
m.add(pad('folha'), cast=False)
m = Model('nenufar_flor')
m.add(pad('folha'), cast=False)
PINK = toon('#ff8fc8')
for i in range(6):
    a = i / 6 * TAU
    m.add(sphere('petala', 0.08, PINK, seg=8, rings=6, at=(math.cos(a) * 0.08, 0.1, math.sin(a) * 0.08), scale=(1, 0.7, 1)), cast=False)
for i in range(5):
    a = (i + 0.5) / 5 * TAU
    m.add(sphere('petala', 0.07, toon('#ffb3dc'), seg=8, rings=6, at=(math.cos(a) * 0.04, 0.16, math.sin(a) * 0.04), scale=(1, 1.3, 1)), cast=False)
m.add(sphere('miolo', 0.04, GOLD, seg=8, rings=6, at=(0, 0.2, 0)), cast=False)

# ── Ilha ────────────────────────────────────────────────

m = Model('guarda_sol')
m.add(cyl('pau', 0.05, 0.05, 2.4, WHITE, seg=8, at=(0, 1.2, 0)))
m.add(sphere('remate', 0.07, WHITE, seg=8, rings=6, at=(0, 2.74, 0)))
canopy = cone('toldo', 1.4, 0.55, [team('a'), toon('#ffffff', side='double')], seg=16, at=(0, 2.45, 0), rot=(0, 0, 0.12))
m.add(stripes(canopy, 8))
m.add(box('toalha', 0.75, 0.02, 1.6, team('b'), at=(0.9, -0.2, 0.2), rot=(0, 0.3, 0), bevel=0), cast=False)
CH = toon('#f2f2f2')
m.add(box('assento', 0.6, 0.06, 1.1, CH, at=(-0.8, 0.05, 0), bevel=0.02))
m.add(box('costas', 0.6, 0.06, 0.7, CH, at=(-0.8, 0.3, -0.7), rot=(-0.9, 0, 0), bevel=0.02))
for sx in (-0.26, 0.26):
    for z in (-0.45, 0.45):
        m.add(cyl('perna', 0.02, 0.02, 0.3, toon('#c9ccd6'), seg=6, at=(-0.8 + sx, -0.1, z)))

m = Model('farol')
rock = cyl('rochedo', 2.6, 3.4, 2.4, toon('#7d776c'), seg=14, at=(0, -0.6, 0), rings=3)
m.add(noise(rock, 0.3, freq=1.4, seed=9), receive=True)
RED = toon('#e8413c')
for i in range(6):
    y0 = 0.6 + i * 8 / 6
    y1 = y0 + 8 / 6
    r0 = 1.3 + (0.85 - 1.3) * (y0 - 0.6) / 8
    r1 = 1.3 + (0.85 - 1.3) * (y1 - 0.6) / 8
    m.add(cyl('faixa', r1, r0, 8 / 6, RED if i % 2 == 0 else WHITE, seg=18, at=(0, (y0 + y1) / 2, 0)))
m.add(box('porta', 0.6, 1.0, 0.1, toon('#5a3a1e'), at=(0, 1.1, 1.24), rot=(-0.055, 0, 0), bevel=0.02))
for y in (3.4, 5.8):
    r = 1.3 + (0.85 - 1.3) * (y - 0.6) / 8
    m.add(box('janela', 0.3, 0.45, 0.06, toon('#2b2b38'), at=(0, y, r - 0.01), rot=(-0.055, 0, 0), bevel=0.01))
DARK = toon('#2b2b38')
m.add(cyl('varanda', 1.35, 1.35, 0.25, DARK, seg=18, at=(0, 8.7, 0)))
m.add(torus('corrimao', 1.3, 0.03, DARK, seg=24, tseg=4, at=(0, 9.3, 0), rot=(PI / 2, 0, 0)))
for i in range(12):
    a = i / 12 * TAU
    m.add(cyl('grade', 0.02, 0.02, 0.5, DARK, seg=4, at=(math.cos(a) * 1.3, 9.05, math.sin(a) * 1.3)))
m.add(cyl('lanterna', 0.75, 0.75, 1.1, toon('#fff2a8', e='#ffe066', ei=1.6), seg=14, at=(0, 9.4, 0)), cast=False)
m.add(cone('telhado', 1.05, 1.1, toon('#c7302c'), seg=14, at=(0, 10.5, 0)))
m.add(sphere('remate', 0.14, DARK, seg=8, rings=6, at=(0, 11.1, 0)))

m = Model('caranguejo')
CRAB = toon('#e2462f')
m.add(sphere('carapaca', 0.25, CRAB, seg=12, rings=8, at=(0, 0.16, 0), scale=(1.3, 0.55, 1)))
for sx in (-1, 1):
    m.add(sphere('pinca', 0.1, CRAB, seg=8, rings=6, at=(sx * 0.32, 0.14, 0.2), scale=(1, 0.8, 1.3)))
    m.add(cyl('braco', 0.03, 0.03, 0.18, CRAB, seg=6, at=(sx * 0.24, 0.13, 0.12), rot=(0, 0, sx * 1.1)))
    m.add(cyl('pe_olho', 0.015, 0.015, 0.12, CRAB, seg=4, at=(sx * 0.08, 0.26, 0.17)))
    m.add(sphere('olho', 0.04, toon('#111111'), seg=6, rings=4, at=(sx * 0.08, 0.32, 0.18)), cast=False)
    for j in range(3):
        m.add(cyl('perna', 0.02, 0.015, 0.22, CRAB, seg=4, at=(sx * 0.34, 0.07, -0.08 + j * 0.1), rot=(0, 0, sx * 1.0)))

m = Model('tocha_tiki')
CANE = toon('#c99a55')
m.add(cyl('cana', 0.075, 0.095, 2.1, CANE, seg=10, at=(0, 1.05, 0)))
for y in (0.3, 0.95, 1.6):
    m.add(torus('no', 0.088, 0.012, toon('#6b4422'), seg=12, tseg=4, at=(0, y, 0), rot=(PI / 2, 0, 0)), cast=False)
CORD = toon('#e2cc95')
for y in (0.55, 1.35, 1.85):
    m.add(torus('atilho', 0.095, 0.025, CORD, seg=12, tseg=4, at=(0, y, 0), rot=(PI / 2, 0, 0)), cast=False)
m.add(cyl('cesto', 0.22, 0.12, 0.38, toon('#94683a'), seg=12, at=(0, 2.2, 0)))
for y in (2.08, 2.22):
    m.add(torus('trama', 0.17 + (y - 2.01) * 0.27, 0.012, toon('#a87a45'), seg=14, tseg=4, at=(0, y, 0), rot=(PI / 2, 0, 0)), cast=False)
m.add(torus('aro', 0.22, 0.04, CORD, seg=14, tseg=5, at=(0, 2.39, 0), rot=(PI / 2, 0, 0)), cast=False)

# ── Vulcão ──────────────────────────────────────────────

m = Model('pedra_lava')
m.add(noise(ico('pedra', 1, team('a'), sub=1), 0.12, freq=2.5, seed=4))

m = Model('basalto')
col = cyl('coluna', 0.46, 0.46, 1, [toon('#2e2a2d'), toon('#4a4448')], seg=6, at=(0, 0.5, 0), rot=(0, PI / 6, 0), smooth=0)
m.add(top_mat(col))

m = Model('fumarola')
STONE = toon('#c9b89a')
for i in range(6):
    a = i / 6 * TAU
    m.add(noise(ico('pedra', 0.22, STONE, sub=1, at=(math.cos(a) * 0.5, 0.1, math.sin(a) * 0.5), rot=(0, a, 0)), 0.03, seed=i))
m.add(disc('buraco', 0.4, toon('#120a08'), seg=14, at=(0, 0.04, 0)), cast=False)

m = Model('prancha')
m.add(box('tabua', 2, 0.1, 0.34, team('a'), bevel=0.02), receive=True)
for x in (-0.85, 0.85):
    for z in (-0.09, 0.09):
        m.add(cyl('prego', 0.018, 0.018, 0.02, toon('#2b2b38'), seg=6, at=(x, 0.055, z)), cast=False)

m = Model('poste_corda')
m.add(cyl('poste', 0.07, 0.07, 1.1, toon('#5a3a1e'), seg=8, at=(0, 0.55, 0)))
m.add(cyl('topo', 0.08, 0.07, 0.06, toon('#4a3020'), seg=8, at=(0, 1.11, 0)))

# ── Parque ──────────────────────────────────────────────

m = Model('fonte_centro')
FST = surf('stone', '#e8e1d0')
BOWL = toon('#e8e1d0')
WATER = toon('#7fd6f0')
m.add(cyl('coluna', 0.3, 0.45, 2.2, FST, seg=14, at=(0, 1.1, 0)))
m.add(lathe('taca', [(0.4, 2.0), (1.4, 2.4), (1.32, 2.4), (0.36, 2.08), (0, 2.08)], BOWL, seg=24, smooth=40))
m.add(disc('agua', 1.25, WATER, seg=24, at=(0, 2.34, 0)), cast=False)
m.add(cyl('coluna2', 0.18, 0.25, 1, FST, seg=12, at=(0, 2.8, 0)))
m.add(lathe('taca2', [(0.25, 3.15), (0.75, 3.45), (0.69, 3.45), (0.22, 3.2), (0, 3.2)], BOWL, seg=20, smooth=40))
m.add(disc('agua', 0.66, WATER, seg=20, at=(0, 3.4, 0)), cast=False)
m.add(sphere('bola', 0.25, GOLD, seg=14, rings=10, at=(0, 3.6, 0)))

H = 17
m = Model('torre_queda')
BLUE = toon('#3fa7ff')
n = 32
for i in range(n):
    y0, y1 = i * H / n, (i + 1) * H / n
    r0 = 0.7 + (0.55 - 0.7) * y0 / H
    r1 = 0.7 + (0.55 - 0.7) * y1 / H
    m.add(cyl('faixa', r1, r0, H / n, BLUE if i % 2 == 0 else WHITE, seg=14, at=(0, (y0 + y1) / 2, 0), open_=True))
m.add(cyl('base', 2.2, 2.4, 0.5, GOLD, seg=20, at=(0, 0.25, 0), bevel=0.04), receive=True)
m.add(cone('chapeu', 1.1, 1.4, toon('#ff5a5f'), seg=14, at=(0, H + 0.7, 0)))
m.add(cyl('aba', 1.12, 1.12, 0.12, toon('#ffd23f'), seg=14, at=(0, H + 0.06, 0)))
m.add(sphere('lampada', 0.25, team('a'), seg=10, rings=8, at=(0, H + 1.5, 0)), cast=False)

m = Model('torre_assento')
m.add(torus('aro', 1.3, 0.28, toon('#ff5a5f'), seg=32, tseg=10, rot=(PI / 2, 0, 0)))
COLS = ['#ffd23f', '#4cd964', '#3fa7ff', '#ff8fc8']
for i in range(8):
    a = i / 8 * TAU
    c = toon(COLS[i % 4])
    rot = (0, -a + PI / 2, 0)
    x, z = math.cos(a) * 1.55, math.sin(a) * 1.55
    m.add(box('cadeira', 0.5, 0.6, 0.35, c, at=(x, -0.2, z), rot=rot, bevel=0.05))
    m.add(box('barra', 0.42, 0.05, 0.05, toon('#2b2b38'), at=(x + math.cos(a) * 0.22, 0.02, z + math.sin(a) * 0.22), rot=rot, bevel=0))

P = 5.5
m = Model('barco_pirata')
STEEL = toon('#9aa3ad')
for sz in (-1, 1):
    for sx in (-1, 1):
        m.add(cyl('perna', 0.16, 0.2, 6, STEEL, seg=10, at=(sx * 1.4, P / 2, sz * 1.2), rot=(sz * -0.22, 0, 0)))
    m.add(box('travessa', 3.0, 0.14, 0.14, STEEL, at=(0, 1.2, sz * 1.82), bevel=0.02))
m.add(cyl('eixo', 0.15, 0.15, 3.4, toon('#5a5f68'), seg=10, at=(0, P, 0), rot=(PI / 2, 0, 0)))
sw = []
# Casco: metade de baixo de um fuso deitado em x (abre para cima, onde fica o convés).
bm = bmesh.new()
rows = []
NX, NA = 14, 10
for i in range(NX + 1):
    t = -2.3 + 4.6 * i / NX
    r = max(0.02, math.sqrt(max(0.0, 1 - (t / 2.3) ** 4)))
    rows.append([bm.verts.new(V(t, P - 3.6 + r * math.sin(PI + PI * j / NA), r * math.cos(PI + PI * j / NA))) for j in range(NA + 1)])
for i in range(NX):
    for j in range(NA):
        bm.faces.new((rows[i][j], rows[i + 1][j], rows[i + 1][j + 1], rows[i][j + 1]))
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
hull = _obj('casco', bm, toon('#8b4a2b', side='double'))
finish(hull, smooth=60)
sw.append(hull)
sw.append(box('convés', 4.6, 0.1, 1.9, toon('#c08a52'), at=(0, P - 3.55, 0), bevel=0.02))
sw.append(cyl('mastro', 0.07, 0.07, 2.2, toon('#5a3a1e'), seg=8, at=(0, P - 2.5, 0)))
sail = plane('vela', 1.6, 1.2, toon('#ffffff', side='double'), sub=4)
deform(sail, lambda x, y, z: (x, y + 0.12 * math.cos(x * 1.9), z))
sw.append(place(sail, (0, P - 2.3, 0.1), (PI / 2, PI / 2, 0)))
sw.append(sphere('bandeira', 0.08, toon('#ff3b5c'), seg=8, rings=6, at=(0, P - 1.35, 0)))
for sx in (-1, 1):
    sw.append(box('braco', 0.14, 3.6, 0.14, STEEL, at=(sx * 1.2, P - 1.8, 0), bevel=0.02))
    sw.append(box('ponta', 0.9, 0.9, 1.7, toon('#a35a35'), at=(sx * 2.2, P - 3.35, 0), rot=(0, 0, sx * 0.35), bevel=0.06))
for i in range(4):
    sw.append(cyl('escudo', 0.2, 0.2, 0.05, [toon('#ffd23f'), toon('#ff5a5f')][i % 2], seg=12, at=(-1.2 + i * 0.8, P - 3.25, 1.0), rot=(PI / 2, 0, 0)))
m.part('baloico', *sw, pivot=(0, P, 0))

m = Model('mastro_bandeiras')
m.add(cyl('mastro', 0.07, 0.09, 5, WHITE, seg=10, at=(0, 2.5, 0)))
m.add(sphere('bola', 0.15, GOLD, seg=10, rings=8, at=(0, 5.05, 0)))
m.add(cyl('base', 0.16, 0.2, 0.12, toon('#c9ccd6'), seg=10, at=(0, 0.06, 0)))

# ── Cidade ──────────────────────────────────────────────

m = Model('terraco_murete')
LIP = toon('#4a4560')
for x, z, w, d in ((0, 2.05, 4.2, 0.1), (0, -2.05, 4.2, 0.1), (2.05, 0, 0.1, 4.2), (-2.05, 0, 0.1, 4.2)):
    m.add(box('murete', w, 0.35, d, LIP, at=(x, 0.17, z), bevel=0.01), cast=False)
m.add(box('alcapao', 0.7, 0.12, 0.7, toon('#3a3550'), at=(-1.3, 0.06, -1.3), bevel=0.02), cast=False)

m = Model('ar_condicionado')
m.add(box('caixa', 0.8, 0.5, 0.6, toon('#9a9aa8'), at=(0, 0.25, 0), bevel=0.03))
m.add(cyl('ventoinha', 0.22, 0.22, 0.05, toon('#4a4a58'), seg=12, at=(0, 0.52, 0)), cast=False)
for r in (0, PI / 2):
    m.add(box('grelha', 0.42, 0.02, 0.03, toon('#6a6a78'), at=(0, 0.555, 0), rot=(0, r, 0), bevel=0), cast=False)
for z in (-0.31, 0.31):
    m.add(box('aletas', 0.6, 0.3, 0.02, toon('#7a7a88'), at=(0, 0.25, z), bevel=0), cast=False)

m = Model('antena')
m.add(cyl('haste', 0.04, 0.06, 3, toon('#c0c0c8'), seg=8, at=(0, 1.5, 0)))
for y in (1.2, 2.0):
    m.add(box('travessa', 0.6, 0.03, 0.03, toon('#c0c0c8'), at=(0, y, 0), bevel=0))
m.add(sphere('luz', 0.12, team('a'), seg=10, rings=8, at=(0, 3.05, 0)), cast=False)

m = Model('painel')
FR = toon('#1a1626')
m.add(box('moldura', 3.8, 2, 0.1, FR, bevel=0.03), cast=False)
for x in (-1.2, 0, 1.2):
    m.add(cyl('braco', 0.03, 0.03, 0.3, FR, seg=6, at=(x, 1.08, 0.12), rot=(PI / 2, 0, 0)), cast=False)
    m.add(box('foco', 0.22, 0.08, 0.12, toon('#fff3b0', e='#ffe9a8', ei=1.2), at=(x, 1.08, 0.3), bevel=0.01), cast=False)

m = Model('vaso')
m.add(cyl('vaso', 0.42, 0.36, 0.5, toon('#6e6a80'), seg=12, at=(0, 0.25, 0), bevel=0.02))
m.add(torus('borda', 0.41, 0.04, toon('#5c5870'), seg=16, tseg=5, at=(0, 0.5, 0), rot=(PI / 2, 0, 0)))
m.add(disc('terra', 0.37, toon('#3a2a1a'), seg=12, at=(0, 0.48, 0)), cast=False)

m = Model('pilar_monorail')
Y = 9
m.add(cyl('pilar', 0.35, 0.5, Y, toon('#6e6a80'), seg=12, at=(0, Y / 2 - 0.4, 0)))
m.add(box('capitel', 1.2, 0.3, 1.2, toon('#5c5870'), at=(0, Y - 0.55, 0), bevel=0.04))
m.add(cyl('base', 0.7, 0.8, 0.3, toon('#5c5870'), seg=12, at=(0, -0.25, 0)))


def carriage(name, nose):
    m = Model(name)
    body = toon('#f2f2ff')
    m.add(box('corpo', 1.5, 1.3, 3.2, body, at=(0, 1.05, 0), bevel=0.12))
    m.add(box('faixa', 1.52, 0.18, 3.22, toon('#3fd0ff'), at=(0, 0.75, 0), bevel=0.04))
    m.add(box('saia', 1.3, 0.25, 3.0, toon('#8d8aa0'), at=(0, 0.3, 0), bevel=0.04))
    WIN = toon('#ffe9a8', e='#ffcf6a', ei=0.6)
    for sx in (-1, 1):
        for i in range(5):
            m.add(box('janela', 0.04, 0.42, 0.42, WIN, at=(sx * 0.75, 1.3, -1.2 + i * 0.6), bevel=0.01), cast=False)
    if nose:
        m.add(sphere('nariz', 0.75, body, seg=14, rings=10, at=(0, 1.05, 1.6), scale=(1, 0.85, 0.7)))
        m.add(box('vidro', 1.0, 0.4, 0.04, toon('#2b3a55'), at=(0, 1.35, 2.05), rot=(-0.5, 0, 0), bevel=0.02), cast=False)
        for sx in (-0.4, 0.4):
            m.add(sphere('farol', 0.08, toon('#fff6d8', e='#ffe9a8', ei=1.5), seg=8, rings=6, at=(sx, 0.85, 2.08)), cast=False)


carriage('carruagem', False)
carriage('carruagem_frente', True)

export('extras')
