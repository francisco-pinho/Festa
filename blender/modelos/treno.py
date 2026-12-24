"""«Bobsleigh» (minigames/Bobsled.ts): trenó para 1 a 9 tripulantes e a faixa da meta."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403

reset()
W = 3.2

# Trenó: casco achatado (cápsula 0.7 de raio, como antes) na cor da equipa (slot a), patins de aço,
# para-choques e pegas. Comprimento cresce com a tripulação. Origem: assento (y = 0 nos patins).
STEEL = toon('#d9dde3')
CUT = 0.12
for n in range(1, 10):
    m = Model(f'treno_{n}')
    length = 1.2 + n * 0.9
    # Casco com o nariz fechado e o resto aberto em cima (convés a CUT do eixo), onde vai a tripulação.
    # No casco deitado, o y local é o comprimento (−y é a frente) e o −z local a vertical.
    half = length / 2
    cap = [(0.7 * math.cos(PI / 2 * k / 6), 0.7 * math.sin(PI / 2 * k / 6)) for k in range(1, 7)]
    prof = [(r, -half - y) for r, y in reversed(cap)] + [(0.7, -half), (0.7, -half + 0.16), (0.7, half)] + [(r, half + y) for r, y in cap]
    prof[0], prof[-1] = (0, prof[0][1]), (0, prof[-1][1])
    body = lathe('casco', prof, team('a'), seg=28, smooth=40)
    deform(body, lambda x, y, z: (x, y, max(z * 0.55, -CUT) if y > -half + 0.1 else z * 0.55))
    m.add(place(body, at=(0, 0.35, 0), rot=(PI / 2, 0, 0)))
    # Fundo escuro e rebordo almofadado do convés.
    m.add(box('fundo', 1.12, 0.03, length + 0.5, toon('#2b2b33'), at=(0, 0.35 + CUT + 0.005, 0.2), bevel=0.01), cast=False)
    rim = [(sx * 0.62, 0.36 + CUT, z) for sx, z in ((-1, -half + 0.2), (-1, half + 0.1))]
    back = [(0.62 * math.cos(PI - PI * k / 8), 0.36 + CUT, half + 0.1 + 0.5 * math.sin(PI * k / 8)) for k in range(1, 8)]
    m.add(tube('almofada', rim + back + [(-x, y, z) for x, y, z in reversed(rim)], 0.055, toon('#ffffff'), seg=10))
    # Duas faixas brancas no nariz.
    for z in (0.02, -0.3):
        band = torus('faixa', math.sqrt(0.49 - min(z, 0) ** 2) - 0.005, 0.04, toon('#ffffff'), seg=32, tseg=6, at=(0, 0, 0))
        deform(band, lambda x, y, zz: (x, y * 0.55, zz))
        m.add(place(band, at=(0, 0.35, -half + z)), cast=False)

    rl = 2.4 + n * 0.9
    for sx in (-0.45, 0.45):
        m.add(box('patim', 0.1, 0.1, rl, STEEL, at=(sx, 0, 0), bevel=0.03))
        # Ponta dobrada para cima à frente (−z é a frente: a descida vai para −z).
        m.add(tube('ponta', [(sx, 0, -rl / 2 + 0.02), (sx, 0.06, -rl / 2 - 0.18), (sx, 0.25, -rl / 2 - 0.26), (sx, 0.42, -rl / 2 - 0.18)], 0.05, STEEL, seg=8))
        for k in range(n + 1):
            z = -length / 2 + (length * k) / max(1, n)
            m.add(box('perna', 0.08, 0.28, 0.08, toon('#8a8a99'), at=(sx, 0.12, z * 0.85), bevel=0.02), cast=False)
    # Para-choques à frente e pegas atrás (para empurrar).
    m.add(torus('parachoques', 0.55, 0.06, toon('#2b2b33'), seg=24, tseg=8, at=(0, 0.35, -length / 2 - 0.55), rot=(PI / 2, 0, 0), arc=PI))
    for sx in (-0.62, 0.62):
        m.add(tube('pega', [(sx, 0.45, length / 2 + 0.1), (sx * 1.05, 0.75, length / 2 + 0.55), (sx * 1.05, 0.95, length / 2 + 0.6)], 0.035, STEEL, seg=8), cast=False)

# Meta da KayKit (faixa aos quadrados e dois postes até ao chão). Origem na faixa, a 3 m do chão.
m = Model('meta')
m.add(kaykit('kaykit-platformer/signage_finish', fit=(W + 1.9, 3.75, 0.5), at=(0, -3.15, 0)))

export('treno')
