"""Objetos dos tabuleiros (stages/boardObjects.ts), comuns a todos os mapas: estante (com livros),
passagem (vão escuro da passagem secreta), cancela (peça 'braco' que roda em z), cancela_portagem
(peça 'braco'), portagem (cabine), géiser (peça 'jato' que o jogo estica), canhao_parque (às riscas)
e banco (o cofre). Também do palco do tabuleiro (stages/BoardStage.ts): a seta dos cruzamentos
(slot a = corpo, b = contorno; deitada, a apontar para +z, com a cauda em z -1), a armadilha de
mandíbulas aberta, o placar do banco e das portagens (o jogo pinta o texto no painel) e o sinal de
madeira que indica o sentido do caminho (a apontar para +x, virado para +z)."""
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403

reset()
random.seed(3)

# Estante (origem no chão, virada para +z): fundo de soalho, laterais e prateleiras de tábuas e livros da KayKit.
m = Model('estante')
m.add(kaykit('kaykit-dungeon/floor_wood_large', at=(0, 1.5, -0.22), rot=(PI / 2, 0, 0), scale=(0.56, 1, 0.74)))
for sx in (-1, 1):
    for k in (0, 1):
        m.add(kaykit('kaykit-resources/Wood_Plank_A', at=(sx * 1.1 + 0.07, 0.75 + k * 1.5, 0), rot=(-PI / 2, 0, PI / 2), scale=(1.5, 1, 1)))
for y in (0, 0.95, 1.9, 2.86):
    m.add(kaykit('kaykit-resources/Wood_Plank_B', at=(0, y, 0), rot=(0, PI / 2, 0), scale=(1.45, 1, 1.42)))
for row in range(3):
    y = row * 0.95 + 0.15 + 0.25
    for x, key in ((-0.62, 'book_set'), (-0.13, 'book_single'), (0.36, 'book_set'), (0.83, 'book_single')) if row % 2 else ((-0.83, 'book_single'), (-0.36, 'book_set'), (0.3, 'book_set'), (0.78, 'book_single')):
        m.add(kaykit(f'kaykit-furniture/{key}', at=(x, y, 0.05), scale=(0.85, 1, 1)), cast=False)

# Passagem secreta: parede de pedra da KayKit sem a porta, com o vão escuro (fica atrás da estante).
m = Model('passagem')
m.add(kaykit('kaykit-dungeon/wall_doorway', at=(0, 0, -0.7), scale=0.75, skip=('wall_doorway_door',)))
m.add(box('vao', 1.5, 2.4, 0.05, toon('#0d0718'), at=(0, 1.2, -0.75), bevel=0), cast=False)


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
    m.add(kaykit('kaykit-platformer/pillar_1x1x2', at=(side * 1.25, 0, 0), scale=(0.42, 0.72, 0.42)))
m.add(sphere('luz', 0.09, toon('#ff3b5c', e='#ff3b5c', ei=0.8), seg=10, rings=6, at=(1.25, 1.56, 0)), cast=False)
stripes_arm(m, 'braco', 2.6, 0.22, 0.14, '#ff3b5c', '#ffffff', -1.25, (-1.25, 1.2, 0))

# Cancela da portagem (braço de 2.4 para trás do eixo, às riscas amarelas e pretas).
m = Model('cancela_portagem')
m.add(kaykit('kaykit-platformer/pillar_1x1x2', at=(1.38, 0, 0), scale=(0.38, 0.56, 0.38)))
stripes_arm(m, 'braco', 2.4, 0.16, 0.12, '#1b1b24', '#ffd23f', 1.2 - 2.4, (1.2, 1, 0))

# Cabine da portagem: paredes do restaurante da KayKit com a janela do balcão à frente e moedas.
m = Model('portagem')
m.add(kaykit('kaykit-restaurant/wall_orderwindow', at=(0, 0, 0.5), scale=(0.3, 0.42, 0.3)))
m.add(kaykit('kaykit-restaurant/wall', at=(0, 0, -0.5), scale=(0.3, 0.42, 0.3)))
for sx in (-1, 1):
    m.add(kaykit('kaykit-restaurant/wall', at=(sx * 0.53, 0, 0), rot=(0, PI / 2, 0), scale=(0.25, 0.42, 0.3)))
m.add(kaykit('kaykit-platformer/platform_2x2x1_red', at=(0, 1.66, 0), scale=(0.76, 0.22, 0.76)))
m.add(kaykit('kaykit-dungeon/coin_stack_small', at=(0.22, 0.79, 0.62), scale=0.3), cast=False)

# Géiser (vulcão): boca de rochas da KayKit, brilho e jato (peça 'jato', 1 de alto, origem no meio).
m = Model('geiser')
rim = torus('boca', 0.8, 0.35, toon('#3a2f2a'), seg=18, tseg=8, at=(0, 0.3, 0), rot=(PI / 2, 0, 0))
noise(rim, 0.06, freq=2.5, seed=4)
m.add(rim)
for i in range(9):
    a = i * TAU / 9 + 0.2
    r = 1.0 + (i % 2) * 0.12
    k = 'ABCDEF'[i % 6]
    m.add(kaykit(f'kaykit-forest/Rock_3_{k}_Color1', toon('#4a3b33' if i % 2 else '#5a463b'), at=(math.cos(a) * r, 0.25, math.sin(a) * r), rot=(0, random.random() * TAU, 0), scale=0.55 + random.random() * 0.25))
m.add(disc('brilho', 0.7, toon('#ff7a1a', e='#ff5a1f', ei=1.2), seg=16, at=(0, 0.35, 0)), cast=False)
m.part('jato', cyl('jato', 0.45, 0.7, 1, toon('#e8f4ff', op=0.75), seg=12, at=(0, 0.5, 0), open_=True), cast=False, pivot=(0, 0.5, 0))

# Canhão do parque: o canhão de neve da KayKit, virado para +z (o jogo roda-o para os alvos).
m = Model('canhao_parque')
m.add(kaykit('kaykit-holiday/snowball_cannon', at=(-0.18, 0.55, -0.7), scale=2.2))

# Banco (o cofre; origem no chão, virado para +z): o templo de pedra da KayKit (Halloween, crypt) com o baú
# à porta e pilhas de moedas; a fundação desce abaixo do chão para os declives.
m = Model('banco')
m.add(kaykit('kaykit-dungeon/floor_foundation_allsides', at=(0, -1.29, 0), scale=(1.42, 0.65, 1.3)), receive=True)
m.add(kaykit('kaykit-halloween/crypt', at=(0, 0, 0), scale=(0.47, 0.42, 0.32)))
m.add(kaykit('kaykit-dungeon/chest_gold', at=(0, 0.2, 0.95), scale=0.5))
for sx, k, sc in ((-1, 'large', 0.5), (1, 'medium', 0.6)):
    m.add(kaykit(f'kaykit-dungeon/coin_stack_{k}', at=(sx * 1.05, 0.02, 1.25), scale=sc))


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

# Placar: moldura deitada da KayKit em duas pernas de tábua (peça 'pernas'; no telhado das portagens não se
# veem), inclinada para a câmara. O painel tem 1.68 x 0.96 e o centro em (0, 1.05, 0); as pernas entram no
# chão, para os declives.
m = Model('placar')
TILT = -0.3
m.add(move(kaykit('kaykit-furniture/pictureframe_large_A', at=(1.05, 0, 0), rot=(0, 0, PI / 2), fit=(1.25, 2.1, 0.2)), at=(0, 1.05, 0), rot=(TILT, 0, 0)))
m.part('pernas', *(move(beam('kaykit-resources/Wood_Plank_A', (sx, -1.5, -0.16), (sx, 0.45, -0.16), 0.24, 0.12), at=(0, 1.05, 0), rot=(TILT, 0, 0)) for sx in (-0.72, 0.72)))

# Armadilha de urso da KayKit, aberta.
m = Model('armadilha')
m.add(kaykit('kaykit-mixed2/beartrap_A', scale=0.5))

# Sinal de madeira: poste de tronco (entra no chão, para os declives) e seta de tábuas inclinada para cima,
# para se ler com a câmara de cima. Aponta para +x; o jogo espelha-o para apontar para −x.
m = Model('sinal')
m.add(beam('kaykit-resources/Wood_Plank_A', (0, -1.2, 0), (0, 1.5, 0), 0.22, 0.2))


def sign_part(o, z):
    """Peça do painel da seta, à distância `z` do plano dele."""
    return move(move(o, at=(0, 0, z)), at=(0, 1.35, 0.2), rot=(-0.6, 0, 0))


def sign_arrow(p):
    """Contorno da seta, com `p` de margem."""
    return [(-0.85 - p, -0.27 - p), (0.25 - p, -0.27 - p), (0.25 - p, -0.55 - p * 2), (0.95 + p * 1.6, 0), (0.25 - p, 0.55 + p * 2), (0.25 - p, 0.27 + p), (-0.85 - p, 0.27 + p)]


m.add(sign_part(prism('contorno', sign_arrow(0.07), 0.1, toon('#7a4a26'), bevel=0.02), 0))
m.add(sign_part(prism('seta', sign_arrow(0), 0.1, toon('#e0a45c'), bevel=0.02), 0.05))
# Junta entre as duas tábuas e os pregos.
m.add(sign_part(box('junta', 1.05, 0.03, 0.02, toon('#7a4a26'), at=(-0.3, 0, 0), bevel=0), 0.1), cast=False)
for y in (-0.14, 0.14):
    m.add(sign_part(cyl('prego', 0.045, 0.045, 0.04, toon('#3b3b48'), seg=10, at=(-0.68, y, 0), rot=(PI / 2, 0, 0)), 0.1), cast=False)

export('tabuleiro')
