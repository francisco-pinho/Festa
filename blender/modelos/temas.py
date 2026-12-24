"""Objetos dos cenários dos tabuleiros (stages/boardThemes.ts). Origem e medidas iguais às que o
jogo usava; as cores que o jogo controla vêm em slots.

- loja_neon (cidade): a = riscas do toldo, b = letreiro néon. tabuleta: a = cor da loja.
- bandeira_cume, poste_ponte (origem no topo), barreira (origem no centro), boca_gruta (origem na
  gruta), porta_gruta (origem no centro; sobe), portico_mina.
- cristal (altura 1, centrado; o jogo estica em y; a = cor a brilhar), chama (a), lustre (velas com
  as chamas c0..c7), estrado, braseiro (peça 'fogo', a), roldana (peça 'roda', roda em z).
- roda gigante: roda_suporte (origem no eixo), roda_aro (roda em z), cabine_roda (a = cor; origem
  no ponto onde pendura). carrossel e cavalo (a = pelo). balao (a; origem no centro).
- semaforo (a = vermelho, b = verde), metro (a = néon), monumento, atomo (a, b, c = anéis),
  letreiro_neon (a).
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403
from kit import _obj  # noqa: E402

reset()


def to_game(o, M):
    o.matrix_world = C @ M @ CI @ o.matrix_world
    return o


def trs(at=(0, 0, 0), rot=(0, 0, 0), scale=None):
    M = Matrix.Translation(Vector(at)) @ Matrix.Rotation(rot[0], 4, 'X') @ Matrix.Rotation(rot[1], 4, 'Y') @ Matrix.Rotation(rot[2], 4, 'Z')
    if scale is not None:
        sx, sy, sz = (scale, scale, scale) if isinstance(scale, (int, float)) else scale
        M = M @ Matrix.Diagonal((sx, sy, sz, 1))
    return M


def stripes(o, mats_count=2, n=12):
    """Alterna o material das faces por ângulo à volta de y (riscas de toldo)."""
    for p in o.data.polygons:
        c = p.center  # Blender local: (x, -z, y)
        a = math.atan2(-c.y, c.x)
        p.material_index = int(((a + PI) / TAU) * n) % mats_count
    return o


IRON = toon('#2f2f3a')
WOOD = toon('#5a3a1e')
WHITE = toon('#ffffff')
GOLD = toon('#ffd23f')

# ── Lojas ───────────────────────────────────────────────

m = Model('loja_neon')
# Prédio de loja da KayKit (cidade): o toldo na cor da loja e as janelas acesas; o letreiro fica no telhado.
LIT = toon('#ffe9a8', e='#ffcf6a', ei=0.8)


def shop(x, y, z, u, v):
    if v >= 0.5 and v < 0.75 and u < 0.2 and y > 0.65:
        return team('a')
    if z > 0.5 and ((v >= 0.75 and u < 0.16) or (0.25 <= v < 0.5 and u > 0.77)):
        return LIT
    return None


m.add(kaykit('kaykit-city/building_A_withoutBase', fit=(2.7, 2.38, 2.4), pick=shop), receive=True)
for sx in (-0.75, 0.75):
    m.add(box('pe', 0.12, 0.5, 0.12, IRON, at=(sx, 2.45, 0.5), bevel=0.03))
m.add(box('caixa', 3.1, 1.12, 0.14, toon('#1d1830'), at=(0, 2.98, 0.54), bevel=0.05))
m.add(box('letreiro', 2.9, 0.92, 0.12, team('b'), at=(0, 2.98, 0.6), bevel=0.05))

# Origem no chão: a tábua (2.9 x 0.92, centro a 2.35 de altura) em dois postes, por trás da banca.
m = Model('tabuleta')
m.add(box('tabua', 2.9, 0.92, 0.12, team('a'), at=(0, 2.35, 0), bevel=0.03))
for y in (1.86, 2.84):
    m.add(beam('kaykit-resources/Wood_Plank_B', (-1.5, y, 0), (1.5, y, 0), 0.16, 0.2))
for x in (-1.5, 1.5):
    m.add(beam('kaykit-resources/Wood_Plank_A', (x, -0.4, 0), (x, 3.02, 0), 0.2, 0.22))

# ── Ilha ────────────────────────────────────────────────

m = Model('bandeira_cume')
m.add(kaykit('kaykit-platformer/flag_B_red', at=(0.8, -0.12, 0), rot=(0, -PI / 2, 0), scale=0.82))

m = Model('poste_ponte')
for y in (-1.3, 0):
    m.add(kaykit('kaykit-resources/Wood_Log_B', at=(0, y - 0.65, -0.15), rot=(PI / 2, 0, 0), fit=(0.3, 0.3, 1.32)))
for y in (-0.16, -0.27):
    m.add(torus('corda', 0.16, 0.055, toon('#d8c08c'), seg=12, tseg=6, at=(0, y, 0), rot=(PI / 2, 0, 0)))

m = Model('barreira')
RED = toon('#ff3b5c')
for y in (0.32, -0.2):
    for i in range(6):
        m.add(box('ripa', 0.4, 0.38, 0.16, RED if i % 2 == 0 else WHITE, at=(-1.0 + i * 0.4, y, 0), bevel=0.03))
for sx in (-1, 1):
    m.add(kaykit('kaykit-platformer/pillar_1x1x2', at=(sx * 1.0, -0.8, -0.12), fit=(0.32, 1.5, 0.32)))
    m.add(sphere('pisca', 0.12, toon('#ffa53a', e='#ff8a1a', ei=1.2), seg=10, rings=8, at=(sx * 1.0, 0.78, -0.12)), cast=False)

m = Model('boca_gruta')
mouth = bmesh.new()
pts = [mouth.verts.new(V(0, 0.05, -0.6))] + [mouth.verts.new(V(1.1 * math.cos(PI * i / 20), 0.05 + 1.1 * math.sin(PI * i / 20), -0.6)) for i in range(21)]
for i in range(1, 21):
    mouth.faces.new((pts[0], pts[i], pts[i + 1]))
bmesh.ops.recalc_face_normals(mouth, faces=mouth.faces)
m.add(_obj('boca', mouth, toon('#120a1e')), cast=False)
# Arco de rochas da KayKit à volta da boca.
for i in range(11):
    a = PI * (i - 0.4) / 9.2
    s = 0.62 + 0.14 * (i * 7 % 3)
    m.add(kaykit(f'kaykit-forest/Rock_3_{"ABCDEF"[i % 6]}_Color1', toon(['#8a8072', '#9a8f7f', '#7a7164'][i % 3]), at=(1.36 * math.cos(a), 0.05 + 1.3 * math.sin(a), -0.62), rot=(i * 1.3, i * 2.1, 0), scale=s), receive=True)

m = Model('porta_gruta')
MET = toon('#6b6f78')
for sx in (-1, 1):
    m.add(kaykit('kaykit-platformer/bracing_large_blue', at=(sx * 0.58, -0.7, 0), fit=(1.14, 1.4, 0.3), pick=lambda x, y, z, u, v: MET if v >= 0.25 else None))

# ── Vulcão ──────────────────────────────────────────────

m = Model('portico_mina')
# Troncos da KayKit (cada poste são dois, o lintel três), com cintas de ferro nas uniões e a lanterna pendurada.
for sx in (-1, 1):
    for k in (0, 1):
        m.add(kaykit('kaykit-resources/Wood_Log_B', at=(sx * 1.75, 0.87 + k * 1.72, -0.26), rot=(PI / 2, 0, 0), fit=(0.52, 0.52, 1.76)))
    m.add(kaykit('kaykit-resources/Wood_Plank_C', at=(sx * 1.36, 3.0, -0.12), rot=(PI / 2, sx * 0.8, 0), scale=(0.7, 1.6, 0.8)))
    for y in (0.4, 1.74, 3.1):
        m.add(cyl('cinta', 0.3, 0.3, 0.14, IRON, seg=8, at=(sx * 1.75, y, 0), rot=(0, PI / 8, 0), bevel=0.02))
for i in (-1, 0, 1):
    m.add(kaykit('kaykit-resources/Wood_Log_A', at=(i * 1.55, 3.36, 0), rot=(0, PI / 2, 0), fit=(0.6, 0.6, 1.58)))
m.add(kaykit('kaykit-resources/Wood_Plank_B', at=(0, 3.62, 0.3), rot=(PI / 2, PI / 2, 0), scale=(1.4, 0.7, 1.15)))
m.add(kaykit('kaykit-halloween/lantern_hanging', at=(0, 3.42, 0), scale=0.6, pick=lambda x, y, z, u, v: toon('#ffcf6a', e='#ffa53a', ei=1.4) if v >= 0.75 else None))

m = Model('cristal')
m.add(lathe('cristal', [(0, -0.5), (0.3, -0.42), (0.3, 0.12), (0, 0.5)], team('a'), seg=5, smooth=0))

# ── Castelo ─────────────────────────────────────────────

FLAME = [(0, -0.25), (0.2, -0.18), (0.28, -0.02), (0.22, 0.16), (0.1, 0.38), (0, 0.55)]

m = Model('chama')
m.add(lathe('chama', FLAME, team('a'), seg=10, smooth=180), cast=False)

m = Model('lustre')
m.add(torus('aro', 1.6, 0.13, IRON, seg=24, tseg=8, rot=(PI / 2, 0, 0)))
for r in (0, PI / 2):
    m.add(box('barra', 3.2, 0.13, 0.13, IRON, rot=(0, r, 0), bevel=0.03), cast=False)
m.add(cyl('centro', 0.26, 0.2, 0.3, IRON, seg=8, bevel=0.05))
for i in range(8):
    a = i / 8 * TAU
    x, z = math.cos(a) * 1.6, math.sin(a) * 1.6
    m.add(cyl('prato', 0.21, 0.14, 0.1, IRON, seg=8, at=(x, 0.1, z), bevel=0.02))
    m.add(kaykit('kaykit-dungeon/candle_thin', at=(x, 0.13, z), fit=(0.18, 0.36, 0.18)))
    fl = lathe('chama', FLAME, team(f'c{i}'), seg=8, smooth=180, at=(x, 0.51, z), scale=0.12 / 0.28)
    m.part(f'chama_{i}', fl, cast=False, pivot=(x, 0.46, z))
# Corrente curta (comprida cruzava o ecrã): elos da KayKit até 5 acima.
for i in range(18):
    m.add(kaykit('kaykit-mixed1/chainlink', at=(0, 0.34 + i * 0.275, 0), rot=(0, (i % 2) * PI / 2, 0)), cast=False)

m = Model('estrado')
# Dois degraus de laje, com friso dourado e um tapete a descer à frente.
for w, d, y, c in ((5, 3.5, 0, '#8a8072'), (3.6, 2.52, 0.3, '#a39a8a')):
    m.add(box('degrau', w, 0.3, d, toon(c), at=(0, y + 0.15, 0), bevel=0.06), receive=True)
    m.add(box('friso', w + 0.08, 0.09, d + 0.08, toon('#c9a227'), at=(0, y + 0.14, 0), bevel=0.03))
RUG = toon('#8a2fb0')
m.add(box('tapete', 1.5, 0.04, 2.56, RUG, at=(0, 0.61, 0.02), bevel=0.01), box('tapete', 1.5, 0.32, 0.04, RUG, at=(0, 0.46, 1.3), bevel=0.01),
      box('tapete', 1.5, 0.04, 0.52, RUG, at=(0, 0.31, 1.52), bevel=0.01), box('tapete', 1.5, 0.32, 0.04, RUG, at=(0, 0.16, 1.8), bevel=0.01), cast=False, receive=True)

m = Model('braseiro')
m.add(lathe('taca', [(0.45, 0), (0.62, 0.2), (0.9, 0.6), (0.78, 0.6), (0.4, 0.14), (0, 0.14)], IRON, seg=10, smooth=30))
m.add(torus('aro', 0.88, 0.09, IRON, seg=10, tseg=6, at=(0, 0.6, 0), rot=(PI / 2, 0, 0), smooth=30))
m.add(cyl('brasas', 0.8, 0.8, 0.08, toon('#ff5a1f', e='#ff3a00', ei=1.2), seg=10, at=(0, 0.56, 0)), cast=False)
for i in range(7):
    a = i / 7 * TAU
    m.add(kaykit(f'kaykit-forest/Rock_3_{"ABCD"[i % 4]}_Color1', toon('#3a2a22'), at=(math.cos(a) * 0.52, 0.66, math.sin(a) * 0.52), rot=(0, a * 3, 0), scale=0.3), cast=False)
fire = lathe('fogo', [(r * 0.6 / 0.28, 1.3 + (y - 0.15) * 1.4 / 0.8) for r, y in FLAME], team('a'), seg=12, smooth=180)
m.part('fogo', fire, cast=False, pivot=(0, 1.3, 0))

m = Model('roldana')
BRASS = toon('#c9a227')
m.part('roda', kaykit('kaykit-resources/Parts_Cog', BRASS, at=(0, -0.52, 0), fit=(1.04, 1.04, 0.2)))
m.add(cyl('eixo', 0.08, 0.08, 0.5, IRON, seg=8, rot=(PI / 2, 0, 0), bevel=0.02))
for z in (-0.18, 0.18):
    m.add(box('garfo', 0.2, 0.7, 0.08, IRON, at=(0, 0.27, z), bevel=0.03))
m.add(box('travessa', 0.22, 0.12, 0.46, IRON, at=(0, 0.62, 0), bevel=0.03))
m.add(cyl('haste', 0.08, 0.08, 0.4, IRON, seg=8, at=(0, 0.8, 0)))

# ── Parque ──────────────────────────────────────────────

R = 6
H = R + 3.5
STEEL = toon('#9aa3ad')
m = Model('roda_suporte')
m.add(cyl('eixo', 0.34, 0.34, 3.4, STEEL, seg=12, rot=(PI / 2, 0, 0), bevel=0.05))
for z in (-1.5, 1.5):
    for side in (-1, 1):
        m.add(cyl('perna', 0.27, 0.36, math.hypot(H, 2.8), toon('#3fa7ff'), seg=8, at=(side * 1.4, -H / 2, z), rot=(0, 0, side * math.atan2(2.8, H)), bevel=0.05))
        m.add(kaykit('kaykit-platformer/pillar_1x1x1', at=(side * 2.75, -H, z), fit=(1.3, 0.7, 1.3)))
        for k in (0.3, 0.75):
            m.add(cyl('cinta', 0.42, 0.42, 0.24, WHITE, seg=8, at=(side * 2.8 * k, -H * k, z), rot=(0, 0, side * math.atan2(2.8, H)), bevel=0.03))
    m.add(box('travessa', 3.2, 0.26, 0.26, STEEL, at=(0, -H * 0.55, z), bevel=0.05))
    m.add(cyl('chumaceira', 0.62, 0.62, 0.4, STEEL, seg=8, at=(0, 0, z), rot=(PI / 2, 0, 0), bevel=0.06))

m = Model('roda_aro')
PINK = toon('#ff6fb5')
m.add(torus('aro', R, 0.32, PINK, seg=48, tseg=8))
m.add(torus('aro_dentro', R * 0.62, 0.17, GOLD, seg=36, tseg=6))
for i in range(12):
    a = i / 12 * TAU
    m.add(cyl('raio', 0.13, 0.13, R, WHITE, seg=6, at=(math.cos(a) * R / 2, math.sin(a) * R / 2, 0), rot=(0, 0, a - PI / 2)))
    m.add(cyl('juncao', 0.3, 0.3, 0.44, GOLD, seg=8, at=(math.cos(a) * R * 0.62, math.sin(a) * R * 0.62, 0), rot=(PI / 2, 0, 0), bevel=0.05))
    m.add(sphere('luz', 0.2, toon('#fff3b0', e='#ffd23f', ei=1.2), seg=8, rings=6, at=(math.cos(a + PI / 12) * R, math.sin(a + PI / 12) * R, 0.3)), cast=False)
m.add(cyl('cubo', 0.8, 0.8, 0.8, WHITE, seg=12, rot=(PI / 2, 0, 0), bevel=0.1))
m.add(kaykit('kaykit-platformer/star_yellow', at=(0, 0, 0.45), scale=0.9))

m = Model('cabine_roda')
CA = team('a')
# Cesto facetado (como uma taça) com risca branca, bancos e, por cima, o toldo do guarda-chuva da KayKit.
m.add(lathe('cesto', [(0.5, -1.42), (0.74, -1.25), (0.84, -0.82), (0.7, -0.82), (0.6, -1.2), (0, -1.2)], CA, seg=8, smooth=30))
m.add(torus('rebordo', 0.78, 0.08, WHITE, seg=8, tseg=6, at=(0, -0.82, 0), rot=(PI / 2, 0, 0), smooth=30))
m.add(cyl('varao', 0.07, 0.07, 1.3, WHITE, seg=8, at=(0, -0.55, 0)))
m.add(cyl('mesa', 0.24, 0.16, 0.1, WHITE, seg=8, at=(0, -0.82, 0), bevel=0.02))
m.add(kaykit('kaykit-mixed1/umbrella_blue', at=(0, -0.12, 0), fit=(2.0, 0.62, 2.0),
             pick=lambda x, y, z, u, v: False if y < 0.6 or (0.6 < u < 0.7 and v < 0.75) else (CA if v >= 0.75 else None)))
m.add(torus('gancho', 0.13, 0.05, WHITE, seg=10, tseg=5, at=(0, 0.55, 0)))

m = Model('carrossel')
RED_S = toon('#ff5a5f')
m.add(cyl('base', 4, 4.15, 0.5, GOLD, seg=24, at=(0, 0.25, 0), bevel=0.1), receive=True)
m.add(cyl('chao', 3.8, 3.8, 0.06, toon('#ffe9a8'), seg=24, at=(0, 0.52, 0)), receive=True)
# Teto curvo às riscas, com a aba recortada em ondas e lâmpadas entre elas.
roof = lathe('teto', [(4.75, 4.05), (4.6, 4.45), (3.2, 5.05), (1.7, 5.55), (0.6, 6.2), (0, 6.35)], [RED_S, WHITE], seg=24, smooth=25)
m.add(stripes(roof))
for i in range(24):
    a = (i + 0.5) / 24 * TAU
    m.add(cyl('onda', 0.62, 0.62, 0.16, [RED_S, WHITE][i // 2 % 2], seg=12, at=(math.cos(a) * 4.6, 4.0, math.sin(a) * 4.6), rot=(PI / 2, PI / 2 - a, 0), bevel=0.03))
    if i % 2:
        b = i / 24 * TAU
        m.add(sphere('lampada', 0.16, toon('#fff3b0', e='#ffd23f', ei=1.2), seg=8, rings=6, at=(math.cos(b) * 4.75, 3.7, math.sin(b) * 4.75)), cast=False)
m.add(cyl('forro', 4.5, 4.5, 0.1, toon('#ffd1e8'), seg=24, at=(0, 4.1, 0)), cast=False)
m.add(kaykit('kaykit-platformer/star_yellow', at=(0, 6.75, 0), scale=1.0))
m.add(cyl('pilar', 0.75, 0.75, 3.7, toon('#ffd1e8'), seg=12, at=(0, 2.3, 0)))
for i in range(6):
    a = (i + 0.5) / 6 * TAU
    m.add(box('espelho', 0.5, 1.9, 0.08, toon('#cfe8ff'), at=(math.cos(a) * 0.74, 2.3, math.sin(a) * 0.74), rot=(0, PI / 2 - a, 0), bevel=0.05), cast=False)
for y in (0.75, 3.9):
    m.add(cyl('anel', 0.95, 0.95, 0.34, GOLD, seg=12, at=(0, y, 0), bevel=0.08))
for i in range(6):
    a = i / 6 * TAU
    m.add(cyl('varao', 0.08, 0.08, 3.6, GOLD, seg=8, at=(math.cos(a) * 2.9, 2.3, math.sin(a) * 2.9)))
    m.add(cyl('apoio', 0.22, 0.26, 0.14, GOLD, seg=8, at=(math.cos(a) * 2.9, 0.6, math.sin(a) * 2.9), bevel=0.03))

m = Model('cavalo')
# Cavalinho de brincar, de formas cheias e facetadas como os bonecos da KayKit.
COAT = team('a')
BROWN = toon('#8b4a2b')
SAD = toon('#ff5a5f')
body = box('corpo', 0.46, 0.5, 1.2, COAT, bevel=0.16, segs=3)
m.add(deform(body, lambda x, y, z: (x * (1 - 0.18 * max(0, -abs(z) + 0.35)), y + 0.05 * abs(z), z)))
m.add(prism('pescoco', [(0.28, -0.12), (0.62, 0.05), (0.86, 0.72), (0.5, 0.86)], 0.28, COAT, rot=(0, -PI / 2, 0), bevel=0.08, segs=3))
m.add(box('cabeca', 0.32, 0.36, 0.42, COAT, at=(0, 0.8, 0.74), rot=(0.3, 0, 0), bevel=0.11, segs=3))
m.add(box('focinho', 0.26, 0.24, 0.3, COAT, at=(0, 0.68, 1.0), rot=(0.3, 0, 0), bevel=0.09, segs=3))
for k, (y, z) in enumerate(((1.0, 0.66), (0.86, 0.5), (0.64, 0.4), (0.42, 0.32))):
    m.add(box('crina', 0.15, 0.26, 0.24, BROWN, at=(0, y, z), rot=(0.5, 0, 0), bevel=0.07))
m.add(tube('cauda', [(0, 0.14, -0.55), (0, 0.18, -0.74), (0, 0.0, -0.88), (0, -0.28, -0.9)], 0.1, BROWN, seg=8))
for sx in (-1, 1):
    m.add(cone('orelha', 0.07, 0.17, COAT, seg=6, at=(sx * 0.1, 1.04, 0.72)))
    m.add(sphere('olho', 0.045, toon('#1b1b24'), seg=8, rings=6, at=(sx * 0.155, 0.84, 0.82)))
    for (y0, z0, y1, z1, y2, z2) in ((-0.12, 0.42, -0.42, 0.66, -0.66, 0.52), (-0.12, -0.42, -0.44, -0.58, -0.7, -0.76)):
        m.add(tube('perna', [(sx * 0.15, y0, z0), (sx * 0.15, y1, z1), (sx * 0.15, y2, z2)], 0.09, COAT, seg=8))
        m.add(cyl('casco', 0.09, 0.125, 0.14, GOLD, seg=8, at=(sx * 0.15, y2 - 0.04, z2), rot=(0.4 if z2 > 0 else 0.6, 0, 0), bevel=0.02))
m.add(box('manta', 0.54, 0.34, 0.52, GOLD, at=(0, 0.12, -0.05), bevel=0.08))
m.add(box('sela', 0.5, 0.2, 0.42, SAD, at=(0, 0.31, -0.05), bevel=0.08, segs=3))
m.add(box('arcao', 0.36, 0.2, 0.12, SAD, at=(0, 0.42, -0.24), bevel=0.05))
m.add(torus('freio', 0.19, 0.03, SAD, seg=10, tseg=5, at=(0, 0.7, 0.92), rot=(0.3, 0, 0)))

m = Model('balao')
m.add(sphere('balao', 0.6, team('a'), seg=16, rings=12, scale=(1, 1.2, 1)))
m.add(cone('no', 0.08, 0.12, team('a'), seg=8, at=(0, -0.76, 0), rot=(PI, 0, 0)))
m.add(sphere('brilho', 0.12, toon('#ffffff', op=0.6), seg=8, rings=6, at=(-0.24, 0.32, 0.42), scale=(1, 1.4, 0.5)), cast=False)

# ── Cidade ──────────────────────────────────────────────

m = Model('semaforo')


def light(x, y, z, u, v):
    if 0.25 <= v < 0.5 and 0.5 < u < 0.62:
        return team('a')
    if 0.5 <= v < 0.75 and u < 0.36:
        return team('b')
    return None


m.add(kaykit('kaykit-city/trafficlight_A', at=(0.2, 0, 0), scale=(5.0, 5.2, 5.0), pick=light))

m = Model('metro')
WALL = toon('#8d8aa0')
for w, d, x, z in ((2.8, 0.24, 0, -1.3), (0.24, 2.6, -1.3, 0), (0.24, 2.6, 1.3, 0)):
    m.add(box('murete', w, 0.92, d, WALL, at=(x, 0.46, z), bevel=0.05), receive=True)
    m.add(box('capeamento', w + 0.12, 0.13, d + 0.12, toon('#b9b6c8'), at=(x, 0.96, z), bevel=0.04))
RAIL_C = toon('#3fa7ff')
for sx in (-1, 1):
    m.add(tube('corrimao', [(sx * 1.3, 1.4, 1.25), (sx * 1.3, 1.4, -1.1)], 0.07, RAIL_C, seg=8))
    for z in (1.1, 0, -1.0):
        m.add(cyl('pilarete', 0.05, 0.05, 0.42, toon('#c9ccd6'), seg=8, at=(sx * 1.3, 1.2, z)))
    m.add(kaykit('kaykit-platformer/pillar_1x1x1', at=(sx * 1.3, 0, 1.3), fit=(0.42, 1.12, 0.42)))
STEPS = ['#b9b4d0', '#9c96b8', '#7c769c', '#5c567c', '#3a3558']
for i in range(5):
    h = 0.6 - i * 0.12
    m.add(box('degrau', 2.4, h, 0.5, toon(STEPS[i]), at=(0, h / 2, 1 - i * 0.5), bevel=0.02), receive=True)
    m.add(box('fita', 2.3, 0.05, 0.09, GOLD, at=(0, h + 0.01, 1.19 - i * 0.5), bevel=0), cast=False)
for x in (-1.3, 1.3):
    m.add(kaykit('kaykit-platformer/pillar_1x1x2', toon('#4b4566'), at=(x, 0, -1.3), fit=(0.3, 2.25, 0.3)))
m.add(box('caixa', 3.06, 0.86, 0.2, toon('#1d1830'), at=(0, 2.56, -1.34), bevel=0.06), cast=False)
m.add(box('neon', 2.86, 0.66, 0.2, team('a'), at=(0, 2.56, -1.28), bevel=0.05), cast=False)

m = Model('monumento')
# Laje de dois degraus e pilar de pedra da KayKit (Halloween), com a placa de latão.
m.add(kaykit('kaykit-halloween/plaque', at=(0, 0.1, 0), fit=(3.7, 0.85, 3.7)), receive=True)
m.add(kaykit('kaykit-dungeon/column', at=(0, 0.92, 0), fit=(1.6, 1.5, 1.6)))
m.add(box('placa', 0.62, 0.36, 0.08, toon('#c9a227'), at=(0, 1.62, 0.68), bevel=0.03))

m = Model('atomo')
for i, slot in enumerate('abc'):
    ring_mat = team(slot)
    m.add(torus('anel', 1.6, 0.12, ring_mat, seg=40, tseg=8, rot=(PI / 2, i * PI / 3, 0)), cast=False)
    e = trs((0, 0, 0), (PI / 2, i * PI / 3, 0))
    a = i * 2.1
    m.add(to_game(sphere('eletrao', 0.24, ring_mat, seg=10, rings=8, at=(math.cos(a) * 1.6, math.sin(a) * 1.6, 0)), e), cast=False)
m.add(sphere('nucleo', 0.5, toon('#ffffff', e='#ffffff', ei=0.6), seg=16, rings=12), cast=False)

m = Model('letreiro_neon')
m.add(box('caixa', 3.24, 0.72, 0.12, toon('#1d1830'), at=(0, 0, -0.06), bevel=0.05), cast=False)
m.add(box('neon', 3, 0.5, 0.15, team('a'), bevel=0.06), cast=False)

export('temas')
