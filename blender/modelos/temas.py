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
A, B = team('a'), team('b')
m.add(box('base', 2.6, 2, 2, toon('#2b2440'), at=(0, 1, 0), bevel=0.05), receive=True)
m.add(box('telhado', 2.75, 0.14, 2.15, toon('#1d1830'), at=(0, 2.07, 0), bevel=0.03))
m.add(box('rodape', 2.66, 0.16, 2.06, toon('#1d1830'), at=(0, 0.08, 0), bevel=0.02))
m.add(box('porta', 0.8, 1.3, 0.05, toon('#6b4423'), at=(0, 0.65, 1.01), bevel=0.01), cast=False)
m.add(sphere('macaneta', 0.045, GOLD, seg=8, rings=6, at=(0.28, 0.65, 1.05)), cast=False)
for sx in (-1, 1):
    m.add(box('montra', 0.62, 0.62, 0.04, toon('#ffe9a8', e='#ffcf6a', ei=0.8), at=(sx * 0.85, 1.05, 1.005), bevel=0.005), cast=False)
    m.add(box('caixilho', 0.7, 0.7, 0.03, toon('#1d1830'), at=(sx * 0.85, 1.05, 0.995), bevel=0.005), cast=False)
# Toldo às riscas (8 riscas: cor da loja e branco), inclinado.
aw = trs((0, 2.05, 0.9), (0.35, 0, 0))
for i in range(8):
    x = -2.9 / 2 + 2.9 / 16 + i * 2.9 / 8
    m.add(to_game(box('risca', 2.9 / 8, 0.18, 1.1, A if i % 2 == 0 else WHITE, at=(x, 0, 0), bevel=0.01), aw))
for i in range(8):
    x = -2.9 / 2 + 2.9 / 16 + i * 2.9 / 8
    m.add(to_game(cyl('franja', 0.18, 0.18, 0.18, A if i % 2 == 0 else WHITE, seg=12, at=(x, -0.1, 0.55), rot=(0, 0, PI / 2), open_=False), aw))
m.add(box('letreiro', 2.2, 0.7, 0.12, B, at=(0, 2.7, 0.6), bevel=0.03))

m = Model('tabuleta')
m.add(box('tabua', 2.2, 0.7, 0.12, team('a'), bevel=0.03))
m.add(box('moldura', 2.32, 0.82, 0.08, WOOD, at=(0, 0, -0.03), bevel=0.02))

# ── Ilha ────────────────────────────────────────────────

m = Model('bandeira_cume')
m.add(cyl('mastro', 0.06, 0.06, 2.4, toon('#e8e2d0'), seg=8, at=(0.8, 1.1, 0)))
m.add(sphere('ponta', 0.09, GOLD, seg=10, rings=8, at=(0.8, 2.34, 0)))
m.add(cyl('base', 0.22, 0.28, 0.16, toon('#8d8f99'), seg=10, at=(0.8, -0.04, 0), bevel=0.02))
flag = plane('pano', 0.9, 0.55, toon('#ff3b5c', side='double'), sub=8)
deform(flag, lambda x, y, z: (x, y + 0.06 * math.sin((x + 0.45) * 7) * (x + 0.45) / 0.9, z))
m.add(place(flag, (1.25, 2.0, 0), (PI / 2, 0, 0)))

m = Model('poste_ponte')
PM = toon('#5e3a1e')
m.add(cyl('poste', 0.1, 0.12, 2.6, PM, seg=10, at=(0, -1.3, 0), bevel=0.02))
m.add(sphere('remate', 0.13, PM, seg=10, rings=8))
m.add(torus('corda', 0.11, 0.03, toon('#d8c08c'), seg=12, tseg=6, at=(0, -0.14, 0), rot=(PI / 2, 0, 0)))
m.add(torus('corda', 0.115, 0.03, toon('#d8c08c'), seg=12, tseg=6, at=(0, -0.22, 0), rot=(PI / 2, 0, 0)))

m = Model('barreira')
RED = toon('#ff3b5c')
GREY = toon('#8d8f99')
for y in (0.3, -0.2):
    for i in range(6):
        m.add(box('ripa', 0.4, 0.34, 0.12, RED if i % 2 == 0 else WHITE, at=(-1.0 + i * 0.4, y, 0), bevel=0.015))
for sx in (-1, 1):
    m.add(box('pe', 0.12, 1.45, 0.12, GREY, at=(sx * 1.0, -0.08, -0.1), bevel=0.02))
    m.add(box('sapata', 0.5, 0.08, 0.45, GREY, at=(sx * 1.0, -0.76, -0.1), bevel=0.02))
    m.add(sphere('pisca', 0.08, toon('#ffa53a', e='#ff8a1a', ei=1.2), seg=10, rings=8, at=(sx * 1.0, 0.72, -0.1)), cast=False)

m = Model('boca_gruta')
mouth = bmesh.new()
pts = [mouth.verts.new(V(0, 0.05, -0.6))] + [mouth.verts.new(V(1.1 * math.cos(PI * i / 20), 0.05 + 1.1 * math.sin(PI * i / 20), -0.6)) for i in range(21)]
for i in range(1, 21):
    mouth.faces.new((pts[0], pts[i], pts[i + 1]))
bmesh.ops.recalc_face_normals(mouth, faces=mouth.faces)
m.add(_obj('boca', mouth, toon('#120a1e')), cast=False)
arch = torus('arco', 1.3, 0.28, toon('#8a8072'), seg=20, tseg=8, at=(0, 0.05, -0.62), arc=PI)
m.add(noise(arch, 0.06, freq=4, seed=3))

m = Model('porta_gruta')
MET = toon('#6b6f78')
m.add(box('porta', 2.3, 1.4, 0.25, MET, bevel=0.04))
for y in (-0.42, 0.42):
    m.add(box('cinta', 2.34, 0.14, 0.28, toon('#4a4d55'), at=(0, y, 0), bevel=0.02))
for x in (-0.95, -0.32, 0.32, 0.95):
    for y in (-0.42, 0.42):
        m.add(sphere('rebite', 0.035, toon('#9aa3ad'), seg=8, rings=6, at=(x, y, 0.14)))

# ── Vulcão ──────────────────────────────────────────────

m = Model('portico_mina')
for sx in (-1, 1):
    m.add(box('poste', 0.42, 3.5, 0.42, WOOD, at=(sx * 1.75, 1.75, 0), bevel=0.04))
    m.add(box('escora', 0.24, 1.1, 0.24, WOOD, at=(sx * 1.4, 3.05, 0), rot=(0, 0, sx * 0.8), bevel=0.03))
    m.add(box('ferragem', 0.46, 0.08, 0.46, IRON, at=(sx * 1.75, 3.2, 0), bevel=0.01))
    m.add(box('ferragem', 0.46, 0.08, 0.46, IRON, at=(sx * 1.75, 0.5, 0), bevel=0.01))
m.add(box('lintel', 4.5, 0.46, 0.5, WOOD, at=(0, 3.6, 0), bevel=0.04))
m.add(box('placa', 1.6, 0.5, 0.08, toon('#7a5230'), at=(0, 3.6, 0.3), bevel=0.02))
m.add(cyl('corrente', 0.02, 0.02, 0.4, IRON, seg=6, at=(0, 3.17, 0)))
m.add(box('lanterna', 0.22, 0.3, 0.22, IRON, at=(0, 2.85, 0), bevel=0.02))
m.add(sphere('luz', 0.09, toon('#ffcf6a', e='#ffa53a', ei=2), seg=10, rings=8, at=(0, 2.85, 0)), cast=False)

m = Model('cristal')
m.add(lathe('cristal', [(0, -0.5), (0.3, -0.42), (0.3, 0.12), (0, 0.5)], team('a'), seg=5, smooth=0))

# ── Castelo ─────────────────────────────────────────────

FLAME = [(0, -0.25), (0.2, -0.18), (0.28, -0.02), (0.22, 0.16), (0.1, 0.38), (0, 0.55)]

m = Model('chama')
m.add(lathe('chama', FLAME, team('a'), seg=10, smooth=180), cast=False)

m = Model('lustre')
m.add(torus('aro', 1.6, 0.09, IRON, seg=32, tseg=8, rot=(PI / 2, 0, 0)))
for r in (0, PI / 2):
    m.add(box('barra', 3.2, 0.08, 0.08, IRON, rot=(0, r, 0), bevel=0.01), cast=False)
m.add(sphere('centro', 0.16, IRON, seg=10, rings=8))
for i in range(8):
    a = i / 8 * TAU
    x, z = math.cos(a) * 1.6, math.sin(a) * 1.6
    m.add(cyl('prato', 0.13, 0.1, 0.05, IRON, seg=10, at=(x, 0.05, z)))
    m.add(cyl('vela', 0.07, 0.07, 0.35, toon('#f2ead8'), seg=8, at=(x, 0.2, z)))
    fl = lathe('chama', FLAME, team(f'c{i}'), seg=8, smooth=180, at=(x, 0.46, z), scale=0.09 / 0.28)
    m.part(f'chama_{i}', fl, cast=False, pivot=(x, 0.46, z))
# Corrente curta (comprida cruzava o ecrã): elos de ferro até 5 acima.
for i in range(25):
    m.add(torus('elo', 0.07, 0.02, IRON, seg=10, tseg=4, at=(0, 0.2 + i * 0.19, 0), rot=(0, (i % 2) * PI / 2, 0)), cast=False)

m = Model('estrado')
m.add(box('degrau', 5, 0.3, 3.5, toon('#8a8072'), at=(0, 0.15, 0), bevel=0.03), receive=True)
m.add(box('degrau', 3.6, 0.3, 2.52, toon('#a39a8a'), at=(0, 0.45, 0), bevel=0.03), receive=True)
m.add(box('friso', 5.04, 0.05, 3.54, toon('#c9a227'), at=(0, 0.28, 0), bevel=0.01))
m.add(box('friso', 3.64, 0.05, 2.56, toon('#c9a227'), at=(0, 0.58, 0), bevel=0.01))

m = Model('braseiro')
m.add(lathe('taca', [(0.45, 0), (0.62, 0.2), (0.9, 0.6), (0.84, 0.6), (0.4, 0.08), (0, 0.08)], IRON, seg=16, smooth=40))
m.add(torus('aro', 0.88, 0.04, IRON, seg=20, tseg=6, at=(0, 0.6, 0), rot=(PI / 2, 0, 0)))
m.add(cyl('brasas', 0.8, 0.8, 0.08, toon('#ff5a1f', e='#ff3a00', ei=1.2), seg=16, at=(0, 0.58, 0)), cast=False)
for i in range(6):
    a = i / 6 * TAU
    m.add(ico('brasa', 0.12, toon('#3a2a22'), sub=1, at=(math.cos(a) * 0.45, 0.64, math.sin(a) * 0.45)), cast=False)
fire = lathe('fogo', [(r * 0.6 / 0.28, 1.3 + (y - 0.15) * 1.4 / 0.8) for r, y in FLAME], team('a'), seg=12, smooth=180)
m.part('fogo', fire, cast=False, pivot=(0, 1.3, 0))

m = Model('roldana')
BRASS = toon('#c9a227')
wheel = [torus('roda', 0.42, 0.09, BRASS, seg=24, tseg=8)]
for i in range(6):
    wheel.append(box('raio', 0.04, 0.8, 0.04, BRASS, rot=(0, 0, i / 6 * PI), bevel=0))
wheel.append(cyl('cubo', 0.08, 0.08, 0.14, BRASS, seg=10, rot=(PI / 2, 0, 0)))
m.part('roda', *wheel)
m.add(cyl('eixo', 0.04, 0.04, 0.36, IRON, seg=8, rot=(PI / 2, 0, 0)))
for z in (-0.15, 0.15):
    m.add(box('garfo', 0.12, 0.55, 0.04, IRON, at=(0, 0.22, z), bevel=0.01))
m.add(box('travessa', 0.12, 0.06, 0.34, IRON, at=(0, 0.5, 0), bevel=0.01))
m.add(cyl('haste', 0.05, 0.05, 0.5, IRON, seg=6, at=(0, 0.42 + 0.1, 0)))

# ── Parque ──────────────────────────────────────────────

R = 6
H = R + 3.5
STEEL = toon('#9aa3ad')
m = Model('roda_suporte')
m.add(cyl('eixo', 0.3, 0.3, 3.4, STEEL, seg=14, rot=(PI / 2, 0, 0)))
for z in (-1.5, 1.5):
    for side in (-1, 1):
        m.add(cyl('perna', 0.22, 0.3, math.hypot(H, 2.8), STEEL, seg=10, at=(side * 1.4, -H / 2, z), rot=(0, 0, side * math.atan2(2.8, H))))
        m.add(box('sapata', 0.9, 0.2, 0.9, toon('#7a828c'), at=(side * 2.8, -H + 0.1, z), bevel=0.03))
    m.add(box('travessa', 3.8, 0.16, 0.16, STEEL, at=(0, -H * 0.55, z), bevel=0.02))
    m.add(cyl('chumaceira', 0.42, 0.42, 0.3, toon('#7a828c'), seg=14, at=(0, 0, z), rot=(PI / 2, 0, 0)))

m = Model('roda_aro')
PINK = toon('#ff6fb5')
m.add(torus('aro', R, 0.25, PINK, seg=64, tseg=10))
m.add(torus('aro_dentro', R * 0.62, 0.1, PINK, seg=48, tseg=6))
for i in range(12):
    a = i / 12 * TAU
    m.add(cyl('raio', 0.08, 0.08, R, WHITE, seg=6, at=(math.cos(a) * R / 2, math.sin(a) * R / 2, 0), rot=(0, 0, a - PI / 2)))
    m.add(sphere('luz', 0.14, toon('#fff3b0', e='#ffd23f', ei=1.2), seg=8, rings=6, at=(math.cos(a + PI / 12) * R, math.sin(a + PI / 12) * R, 0.26)), cast=False)
m.add(cyl('cubo', 0.55, 0.55, 0.7, WHITE, seg=16, rot=(PI / 2, 0, 0), bevel=0.05))

m = Model('cabine_roda')
CA = team('a')
m.add(box('cesto', 1.2, 0.6, 1.2, CA, at=(0, -1.1, 0), bevel=0.08))
m.add(cyl('varao', 0.05, 0.05, 1.1, WHITE, seg=8, at=(0, -0.5, 0)))
m.add(cone('toldo', 0.95, 0.45, CA, seg=8, at=(0, 0.1, 0), rot=(0, PI / 8, 0)))
m.add(sphere('bola', 0.08, WHITE, seg=8, rings=6, at=(0, 0.36, 0)))
m.add(torus('gancho', 0.1, 0.03, WHITE, seg=12, tseg=4, at=(0, 0.48, 0)))

m = Model('carrossel')
RED_S = toon('#ff5a5f')
m.add(cyl('base', 4, 4, 0.5, GOLD, seg=32, at=(0, 0.25, 0), bevel=0.06), receive=True)
m.add(cyl('chao', 3.85, 3.85, 0.04, toon('#ffe9a8'), seg=32, at=(0, 0.52, 0)), receive=True)
roof = cone('teto', 4.6, 2.2, [RED_S, WHITE], seg=24, at=(0, 5.2, 0))
m.add(stripes(roof))
brim = cyl('aba', 4.6, 4.6, 0.45, [toon('#ff5a5f', side='double'), toon('#ffffff', side='double')], seg=24, at=(0, 3.9, 0), open_=True)
m.add(stripes(brim))
for i in range(24):
    a = (i + 0.5) / 24 * TAU
    m.add(sphere('lampada', 0.1, toon('#fff3b0', e='#ffd23f', ei=1.2), seg=8, rings=6, at=(math.cos(a) * 4.62, 3.62, math.sin(a) * 4.62)), cast=False)
m.add(sphere('remate', 0.35, GOLD, seg=14, rings=10, at=(0, 6.4, 0)))
m.add(cyl('pilar', 0.6, 0.6, 4, toon('#ffd1e8'), seg=20, at=(0, 2.3, 0)))
for y in (0.7, 3.9):
    m.add(torus('anel', 0.62, 0.06, GOLD, seg=20, tseg=6, at=(0, y, 0), rot=(PI / 2, 0, 0)))
for i in range(6):
    a = i / 6 * TAU
    m.add(cyl('varao', 0.05, 0.05, 3.5, GOLD, seg=8, at=(math.cos(a) * 2.9, 2.2, math.sin(a) * 2.9)))

m = Model('cavalo')
COAT = team('a')
BROWN = toon('#8b4a2b')
m.add(sphere('corpo', 0.3, COAT, seg=16, rings=12, scale=(0.75, 0.85, 1.95)))
m.add(capsule('pescoco', 0.13, 0.45, COAT, seg=12, at=(0, 0.42, 0.58), rot=(0.45, 0, 0)))
m.add(box('cabeca', 0.24, 0.26, 0.5, COAT, at=(0, 0.76, 0.86), rot=(0.25, 0, 0), bevel=0.08))
m.add(box('crina', 0.08, 0.6, 0.14, BROWN, at=(0, 0.55, 0.42), rot=(0.45, 0, 0), bevel=0.03))
m.add(capsule('cauda', 0.06, 0.45, BROWN, seg=8, at=(0, -0.02, -0.66), rot=(0.5, 0, 0)))
for sx in (-1, 1):
    m.add(cone('orelha', 0.05, 0.12, COAT, seg=6, at=(sx * 0.07, 0.95, 0.74)))
    m.add(sphere('olho', 0.03, toon('#1b1b24'), seg=8, rings=6, at=(sx * 0.12, 0.82, 0.92)))
m.add(box('sela', 0.48, 0.12, 0.45, toon('#ff5a5f'), at=(0, 0.28, -0.05), bevel=0.04))
m.add(box('manta', 0.5, 0.02, 0.5, GOLD, at=(0, 0.22, -0.05), bevel=0.005))
for x in (-0.14, 0.14):
    m.add(capsule('perna', 0.06, 0.45, COAT, seg=8, at=(x, -0.45, 0.5), rot=(-0.7, 0, 0)))
    m.add(capsule('perna', 0.06, 0.45, COAT, seg=8, at=(x, -0.45, -0.5), rot=(0.7, 0, 0)))

m = Model('balao')
m.add(sphere('balao', 0.6, team('a'), seg=16, rings=12, scale=(1, 1.2, 1)))
m.add(cone('no', 0.08, 0.12, team('a'), seg=8, at=(0, -0.76, 0), rot=(PI, 0, 0)))
m.add(sphere('brilho', 0.12, toon('#ffffff', op=0.6), seg=8, rings=6, at=(-0.24, 0.32, 0.42), scale=(1, 1.4, 0.5)), cast=False)

# ── Cidade ──────────────────────────────────────────────

m = Model('semaforo')
m.add(cyl('poste', 0.1, 0.1, 3.2, toon('#2b2b38'), seg=10, at=(0, 1.6, 0)))
m.add(cyl('base', 0.22, 0.26, 0.12, toon('#2b2b38'), seg=12, at=(0, 0.06, 0)))
m.add(box('caixa', 0.5, 1.1, 0.4, toon('#1b1b24'), at=(0, 3.3, 0), bevel=0.05))
for y, slot in ((3.55, 'a'), (3.05, 'b')):
    m.add(sphere('luz', 0.16, team(slot), seg=12, rings=8, at=(0, y, 0.22)), cast=False)
    m.add(cyl('pala', 0.2, 0.2, 0.18, toon('#1b1b24', side='double'), seg=12, at=(0, y + 0.06, 0.28), rot=(PI / 2, 0, 0), open_=True))

m = Model('metro')
WALL = toon('#8d8aa0')
for w, d, x, z in ((2.8, 0.2, 0, -1.3), (0.2, 2.6, -1.3, 0), (0.2, 2.6, 1.3, 0)):
    m.add(box('murete', w, 0.95, d, WALL, at=(x, 0.47, z), bevel=0.03), receive=True)
    m.add(box('capeamento', w + 0.06, 0.06, d + 0.06, toon('#b9b6c8'), at=(x, 0.97, z), bevel=0.01))
for sx in (-1, 1):
    m.add(tube('corrimao', [(sx * 1.2, 1.25, 1.2), (sx * 1.2, 1.25, -1.1)], 0.035, toon('#c9ccd6'), seg=8))
    for z in (1.1, -1.0):
        m.add(cyl('pilarete', 0.03, 0.03, 0.3, toon('#c9ccd6'), seg=6, at=(sx * 1.2, 1.1, z)))
STEPS = ['#b9b4d0', '#9c96b8', '#7c769c', '#5c567c', '#3a3558']
for i in range(5):
    h = 0.6 - i * 0.12
    m.add(box('degrau', 2.4, h, 0.5, toon(STEPS[i]), at=(0, h / 2, 1 - i * 0.5), bevel=0.01), receive=True)
    m.add(box('fita', 2.3, 0.05, 0.06, GOLD, at=(0, h + 0.01, 1.21 - i * 0.5), bevel=0), cast=False)
for x in (-1.3, 1.3):
    m.add(box('pilar', 0.16, 2.3, 0.16, toon('#2b2440'), at=(x, 1.15, -1.3), bevel=0.02))
m.add(box('neon', 2.9, 0.35, 0.2, team('a'), at=(0, 2.4, -1.3), bevel=0.03), cast=False)

m = Model('monumento')
for w, h, y in ((2, 0.4, 0.3), (1.5, 0.5, 0.7), (0.7, 1.4, 1.6)):
    m.add(cyl('bloco', w * 0.92, w, h, toon('#8d8aa0'), seg=8, at=(0, y, 0), bevel=0.03, rot=(0, PI / 8, 0)), receive=True)
m.add(cyl('remate', 0.5, 0.62, 0.12, toon('#b9b6c8'), seg=8, at=(0, 2.36, 0), rot=(0, PI / 8, 0)))
m.add(box('placa', 0.5, 0.3, 0.04, toon('#c9a227'), at=(0, 1.6, 0.62), rot=(-0.1, 0, 0), bevel=0.01))

m = Model('atomo')
for i, slot in enumerate('abc'):
    ring_mat = team(slot)
    m.add(torus('anel', 1.6, 0.09, ring_mat, seg=48, tseg=8, rot=(PI / 2, i * PI / 3, 0)), cast=False)
    e = trs((0, 0, 0), (PI / 2, i * PI / 3, 0))
    a = i * 2.1
    m.add(to_game(sphere('eletrao', 0.14, ring_mat, seg=10, rings=8, at=(math.cos(a) * 1.6, math.sin(a) * 1.6, 0)), e), cast=False)
m.add(sphere('nucleo', 0.45, toon('#ffffff', e='#ffffff', ei=0.6), seg=16, rings=12), cast=False)

m = Model('letreiro_neon')
m.add(box('neon', 3, 0.5, 0.15, team('a'), bevel=0.04), cast=False)
m.add(box('caixa', 3.12, 0.62, 0.08, toon('#1d1830'), at=(0, 0, -0.06), bevel=0.02), cast=False)

export('temas')
