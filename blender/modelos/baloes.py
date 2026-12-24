"""«Balões» (minigames/Balloon.ts): balão, nó, bomba de ar e medidor."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403

reset()

# Balão de raio 1 (o jogo escala-o), centrado; em baixo afunila para o nó. Cor: slot a.
m = Model('balao')
prof = [(0, -1.0)]
for i in range(1, 15):
    t = i / 14
    a = -PI / 2 + PI * t
    r = math.cos(a) * (0.82 + 0.18 * t)
    y = math.sin(a)
    prof.append((r, y))
prof.append((0, 1.0))
prof[1] = (0.12, -0.97)
m.add(lathe('balao', prof, team('a'), seg=28, smooth=180))
# Reflexo de luz.
m.add(sphere('brilho', 0.16, toon('#ffffff', e='#ffffff', ei=0.4), seg=10, rings=6, at=(-0.38, 0.45, 0.72), scale=(1, 1.5, 0.35)), cast=False)

# Nó: boquinha enrolada por baixo do balão (cor: slot a).
m = Model('no')
m.add(cone('no', 0.08, 0.16, team('a'), seg=12, rot=(PI, 0, 0)), cast=False)
m.add(torus('aro', 0.05, 0.022, team('a'), seg=14, tseg=6, at=(0, -0.08, 0), rot=(PI / 2, 0, 0)), cast=False)

# Bomba de ar de pé (origem no chão).
m = Model('bomba')
GREY = toon('#c9ccd4')
m.add(
    box('pe', 0.5, 0.06, 0.22, toon('#3a3a4a'), at=(0, 0.03, 0), bevel=0.02),
    cyl('corpo', 0.16, 0.2, 0.86, GREY, seg=20, at=(0, 0.49, 0), bevel=0.02),
    cyl('aro', 0.21, 0.21, 0.06, toon('#ff3b5c'), seg=20, at=(0, 0.2, 0), bevel=0.015),
    cyl('topo', 0.13, 0.17, 0.08, toon('#8a8a99'), seg=20, at=(0, 0.96, 0), bevel=0.015),
    cyl('haste', 0.03, 0.03, 0.18, toon('#8a8a99'), seg=8, at=(0, 1.08, 0)),
    capsule('pega', 0.05, 0.42, toon('#2b2b33'), seg=10, at=(0, 1.17, 0), rot=(0, 0, PI / 2)),
)
m.add(tube('mangueira', [(0.18, 0.12, 0), (0.32, 0.08, 0.05), (0.42, 0.25, 0.1), (0.36, 0.5, 0.05)], 0.025, toon('#2b2b33'), seg=8), cast=False)
m.add(cyl('manometro', 0.07, 0.07, 0.04, toon('#ffffff'), seg=16, at=(0, 0.75, 0.2), rot=(PI / 2, 0, 0)), cast=False)

# Medidor: vermelho em baixo, amarelo, verde em cima (altura 1.8), numa moldura; o marcador
# (peça «marcador», origem no meio) sobe e desce.
H, Y, G = 1.8, 0.58, 0.84
m = Model('medidor')
m.add(box('moldura', 0.34, H + 0.12, 0.08, toon('#2b2b33'), at=(0, H / 2, -0.05), bevel=0.03), cast=False)
for f, t, c in ((0, Y, '#ff5a5f'), (Y, G, '#ffd23f'), (G, 1, '#4cd964')):
    m.add(box('parte', 0.22, (t - f) * H - 0.01, 0.1, toon(c, e=c, ei=0.25), at=(0, (f + t) / 2 * H, 0), bevel=0.015), cast=False)
m.part('marcador', prism('marcador', [(-0.21, -0.035), (0.21, -0.035), (0.27, 0), (0.21, 0.035), (-0.21, 0.035), (-0.27, 0)], 0.14, toon('#ffffff', e='#ffffff', ei=0.6), bevel=0.01), cast=False)

export('baloes')
