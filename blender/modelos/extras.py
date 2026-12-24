"""Pormenores dos tabuleiros (stages/boardExtras.ts). Origem e medidas como o jogo as usava.

- passaro (tamanho 1; o jogo escala; peças 'asa_e' e 'asa_d' batem em z; a = cor), chama_pequena
  (base na origem; o jogo estica e roda), nenufar e nenufar_flor (raio 0.6; folha da KayKit).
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
# Passarinho gordo: corpo em gota, barriga clara, bico, olhos e asas de três penas.
BIRD = team('a')
BELLY = toon('#fff4e0')
body = sphere('corpo', 0.26, BIRD, seg=12, rings=8, scale=(0.85, 0.85, 1.55))
m.add(body, cast=False)
m.add(sphere('barriga', 0.21, BELLY, seg=10, rings=8, at=(0, -0.055, 0.05), scale=(0.85, 0.85, 1.5)), cast=False)
m.add(sphere('cabeca', 0.18, BIRD, seg=12, rings=8, at=(0, 0.13, 0.34)), cast=False)
m.add(cone('bico', 0.07, 0.17, toon('#ffb347'), seg=6, at=(0, 0.11, 0.55), rot=(PI / 2, 0, 0)), cast=False)
m.add(cone('poupa', 0.05, 0.16, BIRD, seg=6, at=(0, 0.31, 0.27), rot=(-0.6, 0, 0)), cast=False)
for sx in (-1, 1):
    m.add(sphere('olho', 0.035, toon('#1b1b24'), seg=8, rings=6, at=(sx * 0.13, 0.18, 0.44)), cast=False)
m.add(prism('cauda', [(-0.09, 0.05), (0.09, 0.05), (0.22, -0.3), (0.08, -0.24), (0, -0.34), (-0.08, -0.24), (-0.22, -0.3)], 0.06, BIRD, at=(0, 0.02, -0.34), rot=(PI / 2 - 0.15, 0, 0), bevel=0.015), cast=False)
WING = [(0, 0.2), (0.45, 0.22), (0.85, 0.1), (1, -0.08), (0.78, -0.1), (0.72, -0.24), (0.5, -0.2), (0.4, -0.32), (0, -0.22)]
m.part('asa_e', prism('asa', WING, 0.07, BIRD, rot=(PI / 2, 0, 0), bevel=0.02), cast=False)
m.part('asa_d', prism('asa', [(-x, y) for x, y in WING], 0.07, BIRD, rot=(PI / 2, 0, 0), bevel=0.02), cast=False)

m = Model('chama_pequena')
m.add(lathe('fora', [(0, 0), (0.12, 0.06), (0.16, 0.16), (0.12, 0.3), (0.05, 0.42), (0, 0.5)], toon('#ff8a1a', e='#ff6a00', ei=1.6), seg=10, smooth=180), cast=False)
m.add(lathe('dentro', [(0, -0.02), (0.09, 0.05), (0.08, 0.18), (0, 0.32)], toon('#ffe680', e='#ffd23f', ei=2), seg=8, smooth=180), cast=False)

m = Model('nenufar')
m.add(kaykit('kaykit-medieval/waterlily_A', at=(0, -0.05, 0), fit=(1.2, 0.09, 1.15)), cast=False)

m = Model('nenufar_flor')
m.add(kaykit('kaykit-medieval/waterlily_B', at=(0, -0.05, 0), fit=(1.2, 0.09, 1.2)), cast=False)
for n, r, tilt, size, c in ((7, 0.13, 0.95, 0.13, '#ff8fc8'), (5, 0.07, 0.45, 0.12, '#ffb3dc')):
    for i in range(n):
        a = i / n * TAU + r
        o = sphere('petala', size, toon(c), seg=8, rings=6, scale=(0.62, 1.25, 0.34))
        o.matrix_world = C @ Matrix.Translation(Vector((math.cos(a) * r, 0.12, math.sin(a) * r))) @ Matrix.Rotation(PI / 2 - a, 4, 'Y') @ Matrix.Rotation(tilt, 4, 'X') @ CI @ o.matrix_world
        m.add(o, cast=False)
m.add(sphere('miolo', 0.06, GOLD, seg=8, rings=6, at=(0, 0.17, 0)), cast=False)

# ── Ilha ────────────────────────────────────────────────

m = Model('guarda_sol')


# O pano do guarda-chuva da KayKit, em gomos da cor da toalha e brancos, num pau de praia.
def canopy(x, y, z, u, v):
    if y < 0.6 or (0.6 < u < 0.7 and v < 0.75):
        return False
    return (team('a') if int((math.atan2(z, x) + PI) / TAU * 8) % 2 else toon('#ffffff')) if v >= 0.75 else None


m.add(kaykit('kaykit-mixed1/umbrella_blue', at=(0.05, 1.86, 0), rot=(0, 0, 0.12), fit=(3.0, 1.0, 3.0), pick=canopy))
m.add(cyl('pau', 0.07, 0.07, 2.7, WHITE, seg=8, at=(0, 1.3, 0)))
m.add(sphere('areia', 0.3, toon('#f2d58b'), seg=10, rings=6, at=(0, -0.02, 0), scale=(1, 0.4, 1)))
m.add(kaykit('kaykit-dungeon/bed_floor', at=(-0.85, 0.02, 0), rot=(0, PI, 0), scale=(0.5, 0.6, 0.5)))
m.add(box('toalha', 0.8, 0.05, 1.6, team('b'), at=(0.95, -0.17, 0.2), rot=(0, 0.3, 0), bevel=0.02), cast=False)
for z in (-0.55, 0.55):
    m.add(box('risca', 0.82, 0.055, 0.16, WHITE, at=(0.95 + z * 0.295, -0.17, 0.2 + z * 0.955), rot=(0, 0.3, 0), bevel=0.02), cast=False)

m = Model('farol')
rock = cyl('rochedo', 2.4, 3.2, 2.4, toon('#7d776c'), seg=10, at=(0, -0.6, 0), rings=3)
m.add(noise(rock, 0.3, freq=1.4, seed=9), receive=True)
for i in range(9):
    a = i / 9 * TAU + 0.35
    m.add(kaykit(f'kaykit-forest/Rock_3_{"GHIJ"[i % 4]}_Color1', toon('#8a8478' if i % 2 else '#756f64'), at=(math.cos(a) * 2.75, -0.35 + 0.25 * (i % 3), math.sin(a) * 2.75), rot=(0, i * 1.7, 0), scale=0.75), receive=True)
RED = toon('#e8413c')
for i in range(6):
    y0 = 0.6 + i * 8 / 6
    y1 = y0 + 8 / 6
    r0 = 1.35 + (0.9 - 1.35) * (y0 - 0.6) / 8
    r1 = 1.35 + (0.9 - 1.35) * (y1 - 0.6) / 8
    m.add(cyl('faixa', r1, r0, 8 / 6, RED if i % 2 == 0 else WHITE, seg=12, at=(0, (y0 + y1) / 2, 0)))
STONE = toon('#b9b0a0')
m.add(cyl('sapata', 1.5, 1.65, 0.4, STONE, seg=12, at=(0, 0.7, 0), bevel=0.06))
m.add(box('ombreira', 0.95, 1.5, 0.3, STONE, at=(0, 1.3, 1.2), bevel=0.08))
m.add(box('porta', 0.66, 1.15, 0.12, toon('#5a3a1e'), at=(0, 1.2, 1.32), bevel=0.04))
m.add(sphere('macaneta', 0.05, GOLD, seg=8, rings=6, at=(0.2, 1.2, 1.4)))
m.add(box('degrau', 1.1, 0.24, 0.6, STONE, at=(0, 0.62, 1.55), bevel=0.05))
DARK = toon('#2b2b38')
for y in (3.4, 5.8):
    r = 1.35 + (0.9 - 1.35) * (y - 0.6) / 8
    m.add(box('caixilho', 0.56, 0.74, 0.2, WHITE if y > 5 else RED, at=(0, y, r - 0.02), rot=(-0.055, 0, 0), bevel=0.05))
    m.add(box('janela', 0.34, 0.5, 0.1, DARK, at=(0, y, r + 0.06), rot=(-0.055, 0, 0), bevel=0.03))
m.add(cyl('varanda', 1.45, 1.15, 0.35, DARK, seg=12, at=(0, 8.7, 0), bevel=0.05))
m.add(torus('corrimao', 1.34, 0.07, WHITE, seg=12, tseg=6, at=(0, 9.35, 0), rot=(PI / 2, 0, 0), smooth=30))
for i in range(12):
    a = i / 12 * TAU
    m.add(cyl('grade', 0.05, 0.05, 0.5, WHITE, seg=6, at=(math.cos(a) * 1.34, 9.1, math.sin(a) * 1.34)))
m.add(cyl('lanterna', 0.75, 0.75, 1.1, toon('#fff2a8', e='#ffe066', ei=1.6), seg=12, at=(0, 9.4, 0)), cast=False)
for i in range(6):
    a = i / 6 * TAU
    m.add(cyl('montante', 0.06, 0.06, 1.1, DARK, seg=6, at=(math.cos(a) * 0.78, 9.4, math.sin(a) * 0.78)))
m.add(lathe('telhado', [(1.0, 9.92), (1.15, 9.95), (1.12, 10.1), (0.5, 10.75), (0.16, 11.05), (0, 11.1)], RED, seg=12, smooth=30))
m.add(sphere('remate', 0.2, GOLD, seg=8, rings=6, at=(0, 11.2, 0)))

m = Model('caranguejo')
# Caranguejo de formas cheias: carapaça facetada, pinças de duas pontas e olhos em pé.
CRAB = toon('#e2462f')
SHELL = toon('#c7302c')
m.add(sphere('corpo', 0.25, CRAB, seg=10, rings=8, at=(0, 0.17, 0), scale=(1.35, 0.6, 1), smooth=40))
m.add(sphere('carapaca', 0.24, SHELL, seg=10, rings=8, at=(0, 0.215, -0.02), scale=(1.3, 0.55, 0.95), smooth=40))
for sx in (-1, 1):
    m.add(tube('braco', [(sx * 0.26, 0.14, 0.1), (sx * 0.4, 0.15, 0.17), (sx * 0.4, 0.17, 0.28)], 0.045, CRAB, seg=6))
    m.add(sphere('pinca', 0.12, CRAB, seg=8, rings=6, at=(sx * 0.4, 0.2, 0.34), scale=(0.9, 0.8, 1.1)))
    m.add(cone('dedo', 0.065, 0.2, CRAB, seg=6, at=(sx * 0.46, 0.21, 0.48), rot=(PI / 2, 0, sx * 0.35)))
    m.add(cone('dedo', 0.05, 0.17, SHELL, seg=6, at=(sx * 0.34, 0.21, 0.47), rot=(PI / 2, 0, -sx * 0.45)))
    m.add(cyl('pe_olho', 0.028, 0.035, 0.14, CRAB, seg=6, at=(sx * 0.1, 0.34, 0.14)))
    m.add(sphere('olho', 0.065, WHITE, seg=8, rings=6, at=(sx * 0.1, 0.43, 0.14)), cast=False)
    m.add(sphere('pupila', 0.035, toon('#111111'), seg=8, rings=6, at=(sx * 0.1, 0.435, 0.185)), cast=False)
    for j in range(3):
        z = -0.14 + j * 0.1
        m.add(tube('perna', [(sx * 0.26, 0.14, z), (sx * 0.42, 0.17, z - 0.02), (sx * 0.5, 0.01, z - 0.04)], 0.032, SHELL, seg=6))

m = Model('tocha_tiki')
CANE = toon('#c99a55')
CORD = toon('#e2cc95')
# Cana em três troços, grossa e facetada; atilhos de corda e cesto entrançado.
for i in range(3):
    m.add(cyl('cana', 0.1 - i * 0.006, 0.115 - i * 0.006, 0.7, CANE, seg=8, at=(0, 0.35 + i * 0.7, 0), bevel=0.02))
    m.add(torus('no', 0.105, 0.03, toon('#8a5a2e'), seg=8, tseg=5, at=(0, 0.7 + i * 0.68, 0), rot=(PI / 2, 0, 0), smooth=30), cast=False)
for y in (1.72, 1.8, 1.88):
    m.add(torus('atilho', 0.11, 0.045, CORD, seg=10, tseg=6, at=(0, y, 0), rot=(PI / 2, 0, 0)), cast=False)
m.add(lathe('cesto', [(0.1, 1.95), (0.2, 2.05), (0.27, 2.36), (0.2, 2.36), (0.12, 2.2), (0, 2.2)], toon('#94683a'), seg=8, smooth=25))
for i in range(8):
    a = i / 8 * TAU
    m.add(tube('vime', [(math.cos(a) * 0.12, 1.96, math.sin(a) * 0.12), (math.cos(a) * 0.22, 2.06, math.sin(a) * 0.22), (math.cos(a) * 0.29, 2.4, math.sin(a) * 0.29)], 0.03, CANE, seg=5), cast=False)
m.add(torus('aro', 0.26, 0.05, CORD, seg=8, tseg=6, at=(0, 2.36, 0), rot=(PI / 2, 0, 0), smooth=30), cast=False)

# ── Vulcão ──────────────────────────────────────────────

m = Model('pedra_lava')
m.add(kaykit('kaykit-forest/Rock_3_E_Color1', team('a'), at=(0, -0.95, 0), fit=(2, 1.9, 2)))

m = Model('basalto')
col = cyl('coluna', 0.46, 0.46, 1, [toon('#3a3438'), toon('#5a5257')], seg=6, at=(0, 0.5, 0), rot=(0, PI / 6, 0), smooth=0, bevel=0.035, segs=1)
m.add(top_mat(col))

m = Model('fumarola')
for i in range(8):
    a = i / 8 * TAU
    m.add(kaykit(f'kaykit-forest/Rock_3_{"ABCDEF"[i % 6]}_Color1', toon('#c9b89a' if i % 3 else '#d8c264'), at=(math.cos(a) * 0.52, 0.06, math.sin(a) * 0.52), rot=(0, i * 1.9, 0), scale=0.42 + 0.08 * (i % 3)))
m.add(disc('buraco', 0.42, toon('#120a08'), seg=14, at=(0, 0.05, 0)), cast=False)

m = Model('prancha')
m.add(kaykit('kaykit-resources/Wood_Plank_C', team('a'), at=(0, -0.065, 0), rot=(0, PI / 2, 0), fit=(0.36, 0.13, 2)), receive=True)
for x in (-0.82, 0.82):
    for z in (-0.09, 0.09):
        m.add(cyl('prego', 0.03, 0.035, 0.03, toon('#6b6b78'), seg=6, at=(x, 0.07, z)), cast=False)

m = Model('poste_corda')
m.add(kaykit('kaykit-resources/Wood_Log_B', at=(0, 0.57, -0.1), rot=(PI / 2, 0, 0), fit=(0.2, 0.2, 1.14)))
for y in (0.94, 1.02):
    m.add(torus('corda', 0.115, 0.04, toon('#d8c08c'), seg=10, tseg=5, at=(0, y, 0), rot=(PI / 2, 0, 0)))

# ── Parque ──────────────────────────────────────────────

m = Model('fonte_centro')
FST = toon('#e8e1d0')
BOWL = toon('#cfc6b2')
WATER = toon('#7fd6f0')
# Coluna e taças facetadas, de rebordo grosso.
m.add(lathe('coluna', [(0.62, 0), (0.62, 0.3), (0.42, 0.45), (0.3, 1.1), (0.34, 1.75), (0.5, 2.0), (0, 2.0)], FST, seg=10, smooth=30))
m.add(lathe('taca', [(0.4, 1.95), (1.1, 2.12), (1.45, 2.36), (1.45, 2.5), (1.28, 2.5), (1.2, 2.3), (0, 2.25)], BOWL, seg=16, smooth=30))
m.add(disc('agua', 1.26, WATER, seg=16, at=(0, 2.42, 0)), cast=False)
m.add(lathe('coluna2', [(0.32, 2.3), (0.3, 2.5), (0.2, 2.8), (0.3, 3.2), (0, 3.2)], FST, seg=10, smooth=30))
m.add(lathe('taca2', [(0.25, 3.12), (0.62, 3.26), (0.8, 3.42), (0.8, 3.52), (0.68, 3.52), (0.62, 3.4), (0, 3.36)], BOWL, seg=12, smooth=30))
m.add(disc('agua', 0.66, WATER, seg=12, at=(0, 3.46, 0)), cast=False)
m.add(kaykit('kaykit-platformer/star_yellow', at=(0, 3.85, 0), scale=0.6))

H = 17
m = Model('torre_queda')
BLUE = toon('#3fa7ff')
n = 16
for i in range(n):
    y0, y1 = i * H / n, (i + 1) * H / n
    r0 = 0.75 + (0.6 - 0.75) * y0 / H
    r1 = 0.75 + (0.6 - 0.75) * y1 / H
    m.add(cyl('faixa', r1, r0, H / n, BLUE if i % 2 == 0 else WHITE, seg=12, at=(0, (y0 + y1) / 2, 0), open_=True))
m.add(cyl('base', 2.5, 2.7, 0.45, GOLD, seg=16, at=(0, 0.22, 0), bevel=0.1), receive=True)
m.add(cyl('plinto', 1.15, 1.45, 0.5, toon('#ff5a5f'), seg=12, at=(0, 0.68, 0), bevel=0.08), receive=True)
m.add(lathe('chapeu', [(1.0, H - 0.1), (1.32, H), (1.28, H + 0.2), (0.7, H + 0.85), (0.22, H + 1.4), (0, H + 1.45)], toon('#ff5a5f'), seg=12, smooth=30))
m.add(torus('aba', 1.28, 0.11, GOLD, seg=12, tseg=6, at=(0, H + 0.06, 0), rot=(PI / 2, 0, 0), smooth=30))
for i in range(12):
    a = i / 12 * TAU
    m.add(sphere('luz', 0.13, toon('#fff3b0', e='#ffd23f', ei=1.2), seg=8, rings=6, at=(math.cos(a) * 1.36, H + 0.06, math.sin(a) * 1.36)), cast=False)
m.add(sphere('lampada', 0.3, team('a'), seg=10, rings=8, at=(0, H + 1.6, 0)), cast=False)

m = Model('torre_assento')
m.add(torus('aro', 1.25, 0.32, toon('#ff5a5f'), seg=16, tseg=8, rot=(PI / 2, 0, 0), smooth=30))
m.add(torus('faixa', 1.25, 0.2, WHITE, seg=16, tseg=6, at=(0, 0.18, 0), rot=(PI / 2, 0, 0), smooth=30))
COLS = ['#ffd23f', '#4cd964', '#3fa7ff', '#ff8fc8']
for i in range(8):
    a = i / 8 * TAU
    c = toon(COLS[i % 4])
    rot = (0, -a + PI / 2, 0)

    def at(r, y):
        return (math.cos(a) * r, y, math.sin(a) * r)

    # Cadeira: costas com encosto de cabeça, assento e a barra de segurança por cima do colo.
    m.add(box('costas', 0.6, 0.85, 0.2, c, at=at(1.55, 0.0), rot=rot, bevel=0.08))
    m.add(box('encosto', 0.36, 0.26, 0.22, WHITE, at=at(1.58, 0.42), rot=rot, bevel=0.08))
    m.add(box('assento', 0.6, 0.18, 0.46, c, at=at(1.78, -0.38), rot=rot, bevel=0.06))
    m.add(box('barra', 0.62, 0.1, 0.1, toon('#4a5155'), at=at(1.95, -0.08), rot=rot, bevel=0.04))

P = 5.5
m = Model('barco_pirata')
# Dois cavaletes em A, o eixo por cima e o barco pirata do pack da Kenney pendurado nele.
STEEL = toon('#3fa7ff')
for sz in (-1, 1):
    for sx in (-1, 1):
        a = math.atan2(2.3, P)
        m.add(cyl('perna', 0.2, 0.26, math.hypot(2.3, P), STEEL, seg=8, at=(sx * 1.15, P / 2, sz * 1.75), rot=(0, 0, sx * a), bevel=0.04))
        m.add(kaykit('kaykit-platformer/pillar_1x1x1', at=(sx * 2.25, -0.05, sz * 1.75), fit=(0.95, 0.5, 0.95)))
    m.add(box('travessa', 2.7, 0.24, 0.2, WHITE, at=(0, 2.4, sz * 1.75), bevel=0.05))
    m.add(cyl('chumaceira', 0.5, 0.5, 0.34, GOLD, seg=8, at=(0, P, sz * 1.75), rot=(PI / 2, 0, 0), bevel=0.06))
m.add(cyl('eixo', 0.2, 0.2, 3.9, toon('#9aa3ad'), seg=10, at=(0, P, 0), rot=(PI / 2, 0, 0)))
sw = [kaykit('kenney-pirate/ship-pirate-medium', at=(0, 0.75, 0), rot=(0, PI / 2, 0), scale=0.5)]
for sz in (-1, 1):
    for sx in (-1, 1):
        a = math.atan2(1.5, 3.4)
        sw.append(cyl('braco', 0.11, 0.11, math.hypot(1.5, 3.4), toon('#9aa3ad'), seg=8, at=(sx * 0.75, P - 1.7, sz * 1.36), rot=(0, 0, sx * a)))
    sw.append(cyl('anel', 0.32, 0.32, 0.22, GOLD, seg=8, at=(0, P, sz * 1.36), rot=(PI / 2, 0, 0), bevel=0.04))
m.part('baloico', *sw, pivot=(0, P, 0))

m = Model('mastro_bandeiras')
m.add(kaykit('kaykit-platformer/pillar_1x1x1', at=(0, 0, 0), fit=(0.5, 0.4, 0.5)))
for i in range(5):
    m.add(cyl('mastro', 0.085, 0.085, 0.94, toon('#ff5a5f') if i % 2 else WHITE, seg=8, at=(0, 0.36 + 0.47 + i * 0.94, 0)))
m.add(sphere('bola', 0.19, GOLD, seg=10, rings=8, at=(0, 5.1, 0)))

# ── Cidade ──────────────────────────────────────────────

m = Model('terraco_murete')
LIP = toon('#6e6a80')
for x, z, w, d in ((0, 2.05, 4.3, 0.2), (0, -2.05, 4.3, 0.2), (2.05, 0, 0.2, 4.3), (-2.05, 0, 0.2, 4.3)):
    m.add(box('murete', w, 0.36, d, LIP, at=(x, 0.18, z), bevel=0.05), cast=False)
m.add(box('alcapao', 0.9, 0.28, 0.9, toon('#4a4560'), at=(-1.25, 0.14, -1.25), bevel=0.06), cast=False)
m.add(box('tampa', 0.7, 0.1, 0.7, toon('#8d8aa0'), at=(-1.25, 0.3, -1.25), bevel=0.04), cast=False)

m = Model('ar_condicionado')
METAL = toon('#9aa3ad')
m.add(box('caixa', 0.84, 0.46, 0.64, METAL, at=(0, 0.29, 0), bevel=0.07))
for sx in (-0.28, 0.28):
    m.add(box('pe', 0.12, 0.12, 0.66, toon('#4a5155'), at=(sx, 0.05, 0), bevel=0.02))
m.add(cyl('aro', 0.27, 0.29, 0.08, toon('#6e787c'), seg=10, at=(0, 0.54, 0), bevel=0.02), cast=False)
m.add(cyl('poco', 0.21, 0.21, 0.02, toon('#20292d'), seg=10, at=(0, 0.585, 0)), cast=False)
for r in range(3):
    m.add(box('pa', 0.38, 0.03, 0.09, METAL, at=(0, 0.6, 0), rot=(0, r * PI / 3, 0), bevel=0.01), cast=False)
for z in (-0.32, 0.32):
    for k in range(3):
        m.add(box('aletas', 0.6, 0.06, 0.05, toon('#4a5155'), at=(0, 0.18 + k * 0.11, z), bevel=0.015), cast=False)

m = Model('antena')
AN = toon('#c0c0c8')
m.add(cyl('base', 0.16, 0.22, 0.2, toon('#4a5155'), seg=8, at=(0, 0.1, 0), bevel=0.03))
m.add(cyl('haste', 0.05, 0.08, 2.9, AN, seg=8, at=(0, 1.5, 0)))
for y, w in ((1.2, 0.8), (1.6, 0.66), (2.0, 0.52)):
    m.add(cyl('travessa', 0.035, 0.035, w, AN, seg=6, at=(0, y, 0), rot=(0, 0, PI / 2)))
m.add(lathe('prato', [(0, 0), (0.2, 0.04), (0.34, 0.16), (0.3, 0.17), (0.18, 0.08), (0, 0.05)], WHITE, seg=10, smooth=30, at=(0.06, 0.72, 0.06), rot=(1.0, 0.5, 0)))
m.add(sphere('luz', 0.15, team('a'), seg=10, rings=8, at=(0, 3.05, 0)), cast=False)

m = Model('painel')
FR = toon('#3b3b48')
m.add(box('fundo', 3.9, 2.1, 0.08, toon('#1a1626'), at=(0, 0, -0.01), bevel=0.02), cast=False)
for x, y, w, h in ((0, 0.98, 4.1, 0.2), (0, -0.98, 4.1, 0.2), (1.93, 0, 0.2, 2.1), (-1.93, 0, 0.2, 2.1)):
    m.add(box('moldura', w, h, 0.24, FR, at=(x, y, 0.05), bevel=0.05), cast=False)
for sx in (-1, 1):
    for sy in (-1, 1):
        m.add(sphere('parafuso', 0.06, toon('#9aa3ad'), seg=8, rings=6, at=(sx * 1.93, sy * 0.98, 0.17), scale=(1, 1, 0.6)), cast=False)
for x in (-1.2, 0, 1.2):
    m.add(tube('braco', [(x, 1.05, 0.05), (x, 1.24, 0.14), (x, 1.24, 0.34)], 0.045, FR, seg=6), cast=False)
    m.add(box('foco', 0.34, 0.12, 0.2, FR, at=(x, 1.2, 0.42), rot=(0.4, 0, 0), bevel=0.04), cast=False)
    m.add(box('luz', 0.28, 0.05, 0.15, toon('#fff3b0', e='#ffe9a8', ei=1.2), at=(x, 1.14, 0.4), rot=(0.4, 0, 0), bevel=0.02), cast=False)

m = Model('vaso')
m.add(lathe('vaso', [(0.3, 0), (0.36, 0.06), (0.42, 0.34), (0.5, 0.36), (0.5, 0.52), (0.4, 0.52), (0.38, 0.46), (0, 0.46)], toon('#c8693a'), seg=10, smooth=25))
m.add(disc('terra', 0.39, toon('#5a3a22'), seg=10, at=(0, 0.475, 0)), cast=False)

m = Model('pilar_monorail')
Y = 9
m.add(kaykit('kaykit-platformer/pillar_2x2x8', at=(0, -0.4, 0), fit=(1.5, Y, 1.5)))

def carriage(name, nose):
    m = Model(name)
    body = toon('#f2f2ff')
    dark = toon('#2b3a55')
    cyan = toon('#3fd0ff')
    m.add(box('corpo', 1.6, 1.4, 3.2, body, at=(0, 1.05, 0), bevel=0.26, segs=3))
    m.add(box('faixa', 1.68, 0.26, 3.0, cyan, at=(0, 0.72, 0), bevel=0.08))
    m.add(box('saia', 1.36, 0.34, 3.0, toon('#5c5870'), at=(0, 0.3, 0), bevel=0.1))
    m.add(box('teto', 1.0, 0.16, 2.6, cyan, at=(0, 1.76, 0), bevel=0.06))
    for z in (-0.7, 0.7):
        m.add(box('ar', 0.7, 0.14, 0.6, toon('#9aa3ad'), at=(0, 1.88, z), bevel=0.05))
    m.add(box('fole', 1.2, 1.1, 0.3, dark, at=(0, 1.0, -1.65), bevel=0.05))
    WIN = toon('#ffe9a8', e='#ffcf6a', ei=0.6)
    for sx in (-1, 1):
        m.add(box('moldura', 0.06, 0.62, 2.5, dark, at=(sx * 0.79, 1.3, 0), bevel=0.02))
        for i in range(4):
            m.add(box('janela', 0.05, 0.46, 0.5, WIN, at=(sx * 0.81, 1.3, -0.93 + i * 0.62), bevel=0.02), cast=False)
    if nose:
        m.add(sphere('nariz', 0.8, body, seg=12, rings=8, at=(0, 1.0, 1.45), scale=(1, 0.85, 1.0), smooth=40))
        m.add(box('vidro', 1.06, 0.46, 0.5, dark, at=(0, 1.34, 1.88), rot=(-0.5, 0, 0), bevel=0.1), cast=False)
        m.add(box('para_choques', 1.3, 0.24, 0.3, cyan, at=(0, 0.52, 1.95), bevel=0.08))
        for sx in (-0.42, 0.42):
            m.add(sphere('farol', 0.13, toon('#fff6d8', e='#ffe9a8', ei=1.5), seg=8, rings=6, at=(sx, 0.84, 2.08)), cast=False)


carriage('carruagem', False)
carriage('carruagem_frente', True)

export('extras')
