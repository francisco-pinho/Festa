"""Peças comuns a vários minijogos: anel da equipa, bandeirinha."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403

reset()

# Anel da equipa no chão, à volta da personagem (cor da equipa: slot a). Deitado (o jogo roda 90°
# em x como o TorusGeometry antigo): raio 0.75, com quatro marcas.
m = Model('anel_equipa')
m.add(torus('anel', 0.75, 0.09, team('a'), seg=40, tseg=10), cast=False)
for i in range(4):
    a = TAU * i / 4 + PI / 4
    m.add(sphere('marca', 0.075, toon('#ffffff'), seg=10, rings=6, at=(math.cos(a) * 0.75, math.sin(a) * 0.75, -0.05), scale=(1, 1, 0.5)), cast=False)

# Bandeirinha: triângulo de pano (lado 1, ponta para baixo, topo em y = 0) com bainha em cima.
m = Model('bandeirinha')
cloth = prism('pano', [(-0.5, 0), (0, -1), (0.5, 0)], 0.012, team('a'), bevel=0.004)
deform(cloth, lambda x, y, z: (x, y, z + 0.05 * math.sin(-y * PI)))
m.add(cloth)
m.add(box('bainha', 1.0, 0.05, 0.03, toon('#f4f1ea'), at=(0, -0.025, 0), bevel=0.01), cast=False)

export('comum')
