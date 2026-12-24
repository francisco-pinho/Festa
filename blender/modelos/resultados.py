"""Pódio do ecrã de resultados (stages/ResultsStage.ts): um degrau por lugar (degrau_1..4), de
1.7 x 1.7, origem no chão ao centro. O número do lugar é posto pelo jogo à frente, a meia altura."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403

reset()
STEP_H = [1.3, 0.9, 0.6, 0.35]
COLORS = ['#ffd23f', '#d9dde3', '#e0a36a', '#9a8fb8']
DARK = ['#c99a12', '#a9aeb7', '#b37840', '#73689a']
WHITE = toon('#fff8e8')

for i, (h, c, d) in enumerate(zip(STEP_H, COLORS, DARK)):
    m = Model(f'degrau_{i + 1}')
    body = toon(c)
    base = toon(d)
    m.add(box('base', 1.76, 0.1, 1.76, base, at=(0, 0.05, 0), bevel=0.03), receive=True)
    m.add(box('corpo', 1.7, h - 0.16, 1.7, body, at=(0, 0.1 + (h - 0.16) / 2, 0), bevel=0.04), receive=True)
    m.add(box('tampo', 1.78, 0.06, 1.78, body, at=(0, h - 0.03, 0), bevel=0.025), receive=True)
    m.add(box('aresta', 1.8, 0.025, 1.8, WHITE, at=(0, h - 0.075, 0), bevel=0.01))
    # Painel à frente (onde fica o número) e friso dos outros lados.
    ph = min(0.7, h - 0.26)
    if ph >= 0.2:
        m.add(box('painel', 1.2, ph, 0.04, base, at=(0, h / 2, 0.85), bevel=0.015))
        m.add(box('moldura', 1.28, ph + 0.08, 0.02, WHITE, at=(0, h / 2, 0.84), bevel=0.008))
    for rot in (PI / 2, PI, -PI / 2):
        s, co = math.sin(rot), math.cos(rot)
        m.add(box('friso', 1.5, 0.05, 0.03, base, at=(s * 0.85, h - 0.12, co * 0.85), rot=(0, rot, 0), bevel=0.01))

export('resultados')
