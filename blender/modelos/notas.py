"""«Notas no Ar» (minigames/CatchyTunes.ts): colcheias (boa, grande, má) e o teclado à volta do palco."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403

reset()
R = 8.5


def note(name, color, emissive, ei, spikes=False):
    m = Model(name)
    mat = toon(color, e=emissive, ei=ei)
    head = sphere('cabeca', 0.32, mat, seg=20, rings=14, rot=(0, 0, 0.35), scale=(1.25, 0.9, 0.9))
    m.add(head)
    m.add(cyl('haste', 0.05, 0.05, 1.1, mat, seg=10, at=(0.33, 0.55, 0)))
    # Bandeirinha curva a sair do topo da haste.
    m.add(tube('bandeira', [(0.33, 1.08, 0), (0.48, 0.98, 0), (0.6, 0.82, 0), (0.62, 0.66, 0), (0.55, 0.52, 0)], 0.055, mat, seg=8))
    # Brilho na cabeça.
    m.add(sphere('brilho', 0.08, toon('#ffffff', e='#ffffff', ei=0.5), seg=8, rings=6, at=(-0.12, 0.12, 0.24), scale=(1.4, 0.8, 0.5)), cast=False)
    if spikes:
        for i in range(7):
            a = TAU * i / 7
            m.add(cone('espinho', 0.07, 0.25, toon('#2b2733'), seg=6, at=(math.cos(a) * 0.38, math.sin(a) * 0.3, 0), rot=(0, 0, a - PI / 2)))
        # Olhos zangados.
        for sx in (-0.12, 0.1):
            m.add(sphere('olho', 0.05, toon('#ffffff'), seg=8, rings=6, at=(sx, 0.04, 0.27)), cast=False)
            m.add(box('sobrolho', 0.12, 0.025, 0.03, toon('#1b1033'), at=(sx, 0.12, 0.28), rot=(0, 0, -0.5 if sx < 0 else 0.5), bevel=0), cast=False)


note('nota_boa', '#ffd23f', '#ffd23f', 0.25)
note('nota_grande', '#4cd964', '#4cd964', 0.25)
note('nota_ma', '#5b3a8a', '#ff2a5a', 0.35, spikes=True)

# Teclado de piano à volta do palco: 56 teclas em círculo (raio R + 1.2), pretas mais altas.
m = Model('teclado')
WHITE = toon('#ffffff')
BLACK = toon('#1b1033')
keys = 56
for i in range(keys):
    a = TAU * i / keys
    black = (i % 12) in (1, 3, 6, 8, 10)
    r = R + 1.2
    if black:
        k = box('tecla', 0.5, 0.5, 1, BLACK, at=(math.cos(a) * r, 0.05, math.sin(a) * r), rot=(0, -a, 0), bevel=0.06)
    else:
        k = box('tecla', 0.48, 0.3, 1, WHITE, at=(math.cos(a) * r, -0.05, math.sin(a) * r), rot=(0, -a, 0), bevel=0.04)
    m.add(k)

export('notas')
