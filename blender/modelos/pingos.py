"""«Gotas no Balde» (minigames/BigDripper.ts): balde, cano com bicas, suporte e gota."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403

reset()
HX = 8
PIPE_Y = 8

# Balde (origem no fundo): paredes com espessura, aro enrolado, asa e reforços. A água é a peça
# «agua» (disco, o jogo sobe-a e escala-a).
m = Model('balde')
ZINC = toon('#9aa6b2')
m.add(lathe('balde', [(0, 0.0), (0.32, 0.0), (0.42, 0.5), (0.395, 0.5), (0.3, 0.03), (0, 0.03)], ZINC, seg=28, smooth=40))
m.add(torus('aro', 0.42, 0.03, toon('#7a8693'), seg=32, tseg=8, at=(0, 0.5, 0), rot=(PI / 2, 0, 0)), cast=False)
for y, r in ((0.15, 0.352), (0.35, 0.392)):
    m.add(torus('reforco', r, 0.012, toon('#7a8693'), seg=32, tseg=6, at=(0, y, 0), rot=(PI / 2, 0, 0)), cast=False)
for s in (-1, 1):
    m.add(cyl('orelha', 0.04, 0.04, 0.03, toon('#7a8693'), seg=10, at=(s * 0.42, 0.44, 0), rot=(0, 0, PI / 2)), cast=False)
m.add(torus('asa', 0.42, 0.012, toon('#5b5f66'), seg=24, tseg=6, at=(0, 0.44, 0), arc=PI), cast=False)
m.part('agua', disc('agua', 0.4, toon('#3fa7ff', e='#1d6b8a', ei=0.3), seg=28), cast=False)

# Cano ao comprido (em x, comprimento HX*2+2) com as bicas em x = −6, −2, 2, 6. Origem no eixo do cano.
m = Model('cano')
PIPE = surf('metal', '#7d8a96')
L = HX * 2 + 2
m.add(cyl('cano', 0.14, 0.14, L, PIPE, seg=16, rot=(0, 0, PI / 2), bevel=0.01), cast=False)
for x in (-L / 2 + 0.05, -4, 0, 4, L / 2 - 0.05):
    m.add(cyl('junta', 0.17, 0.17, 0.12, toon('#5b6773'), seg=16, at=(x, 0, 0), rot=(0, 0, PI / 2), bevel=0.02), cast=False)
for x in (-6, -2, 2, 6):
    m.add(
        cyl('bica', 0.09, 0.12, 0.35, PIPE, seg=12, at=(x, -0.2, 0), bevel=0.01),
        torus('bica_aro', 0.1, 0.02, toon('#5b6773'), seg=16, tseg=6, at=(x, -0.37, 0), rot=(PI / 2, 0, 0)),
        cast=False,
    )

# Suporte: poste até aos canos e trave em z (8 m), com braçadeiras. Origem no chão.
m = Model('suporte')
m.add(
    cyl('poste', 0.18, 0.18, PIPE_Y + 0.4, PIPE, seg=16, at=(0, (PIPE_Y + 0.4) / 2, 0), bevel=0.02),
    cyl('pe', 0.32, 0.38, 0.25, toon('#3a3a4a'), seg=16, at=(0, 0.125, 0), bevel=0.03),
    box('trave', 0.25, 0.25, 8, PIPE, at=(0, PIPE_Y + 0.25, 0), bevel=0.03),
)
for z in (-3.6, 0, 3.6):
    m.add(box('bracadeira', 0.4, 0.34, 0.34, toon('#5b6773'), at=(0, PIPE_Y + 0.25, z), bevel=0.06), cast=False)
for z in (-2.5, 2.5):
    m.add(box('escora', 0.12, 2.4, 0.12, PIPE, at=(0, PIPE_Y - 0.8, z * 0.5), rot=(-0.5 * (1 if z > 0 else -1), 0, 0), bevel=0.02))

# Gota (raio 0.2, centrada): redonda em baixo, bico em cima. Material: slot a (o do jogo).
m = Model('gota')
prof = [(0, -0.2)]
for i in range(1, 9):
    a = -PI / 2 + (PI / 2) * i / 8
    prof.append((0.2 * math.cos(a), 0.2 * math.sin(a)))
prof += [(0.15, 0.1), (0.08, 0.2), (0.02, 0.27), (0, 0.29)]
m.add(lathe('gota', prof, team('a'), seg=16, smooth=180), cast=False)

export('pingos')
