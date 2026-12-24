"""«Corta a Árvore» (minigames/TimberChop.ts): árvore de desenho animado com o pé na origem e o corte
(peça 'corte', o jogo põe-na do lado do lenhador e estica-a a cada machadada). O machado é da KayKit."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403

reset()

m = Model('arvore')
# A casca vai com a árvore quando tomba (textura local).
BARK = surf('bark', '#8a5a2b', local=True, along='y')
m.add(cyl('tronco', 0.32, 0.42, 3, BARK, seg=12, at=(0, 1.5, 0)))
for i in range(5):
    a = i * TAU / 5 + 0.3
    root = cone('raiz', 0.22, 0.6, BARK, seg=8, at=(math.cos(a) * 0.36, 0.1, -math.sin(a) * 0.36), rot=(0, a, -1.95))
    m.add(root)
GREENS = ['#3f9a3a', '#4fb548', '#2f7d2c']
for i in range(3):
    c = cone('copa', 1.5 - i * 0.35, 1.7, toon(GREENS[i]), seg=12, at=(0, 3.1 + i * 0.9, 0), rot=(0, i * 1.1, 0))
    noise(c, 0.06, freq=2.5, seed=i)
    m.add(c)
    # Aba por baixo de cada camada (dá volume e sombra).
    m.add(cyl('aba', 1.5 - i * 0.35, 1.38 - i * 0.35, 0.12, toon('#2a6b27'), seg=12, at=(0, 3.1 + i * 0.9 - 0.85, 0), rot=(0, i * 1.1, 0)), cast=False)
# Corte: cunha clara, a crescer com as machadadas.
m.part('corte', box('corte', 0.05, 0.32, 0.7, toon('#f2d7a8'), at=(0, 0.55, 0), bevel=0.01), cast=False, pivot=(0, 0.55, 0))

export('lenha')
