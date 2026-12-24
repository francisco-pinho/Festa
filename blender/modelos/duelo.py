"""«Duelo das Bananas» (minigames/QuickDraw.ts): banana esborrachada, pistola de bandeira,
estrado e mastro. A banana inteira é a de frutas.py."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403

reset()
FLOOR = 0.25

# Banana esborrachada (virada para +z, centrada): polpa e quatro tiras de casca abertas.
m = Model('esborrachada')
m.add(sphere('polpa', 0.16, toon('#fff3b0'), seg=12, rings=8, scale=(1, 0.85, 0.35)), cast=False)
for i in range(4):
    a = i / 4 * TAU + 0.4
    peel = sphere('casca', 0.1, toon('#ffd93b'), seg=10, rings=6, scale=(0.7, 2.1, 0.3), at=(math.sin(a) * 0.2, math.cos(a) * 0.2, -0.02), rot=(0, 0, -a))
    m.add(peel, cast=False)
    m.add(sphere('ponta', 0.025, toon('#4a2f18'), seg=6, rings=4, at=(math.sin(a) * 0.4, math.cos(a) * 0.4, -0.02)), cast=False)

# Pistola de bandeira (origem no punho da mão; cano para +y): corpo, cano, boca dourada,
# coronha, gatilho e mira. A bandeira (mastro e pano) é feita no jogo (o pano ondula).
m = Model('pistola')
METAL = toon('#3b3f4a')
m.add(box('corpo', 0.14, 0.3, 0.13, METAL, at=(0, 0.12, 0), bevel=0.03))
m.add(cyl('cano', 0.045, 0.05, 0.4, METAL, seg=12, at=(0, 0.45, 0), bevel=0.01))
m.add(torus('boca', 0.05, 0.016, toon('#c9a227'), seg=14, tseg=6, at=(0, 0.65, 0), rot=(PI / 2, 0, 0)))
m.add(box('coronha', 0.11, 0.26, 0.1, toon('#8a5a2b'), at=(0, -0.04, -0.11), rot=(0.5, 0, 0), bevel=0.03))
m.add(torus('guarda', 0.05, 0.012, METAL, seg=12, tseg=4, at=(0, 0.02, -0.07), rot=(0, PI / 2, 0)), cast=False)
m.add(box('gatilho', 0.02, 0.06, 0.02, toon('#c9a227'), at=(0, 0.03, -0.06), bevel=0.005), cast=False)
m.add(box('mira', 0.03, 0.05, 0.03, METAL, at=(0, 0.6, -0.05), bevel=0.01), cast=False)

# Estrado (no lugar, origem no chão): tábuas, orla da frente e púlpito do árbitro com degrau.
m = Model('estrado')
m.add(box('tabuado', 13.6, FLOOR, 5.2, surf('planks', '#a8743f'), at=(0, FLOOR / 2, -1), bevel=0.02), cast=False, receive=True)
TRIM = surf('wood', '#6b4524')
m.add(box('orla', 13.9, FLOOR + 0.06, 0.18, TRIM, at=(0, (FLOOR + 0.06) / 2, 1.65), bevel=0.02), cast=False)
for sx in (-1, 1):
    m.add(box('orla', 0.18, FLOOR + 0.06, 5.4, TRIM, at=(sx * 6.86, (FLOOR + 0.06) / 2, -1), bevel=0.02), cast=False)
m.add(box('pulpito', 1.4, 0.4, 1.1, surf('planks', '#8a5a2b'), at=(0, FLOOR + 0.2, -2.6), bevel=0.03), receive=True)
m.add(box('degrau', 0.8, 0.2, 0.3, surf('planks', '#8a5a2b'), at=(0, FLOOR + 0.1, -1.9), bevel=0.02), receive=True)
m.add(box('friso', 1.42, 0.06, 1.12, toon('#ffd23f'), at=(0, FLOOR + 0.37, -2.6), bevel=0.01), cast=False)

# Mastro de madeira (origem no chão, 4 de altura) com bola em cima.
m = Model('mastro')
m.add(cyl('mastro', 0.08, 0.1, 4, surf('wood', '#6b4524', along='y'), seg=10, at=(0, 2, 0)))
m.add(sphere('bola', 0.12, toon('#ffd23f'), seg=10, rings=8, at=(0, 4.05, 0)))

export('duelo')
