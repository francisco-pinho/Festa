"""«Diferenças» (minigames/Differences.ts): brinquedos (cada um com um gémeo `_b`), estante, travessa, molduras e círculo."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403

reset()
COLS, ROWS = 4, 3
CELL_X, CELL_Y = 1.3, 1.2
PANEL_X = 3.2
C = team('a')  # cor do brinquedo (é ela que muda nas diferenças)
WHITE = toon('#ffffff')

DARK = toon('#111111')


def toy(name, t):
    """Cada brinquedo tem um gémeo quase igual (`<nome>_b`), só com um pormenor trocado (`t`)."""
    return Model(name + ('_b' if t else ''))


def eyes(m, x, y, z, r=0.03):
    for s in (-1, 1):
        m.add(sphere('olho', r, DARK, seg=8, rings=6, at=(s * x, y, z)), cast=False)


for t in (False, True):
    m = toy('bola', t)  # uma faixa / duas faixas
    m.add(sphere('bola', 0.3, C, seg=24, rings=16))
    for y, r in ((-0.09, 0.286), (0.09, 0.286)) if t else ((0, 0.3),):
        m.add(torus('faixa', r, 0.035, WHITE, seg=32, tseg=6, at=(0, y, 0), rot=(PI / 2, 0, 0)), cast=False)
    m.add(sphere('brilho', 0.06, toon('#ffffff', e='#ffffff', ei=0.4), seg=8, rings=6, at=(-0.12, 0.16, 0.2), scale=(1, 0.6, 0.5)), cast=False)

    m = toy('cubo', t)  # face lisa / com um quadrado
    m.add(box('cubo', 0.48, 0.48, 0.48, C, rot=(0.3, 0.6, 0), bevel=0.06, segs=3))
    m.add(box('face', 0.32, 0.32, 0.5, WHITE, rot=(0.3, 0.6, 0), bevel=0.03), cast=False)
    if t:
        m.add(box('quadrado', 0.14, 0.14, 0.52, C, rot=(0.3, 0.6, 0), bevel=0.02), cast=False)

    m = toy('cone', t)  # uma risca / duas riscas
    m.add(cone('cone', 0.3, 0.6, C, seg=24, bevel=0.02))
    for rt, rb, h, y in ((0.125, 0.155, 0.06, 0.06), (0.215, 0.245, 0.06, -0.12)) if t else ((0.16, 0.2, 0.1, -0.02),):
        m.add(cyl('faixa', rt, rb, h, WHITE, seg=24, at=(0, y, 0)), cast=False)
    m.add(cyl('base', 0.33, 0.33, 0.05, C, seg=24, at=(0, -0.3, 0), bevel=0.015))

    m = toy('lata', t)  # rótulo liso / com uma risca
    m.add(cyl('lata', 0.24, 0.24, 0.55, C, seg=24, bevel=0.02))
    for y in (-0.26, 0.26):
        m.add(torus('aro', 0.235, 0.02, toon('#c9ccd4'), seg=24, tseg=6, at=(0, y, 0), rot=(PI / 2, 0, 0)), cast=False)
    m.add(cyl('rotulo', 0.245, 0.245, 0.22, WHITE, seg=24), cast=False)
    if t:
        m.add(cyl('risca', 0.25, 0.25, 0.07, C, seg=24), cast=False)

    m = toy('anel', t)  # oito confeitos / cinco
    m.add(torus('anel', 0.25, 0.09, C, seg=32, tseg=12))
    n = 5 if t else 8
    for i in range(n):
        a = TAU * i / n + PI / 2
        m.add(box('confeito', 0.08, 0.03, 0.02, WHITE, at=(math.cos(a) * 0.25, math.sin(a) * 0.25, 0.088), rot=(0, 0, a), bevel=0), cast=False)

    m = toy('pato', t)  # sem / com coleira
    m.add(sphere('corpo', 0.26, C, seg=20, rings=14, scale=(1.2, 0.9, 0.9)))
    m.add(sphere('cabeca', 0.15, C, seg=16, rings=12, at=(0.22, 0.25, 0)))
    m.add(cone('cauda', 0.1, 0.18, C, seg=10, at=(-0.32, 0.1, 0), rot=(0, 0, 0.9)))
    m.add(cone('bico', 0.06, 0.14, toon('#ff8a3a'), seg=10, at=(0.4, 0.24, 0), rot=(0, 0, -PI / 2)))
    for s in (-1, 1):
        m.add(sphere('olho', 0.025, DARK, seg=8, rings=6, at=(0.3, 0.3, s * 0.1)), cast=False)
        m.add(sphere('asa', 0.13, C, seg=12, rings=8, at=(-0.02, 0.04, s * 0.2), scale=(1.3, 0.6, 0.4)))
    if t:
        m.add(torus('coleira', 0.13, 0.028, WHITE, seg=24, tseg=8, at=(0.19, 0.16, 0), rot=(PI / 2, -0.35, 0)), cast=False)

    m = toy('joia', t)  # tampo largo / estreito
    m.add(lathe('joia', [(0, -0.32), (0.32, -0.02), (0.12, 0.2), (0, 0.2)] if t else [(0, -0.32), (0.32, 0.05), (0.22, 0.2), (0, 0.2)], C, seg=8, smooth=0))

    m = toy('cogumelo', t)  # três pintas / duas
    m.add(cyl('pe', 0.11, 0.15, 0.32, toon('#fff1d6'), seg=20, at=(0, -0.16, 0), bevel=0.03))
    m.add(lathe('chapeu', [(0, -0.06), (0.32, -0.04), (0.33, 0.02), (0.28, 0.16), (0.17, 0.26), (0, 0.3)], C, seg=28, smooth=60))
    for x, y, z in ((-0.17, 0.08, 0.255), (0.17, 0.08, 0.255), (0.0, 0.18, 0.225))[:2 if t else 3]:
        m.add(sphere('pinta', 0.065, WHITE, seg=12, rings=8, at=(x, y, z), scale=(1, 1, 0.6)), cast=False)

    m = toy('foguetao', t)  # uma janela / duas
    m.add(lathe('corpo', [(0, -0.24), (0.13, -0.24), (0.18, -0.05), (0.16, 0.12), (0, 0.12)], WHITE, seg=24))
    m.add(lathe('nariz', [(0, 0.11), (0.165, 0.11), (0.11, 0.25), (0, 0.36)], C, seg=24))
    m.add(cyl('escape', 0.09, 0.12, 0.08, toon('#5b6070'), seg=16, at=(0, -0.28, 0)))
    for s in (-1, 1):
        m.add(prism('aleta', [(s * 0.13, -0.02), (s * 0.31, -0.22), (s * 0.31, -0.32), (s * 0.12, -0.2)], 0.06, C, bevel=0.015))
    for y, r in ((0.04, 0.05), (-0.11, 0.05)) if t else ((-0.02, 0.065),):
        m.add(sphere('janela', r, toon('#3a4a7a'), seg=14, rings=8, at=(0, y, 0.165), scale=(1, 1, 0.5)), cast=False)

    m = toy('peixe', t)  # duas riscas / uma
    m.add(sphere('corpo', 0.25, C, seg=24, rings=16, at=(0.05, 0, 0), scale=(1.2, 0.95, 0.6)))
    m.add(prism('cauda', [(-0.2, 0), (-0.4, 0.2), (-0.34, 0), (-0.4, -0.2)], 0.07, C, bevel=0.02))
    m.add(prism('barbatana', [(-0.08, 0.18), (-0.06, 0.32), (0.14, 0.22)], 0.05, C, bevel=0.015))
    for x in (0.02,) if t else (-0.06, 0.08):
        k = math.sqrt(1 - ((x - 0.05) / 0.3) ** 2)
        m.add(sphere('risca', 1, WHITE, seg=28, rings=12, at=(x, 0, 0), scale=(0.028, 0.2375 * k + 0.012, 0.15 * k + 0.012)), cast=False)
    m.add(sphere('olho', 0.035, DARK, seg=10, rings=8, at=(0.23, 0.06, 0.115)), cast=False)

    m = toy('caneca', t)  # asa à direita / à esquerda
    s = -1 if t else 1
    m.add(lathe('caneca', [(0, -0.28), (0.2, -0.28), (0.22, -0.24), (0.22, 0.22), (0.19, 0.22), (0.19, 0.12), (0, 0.12)], C, seg=28, at=(-s * 0.06, 0, 0)))
    m.add(cyl('faixa', 0.225, 0.225, 0.1, WHITE, seg=28, at=(-s * 0.06, -0.04, 0)), cast=False)
    m.add(torus('asa', 0.12, 0.035, C, seg=24, tseg=10, at=(s * 0.19, -0.03, 0)))

    m = toy('urso', t)  # orelhas brancas por dentro / lisas
    m.add(sphere('cabeca', 0.27, C, seg=24, rings=16, at=(0, -0.05, 0), scale=(1.05, 0.95, 0.85)))
    for s in (-1, 1):
        m.add(sphere('orelha', 0.1, C, seg=16, rings=10, at=(s * 0.2, 0.19, 0), scale=(1, 1, 0.6)))
        if not t:
            m.add(sphere('dentro', 0.06, WHITE, seg=12, rings=8, at=(s * 0.2, 0.19, 0.045), scale=(1, 1, 0.5)), cast=False)
    m.add(sphere('focinho', 0.12, WHITE, seg=16, rings=10, at=(0, -0.12, 0.2), scale=(1.1, 0.8, 0.6)), cast=False)
    m.add(sphere('nariz', 0.035, DARK, seg=10, rings=6, at=(0, -0.08, 0.27), scale=(1.2, 0.8, 0.6)), cast=False)
    eyes(m, 0.1, 0.03, 0.215)

    m = toy('gelado', t)  # bolacha à direita / à esquerda
    s = -1 if t else 1
    m.add(cone('cone', 0.17, 0.36, toon('#d99a4e'), seg=20, at=(0, -0.15, 0), rot=(PI, 0, 0)))
    m.add(sphere('bola', 0.18, C, seg=20, rings=14, at=(0, 0.08, 0)))
    m.add(sphere('topo', 0.13, WHITE, seg=18, rings=12, at=(0, 0.24, 0)))
    m.add(cyl('bolacha', 0.03, 0.03, 0.3, toon('#8a5228'), seg=12, at=(s * 0.14, 0.26, 0.02), rot=(0, 0, -s * 0.5)))

    m = toy('carro', t)  # duas janelas / uma
    m.add(box('corpo', 0.72, 0.19, 0.34, C, at=(0, -0.13, 0), bevel=0.05, segs=3))
    m.add(box('cabina', 0.42, 0.2, 0.3, C, at=(-0.03, 0.04, 0), bevel=0.05, segs=3))
    for x, w in ((-0.03, 0.32),) if t else ((-0.125, 0.13), (0.065, 0.13)):
        m.add(box('janela', w, 0.11, 0.32, WHITE, at=(x, 0.05, 0), bevel=0.015), cast=False)
    for x in (-0.21, 0.21):
        m.add(cyl('roda', 0.1, 0.1, 0.4, toon('#2b2b33'), seg=20, at=(x, -0.22, 0), rot=(PI / 2, 0, 0), bevel=0.015))
        m.add(cyl('jante', 0.045, 0.045, 0.42, WHITE, seg=14, at=(x, -0.22, 0), rot=(PI / 2, 0, 0)), cast=False)

    m = toy('estrela', t)  # a sorrir / triste
    pts = [((0.36 if i % 2 == 0 else 0.2) * math.cos(PI / 2 + PI * i / 5), (0.36 if i % 2 == 0 else 0.2) * math.sin(PI / 2 + PI * i / 5)) for i in range(10)]
    m.add(prism('estrela', pts, 0.16, C, bevel=0.03, segs=3))
    eyes(m, 0.075, 0.05, 0.085)
    m.add(torus('boca', 0.06, 0.014, DARK, seg=14, tseg=6, at=(0, -0.09 if t else -0.03, 0.085), rot=(0, 0, 0 if t else PI), arc=PI), cast=False)

    m = toy('cato', t)  # braço alto à direita / à esquerda
    s = -1 if t else 1
    green = toon('#3fae5a')
    m.add(cyl('vaso', 0.2, 0.15, 0.2, C, seg=24, at=(0, -0.22, 0), bevel=0.015))
    m.add(cyl('borda', 0.225, 0.225, 0.06, C, seg=24, at=(0, -0.12, 0), bevel=0.015))
    m.add(capsule('tronco', 0.09, 0.3, green, at=(0, 0.08, 0)))
    for d, y in ((s, 0.12), (-s, 0.0)):
        m.add(capsule('braco', 0.045, 0.12, green, seg=14, at=(d * 0.13, y, 0), rot=(0, 0, PI / 2)))
        m.add(capsule('mao', 0.045, 0.1, green, seg=14, at=(d * 0.2, y + 0.06, 0)))
    m.add(sphere('flor', 0.045, WHITE, seg=10, rings=8, at=(0, 0.33, 0)))

    m = toy('robo', t)  # duas antenas / uma
    m.add(box('cabeca', 0.5, 0.42, 0.36, C, at=(0, -0.1, 0), bevel=0.06, segs=3))
    for x in (0,) if t else (-0.12, 0.12):
        m.add(cyl('antena', 0.015, 0.015, 0.14, toon('#5b6070'), seg=8, at=(x, 0.17, 0)), cast=False)
        m.add(sphere('ponta', 0.045, WHITE, seg=12, rings=8, at=(x, 0.26, 0)))
    for s in (-1, 1):
        m.add(cyl('orelha', 0.08, 0.08, 0.06, toon('#5b6070'), seg=16, at=(s * 0.27, -0.1, 0), rot=(0, 0, PI / 2), bevel=0.01))
        m.add(sphere('olho', 0.075, WHITE, seg=14, rings=8, at=(s * 0.11, -0.03, 0.175), scale=(1, 1, 0.4)), cast=False)
    eyes(m, 0.11, -0.03, 0.2)
    m.add(box('boca', 0.24, 0.05, 0.03, DARK, at=(0, -0.21, 0.175), bevel=0.01), cast=False)

    m = toy('boneco', t)  # boneco de neve: três botões / dois
    m.add(sphere('corpo', 0.22, WHITE, seg=22, rings=14, at=(0, -0.12, 0)))
    m.add(sphere('cabeca', 0.14, WHITE, seg=18, rings=12, at=(0, 0.14, 0)))
    m.add(torus('cachecol', 0.125, 0.04, C, seg=24, tseg=8, at=(0, 0.05, 0), rot=(PI / 2, 0, 0)))
    m.add(cyl('aba', 0.16, 0.16, 0.025, C, seg=22, at=(0, 0.24, 0)))
    m.add(cyl('chapeu', 0.1, 0.1, 0.13, C, seg=22, at=(0, 0.31, 0), bevel=0.01))
    m.add(cone('nariz', 0.025, 0.1, toon('#ff8a3a'), seg=10, at=(0, 0.13, 0.18), rot=(PI / 2, 0, 0)), cast=False)
    eyes(m, 0.05, 0.17, 0.125, 0.018)
    for y in (-0.08, -0.18) if t else (-0.05, -0.13, -0.21):
        z = math.sqrt(0.22 ** 2 - (y + 0.12) ** 2)
        m.add(sphere('botao', 0.024, DARK, seg=8, rings=6, at=(0, y, z)), cast=False)

# Estante (de um lado): fundo de tábuas, prateleiras e laterais. Origem no meio do fundo, à frente dele.
m = Model('estante')
W = COLS * CELL_X + 0.4
H = ROWS * CELL_Y + 0.4
m.add(box('fundo', W, H, 0.2, surf('planks', '#8a6a4a'), at=(0, 0, -0.1), bevel=0.03), receive=True)
for r in range(ROWS + 1):
    m.add(box('prateleira', W, 0.08, 0.6, surf('wood', '#b8844f'), at=(0, -ROWS * CELL_Y / 2 + r * CELL_Y - 0.02, 0.3), bevel=0.02), receive=True)
for s in (-1, 1):
    m.add(box('lado', 0.1, H, 0.62, surf('wood', '#9a6b3c', along='y'), at=(s * (W / 2 + 0.05), 0, 0.21), bevel=0.02))
m.add(box('topo', W + 0.3, 0.1, 0.7, surf('wood', '#9a6b3c'), at=(0, H / 2 + 0.05, 0.25), bevel=0.03))

# Travessa por baixo das duas estantes, com pés.
m = Model('travessa')
L = PANEL_X * 2 + COLS * CELL_X
m.add(box('travessa', L, 0.2, 0.2, surf('wood', '#6b4a2a'), bevel=0.03))
for x in (-L / 2 + 0.3, -0.0, L / 2 - 0.3):
    m.add(box('pe', 0.2, 1.3, 0.2, surf('wood', '#6b4a2a', along='y'), at=(x, -0.65, 0), bevel=0.03))

# Molduras dos jogadores (quatro tamanhos, para não ficarem por cima umas das outras); cor: slot a.
for i in range(4):
    inset = 0.04 + i * 0.07
    w, h = CELL_X - inset * 2, CELL_Y - inset * 2
    m = Model(f'moldura_{i}')
    for bw, bh, x, y in ((w, 0.07, 0, h / 2), (w, 0.07, 0, -h / 2), (0.07, h, -w / 2, 0), (0.07, h, w / 2, 0)):
        m.add(box('barra', bw, bh, 0.05, C, at=(x, y, 0), bevel=0.02), cast=False)
    for sx in (-1, 1):
        for sy in (-1, 1):
            m.add(sphere('canto', 0.06, C, seg=10, rings=6, at=(sx * w / 2, sy * h / 2, 0.01)), cast=False)

# Círculo de quem encontrou a diferença (cor: slot a).
m = Model('circulo')
m.add(torus('circulo', 0.5, 0.06, C, seg=40, tseg=8), cast=False)

export('diferencas')
