"""«Hambúrguer Gigante» (minigames/BurgerStack.ts): ingredientes, mesa e prato com o pão de baixo."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403

reset()
R = 0.5
TABLE_Y = 1
# Espessuras do jogo (a pilha soma estas alturas): não mudar.
THICK = {'patty': 0.17, 'cheese': 0.06, 'lettuce': 0.07, 'tomato': 0.08, 'onion': 0.07}

# Carne: disco grosso com bordas irregulares e marcas da grelha. Origem em baixo.
h = THICK['patty']
m = Model('carne')
p = lathe('carne', [(0, 0), (R * 0.98, 0), (R * 1.03, h * 0.25), (R * 1.04, h * 0.6), (R * 1.0, h * 0.92), (R * 0.9, h), (0, h)], toon('#6b3a1f'), seg=28)
noise(p, 0.012, 7, seed=3)
m.add(p)
for i in range(4):
    m.add(box('grelha', R * 1.5, 0.012, 0.04, toon('#3d1f0e'), at=(0, h + 0.002, -0.3 + i * 0.2), rot=(0, 0.5, 0), bevel=0), cast=False)

# Queijo: fatia quadrada (rodada 45°) com os cantos a derreter para baixo.
h = THICK['cheese']
m = Model('queijo')
c = box('queijo', R * 1.6, h, R * 1.6, toon('#ffd23f'), at=(0, h / 2, 0), rot=(0, PI / 4, 0), bevel=0.015)
m.add(c)
for i in range(4):
    a = PI / 4 + TAU * i / 4 + PI / 4
    d = R * 1.6 * 0.68
    m.add(capsule('pingo', 0.05, 0.06, toon('#ffd23f'), seg=8, at=(math.cos(a) * d, h * 0.2 - 0.03, math.sin(a) * d)), cast=False)

# Alface: folha ondulada maior que a carne.
h = THICK['lettuce']
m = Model('alface')
lf = cyl('alface', R * 1.15, R * 1.1, h, toon('#4fb548'), seg=40, at=(0, h / 2, 0), rings=2)
deform(lf, lambda x, y, z: (x, y + (0.03 * math.sin(10 * math.atan2(z, x)) if math.hypot(x, z) > R * 0.9 else 0), z))
m.add(lf)
m.add(cyl('nervura', R * 0.7, R * 0.7, h + 0.004, toon('#7ad46a'), seg=24, at=(0, h / 2, 0)), cast=False)

# Tomate: rodela com a polpa clara e as sementes.
h = THICK['tomato']
m = Model('tomate')
m.add(cyl('tomate', R * 0.9, R * 0.9, h, toon('#e8333c'), seg=28, at=(0, h / 2, 0), bevel=0.012))
m.add(cyl('polpa', R * 0.72, R * 0.72, h + 0.004, toon('#ff6b6b'), seg=28, at=(0, h / 2, 0)), cast=False)
for i in range(6):
    a = TAU * i / 6
    m.add(sphere('semente', 0.035, toon('#ffe9a8'), seg=6, rings=4, at=(math.cos(a) * R * 0.42, h + 0.002, math.sin(a) * R * 0.42), scale=(1.4, 0.4, 0.8)), cast=False)

# Cebola: dois anéis (um dentro do outro), deitados.
h = THICK['onion']
m = Model('cebola')
m.add(torus('cebola', R * 0.75, h / 2, toon('#f0e6ff'), seg=28, tseg=8, at=(0, h / 2, 0), rot=(PI / 2, 0, 0)))
m.add(torus('cebola2', R * 0.48, h / 2 * 0.8, toon('#e6d6ff'), seg=24, tseg=8, at=(0, h * 0.4, 0), rot=(PI / 2, 0, 0)), cast=False)

# Mesa (1.8 × 1 × 1.2), origem no chão: tampo de madeira, pernas e prateleira.
m = Model('mesa')
WOOD = surf('wood', '#b8743f')
m.add(box('tampo', 1.8, 0.12, 1.2, WOOD, at=(0, TABLE_Y - 0.06, 0), bevel=0.03), receive=True)
for sx in (-0.78, 0.78):
    for sz in (-0.48, 0.48):
        m.add(box('perna', 0.12, TABLE_Y - 0.12, 0.12, surf('wood', '#8a5530', along='y'), at=(sx, (TABLE_Y - 0.12) / 2, sz), bevel=0.02))
m.add(box('prateleira', 1.6, 0.06, 1.0, WOOD, at=(0, 0.25, 0), bevel=0.015), receive=True)
m.add(box('aba', 1.7, 0.12, 0.04, surf('wood', '#8a5530'), at=(0, TABLE_Y - 0.18, 0.56), bevel=0.01))
# Frascos de molho na prateleira.
for x, c in ((-0.5, '#e8333c'), (-0.3, '#ffd23f')):
    m.add(cyl('frasco', 0.06, 0.07, 0.24, toon(c), seg=12, at=(x, 0.4, 0), bevel=0.02), cyl('bico', 0.0, 0.03, 0.08, toon(c), seg=8, at=(x, 0.56, 0)))

# Prato com o pão de baixo (origem no tampo da mesa).
m = Model('prato')
m.add(lathe('prato', [(0, 0), (R * 1.3, 0), (R * 1.5, 0.05), (R * 1.48, 0.06), (R * 1.25, 0.025), (0, 0.025)], toon('#f4f1ea'), seg=28))
m.add(lathe('pao', [(0, 0.06), (R, 0.06), (R * 1.05, 0.12), (R * 1.04, 0.2), (R * 0.95, 0.24), (0, 0.24)], toon('#d9933f'), seg=28))

export('hamburgueres')
