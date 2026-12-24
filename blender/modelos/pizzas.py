"""«Corrida da Pizza» (minigames/PizzaRush.ts): fatias (uma variante por tamanho de pizza),
rodela de chouriço e chama das picantes. A mesa é a do pack KayKit Restaurant."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403

reset()


def slice_model(name, count, radius):
    """Fatia (origem no centro da pizza, a meia altura; bissetriz em +z): massa, molho/queijo na cor
    da fatia (slot a), borda e rodela (peça 'rodela', escondida nas picantes)."""
    m = Model(name)
    half = PI / count - 0.02
    n = max(4, int(24 / count * 4))
    arc = [(radius * math.sin(-half + 2 * half * k / n), radius * math.cos(-half + 2 * half * k / n)) for k in range(n + 1)]
    m.add(prism('massa', [(0, 0)] + arc, 0.06, toon('#d9a24e'), at=(0, -0.03, 0), rot=(PI / 2, 0, 0), bevel=0.01))
    top = [(0, 0.03)] + [(x * 0.93, z * 0.93) for x, z in arc]
    m.add(prism('queijo', top, 0.06, team('a'), at=(0, 0.03, 0), rot=(PI / 2, 0, 0), bevel=0.015))
    m.add(tube('borda', [(x * 0.97, 0.03, z * 0.97) for x, z in arc], 0.055, toon('#c98a3a'), seg=8))
    m.part('rodela', cyl('rodela', 0.1, 0.1, 0.02, toon('#c0392b'), seg=12, at=(0, 0.07, radius * 0.55), bevel=0.005), cast=False, pivot=(0, 0.07, radius * 0.55))


slice_model('fatia', 8, 1)
for owners in range(1, 9):
    slice_model(f'fatia_eq{owners}', 6 * owners, 1 + owners * 0.35)

# Chama (centrada, 0.3 de altura): gota de fogo com miolo amarelo.
m = Model('chama')
prof = [(0, -0.15), (0.09, -0.12), (0.12, -0.05), (0.1, 0.03), (0.05, 0.1), (0, 0.17)]
m.add(lathe('chama', prof, toon('#ff8c1a', e='#ff6a00', ei=1), seg=10, smooth=60), cast=False)
m.add(lathe('miolo', [(0, -0.12), (0.05, -0.09), (0.06, -0.03), (0.03, 0.04), (0, 0.08)], toon('#ffe066', e='#ffd23f', ei=1), seg=8, smooth=60, at=(0, -0.01, 0.0)), cast=False)

export('pizzas')
