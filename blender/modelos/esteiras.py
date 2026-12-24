"""«Passadeira das Bombas» (minigames/ConveyorBombs.ts): passadeira, risca, calha e faísca."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403

reset()
LEN = 9

# Passadeira (origem no meio do tapete, ao nível do chão do jogo; o tapete fica a y = 0.4):
# tapete de borracha, rolos nas pontas, rebordos de metal e pés.
m = Model('passadeira')
RUBBER = surf('rubber', '#3a3150', along='z')
METAL = surf('metal', '#9aa3ad', along='z')
m.add(box('tapete', 1.6, 0.3, LEN, RUBBER, at=(0, 0.4, 0), bevel=0.06), receive=True)
for z in (-LEN / 2, LEN / 2):
    m.add(cyl('rolo', 0.17, 0.17, 1.62, toon('#5b5f66'), seg=16, at=(0, 0.4, z), rot=(0, 0, PI / 2), bevel=0.02))
for side in (-1, 1):
    m.add(box('rebordo', 0.12, 0.5, LEN, METAL, at=(side * 0.86, 0.6, 0), bevel=0.03))
    m.add(box('friso', 0.13, 0.06, LEN + 0.02, toon('#ffd23f'), at=(side * 0.86, 0.82, 0), bevel=0.02), cast=False)
    for z in (-LEN / 2 + 0.6, 0, LEN / 2 - 0.6):
        m.add(box('pe', 0.12, 0.3, 0.12, toon('#5b5f66'), at=(side * 0.7, 0.12, z), bevel=0.02))
    for k in range(7):
        m.add(cyl('rebite', 0.03, 0.03, 0.02, toon('#d9dde3'), seg=6, at=(side * 0.925, 0.6, -LEN / 2 + 0.75 + k * 1.25), rot=(0, 0, PI / 2)), cast=False)

# Risca amarela que anda no tapete.
m = Model('risca')
m.add(box('risca', 1.5, 0.02, 0.18, toon('#ffd23f'), bevel=0.008), cast=False)

# Calha lá em cima (1 m de largura; o jogo estica em x): caixa pintada com bordas e riscas de aviso.
m = Model('calha')
m.add(box('calha', 1.0, 0.5, 1.2, surf('paint', '#ff6b7a'), bevel=0.05))
m.add(box('borda', 1.0, 0.12, 0.08, toon('#ffd23f'), at=(0, 0.3, 0.58), bevel=0.02), cast=False)
m.add(box('borda', 1.0, 0.12, 0.08, toon('#ffd23f'), at=(0, 0.3, -0.58), bevel=0.02), cast=False)

# Faísca do rastilho (material: slot a, o jogo fá-la piscar).
m = Model('faisca')
m.add(ico('faisca', 0.1, team('a'), sub=2), cast=False)
for i in range(6):
    a = TAU * i / 6
    m.add(cone('raio', 0.03, 0.14, team('a'), seg=5, at=(math.cos(a) * 0.11, math.sin(a) * 0.11, 0), rot=(0, 0, a - PI / 2)), cast=False)

export('esteiras')
