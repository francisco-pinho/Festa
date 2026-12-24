"""Objetos dos tabuleiros (stages/boardObjects.ts), comuns a todos os mapas: estante (com livros),
passagem (vão escuro da passagem secreta), cancela (peça 'braco' que roda em z), cancela_portagem
(peça 'braco'), portagem (cabine), géiser (peça 'jato' que o jogo estica), canhao_parque (às riscas)
e banco (o cofre). Também do palco do tabuleiro (stages/BoardStage.ts): a seta dos cruzamentos
(slot a = corpo, b = contorno; deitada, a apontar para +z, com a cauda em z -1) e a armadilha de
mandíbulas aberta."""
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403

reset()
random.seed(3)

# Estante (origem no chão, virada para +z): caixa oca com prateleiras e livros.
m = Model('estante')
WOOD = surf('wood', '#5a3a22', along='y')
m.add(box('fundo', 2.3, 3, 0.1, WOOD, at=(0, 1.5, -0.25), bevel=0.02))
for sx in (-1, 1):
    m.add(box('lado', 0.12, 3, 0.6, WOOD, at=(sx * 1.09, 1.5, 0), bevel=0.02))
for y in (0.06, 0.95, 1.85, 2.94):
    m.add(box('prateleira', 2.3, 0.1, 0.6, WOOD, at=(0, y, 0), bevel=0.02))
m.add(box('cornija', 2.5, 0.14, 0.7, toon('#4a2f1b'), at=(0, 3.04, 0.02), bevel=0.03))
COLORS = ['#c0392b', '#2f7dff', '#25c26b', '#ffd23f', '#7b3fd1']
BOOK = {c: toon(c) for c in COLORS}
for row in range(3):
    for i in range(7):
        h = 0.6 + ((i * 7 + row) % 3) * 0.08
        c = COLORS[(i + row) % len(COLORS)]
        lean = 0.12 if (i * 3 + row) % 7 == 0 else 0
        m.add(box('livro', 0.22, h, 0.4, BOOK[c], at=(-0.85 + i * 0.28, 0.11 + row * 0.9 + h / 2, 0.02), rot=(0, 0, lean), bevel=0.02), cast=False)
        m.add(box('lombada', 0.225, 0.05, 0.405, toon('#f2d7a8'), at=(-0.85 + i * 0.28, 0.11 + row * 0.9 + h * 0.75, 0.02), rot=(0, 0, lean), bevel=0), cast=False)

# Passagem secreta: vão escuro com moldura de pedra (fica atrás da estante).
m = Model('passagem')
m.add(box('vao', 1.8, 2.6, 0.1, toon('#0d0718'), at=(0, 1.3, -0.1), bevel=0), cast=False)
STONE = surf('stone', '#6e6a78')
for sx in (-1, 1):
    m.add(box('ombreira', 0.3, 2.8, 0.3, STONE, at=(sx * 1.05, 1.4, -0.12), bevel=0.04))
m.add(box('padieira', 2.4, 0.35, 0.32, STONE, at=(0, 2.9, -0.12), bevel=0.04))


def stripes_arm(m, name, length, h, d, a, b, x0, pivot, n=6):
    """Braço às riscas ao longo de x, de x0 a x0 + length (peça que roda à volta de `pivot`)."""
    parts = []
    seg = length / n
    for i in range(n):
        parts.append(box(name, seg, h, d, toon(b if i % 2 else a), at=(x0 + seg * (i + 0.5), pivot[1], pivot[2]), bevel=0.01))
    parts.append(cyl('eixo', 0.1, 0.1, d + 0.06, toon('#3b3b48'), seg=10, at=pivot, rot=(PI / 2, 0, 0)))
    m.part('braco', *parts, pivot=pivot)


# Cancela (x atravessa o caminho; o braço roda em z quando abre; o sinal é do código).
m = Model('cancela')
POST = toon('#3b3b48')
for side in (-1, 1):
    m.add(box('poste', 0.25, 1.4, 0.25, POST, at=(side * 1.25, 0.7, 0), bevel=0.03))
    m.add(box('chapeu', 0.32, 0.08, 0.32, toon('#ffd23f'), at=(side * 1.25, 1.44, 0), bevel=0.02))
    m.add(box('sapata', 0.4, 0.1, 0.4, POST, at=(side * 1.25, 0.05, 0), bevel=0.02))
m.add(sphere('luz', 0.09, toon('#ff3b5c', e='#ff3b5c', ei=0.8), seg=10, rings=6, at=(1.25, 1.56, 0)), cast=False)
stripes_arm(m, 'braco', 2.6, 0.22, 0.14, '#ff3b5c', '#ffffff', -1.25, (-1.25, 1.2, 0))

# Cancela da portagem (braço de 2.4 para trás do eixo, às riscas amarelas e pretas).
m = Model('cancela_portagem')
m.add(box('poste', 0.22, 1.0, 0.22, POST, at=(1.38, 0.5, 0), bevel=0.03))
stripes_arm(m, 'braco', 2.4, 0.16, 0.12, '#1b1b24', '#ffd23f', 1.2 - 2.4, (1.2, 1, 0))

# Cabine da portagem.
m = Model('portagem')
m.add(box('corpo', 1.1, 1.7, 1.1, toon('#ffd23f'), at=(0, 0.85, 0), bevel=0.04))
m.add(box('telhado', 1.4, 0.18, 1.4, toon('#ff3b5c'), at=(0, 1.8, 0), bevel=0.04))
m.add(box('beiral', 1.5, 0.06, 1.5, toon('#ffffff'), at=(0, 1.68, 0), bevel=0.02), cast=False)
m.add(box('vidro', 1.12, 0.6, 0.8, toon('#bfe9ff', op=0.7), at=(0, 1.2, 0), bevel=0), cast=False)
m.add(box('balcao', 1.2, 0.06, 0.25, toon('#ffffff'), at=(0, 0.88, 0.62), bevel=0.02))
m.add(box('rodape', 1.16, 0.15, 1.16, toon('#3b3b48'), at=(0, 0.075, 0), bevel=0.02))
m.add(box('letreiro', 0.8, 0.22, 0.04, toon('#1b1b24'), at=(0, 1.55, 0.57), bevel=0.01), cast=False)

# Géiser (vulcão): boca de rocha, brilho e jato (peça 'jato', 1 de alto, origem no meio).
m = Model('geiser')
rim = torus('boca', 0.8, 0.35, toon('#3a2f2a'), seg=18, tseg=8, at=(0, 0.3, 0), rot=(PI / 2, 0, 0))
noise(rim, 0.06, freq=2.5, seed=4)
m.add(rim)
for i in range(6):
    a = i * TAU / 6 + 0.4
    m.add(ico('pedra', 0.18 + random.random() * 0.1, toon('#4a3b33'), sub=0, at=(math.cos(a) * 1.25, 0.1, math.sin(a) * 1.25), rot=(random.random() * 3, random.random() * 3, 0)))
m.add(disc('brilho', 0.7, toon('#ff7a1a', e='#ff5a1f', ei=1.2), seg=16, at=(0, 0.35, 0)), cast=False)
m.part('jato', cyl('jato', 0.45, 0.7, 1, toon('#e8f4ff', op=0.75), seg=12, at=(0, 0.5, 0), open_=True), cast=False, pivot=(0, 0.5, 0))

# Canhão do parque (às riscas; o jogo roda-o para os alvos).
m = Model('canhao_parque')
for i in range(6):
    t0 = i / 6
    r0, r1 = 0.5 - 0.15 * t0, 0.5 - 0.15 * (t0 + 1 / 6)
    seg = cyl('cano', r1, r0, 2.2 / 6, toon('#ffd23f' if i % 2 else '#ff3b5c'), seg=14, at=(0, 0, -1.1 + 2.2 / 6 * (i + 0.5)), rot=(PI / 2, 0, 0))
    m.add(place(seg, at=(0, 1 + (-1.1 + 2.2 / 6 * (i + 0.5)) * math.sin(0.6), (-1.1 + 2.2 / 6 * (i + 0.5)) * math.cos(0.6)), rot=(PI / 2 - 0.6, 0, 0)))
m.add(box('carreta', 1, 0.5, 1.4, toon('#7a4f28'), at=(0, 0.4, 0), bevel=0.05))
for sx in (-0.6, 0.6):
    m.add(cyl('roda', 0.4, 0.4, 0.15, toon('#4a2f18'), seg=14, at=(sx, 0.4, 0), rot=(0, 0, PI / 2), bevel=0.02))
    m.add(cyl('cubo', 0.1, 0.1, 0.2, toon('#ffd23f'), seg=8, at=(sx, 0.4, 0), rot=(0, 0, PI / 2)))

# Banco (o cofre; origem no chão, virado para +z; a base desce abaixo do chão para os declives).
m = Model('banco')
m.add(box('base', 3, 1.6, 2.2, toon('#e9e2d0'), at=(0, -0.5, 0), bevel=0.03), receive=True)
for k in range(3):
    m.add(box('degrau', 2.2 - k * 0.2, 0.1, 0.3, toon('#d9d2c0'), at=(0, 0.35 + k * 0.1, 1.25 - k * 0.12), bevel=0.02))
m.add(box('corpo', 2.6, 1.9, 1.8, toon('#f4efe2'), at=(0, 1.25, 0), bevel=0.03))
roof = cone('telhado', 2.1, 0.9, toon('#c9a227'), seg=4, at=(0, 2.65, 0), rot=(0, PI / 4, 0))
deform(roof, lambda x, y, z: (x, y, z * 0.7))
m.add(roof)
m.add(box('cornija', 2.8, 0.15, 2.0, toon('#e0d6b8'), at=(0, 2.25, 0), bevel=0.03))
for x in (-0.9, -0.3, 0.3, 0.9):
    m.add(cyl('coluna', 0.12, 0.12, 1.9, toon('#ffffff'), seg=10, at=(x, 1.25, 0.95)))
    m.add(box('capitel', 0.3, 0.1, 0.3, toon('#ffffff'), at=(x, 2.15, 0.95), bevel=0.02))
m.add(box('porta', 0.6, 1.1, 0.05, toon('#6b4423'), at=(0, 0.95, 0.91), bevel=0.01), cast=False)


def to_game(o, M):
    o.matrix_world = C @ M @ CI @ o.matrix_world
    return o


def trs(at=(0, 0, 0), rot=(0, 0, 0)):
    return Matrix.Translation(Vector(at)) @ Matrix.Rotation(rot[0], 4, 'X') @ Matrix.Rotation(rot[1], 4, 'Y') @ Matrix.Rotation(rot[2], 4, 'Z')


# Seta do cruzamento: corpo (0.12 de altura) em cima do contorno (0.12 mais largo, mais baixo).
def arrow(p):
    return [(-0.32 - p, -1 - p), (0.32 + p, -1 - p), (0.32 + p, 0.05 - p), (0.8 + p * 2.2, 0.05 - p), (0, 1.05 + p * 2), (-0.8 - p * 2.2, 0.05 - p), (-0.32 - p, 0.05 - p)]


m = Model('seta')
m.add(prism('contorno', arrow(0.12), 0.06, team('b'), at=(0, 0.01, 0), rot=(PI / 2, 0, 0), bevel=0), cast=False)
m.add(prism('corpo', arrow(0), 0.12, team('a'), at=(0, 0.06, 0), rot=(PI / 2, 0, 0), bevel=0.015), cast=False)

# Armadilha de mandíbulas, aberta: base, prato, duas mandíbulas com dentes (meio anel cada, um pouco
# levantadas para fora) e a mola de lado.
m = Model('armadilha')
METAL = toon('#8d939c')
DARK = toon('#4a4f57')
m.add(cyl('base', 0.34, 0.36, 0.05, DARK, seg=20, at=(0, 0, 0), bevel=0.01))
m.add(cyl('prato', 0.12, 0.12, 0.04, toon('#c9a227'), seg=14, at=(0, 0.04, 0)))
m.add(box('travessa', 0.7, 0.03, 0.06, DARK, at=(0, 0.03, 0), bevel=0.01))
for side in (1, -1):
    # Mandíbula de trás (side 1, z < 0) e da frente (side -1), com a dobradiça em x.
    J = trs((0, 0.03, 0), (0, 0 if side > 0 else PI, 0)) @ trs(rot=(0.35, 0, 0))
    to_game(m.add(torus('mandibula', 0.32, 0.025, METAL, seg=16, tseg=6, arc=PI, rot=(-PI / 2, 0, 0))), J)
    for i in range(1, 8):
        a = i / 8 * PI
        to_game(m.add(cone('dente', 0.03, 0.09, METAL, seg=4, at=(math.cos(a) * 0.32, 0.045, -math.sin(a) * 0.32))), J)
m.add(torus('mola', 0.06, 0.02, DARK, seg=12, tseg=6, at=(0.4, 0.03, 0), rot=(0, PI / 2, 0)))
m.add(cyl('corrente', 0.012, 0.012, 0.3, DARK, seg=4, at=(0.55, 0.012, 0), rot=(0, 0, PI / 2)))

export('tabuleiro')
