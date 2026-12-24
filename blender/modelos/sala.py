"""Sala de estar do ecrã inicial (stages/livingRoom.ts): a lareira de tijolo (com as chamas
chama_0..6, que o jogo faz tremer; origem de cada uma na base), o quadro do QR (o QR é posto pelo
jogo à frente, em z 0.055, com 1.7 x 1.7) e o móvel da TV (corpo com 1 de fundo e a frente em z 0,
que o jogo estica até ao fundo da TV; as portas à parte, sem esticar)."""
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403

reset()

# ── Lareira ─────────────────────────────────────────────
# Corpo de 4.2 x 4.6 x 1.2 (fundo em z -0.6, encostado à parede), boca de 2.4 x 2 ao meio, em baixo.
m = Model('lareira')
WALL = toon('#b05c42')
BR = [toon('#c46b4d'), toon('#9c4f39'), toon('#b9634a')]
SOOT = toon('#1a1210')
WOOD = toon('#6b4524')
HEARTH = toon('#8f8a80')
random.seed(5)


def masonry(x0, x1, y0, y1, zf, xside=None):
    """Tijolos soltos em relevo numa face virada para +z (ou para um lado, em `xside`), como nas paredes da KayKit."""
    rows = int((y1 - y0) / 0.28)
    for j in range(rows):
        n = int((x1 - x0) / 0.5)
        for i in range(n):
            if random.random() > 0.42:
                continue
            x = x0 + (i + 0.5 + (0.25 if j % 2 else -0.0)) * (x1 - x0) / n
            if x + 0.22 > x1 or x - 0.22 < x0:
                continue
            y = y0 + (j + 0.5) * 0.28
            if xside is None:
                m.add(box('tijolo', 0.42, 0.21, 0.1, random.choice(BR), at=(x, y, zf), bevel=0.03, segs=1), cast=False)
            else:
                m.add(box('tijolo', 0.1, 0.21, 0.42, random.choice(BR), at=(xside, y, x), bevel=0.03, segs=1), cast=False)


for sx in (-1, 1):
    m.add(box('pilar', 0.9, 4.6, 1.2, WALL, at=(sx * 1.65, 2.3, 0), bevel=0.05), receive=True)
    masonry(sx * 1.65 - 0.43, sx * 1.65 + 0.43, 0.3, 3.1, 0.59)
    masonry(-0.55, 0.55, 0.3, 4.4, 0, xside=sx * 2.09)
m.add(box('lintel', 2.4, 2.5, 1.2, WALL, at=(0, 3.35, 0), bevel=0.02), receive=True)
masonry(-2.0, 2.0, 3.5, 4.5, 0.59)
m.add(box('chamine', 2.6, 4.4, 0.9, WALL, at=(0, 6.8, -0.15), bevel=0.05))
masonry(-1.25, 1.25, 4.85, 8.9, 0.29)
for sx in (-1, 1):
    masonry(-0.55, 0.25, 4.85, 8.9, 0, xside=sx * 1.29)
m.add(box('rebordo', 4.5, 0.26, 1.4, HEARTH, at=(0, 4.66, 0), bevel=0.08))
m.add(box('rebordo', 3.0, 0.2, 1.2, HEARTH, at=(0, 4.86, -0.1), bevel=0.07))
# Arco de aduelas (pedras em cunha) por cima da boca, com a pedra de fecho maior.
for i in range(9):
    a = PI * (i + 0.5) / 9
    key = i == 4
    m.add(box('aduela', 0.44 if not key else 0.5, 0.42 if not key else 0.5, 0.34 if not key else 0.44, HEARTH if not key else toon('#a59f93'),
              at=(math.cos(a) * 1.36, 1.98 + math.sin(a) * 0.82, 0.6), rot=(0, 0, math.atan2(math.sin(a) / 0.82, math.cos(a) / 1.36) - PI / 2), bevel=0.07))
# Por dentro da boca: fuligem nas paredes, no teto e no fundo.
m.add(box('fundo', 2.4, 2.0, 0.4, SOOT, at=(0, 1.1, -0.4), bevel=0), cast=False)
for sx in (-1, 1):
    m.add(box('lado', 0.04, 2.0, 0.8, SOOT, at=(sx * 1.18, 1.1, 0.2), bevel=0), cast=False)
m.add(box('teto', 2.4, 0.04, 0.8, SOOT, at=(0, 2.08, 0.2), bevel=0), cast=False)
m.add(box('chao', 2.4, 0.1, 0.8, SOOT, at=(0, 0.05, 0.2), bevel=0), cast=False)
# Lenha da KayKit e cães de ferro.
for x, ry in ((-0.42, 0.35), (0.42, -0.35)):
    m.add(kaykit('kaykit-resources/Wood_Log_B', at=(x, 0.1, 0.2), rot=(0, ry, 0), fit=(0.3, 0.3, 0.85)))
m.add(kaykit('kaykit-resources/Wood_Log_A', at=(0, 0.36, 0.2), rot=(0, PI / 2, 0), fit=(0.32, 0.32, 1.45)))
IRON = toon('#3b3b48')
for sx in (-0.8, 0.8):
    m.add(box('cao', 0.11, 0.42, 0.11, IRON, at=(sx, 0.3, 0.55), bevel=0.03))
    m.add(sphere('pomo', 0.1, toon('#d9a441'), seg=8, rings=6, at=(sx, 0.56, 0.55)))
# Prateleira de madeira em cachorros, soleira de laje e, em cima, velas e livros da KayKit e o relógio.
m.add(box('prateleira', 4.9, 0.3, 2.0, WOOD, at=(0, 3.3, 0.25), bevel=0.09, segs=3))
for sx in (-1.7, 1.7):
    m.add(prism('cachorro', [(0, 0), (0.42, 0), (0.42, -0.14), (0.14, -0.5), (0, -0.5)], 0.3, WOOD, at=(sx, 3.18, 0.58), rot=(0, -PI / 2, 0), bevel=0.05))
for i in range(4):
    m.add(box('laje', 1.14, 0.2, 1.2, HEARTH if i % 2 else toon('#9c968b'), at=(-1.74 + i * 1.16, 0.1, 1.1), bevel=0.06), receive=True)
m.add(kaykit('kaykit-dungeon/candle_triple', at=(-1.8, 3.45, 0.88), scale=0.7))
m.add(kaykit('kaykit-dungeon/candle_melted', at=(-1.15, 3.45, 0.92), scale=0.7))
m.add(kaykit('kaykit-furniture/book_set', at=(-0.35, 3.45, 0.88), fit=(0.75, 0.5, 0.42)))
m.add(kaykit('kaykit-furniture/cactus_small_A', at=(0.5, 3.45, 0.9), scale=0.85))
m.add(lathe('relogio', [(0.3, -0.12), (0.4, -0.06), (0.4, 0.1), (0.31, 0.12), (0, 0.12)], toon('#d9a441'), seg=12, smooth=25, at=(1.5, 3.95, 0.86), rot=(PI / 2, 0, 0)))
m.add(cyl('mostrador', 0.3, 0.3, 0.04, toon('#fff8e8'), seg=12, at=(1.5, 3.95, 0.98), rot=(PI / 2, 0, 0)), cast=False)
for rz, h in ((0.5, 0.2), (-1.4, 0.15)):
    m.add(box('ponteiro', 0.035, h, 0.03, IRON, at=(1.5 - math.sin(rz) * h / 2, 3.95 + math.cos(rz) * h / 2, 1.01), rot=(0, 0, rz), bevel=0.01), cast=False)
m.add(box('pe', 0.5, 0.18, 0.34, WOOD, at=(1.5, 3.53, 0.86), bevel=0.05))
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
FRAME = toon('#a26149')
m.add(box('fundo', Q, Q, 0.06, toon('#6b4426'), at=(0, Q / 2, 0), bevel=0.01))
for x, y, w, h in ((0, 0.03, Q + 0.16, 0.16), (0, Q - 0.03, Q + 0.16, 0.16), (-(Q / 2 - 0.03), Q / 2, 0.16, Q + 0.16), (Q / 2 - 0.03, Q / 2, 0.16, Q + 0.16)):
    m.add(box('moldura', w, h, 0.2, FRAME, at=(x, y, 0.03), bevel=0.05, segs=3))
for sx in (-1, 1):
    for y in (0.03, Q - 0.03):
        m.add(box('canto', 0.26, 0.26, 0.24, toon('#d9a441'), at=(sx * (Q / 2 - 0.0), y, 0.03), bevel=0.07))
m.add(box('apoio', 0.16, Q * 0.9, 0.09, toon('#6b4426'), at=(0, Q * 0.4, -0.26), rot=(-0.35, 0, 0), bevel=0.03))

# ── Móvel da TV ─────────────────────────────────────────
# Corpo: 2.6 de largura, tampo em y 0.8, frente em z 0 e 1 de fundo (o jogo estica em z).
# É a cómoda da KayKit; as gavetas (claras, com os puxadores) são o modelo das portas.
def drawer(x, y, z, u, v):
    return u > 0.5


m = Model('movel_tv')
m.add(kaykit('kaykit-furniture/cabinet_medium', at=(0, 0, -0.5), fit=(2.68, 0.8, 1), pick=lambda *p: False if drawer(*p) else None), receive=True)
m = Model('movel_tv_portas')
# As mesmas medidas do corpo: as gavetas ficam 1.68 de largo em 2, 0.44 de alto em 1 (y de 0.33 a 0.77).
m.add(kaykit('kaykit-furniture/cabinet_medium', at=(0, 0.262, -0.03), fit=(2.15, 0.354, 0.09), pick=lambda *p: None if drawer(*p) else False), cast=False)

export('sala')
