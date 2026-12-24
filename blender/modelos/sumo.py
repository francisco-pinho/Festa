"""«Empurra-Empurra» (minigames/Sumo.ts): ringue de raio 1 (o jogo escala x/z pelo raio).
Origem no topo do barro; as texturas são do mundo, por isso escalar não as estica."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403

reset()

m = Model('ringue')
m.add(cyl('barro', 1, 1, 0.3, surf('clay', '#e8d3a2'), seg=64, at=(0, -0.15, 0)), receive=True)
m.add(cyl('saia', 1, 1, 0.9, surf('wood', '#8a5a3b', along='y'), seg=64, at=(0, -0.75, 0)), receive=True)
m.add(cyl('cinta', 1.012, 1.012, 0.08, toon('#5a3a26'), seg=64, at=(0, -0.34, 0), open_=True), cast=False)
m.add(cyl('cinta', 1.012, 1.012, 0.08, toon('#5a3a26'), seg=64, at=(0, -0.95, 0), open_=True), cast=False)
m.add(ring('padrao', 0.9, 0.98, toon('#ff7b00'), seg=64, at=(0, 0.01, 0)), cast=False)
m.add(ring('padrao', 0.3, 0.33, toon('#ff7b00'), seg=48, at=(0, 0.01, 0)), cast=False)

export('sumo')
