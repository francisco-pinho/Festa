"""«Escolhe a Porta» (minigames/GhostHall.ts): fantasma, parede, portal e porta."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403

reset()
DOORS = (-3.4, 0, 3.4)

# Fantasma de lençol (origem no chão, 2.25 de altura): cabeça redonda, saia larga com bainha
# ondulada, bracinhos, olhos com brilho, boca e bochechas.
m = Model('fantasma')
SHEET = toon('#f4f1ff', e='#8a7aff', ei=0.25)
prof = []
for i in range(9):
    a = PI / 2 - (PI / 2) * i / 8
    prof.append((0.75 * math.cos(a), 1.5 + 0.75 * math.sin(a)))
for i in range(1, 7):
    t = i / 6
    prof.append((0.75 + 0.15 * t ** 1.5, 1.5 - 1.5 * t))
prof += [(0.84, 0.06), (0.6, 0.25), (0, 0.4)]
prof[0] = (0, prof[0][1])
body = lathe('lencol', prof, SHEET, seg=28, smooth=60)
deform(body, lambda x, y, z: (x, y + (math.sin(math.atan2(z, x) * 7) * 0.08 if y < 0.3 else 0), z))
m.add(body)
for sx in (-1, 1):
    m.add(sphere('braco', 0.2, SHEET, seg=12, rings=8, scale=(1.2, 0.7, 0.8), at=(sx * 0.8, 1.05, 0.15), rot=(0, 0, sx * -0.5)))
INK = toon('#1b1033')
for sx in (-1, 1):
    m.add(sphere('olho', 0.12, INK, seg=10, rings=8, scale=(1, 1.5, 0.6), at=(sx * 0.26, 1.6, 0.68)), cast=False)
    m.add(sphere('brilho', 0.035, toon('#ffffff'), seg=6, rings=4, at=(sx * 0.26 + 0.04, 1.68, 0.75)), cast=False)
    m.add(sphere('bochecha', 0.09, toon('#ffb3c8'), seg=8, rings=6, scale=(1.2, 0.7, 0.4), at=(sx * 0.42, 1.36, 0.6)), cast=False)
m.add(sphere('boca', 0.16, INK, seg=12, rings=8, scale=(1, 1.3, 0.5), at=(0, 1.2, 0.72)), cast=False)

# Parede (origem no chão, no meio; 12 x 5 x 0.4): tijolo, rodapé, cornija e candeeiros entre portas.
m = Model('parede')
m.add(box('parede', 12, 5, 0.4, surf('brick', '#4a3f5c', accent='#6b6275'), at=(0, 2.5, 0), bevel=0.02), receive=True)
TRIM = surf('wood', '#2b2236', along='x')
m.add(box('rodape', 12, 0.3, 0.12, TRIM, at=(0, 0.15, 0.24), bevel=0.02))
m.add(box('cornija', 12.2, 0.25, 0.3, TRIM, at=(0, 4.9, 0.12), bevel=0.04))
IRON = toon('#2b2236')
FLAME = toon('#ffd27a', e='#ffb347', ei=1.2)
for x in (-1.7, 1.7, -5.2, 5.2):
    m.add(box('suporte', 0.08, 0.3, 0.3, IRON, at=(x, 2.9, 0.33), bevel=0.02))
    m.add(cyl('prato', 0.14, 0.08, 0.06, IRON, seg=12, at=(x, 3.05, 0.45)))
    m.add(cyl('vela', 0.05, 0.05, 0.22, toon('#f4ead2'), seg=8, at=(x, 3.19, 0.45)))
    m.add(sphere('chama', 0.05, FLAME, seg=8, rings=6, scale=(1, 1.8, 1), at=(x, 3.37, 0.45)), cast=False)

# Portal (origem no chão, no meio da porta, junto à parede): vão escuro, ombreiras, padieira e fecho.
m = Model('portal')
m.add(box('vao', 1.9, 3, 0.1, toon('#120c1f'), at=(0, 1.5, 0.16), bevel=0), cast=False)
FR = surf('wood', '#2b2236', along='y')
for sx in (-1, 1):
    m.add(box('ombreira', 0.18, 3.1, 0.3, FR, at=(sx * 1.03, 1.55, 0.12), bevel=0.03))
    m.add(box('base', 0.26, 0.2, 0.36, FR, at=(sx * 1.03, 0.1, 0.12), bevel=0.03))
m.add(box('padieira', 2.5, 0.3, 0.34, FR, at=(0, 3.2, 0.12), bevel=0.04))
m.add(prism('fecho', [(-0.16, 0), (0.16, 0), (0.22, 0.38), (-0.22, 0.38)], 0.38, surf('stone', '#8a7f99'), at=(0, 3.08, 0.14), bevel=0.02))

# Porta (origem na dobradiça; 1.84 x 2.95): tábuas na cor da sala (slot a), travessas, dobradiças,
# puxador e postigo.
m = Model('porta')
m.add(box('painel', 1.84, 2.95, 0.12, team('a'), at=(0.92, 1.5, 0), bevel=0.02))
BAND = toon('#3a3346')
for y in (0.55, 2.45):
    m.add(box('travessa', 1.7, 0.16, 0.04, BAND, at=(0.95, y, 0.07), bevel=0.01))
    m.add(cyl('dobradica', 0.05, 0.05, 0.3, BAND, seg=8, at=(0.0, y, 0.0)))
m.add(sphere('puxador', 0.09, toon('#ffd23f'), seg=10, rings=8, at=(1.6, 1.4, 0.1)))
m.add(box('espelho', 0.1, 0.26, 0.02, toon('#c9a24a'), at=(1.6, 1.38, 0.065), bevel=0.01), cast=False)
m.add(box('postigo', 0.5, 0.36, 0.03, toon('#120c1f'), at=(0.92, 2.1, 0.065), bevel=0.01), cast=False)
for k in range(2):
    m.add(box('grade', 0.04, 0.36, 0.05, BAND, at=(0.8 + k * 0.24, 2.1, 0.07), bevel=0), cast=False)

export('fantasmas')
