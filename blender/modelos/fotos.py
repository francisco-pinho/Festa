"""«Sessão Fotográfica» (minigames/PhotoShoot.ts): pássaros amarelo e azul e borboleta.
As asas são peças ('asa_e' em +z, 'asa_d' em -z) com a origem na raiz, para baterem.
As ovelhas são as de ovelhas.py."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403

reset()


def bird(name, color):
    """Pássaro (centrado no corpo, frente para +x): corpo, barriga, bico, olhos, crista, cauda e asas."""
    m = Model(name)
    body = toon(color)
    m.add(sphere('corpo', 0.4, body, seg=18, rings=12, scale=(1.3, 1, 1)))
    m.add(sphere('barriga', 0.3, toon('#fff6dc'), seg=14, rings=10, scale=(1.1, 0.8, 0.9), at=(0.12, -0.12, 0)), cast=False)
    m.add(cone('bico', 0.1, 0.25, toon('#ff8c1a'), seg=8, at=(0.6, 0.05, 0), rot=(0, 0, -PI / 2)))
    for s in (-1, 1):
        m.add(sphere('olho', 0.07, toon('#ffffff'), seg=8, rings=6, at=(0.38, 0.17, s * 0.22)), cast=False)
        m.add(sphere('pupila', 0.04, toon('#1b1033'), seg=8, rings=6, at=(0.43, 0.18, s * 0.25)), cast=False)
    for i, a in enumerate((-0.4, 0, 0.4)):
        m.add(sphere('crista', 0.08, body, seg=8, rings=6, scale=(0.6, 1.4, 0.5), at=(0.15 + i * 0.08, 0.42, 0), rot=(0, 0, a)), cast=False)
    for i, a in enumerate((-0.35, 0, 0.35)):
        m.add(box('cauda', 0.35, 0.04, 0.12, body, at=(-0.62, 0.12, a * 0.3), rot=(0, a, 0.35), bevel=0.02), cast=False)
    for s, nm in ((1, 'asa_e'), (-1, 'asa_d')):
        wing = sphere(nm, 0.3, body, seg=12, rings=8, scale=(1.1, 0.18, 1), at=(-0.02, 0.15, s * 0.45))
        tip = sphere('ponta', 0.14, toon('#ffffff'), seg=8, rings=6, scale=(1.2, 0.2, 1), at=(-0.15, 0.17, s * 0.62))
        m.part(nm, wing, tip, cast=False, pivot=(0, 0.15, s * 0.22))


bird('passaro_amarelo', '#ffd23f')
bird('passaro_azul', '#3fa7ff')

# Borboleta (centrada, corpo ao longo de x): corpo, antenas e asas cor-de-rosa com pintas.
m = Model('borboleta')
DARK = toon('#3a3150')
m.add(capsule('corpo', 0.06, 0.4, DARK, seg=10, rot=(0, 0, PI / 2)))
m.add(sphere('cabeca', 0.08, DARK, seg=10, rings=8, at=(0.3, 0.02, 0)))
for s in (-1, 1):
    m.add(tube('antena', [(0.33, 0.06, s * 0.03), (0.42, 0.2, s * 0.08), (0.5, 0.26, s * 0.14)], 0.01, DARK, seg=4), cast=False)
    m.add(sphere('ponta', 0.025, DARK, seg=6, rings=4, at=(0.5, 0.26, s * 0.14)), cast=False)
PINK = toon('#ff6fb5', side='double')
SPOT = toon('#ffffff', side='double')
for s, nm in ((1, 'asa_e'), (-1, 'asa_d')):
    parts = [
        disc('asa', 0.3, PINK, seg=16, at=(0.1, 0, s * 0.32), rot=(0, 0, 0)),
        disc('asa', 0.22, PINK, seg=14, at=(-0.18, 0, s * 0.26)),
        disc('pinta', 0.07, SPOT, seg=10, at=(0.14, 0.005, s * 0.4)),
        disc('pinta', 0.05, SPOT, seg=10, at=(-0.2, 0.005, s * 0.3)),
    ]
    m.part(nm, *parts, cast=False, pivot=(0, 0, s * 0.05))

export('fotos')
