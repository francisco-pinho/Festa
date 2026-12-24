"""«Futebol de Carapaça» (minigames/ShellSoccer.ts): campo (linhas, muros, balizas) e carapaça."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403

reset()
HX, HZ, GOAL, BR = 11, 6.5, 2.2, 0.55

# Campo (no lugar): linhas, círculo do meio, muros pintados e as duas balizas. As redes têm a cor
# da equipa que defende: slot a do lado -x (azul), slot b do lado +x (vermelho). O relvado fica no jogo.
m = Model('campo')
LINE = toon('#ffffff')
m.add(box('linha', 0.12, 0.03, HZ * 2, LINE, at=(0, 0.02, 0), bevel=0), cast=False)
for s in (-1, 1):
    m.add(box('linha', HX * 2, 0.03, 0.12, LINE, at=(0, 0.02, s * HZ), bevel=0), cast=False)
    m.add(box('linha', 0.12, 0.03, HZ * 2, LINE, at=(s * (HX - 0.06), 0.02, 0), bevel=0), cast=False)
    # Grande área.
    m.add(box('linha', 0.12, 0.03, GOAL * 2 + 2, LINE, at=(s * (HX - 2.5), 0.02, 0), bevel=0), cast=False)
    for z in (-1, 1):
        m.add(box('linha', 2.5, 0.03, 0.12, LINE, at=(s * (HX - 1.25), 0.02, z * (GOAL + 1)), bevel=0), cast=False)
m.add(ring('circulo', 1.9, 2.05, LINE, seg=48, at=(0, 0.03, 0)), cast=False)
m.add(disc('centro', 0.15, LINE, seg=12, at=(0, 0.03, 0)), cast=False)
WALL = surf('paint', '#e9e2c9')
CAP = toon('#2f7dff')
for side in (-1, 1):
    for gz in (-1, 1):
        zc = gz * (GOAL + (HZ - GOAL) / 2)
        m.add(box('muro', 0.4, 0.8, HZ - GOAL, WALL, at=(side * (HX + 0.2), 0.4, zc), bevel=0.04))
        m.add(box('remate', 0.48, 0.08, HZ - GOAL, CAP, at=(side * (HX + 0.2), 0.82, zc), bevel=0.02), cast=False)
    m.add(box('muro', HX * 2 + 0.8, 0.8, 0.4, WALL, at=(0, 0.4, side * (HZ + 0.2)), bevel=0.04))
    m.add(box('remate', HX * 2 + 0.88, 0.08, 0.48, CAP, at=(0, 0.82, side * (HZ + 0.2)), bevel=0.02), cast=False)
    # Baliza: postes, trave, barras de trás e rede (caixa aberta à frente, transparente).
    POST = toon('#ffffff')
    gx = side * HX
    for gz in (-GOAL, GOAL):
        m.add(cyl('poste', 0.12, 0.12, 2.2, POST, seg=12, at=(gx, 1.1, gz)))
        m.add(tube('barra', [(gx, 2.2, gz), (gx + side * 1.3, 1.6, gz), (gx + side * 1.4, 0.05, gz)], 0.05, POST, seg=6), cast=False)
    m.add(cyl('trave', 0.12, 0.12, GOAL * 2, POST, seg=12, at=(gx, 2.2, 0), rot=(PI / 2, 0, 0)))
    m.add(cyl('barra_tras', 0.05, 0.05, GOAL * 2, POST, seg=6, at=(gx + side * 1.4, 0.05, 0), rot=(PI / 2, 0, 0)), cast=False)
    NET = team('a' if side < 0 else 'b')
    m.add(quad('rede', GOAL * 2, 2.2, NET, at=(gx + side * 1.4, 1.1, 0), rot=(0, PI / 2, 0)), cast=False)
    m.add(plane('rede', 1.4, GOAL * 2, NET, at=(gx + side * 0.7, 2.2, 0)), cast=False)
    for gz in (-GOAL, GOAL):
        m.add(quad('rede', 1.4, 2.2, NET, at=(gx + side * 0.7, 1.1, gz)), cast=False)

# Carapaça (centrada no rebordo, raio 0.55): cúpula verde com placas hexagonais, rebordo branco
# e barriga creme.
m = Model('carapaca')
dome = [(BR * math.cos(PI / 2 * k / 10), BR * 0.85 * math.sin(PI / 2 * k / 10)) for k in range(11)]
dome[-1] = (0, dome[-1][1])
m.add(lathe('cupula', dome, toon('#3fb34f'), seg=24, smooth=60))
m.add(torus('rebordo', BR, 0.12, toon('#ffffff'), seg=24, tseg=8, rot=(PI / 2, 0, 0)))
m.add(sphere('barriga', BR * 0.95, toon('#fff3c4'), seg=16, rings=10, scale=(1, 0.5, 1), at=(0, -0.02, 0)))
SCUTE = toon('#2a8a3a')
pts = [(math.cos(TAU * k / 6) * 0.13, math.sin(TAU * k / 6) * 0.13) for k in range(6)]
m.add(prism('placa', pts, 0.03, SCUTE, at=(0, BR * 0.85 + 0.005, 0), rot=(PI / 2, 0, 0), bevel=0.01), cast=False)
from mathutils import Matrix, Vector  # noqa: E402

for i in range(5):
    a = TAU * i / 5
    x, z = math.cos(a) * 0.33, math.sin(a) * 0.33
    y = 0.85 * math.sqrt(max(0, BR * BR - (x * x + z * z))) + 0.01
    # Placa deitada e depois inclinada para a normal da cúpula (achatada em y por 0.85).
    o = prism('placa', pts, 0.03, SCUTE, rot=(PI / 2, 0, 0), bevel=0.01)
    n = Vector((x, y / (0.85 * 0.85), z)).normalized()
    R = Vector((0, 1, 0)).rotation_difference(n).to_matrix().to_4x4()
    o.matrix_world = C @ Matrix.Translation(Vector((x, y, z))) @ R @ CI @ o.matrix_world
    m.add(o, cast=False)

export('carapaca')
