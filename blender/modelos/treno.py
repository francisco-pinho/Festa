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
for n in range(1, 10):
    m = Model(f'treno_{n}')
    length = 1.2 + n * 0.9
    body = capsule('casco', 0.7, length, team('a'), seg=24, at=(0, 0.35, 0), rot=(PI / 2, 0, 0))
    # Achatado na vertical (no casco deitado, o z local é a vertical).
    deform(body, lambda x, y, z: (x, y, z * 0.55))
    m.add(body)
    # Duas faixas brancas à volta do casco, à frente.
    for k in range(2):
        band = torus('faixa', 0.69, 0.035, toon('#ffffff'), seg=32, tseg=6, at=(0, 0.35, -length / 2 + 0.25 + k * 0.18))
        deform(band, lambda x, y, z: (x, y * 0.55, z))
        m.add(band, cast=False)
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

# Faixa da meta (largura W + 1, a 3 m do chão) com xadrez e dois postes até ao chão. Origem na faixa.
m = Model('meta')
BW = W + 1
m.add(box('faixa', BW, 0.5, 0.2, toon('#ffffff', e='#ffffff', ei=0.3), bevel=0.03), cast=False)
for i in range(16):
    for j in range(2):
        if (i + j) % 2:
            m.add(box('xadrez', BW / 16, 0.25, 0.21, toon('#1b1b24'), at=(-BW / 2 + (i + 0.5) * BW / 16, -0.125 + j * 0.25, 0), bevel=0), cast=False)
for sx in (-1, 1):
    m.add(
        cyl('poste', 0.08, 0.08, 3.5, surf('paint', '#e8333c'), seg=12, at=(sx * (BW / 2 + 0.1), -1.25, 0), bevel=0.01),
        sphere('bola', 0.13, toon('#ffd23f'), seg=12, rings=8, at=(sx * (BW / 2 + 0.1), 0.55, 0)),
    )

export('treno')
