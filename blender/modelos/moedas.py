"""Moedas: a grande (roxa, «3») da Chuva de Moedas (minigames/CoinShower.ts), a normal (dourada,
estrela), a faísca do rastilho e o aro de pedra da ilha."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403

reset()
ARENA_R = 12


def star_pts(r0, r1, n=5):
    return [((r1 if i % 2 == 0 else r0) * math.cos(PI / 2 + i * PI / n), (r1 if i % 2 == 0 else r0) * math.sin(PI / 2 + i * PI / n)) for i in range(2 * n)]


def coin(name, face, rim, edge, emblem):
    """Moeda de pé (raio 0.4, espessura 0.12), faces viradas para ±z, centrada."""
    m = Model(name)
    body = cyl('corpo', 0.4, 0.4, 0.12, face, seg=40, rot=(PI / 2, 0, 0), bevel=0.02)
    m.add(body)
    # Borda serrilhada.
    m.add(cyl('borda', 0.405, 0.405, 0.09, edge, seg=48, rot=(PI / 2, 0, 0), smooth=0), cast=False)
    for s in (-1, 1):
        m.add(torus('aro', 0.345, 0.035, rim, seg=40, tseg=8, at=(0, 0, s * 0.06)), cast=False)
        emblem(m, s)
    return m


GOLD = std('#ffc928', rough=0.32, metal=0.55, e='#ffc928', ei=0.28)
GOLD_RIM = std('#e0a100', rough=0.35, metal=0.6, e='#e0a100', ei=0.2)
PURPLE = std('#a24ae0', rough=0.32, metal=0.55, e='#a24ae0', ei=0.28)


def three(m, s):
    rot = (0, 0 if s > 0 else PI, 0)
    m.add(text3d('tres_sombra', '3', 0.5, 0.03, toon('#3a0f60'), at=(0, -0.02, s * 0.066), rot=rot, bevel=0.012), cast=False)
    m.add(text3d('tres', '3', 0.5, 0.03, toon('#ffffff', e='#ffffff', ei=0.3), at=(0, -0.02, s * 0.08), rot=rot), cast=False)


def star(m, s):
    rot = (0, 0 if s > 0 else PI, 0)
    m.add(prism('estrela', star_pts(0.08, 0.2), 0.03, std('#fff0a0', rough=0.3, metal=0.5, e='#fff0a0', ei=0.3), at=(0, 0, s * 0.07), rot=rot, bevel=0.008), cast=False)


coin('moeda_grande', PURPLE, std('#ffd23f', rough=0.3, metal=0.6, e='#ffd23f', ei=0.3), GOLD_RIM, three)
coin('moeda', GOLD, GOLD_RIM, GOLD_RIM, star)

# Faísca do rastilho (estrela de pontas, a brilhar), centrada.
m = Model('faisca')
SPARK = toon('#ffb020', e='#ff6a00', ei=1.0)
m.add(ico('faisca', 0.1, SPARK, sub=2))
for i in range(8):
    a = TAU * i / 8
    m.add(cone('raio', 0.035, 0.16, toon('#ffe27a', e='#ffb020', ei=1.0), seg=5, at=(math.cos(a) * 0.12, math.sin(a) * 0.12, 0), rot=(0, 0, a - PI / 2)), cast=False)

# Aro de pedras à volta da ilha (raio ARENA_R + 0.6); material: slot a (a cor muda com o tema).
m = Model('aro')
m.add(torus('aro', ARENA_R + 0.6, 0.3, team('a'), seg=96, tseg=8, rot=(PI / 2, 0, 0)))
n = 64
for i in range(n):
    a = TAU * (i + 0.5) / n
    s = ico('pedra', 0.34, team('a'), sub=1, at=(math.cos(a) * (ARENA_R + 0.6), 0.02, math.sin(a) * (ARENA_R + 0.6)), rot=(0, -a, 0), scale=(0.9, 0.7, 1.4))
    noise(s, 0.05, 3, seed=i)
    m.add(s)

export('moedas')
