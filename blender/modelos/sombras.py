"""«Sombras Chinesas» (minigames/Shadows.ts): ecrã com moldura e pernas, e placa das opções.
As formas ficam no jogo (a sombra tem de bater certo com o contorno)."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403

reset()
SY = 4.4

# Ecrã (origem no chão, no plano do ecrã): tela clara sem sombras (basic), moldura de madeira,
# pernas com pés, cortinas apanhadas dos lados e sanefa por cima.
m = Model('ecra')
WOOD = surf('wood', '#3a2f48')
WOODY = surf('wood', '#3a2f48', along='y')
m.add(box('tela', 6.2, 4, 0.1, basic('#fff6dc'), at=(0, SY, -0.02), bevel=0), cast=False)
for sy in (-1, 1):
    m.add(box('moldura', 6.6, 0.2, 0.3, WOOD, at=(0, SY + sy * 2.1, -0.2), bevel=0.04))
for sx in (-1, 1):
    m.add(box('moldura', 0.2, 4.4, 0.3, WOODY, at=(sx * 3.2, SY, -0.2), bevel=0.04))
    m.add(box('perna', 0.25, SY, 0.25, WOODY, at=(sx * 3, SY / 2, -0.2), bevel=0.03))
    m.add(box('pe', 0.4, 0.12, 1.2, WOOD, at=(sx * 3, 0.06, -0.2), bevel=0.03), receive=True)
    curtain = cyl('cortina', 0.32, 0.5, 4.6, surf('felt', '#8a2b3a'), seg=10, at=(sx * 3.6, SY - 0.1, -0.05), rings=6)
    deform(curtain, lambda x, y, z: (x * (1 - 0.45 * math.exp(-((y + 0.6) ** 2) / 0.3)), y, z * 0.5 + math.sin(math.atan2(z, x) * 5) * 0.03))
    m.add(curtain)
    m.add(torus('cordao', 0.24, 0.035, toon('#ffd23f'), seg=14, tseg=4, at=(sx * 3.6, SY - 0.7, -0.05), rot=(PI / 2, 0, 0)), cast=False)
m.add(box('sanefa', 7.8, 0.5, 0.4, surf('felt', '#8a2b3a'), at=(0, SY + 2.45, 0), bevel=0.06))
for i in range(13):
    m.add(sphere('borla', 0.06, toon('#ffd23f'), seg=8, rings=6, at=(-3.6 + i * 0.6, SY + 2.15, 0.2)), cast=False)

# Placa das opções (centrada, 2.4 x 1.25) com friso dourado.
m = Model('placa')
m.add(box('placa', 2.4, 1.25, 0.12, surf('wood', '#2b2236'), bevel=0.03))
for sy in (-1, 1):
    m.add(box('friso', 2.44, 0.05, 0.03, toon('#ffd23f'), at=(0, sy * 0.6, 0.06), bevel=0.01), cast=False)
for sx in (-1, 1):
    m.add(box('friso', 0.05, 1.2, 0.03, toon('#ffd23f'), at=(sx * 1.2, 0, 0.06), bevel=0.01), cast=False)

export('sombras')
