"""Pódios: o do ecrã de resultados (stages/ResultsStage.ts), um degrau por lugar (degrau_1..4, de
1.7 x 1.7), e o do fim da festa (stages/ShowcaseStage.ts, podio_1..3, de 2.4 x 2.4), mais a ilha
da montra (areia com o topo em y 0 e relva com o topo em y 0.15). Origem no chão ao centro; o
número do lugar é posto pelo jogo à frente, a meia altura."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403

reset()
WHITE = toon('#fff8e8')


def step(name, w, h, c, d):
    m = Model(name)
    body = toon(c)
    base = toon(d)
    k = w / 1.7
    m.add(box('base', w + 0.06 * k, 0.1 * k, w + 0.06 * k, base, at=(0, 0.05 * k, 0), bevel=0.03), receive=True)
    m.add(box('corpo', w, h - 0.16 * k, w, body, at=(0, 0.1 * k + (h - 0.16 * k) / 2, 0), bevel=0.04), receive=True)
    m.add(box('tampo', w + 0.08 * k, 0.06 * k, w + 0.08 * k, body, at=(0, h - 0.03 * k, 0), bevel=0.025), receive=True)
    m.add(box('aresta', w + 0.1 * k, 0.025 * k, w + 0.1 * k, WHITE, at=(0, h - 0.075 * k, 0), bevel=0.01))
    # Painel à frente (onde fica o número) e friso dos outros lados.
    ph = min(0.7 * k, h - 0.26 * k)
    if ph >= 0.2:
        m.add(box('painel', 0.7 * w, ph, 0.04, base, at=(0, h / 2, w / 2), bevel=0.015))
        m.add(box('moldura', 0.75 * w, ph + 0.08, 0.02, WHITE, at=(0, h / 2, w / 2 - 0.01), bevel=0.008))
    for rot in (PI / 2, PI, -PI / 2):
        s, co = math.sin(rot), math.cos(rot)
        m.add(box('friso', 0.88 * w, 0.05 * k, 0.03, base, at=(s * w / 2, h - 0.12 * k, co * w / 2), rot=(0, rot, 0), bevel=0.01))


for i, (h, c, d) in enumerate(zip([1.3, 0.9, 0.6, 0.35], ['#ffd23f', '#d9dde3', '#e0a36a', '#9a8fb8'], ['#c99a12', '#a9aeb7', '#b37840', '#73689a'])):
    step(f'degrau_{i + 1}', 1.7, h, c, d)
for i, (h, c, d) in enumerate(zip([2.4, 1.6, 1.0], ['#ffd23f', '#d6dde6', '#e0975a'], ['#c99a12', '#a6adb6', '#b06a35'])):
    step(f'podio_{i + 1}', 2.4, h, c, d)

# Ilha da montra: areia com a borda irregular, relva por cima e umas pedras na praia.
m = Model('ilha')


def wobble(o, amp, seed):
    def fn(x, y, z):
        a = math.atan2(z, x)
        k = 1 + amp * (math.sin(5 * a + seed) * 0.6 + math.sin(11 * a + seed * 2) * 0.4)
        return (x * k, y, z * k)
    return deform(o, fn)


sand = lathe('areia', [(17.5, -2), (17.3, -0.8), (16.8, -0.25), (16.0, 0.0), (0, 0.0)], toon('#f2d58b'), seg=72, smooth=60)
m.add(wobble(sand, 0.015, 1.0), cast=False, receive=True)
grass = lathe('relva', [(14.5, -1.85), (14.45, -0.05), (14.25, 0.12), (14.0, 0.15), (0, 0.15)], toon('#7ccf5b'), seg=72, smooth=60)
m.add(wobble(grass, 0.012, 2.5), cast=False, receive=True)
ROCK = toon('#a59a8a')
for i, (a, r, s) in enumerate([(0.3, 15.6, 0.5), (1.4, 15.3, 0.35), (2.2, 15.8, 0.6), (3.0, 15.5, 0.4), (3.9, 15.7, 0.45), (4.8, 15.4, 0.55), (5.6, 15.6, 0.38)]):
    rock = ico('pedra', s, ROCK, sub=1, at=(math.cos(a) * r, s * 0.25, math.sin(a) * r), scale=(1.2, 0.6, 1))
    m.add(noise(rock, s * 0.15, seed=i), receive=True)

export('resultados')
