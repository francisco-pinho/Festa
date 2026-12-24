"""«Escalada» (minigames/Climb.ts): parede (1 m de largura, o jogo estica), presas de uma pista,
risca entre pistas, beiral, bandeira do topo, pedra que cai e aviso."""
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403

reset()
LANE = 2.2
TOP = 14
H = TOP + 3
rng = random.Random(7)

# Parede: 1 m (o jogo estica em x; a textura de rocha é do mundo e não estica). Origem no chão,
# frente da parede em z = 0 (no jogo fica em WALL_Z).
m = Model('parede')
m.add(box('parede', 1.0, H, 0.6, surf('rock', '#b9a48a'), at=(0, H / 2, -0.3), bevel=0.04), receive=True)
m.add(box('rodape', 1.0, 0.4, 0.8, surf('stone', '#8d8478'), at=(0, 0.2, -0.3), bevel=0.05), receive=True)

# Presas de uma pista (LANE de largura): cores variadas, formas de rocha achatadas contra a parede.
m = Model('presas')
COLORS = ['#ff3b5c', '#2f7dff', '#ffd23f', '#25c26b', '#ff8a3a', '#7a3fd1']
for i in range(int(LANE * TOP * 0.7)):
    r = 0.09 + rng.random() * 0.06
    h = ico('presa', r, toon(rng.choice(COLORS)), sub=1, at=((rng.random() - 0.5) * LANE, 0.3 + rng.random() * TOP, 0), rot=(0, 0, rng.random() * TAU), scale=(1.2, 0.9, 0.5))
    noise(h, r * 0.15, 8, seed=i)
    m.add(h, cast=False)

# Risca clara entre pistas.
m = Model('risca')
m.add(box('risca', 0.06, H, 0.05, toon('#e8dcc8'), at=(0, H / 2, 0), bevel=0.01), cast=False)

# Beiral do topo: 1 m (o jogo estica em x), tábuas com mísulas por baixo. Origem no meio.
m = Model('beiral')
m.add(box('beiral', 1.0, 0.3, 1.4, surf('planks', '#8a6a4a', along='z'), bevel=0.04))
m.add(box('rebordo', 1.0, 0.12, 0.08, surf('wood', '#6b4a2e'), at=(0, 0.2, 0.66), bevel=0.02))

# Bandeira do topo (origem no pé do mastro): mastro e pano amarelo ondulado.
m = Model('bandeira')
m.add(cyl('mastro', 0.03, 0.03, 1.2, toon('#ffffff'), seg=8, at=(0, 0.6, 0)))
m.add(sphere('bola', 0.05, toon('#ffd23f'), seg=8, rings=6, at=(0, 1.22, 0)))
cloth = box('pano', 0.5, 0.35, 0.04, toon('#ffd23f'), at=(0.25, 0.9, 0), bevel=0.01)
deform(cloth, lambda x, y, z: (x, y, z + 0.04 * math.sin((x + 0.25) * 10)))
m.add(cloth, cast=False)

# Pedra que cai (raio ~0.38), irregular. Material: slot a (o do jogo, com textura própria).
m = Model('pedra')
p = ico('pedra', 0.38, team('a'), sub=2)
noise(p, 0.07, 2.5, seed=11)
m.add(p)

# Aviso por cima da pista: seta vermelha a apontar para baixo (material: slot a, pisca).
m = Model('aviso')
m.add(prism('aviso', [(-0.25, 0.09), (0.25, 0.09), (0.25, 0.0), (0.12, 0.0), (0, -0.12), (-0.12, 0.0), (-0.25, 0.0)], 0.1, team('a'), bevel=0.01), cast=False)

export('escalada')
