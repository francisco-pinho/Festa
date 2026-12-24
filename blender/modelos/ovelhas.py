"""«Conta as Ovelhas» (minigames/CountSheep.ts): ovelha branca e preta (pernas «perna» mexem)."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403

reset()


def sheep(name, wool_c, skin_c):
    """Ovelha (origem no chão, frente para +x): lã fofa, cabeça, orelhas, olhos e quatro pernas."""
    m = Model(name)
    wool = toon(wool_c)
    skin = toon(skin_c)
    body = sphere('corpo', 0.65, wool, seg=24, rings=16, at=(0, 0.9, 0), scale=(1.25, 0.9, 0.9))
    m.add(body)
    # Lã fofa: bolinhas por cima e dos lados.
    k = 0
    for ring, (rx, rz, y, n, r) in enumerate(((0.55, 0.4, 1.15, 7, 0.32), (0.75, 0.5, 0.85, 9, 0.26))):
        for i in range(n):
            a = TAU * i / n + ring * 0.3
            m.add(ico('la', r, wool, sub=2, at=(math.cos(a) * rx, y + math.sin(i * 1.7) * 0.06, math.sin(a) * rz)))
            k += 1
    m.add(ico('la_topo', 0.3, wool, sub=2, at=(0.2, 1.38, 0)), ico('la_cauda', 0.18, wool, sub=2, at=(-0.85, 1.0, 0)))
    m.add(sphere('cabeca', 0.28, skin, seg=18, rings=12, at=(0.85, 1.05, 0), scale=(1, 1.1, 0.95)))
    m.add(sphere('focinho', 0.17, skin, seg=14, rings=10, at=(1.05, 0.95, 0), scale=(1, 0.8, 0.9)))
    m.add(ico('franja', 0.17, wool, sub=2, at=(0.82, 1.3, 0)))
    for s in (-1, 1):
        m.add(sphere('orelha', 0.12, skin, seg=10, rings=6, at=(0.78, 1.18, s * 0.3), rot=(s * 0.6, 0, 0), scale=(0.6, 0.35, 1.2)))
        m.add(sphere('olho', 0.065, toon('#ffffff'), seg=10, rings=8, at=(1.07, 1.14, s * 0.14)), cast=False)
        m.add(sphere('pupila', 0.035, toon('#111111'), seg=8, rings=6, at=(1.125, 1.14, s * 0.14)), cast=False)
    for lx, lz in ((0.45, 0.3), (0.45, -0.3), (-0.45, 0.3), (-0.45, -0.3)):
        leg = cyl('perna', 0.08, 0.07, 0.6, skin, seg=10, at=(lx, 0.3, lz))
        hoof = cyl('casco', 0.085, 0.09, 0.08, toon('#1b1b24'), seg=10, at=(lx, 0.04, lz), bevel=0.015)
        m.part('perna', leg, hoof, pivot=(lx, 0.6, lz))


sheep('ovelha_branca', '#f7f5ef', '#3a3340')
sheep('ovelha_preta', '#2b2733', '#151218')

export('ovelhas')
