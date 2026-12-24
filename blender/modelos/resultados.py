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
    """Degrau: a plataforma da KayKit (corpo na cor escura, tampo na cor do lugar) com a base, os cantos
    e o painel do número em relevo."""
    m = Model(name)
    body, base = toon(c), toon(d)
    k = w / 1.7
    key = 'platform_2x2x2_yellow' if h > 0.7 * k else 'platform_2x2x1_yellow'
    m.add(kaykit(f'kaykit-platformer/{key}', fit=(w + 0.06 * k, h, w + 0.06 * k), pick=lambda x, y, z, u, v: body if v >= 0.5 else base), receive=True)
    m.add(box('rodape', w + 0.16 * k, 0.12 * k, w + 0.16 * k, WHITE, at=(0, 0.06 * k, 0), bevel=0.04), receive=True)
    # Painel à frente (onde fica o número), com moldura e parafusos.
    ph = min(0.8 * k, h - 0.3 * k)
    if ph >= 0.2:
        m.add(box('moldura', 0.8 * w, ph + 0.1 * k, 0.1, WHITE, at=(0, h / 2, w / 2 + 0.0), bevel=0.04))
        m.add(box('painel', 0.7 * w, ph, 0.12, body, at=(0, h / 2, w / 2 + 0.005), bevel=0.03))
        for sx in (-1, 1):
            for sy in (-1, 1):
                m.add(sphere('parafuso', 0.045 * k, base, seg=8, rings=6, at=(sx * 0.31 * w, h / 2 + sy * (ph / 2 - 0.09 * k), w / 2 + 0.065), scale=(1, 1, 0.5)), cast=False)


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
    m.add(kaykit(f'kaykit-forest/Rock_3_{"ABCDEF"[i % 6]}_Color1', ROCK if i % 2 else toon('#8f8577'), at=(math.cos(a) * r, s * 0.35, math.sin(a) * r), rot=(0, a * 3, 0), scale=s * 2), receive=True)
    m.add(kaykit(f'kaykit-forest/Rock_3_{"DCBA"[i % 4]}_Color1', ROCK, at=(math.cos(a + 0.06) * r, s * 0.15, math.sin(a + 0.06) * r), rot=(0, a * 5, 0), scale=s * 1.1), receive=True)

export('resultados')
