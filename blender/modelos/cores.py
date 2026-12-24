"""«Chão das Cores» (minigames/ColorFloor.ts): azulejo, pedaço, cais, barra do tempo, barco a motor e ilhota."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403

reset()
N = 6
TILE = 2.3
HALF = N * TILE / 2
WOOD = '#7a5230'

# Azulejo (TILE − 0.08 de lado, 0.5 de altura), centrado; material: slot a (o jogo muda-lhe a cor).
m = Model('azulejo')
m.add(box('azulejo', TILE - 0.08, 0.5, TILE - 0.08, team('a'), bevel=0.07, segs=3), receive=True)

# Pedaço de azulejo partido: lasca irregular.
m = Model('pedaco')
s = TILE / 3 - 0.06
p = prism('pedaco', [(-s / 2, -s / 2), (s * 0.3, -s / 2), (s / 2, -s * 0.1), (s * 0.42, s / 2), (-s * 0.2, s * 0.45), (-s / 2, s * 0.1)], 0.45, team('a'), rot=(PI / 2, 0, 0), bevel=0.03)
m.add(p)

# Cais de madeira por baixo do chão: estacas, vigas, tábuas de bordo, travessas e cordas nos cantos.
m = Model('cais')
wood = surf('wood', WOOD)
dark = surf('wood', '#5c3d22')
darkZ = surf('wood', '#5c3d22', along='z')
postWood = surf('wood', WOOD, along='y')
postDark = surf('wood', '#5c3d22', along='y')
for i in range(N + 1):
    for j in range(N + 1):
        edge = i in (0, N) or j in (0, N)
        if not edge and (i + j) % 2:
            continue
        corner = i in (0, N) and j in (0, N)
        x, z = -HALF + i * TILE, -HALF + j * TILE
        y = -2.6 if corner else -3.4
        post = cyl('estaca', 0.2, 0.24, 6, postWood if (i + j) % 2 else postDark, seg=12, at=(x, y, z), bevel=0.03)
        noise(post, 0.01, 3, seed=i * 7 + j)
        m.add(post, cast=False)
        if corner:
            m.add(cyl('topo', 0.22, 0.22, 0.06, dark, seg=12, at=(x, 0.42, z), bevel=0.02), cast=False)
            for k in range(2):
                m.add(torus('corda', 0.25 + k * 0.01, 0.06, toon('#cdb38a'), seg=16, tseg=6, at=(x, 0.1 + k * 0.1, z), rot=(PI / 2, 0, 0)), cast=False)
for k in range(N + 1):
    m.add(box('viga', N * TILE + 0.4, 0.3, 0.26, wood, at=(0, -0.68, -HALF + k * TILE), bevel=0.03), cast=False)
    m.add(box('viga', 0.26, 0.3, N * TILE + 0.4, darkZ, at=(-HALF + k * TILE, -0.98, 0), bevel=0.03), cast=False)
plank = surf('wood', '#9a6b3c')
plankZ = surf('wood', '#9a6b3c', along='z')
for s in (-1, 1):
    m.add(box('bordo', N * TILE + 1.2, 0.18, 0.5, plank, at=(0, -0.05, s * (HALF + 0.25)), bevel=0.03), receive=True)
    m.add(box('bordo', 0.5, 0.18, N * TILE + 1.2, plankZ, at=(s * (HALF + 0.25), -0.05, 0), bevel=0.03), receive=True)
    for k in range(N * 3):
        x = -HALF + (k + 0.5) * TILE / 3
        m.add(cyl('prego', 0.025, 0.025, 0.02, toon('#3a3a44'), seg=6, at=(x, 0.045, s * (HALF + 0.25))), cast=False)
        m.add(cyl('prego', 0.025, 0.025, 0.02, toon('#3a3a44'), seg=6, at=(s * (HALF + 0.25), 0.045, x)), cast=False)
tilt = math.atan2(1.4, TILE * 2)
for s in (-1, 1):
    for k in range(0, N, 2):
        m.add(box('travessa', math.hypot(TILE * 2, 1.4), 0.16, 0.12, dark, at=(-HALF + (k + 1) * TILE, -1.75, s * (HALF + 0.1)), rot=(0, 0, tilt if (k // 2) % 2 else -tilt), bevel=0.02), cast=False)

# Barra do tempo (8 de largura; o jogo encolhe-a em x e muda-lhe a cor: slot a), com tampas nas pontas.
m = Model('barra')
m.part('barra', box('barra', 8, 0.35, 0.2, team('a'), bevel=0.08), cast=False)

# Barco a motor (casco 5 m ao longo de x): casco redondo na cor (slot a), convés, cabine, telhado (slot a).
m = Model('barco_motor')
hull = lathe('casco', [(0, -2.5), (0.6, -2.45), (0.95, -1.9), (1.0, -0.5), (1.0, 2.2), (0.85, 2.5), (0, 2.5)], team('a'), seg=20, rot=(0, 0, PI / 2), smooth=60)
# Fundo redondo: só a metade de baixo (no casco deitado, o x local é a vertical).
deform(hull, lambda x, y, z: (min(x, 0.0), y, z * 0.9))
m.add(hull, cast=False)
m.add(box('conves', 5, 0.12, 1.8, surf('planks', '#b88a55'), at=(0, 0.02, 0), bevel=0.03), cast=False)
m.add(box('borda', 5.1, 0.12, 0.1, toon('#f4f4f4'), at=(0, 0.12, 0.88), bevel=0.03), box('borda', 5.1, 0.12, 0.1, toon('#f4f4f4'), at=(0, 0.12, -0.88), bevel=0.03), cast=False)
m.add(box('cabine', 1.6, 1, 1.3, toon('#f4f4f4'), at=(-0.4, 0.55, 0), bevel=0.06), cast=False)
for z in (0.66, -0.66):
    m.add(box('janela', 1.1, 0.35, 0.02, toon('#5fb4e8', e='#5fb4e8', ei=0.2), at=(-0.4, 0.7, z), bevel=0), cast=False)
m.add(box('telhado', 1.9, 0.12, 1.5, team('a'), at=(-0.4, 1.1, 0), bevel=0.04), cast=False)
m.add(cyl('chamine', 0.1, 0.12, 0.4, toon('#2b2b33'), seg=10, at=(-0.9, 1.35, 0)), cast=False)
for x in (1.2, 1.8):
    m.add(torus('boia', 0.18, 0.06, toon('#ff3b5c'), seg=14, tseg=6, at=(x, 0.35, 0.9)), cast=False)

# Ilhota lá longe (esfera de raio 1; o jogo estica-a) e a praia à volta (cilindro de raio 1, 0.4 de altura).
m = Model('ilhota')
hill = sphere('monte', 1, team('a'), seg=28, rings=14)
noise(hill, 0.07, 2.2, seed=4)
m.add(hill, cast=False)
for i in range(5):
    a = TAU * i / 5 + 0.3
    m.add(cone('arvore', 0.08, 0.3, toon('#2f6b34'), seg=6, at=(math.cos(a) * 0.45, 0.95 - 0.1 * (i % 2), math.sin(a) * 0.45)), cast=False)
m = Model('praia')
sand = cyl('praia', 1, 1, 0.4, toon('#e8d6a0'), seg=32, bevel=0.1, rings=2)
noise(sand, 0.03, 3, seed=2)
m.add(sand, cast=False)

export('cores')
