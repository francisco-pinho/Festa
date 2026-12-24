"""Acessórios das personagens na cabeça (three/accessories.ts), um modelo por tipo (o nome é o
`accessory` da personagem). Coordenadas para uma cabeça de raio ~0.52 com o centro 0.38 acima da
origem (o jogo ajusta escala e posição). Slots: a = cor da personagem, b = cor de destaque,
c = destaque a brilhar (antena). As outras cores são fixas; o jogo dá a cada uma o contorno de luz.
Hélice: peça 'helice' (roda em y)."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403

reset()
TOP = 0.86
MAIN = team('a')
ACCENT = team('b')
DARK = toon('#2b1d3a')


def to_game(o, M):
    o.matrix_world = C @ M @ CI @ o.matrix_world
    return o


def trs(at=(0, 0, 0), rot=(0, 0, 0)):
    return Matrix.Translation(Vector(at)) @ Matrix.Rotation(rot[0], 4, 'X') @ Matrix.Rotation(rot[1], 4, 'Y') @ Matrix.Rotation(rot[2], 4, 'Z')


def dome(name, r, theta, mat, seg=24, rings=10, at=(0, 0, 0)):
    """Calote de esfera (de cima até `theta` a partir do polo)."""
    prof = [(r * math.sin(theta * (rings - i) / rings), r * math.cos(theta * (rings - i) / rings)) for i in range(rings + 1)]
    prof[-1] = (0, prof[-1][1])
    return lathe(name, prof, mat, seg, at, smooth=180)


# Folha: pé castanho e folha achatada com nervura.
m = Model('leaf')
m.add(cyl('pe', 0.03, 0.04, 0.18, toon('#6b3e1f'), seg=10, at=(0, TOP + 0.06, 0)))
leaf_m = trs((0.14, TOP + 0.16, 0), (0, 0, 0.5))
m.add(to_game(sphere('folha', 0.2, toon('#5cc95c'), seg=16, rings=10, scale=(1, 0.25, 0.55)), leaf_m))
m.add(to_game(box('nervura', 0.36, 0.012, 0.018, toon('#3f9e44'), at=(0, 0.045, 0), bevel=0), leaf_m))
m.add(to_game(box('nervura', 0.12, 0.012, 0.014, toon('#3f9e44'), at=(0.04, 0.042, 0.04), rot=(0, 0.7, 0), bevel=0), leaf_m))
m.add(to_game(box('nervura', 0.12, 0.012, 0.014, toon('#3f9e44'), at=(0.04, 0.042, -0.04), rot=(0, -0.7, 0), bevel=0), leaf_m))

# Orelhas de coelho (cor da personagem, dentro de destaque).
m = Model('bunnyEars')
for side in (1, -1):
    ear_m = trs((side * 0.2, TOP + 0.22, -0.05), (0, 0, -side * 0.18))
    m.add(to_game(capsule('orelha', 0.1, 0.42, MAIN, seg=14), ear_m))
    m.add(to_game(capsule('dentro', 0.05, 0.34, ACCENT, seg=12, at=(0, 0, 0.06)), ear_m), cast=False)

# Orelhas de gato: pirâmides com o interior de destaque.
m = Model('catEars')
for side in (1, -1):
    ear_m = trs((side * 0.3, TOP - 0.02, 0), (0, 0, -side * 0.35))
    m.add(to_game(cone('orelha', 0.16, 0.3, MAIN, seg=4, rot=(0, PI / 4, 0)), ear_m))
    m.add(to_game(cone('dentro', 0.09, 0.18, ACCENT, seg=4, at=(0, -0.03, 0.035), rot=(0, PI / 4, 0)), ear_m), cast=False)

# Antena: haste escura e bola a brilhar.
m = Model('antenna')
m.add(cyl('haste', 0.02, 0.02, 0.35, DARK, seg=8, at=(0, TOP + 0.12, 0)))
m.add(cyl('base', 0.06, 0.07, 0.04, DARK, seg=12, at=(0, TOP - 0.04, 0)))
m.add(sphere('bola', 0.09, team('c'), seg=14, rings=10, at=(0, TOP + 0.32, 0)))

# Cornos curvos (destaque).
m = Model('horns')
for side in (1, -1):
    horn_m = trs((side * 0.25, TOP - 0.04, 0.05), (0, 0, -side * 0.5))
    m.add(to_game(cone('corno', 0.08, 0.28, ACCENT, seg=12), horn_m))
    m.add(to_game(torus('aro', 0.072, 0.012, ACCENT, seg=14, tseg=6, at=(0, -0.1, 0), rot=(PI / 2, 0, 0)), horn_m))

# Boné de hélice: calote vermelha, pé escuro e duas pás amarelas (peça 'helice').
m = Model('propeller')
RED = toon('#ff5a5f')
YEL = toon('#ffcc00')
m.add(dome('calote', 0.2, PI / 2, RED, seg=20, rings=8, at=(0, TOP - 0.12, 0)))
m.add(torus('aba', 0.2, 0.014, RED, seg=24, tseg=6, at=(0, TOP - 0.12, 0), rot=(PI / 2, 0, 0)))
m.add(cyl('pe', 0.025, 0.025, 0.16, DARK, seg=8, at=(0, TOP + 0.04, 0)))
blades = [box('pa', 0.6, 0.02, 0.09, YEL, at=(0, TOP + 0.12, 0), rot=(0, r, 0), bevel=0.008) for r in (0, PI / 2)]
blades.append(sphere('cubo', 0.035, YEL, seg=10, rings=6, at=(0, TOP + 0.13, 0)))
m.part('helice', *blades, pivot=(0, TOP + 0.12, 0))

# Coroa dourada: aro com espessura, 5 bicos com bolinhas e pedras.
m = Model('crown')
GOLD = toon('#ffcc33')
GEM = toon('#ff3b5c')
m.add(cyl('aro', 0.245, 0.26, 0.12, GOLD, seg=20, at=(0, TOP - 0.02, 0), open_=True, smooth=40))
m.add(ring('borda', 0.225, 0.245, GOLD, seg=20, at=(0, TOP + 0.04, 0)))
for i in range(5):
    a = i / 5 * TAU
    m.add(cone('bico', 0.06, 0.16, GOLD, seg=6, at=(math.sin(a) * 0.22, TOP + 0.1, math.cos(a) * 0.22), rot=(0, a, 0)))
    m.add(sphere('ponta', 0.022, GOLD, seg=8, rings=6, at=(math.sin(a) * 0.22, TOP + 0.185, math.cos(a) * 0.22)))
    b = a + TAU / 10
    m.add(sphere('pedra', 0.026, GEM, seg=8, rings=6, at=(math.sin(b) * 0.255, TOP - 0.02, math.cos(b) * 0.255), scale=(1, 1, 0.6)))

# Crista (destaque): 4 bicos do meio para trás.
m = Model('mohawk')
for i in range(4):
    m.add(cone('bico', 0.08, 0.3, ACCENT, seg=8, at=(0, TOP + 0.02 - abs(i - 1.5) * 0.04, 0.25 - i * 0.17), rot=(-0.3 + i * 0.2, 0, 0)))

# Gorro (destaque) com dobra e pompom branco.
m = Model('beanie')
m.add(dome('gorro', 0.54, PI / 2.2, ACCENT, seg=24, rings=10, at=(0, TOP - 0.5, 0)))
m.add(torus('dobra', 0.47, 0.06, ACCENT, seg=28, tseg=8, at=(0, TOP - 0.36, 0), rot=(PI / 2, 0, 0)))
m.add(ico('pompom', 0.11, toon('#ffffff'), sub=2, at=(0, TOP + 0.06, 0)))

# Flor ao lado: miolo amarelo e 5 pétalas (destaque).
m = Model('flower')
m.add(sphere('miolo', 0.07, toon('#ffcc00'), seg=12, rings=8, at=(0.25, TOP - 0.02, 0.2)))
for i in range(5):
    a = i / 5 * TAU
    m.add(sphere('petala', 0.075, ACCENT, seg=12, rings=8, at=(0.25 + math.cos(a) * 0.1, TOP - 0.02 + math.sin(a) * 0.1, 0.18), scale=(1, 1, 0.7)))

export('acessorios')
