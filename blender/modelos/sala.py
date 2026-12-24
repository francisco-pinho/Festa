"""Sala de estar do ecrã inicial (stages/livingRoom.ts): a lareira de tijolo (com as chamas
chama_0..6, que o jogo faz tremer; origem de cada uma na base), o quadro do QR (o QR é posto pelo
jogo à frente, em z 0.055, com 1.7 x 1.7) e o móvel da TV (corpo com 1 de fundo e a frente em z 0,
que o jogo estica até ao fundo da TV; as portas à parte, sem esticar)."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403

reset()

# ── Lareira ─────────────────────────────────────────────
# Corpo de 4.2 x 4.6 x 1.2 (fundo em z -0.6, encostado à parede), boca de 2.4 x 2 ao meio, em baixo.
m = Model('lareira')
BRICK = surf('brick', '#b05c42')
SOOT = toon('#1a1210')
WOOD = toon('#6b4524')
HEARTH = toon('#8f8a80')
for sx in (-1, 1):
    m.add(box('pilar', 0.9, 4.6, 1.2, BRICK, at=(sx * 1.65, 2.3, 0), bevel=0.02), receive=True)
m.add(box('lintel', 2.4, 2.5, 1.2, BRICK, at=(0, 3.35, 0), bevel=0.02), receive=True)
m.add(box('chamine', 2.6, 4.4, 0.9, BRICK, at=(0, 6.8, -0.15), bevel=0.02))
m.add(box('rebordo', 2.8, 0.14, 1.0, BRICK, at=(0, 4.67, -0.1), bevel=0.02))
# Arco de tijolo por cima da boca, a sair um pouco da frente.
m.add(torus('arco', 1.2, 0.18, BRICK, seg=16, tseg=6, arc=PI, at=(0, 2.05, 0.62)))
# Por dentro da boca: fuligem nas paredes, no teto e no fundo.
m.add(box('fundo', 2.4, 2.0, 0.4, SOOT, at=(0, 1.1, -0.4), bevel=0), cast=False)
for sx in (-1, 1):
    m.add(box('lado', 0.04, 2.0, 0.8, SOOT, at=(sx * 1.18, 1.1, 0.2), bevel=0), cast=False)
m.add(box('teto', 2.4, 0.04, 0.8, SOOT, at=(0, 2.08, 0.2), bevel=0), cast=False)
m.add(box('chao', 2.4, 0.1, 0.8, SOOT, at=(0, 0.05, 0.2), bevel=0), cast=False)
# Lenha e cães de ferro.
LOG = toon('#5a3a1e')
for x, rz in ((-0.4, 0.25), (0.4, -0.25)):
    m.add(cyl('lenha', 0.12, 0.12, 0.7, LOG, seg=8, at=(x, 0.22, 0.2), rot=(PI / 2, 0, rz)))
m.add(cyl('lenha', 0.11, 0.11, 1.3, LOG, seg=8, at=(0, 0.42, 0.2), rot=(0, 0, PI / 2)))
for sx in (-0.7, 0.7):
    m.add(box('cao', 0.06, 0.3, 0.06, toon('#2b2b38'), at=(sx, 0.25, 0.5), bevel=0.01))
    m.add(sphere('pomo', 0.05, toon('#2b2b38'), seg=8, rings=6, at=(sx, 0.42, 0.5)))
# Prateleira de madeira, soleira de pedra e umas coisas em cima da prateleira.
m.add(box('prateleira', 4.9, 0.3, 1.6, WOOD, at=(0, 3.3, 0.15), bevel=0.06))
m.add(box('soleira', 4.6, 0.18, 1.2, HEARTH, at=(0, 0.09, 1.1), bevel=0.03), receive=True)
for x, h, c in ((-1.8, 0.5, '#f6e7c8'), (-1.55, 0.36, '#f6e7c8')):
    m.add(cyl('vela', 0.06, 0.06, h, toon(c), seg=10, at=(x, 3.45 + h / 2, 0.35)))
    m.add(cyl('castical', 0.12, 0.14, 0.05, toon('#d9a441'), seg=12, at=(x, 3.475, 0.35)))
m.add(cyl('relogio', 0.32, 0.32, 0.14, toon('#d9a441'), seg=20, at=(1.4, 3.8, 0.3), rot=(PI / 2, 0, 0)))
m.add(cyl('mostrador', 0.25, 0.25, 0.02, toon('#fff8e8'), seg=20, at=(1.4, 3.8, 0.38), rot=(PI / 2, 0, 0)), cast=False)
m.add(box('pe', 0.3, 0.16, 0.2, toon('#6b4524'), at=(1.4, 3.53, 0.3), bevel=0.02))
# Chamas: altura e raio conforme o tom (a da frente mais alta e laranja; as de trás amarelas).
COLORS = ['#ff6a1a', '#ffa41b', '#ffd23f']
FLAME = [toon(c, e=c, ei=1.5) for c in COLORS]
for i in range(7):
    fh = 1.05 - (i % 3) * 0.25
    r = 0.3 - (i % 3) * 0.06
    x, y, z = -0.75 + i * 0.25, 0.15, 0.45 + (i % 2) * 0.1
    m.part(f'chama_{i}', cone('chama', r, fh, FLAME[i % 3], seg=10, at=(x, y + fh / 2, z)), cast=False, pivot=(x, y, z))

# ── Quadro do QR ────────────────────────────────────────
# 1.9 x 1.9, de pé no chão com um apoio atrás; o QR (1.7) fica entre as ripas da moldura.
m = Model('quadro_qr')
Q = 1.9
FRAME = toon('#8a5a34')
m.add(box('fundo', Q, Q, 0.06, toon('#6b4426'), at=(0, Q / 2, 0), bevel=0.01))
for x, y, w, h in ((0, 0.05, Q, 0.1), (0, Q - 0.05, Q, 0.1), (-(Q / 2 - 0.05), Q / 2, 0.1, Q), (Q / 2 - 0.05, Q / 2, 0.1, Q)):
    m.add(box('moldura', w, h, 0.12, FRAME, at=(x, y, 0.02), bevel=0.02))
m.add(box('apoio', 0.08, Q * 0.85, 0.05, toon('#6b4426'), at=(0, Q * 0.4, -0.22), rot=(-0.35, 0, 0), bevel=0.01))

# ── Móvel da TV ─────────────────────────────────────────
# Corpo: 2.6 de largura, tampo em y 0.8, frente em z 0 e 1 de fundo (o jogo estica em z).
m = Model('movel_tv')
m.add(box('corpo', 2.6, 0.72, 1, toon('#6b4524'), at=(0, 0.44, -0.5), bevel=0.04), receive=True)
m.add(box('tampo', 2.68, 0.08, 1.02, toon('#7a5230'), at=(0, 0.76, -0.5), bevel=0.03), receive=True)
m.add(box('rodape', 2.4, 0.08, 0.9, toon('#3a2a1a'), at=(0, 0.04, -0.5), bevel=0.01))
m = Model('movel_tv_portas')
for dx in (-0.65, 0.65):
    m.add(box('porta', 1.15, 0.5, 0.05, toon('#7a5230'), at=(dx, 0.44, 0), bevel=0.02), cast=False)
    m.add(box('almofada', 0.95, 0.32, 0.02, toon('#6b4524'), at=(dx, 0.44, 0.03), bevel=0.01), cast=False)
    m.add(sphere('puxador', 0.05, toon('#d9a441'), seg=10, rings=8, at=(dx * 0.35, 0.44, 0.07)), cast=False)

export('sala')
