"""«Rei da Coroa» (minigames/CrownCapture.ts): coroa, pedestal e aro dourado da arena."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403

reset()
R = 9

# Coroa (centrada no meio da banda): banda com espessura e friso, cinco pontas com bolinhas, joias.
m = Model('coroa')
GOLD = toon('#ffd23f', e='#7a5200', ei=0.25)
m.add(lathe('banda', [(0.3, -0.13), (0.34, 0.13), (0.31, 0.13), (0.27, -0.11), (0.27, -0.13)], GOLD, seg=36, smooth=30))
m.add(torus('friso', 0.305, 0.025, GOLD, seg=36, tseg=6, at=(0, -0.11, 0), rot=(PI / 2, 0, 0)), cast=False)
m.add(torus('friso2', 0.34, 0.02, GOLD, seg=36, tseg=6, at=(0, 0.12, 0), rot=(PI / 2, 0, 0)), cast=False)
for i in range(5):
    a = TAU * i / 5
    x, z = math.cos(a) * 0.31, math.sin(a) * 0.31
    m.add(cone('ponta', 0.08, 0.26, GOLD, seg=8, at=(x, 0.24, z)))
    m.add(sphere('bolinha', 0.04, toon('#fff2b0', e='#ffd23f', ei=0.4), seg=8, rings=6, at=(x, 0.38, z)), cast=False)
    gem = '#2f7dff' if i % 2 else '#ff3b5c'
    m.add(ico('joia', 0.055, toon(gem, e=gem, ei=0.2), sub=1, at=(math.cos(a) * 0.335, 0, math.sin(a) * 0.335), scale=(1, 1.2, 0.6), rot=(0, -a + PI / 2, 0)), cast=False)

# Pedestal (origem no chão, 0.4 de altura): pedra roxa com degrau e almofada.
m = Model('pedestal')
STONE = surf('stone', '#8a6bd1')
m.add(cyl('pedestal', 0.55, 0.7, 0.4, STONE, seg=28, at=(0, 0.2, 0), bevel=0.04), receive=True)
m.add(cyl('degrau', 0.78, 0.82, 0.08, STONE, seg=28, at=(0, 0.04, 0), bevel=0.02), receive=True)
m.add(cyl('almofada', 0.42, 0.45, 0.1, surf('felt', '#c0303a'), seg=24, at=(0, 0.44, 0), bevel=0.04))
for i in range(4):
    a = TAU * i / 4 + PI / 4
    m.add(sphere('borla', 0.04, toon('#ffd23f'), seg=8, rings=6, at=(math.cos(a) * 0.43, 0.42, math.sin(a) * 0.43)), cast=False)

# Aro dourado à volta da arena (raio R + 0.4).
m = Model('aro')
GM = surf('metal', '#c9a24a', metal=0.8)
m.add(torus('aro', R + 0.4, 0.2, GM, seg=96, tseg=8, rot=(PI / 2, 0, 0)), cast=False)
for i in range(16):
    a = TAU * i / 16
    m.add(sphere('tacha', 0.16, GM, seg=10, rings=6, at=(math.cos(a) * (R + 0.4), 0.12, math.sin(a) * (R + 0.4))), cast=False)

export('coroa')
