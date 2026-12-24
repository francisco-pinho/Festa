"""«Corrida de Canoas» (minigames/Canoe.ts): canoa_1..canoa_8 (casco aberto para 1 a 8 remadores;
fora na cor da equipa = slot a, dentro madeira, bancos onde se sentam) e remo (pá = slot a).
A canoa anda para +x; a origem é o centro do casco (o jogo põe o grupo a y = 0.2)."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403
from kit import _obj  # noqa: E402

reset()
B = 0.45          # meia largura a meio
SEG_X, SEG_T = 28, 12


def shell(name, mat, A, inner):
    """Casca em U ao longo de x (pontas afiadas, borda a subir nas pontas). `inner`: virada para dentro."""
    k = 0.86 if inner else 1.0
    bm = bmesh.new()
    rows = []
    for i in range(SEG_X + 1):
        u = -1 + 2 * i / SEG_X
        x = u * A * (0.97 if inner else 1.0)
        w = max(0.004, B * (1 - u * u) ** 0.55) * k
        top = 0.45 + 0.3 * u ** 4
        bottom = -0.55 + 0.4 * u ** 4
        if inner:
            bottom = bottom + 0.1
        rows.append([bm.verts.new(V(x, top - (top - bottom) * math.sin(PI * j / SEG_T), w * math.cos(PI * j / SEG_T)))
                     for j in range(SEG_T + 1)])
    for a, b in zip(rows, rows[1:]):
        for j in range(SEG_T):
            bm.faces.new((a[j], a[j + 1], b[j + 1], b[j]))
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
    # Normais: a de fora afasta-se de um ponto bem acima do casco; a de dentro vira-se para ele.
    for f in bm.faces:
        f.normal_update()
        c = f.calc_center_median()
        out = f.normal.dot(c - V(c.x, 5, 0)) > 0
        if out == inner:
            f.normal_flip()
    o = _obj(name, bm, mat)
    return finish(o, 0, smooth=70)


def rim(name, mat, A):
    """Borda (alcatrate) a ligar a casca de fora à de dentro, com um pouco de espessura por cima."""
    bm = bmesh.new()
    pts = []
    for side in (1, -1):
        rng = range(SEG_X + 1) if side == 1 else range(SEG_X, -1, -1)
        for i in rng:
            u = -1 + 2 * i / SEG_X
            x = u * A
            w = max(0.004, B * (1 - u * u) ** 0.55)
            pts.append((x, 0.45 + 0.3 * u ** 4, side * w))
    return tube(name, pts, 0.045, mat, seg=6, caps=False)


def canoe(n):
    length = 1.4 + n * 1.3
    A = (length + 1.5) / 2
    m = Model(f'canoa_{n}')
    m.add(shell('casco', team('a'), A, False))
    m.add(shell('interior', toon('#c58a4a'), A, True), cast=False)
    m.add(rim('borda', toon('#5b3a1e'), A))
    # Bancos à altura de onde os remadores se sentam (o jogo põe-nos a y = 0.1).
    SEAT = surf('wood', '#a8763e', along='z')
    for k in range(n):
        x = -length / 2 + 0.9 + k * 1.3
        u = x / A
        w = B * 0.86 * (1 - u * u) ** 0.55
        m.add(box('banco', 0.42, 0.07, w * 2, SEAT, at=(x - 0.05, 0.065, 0), bevel=0.02), cast=False)
    # Ponteiras de madeira à proa e à popa.
    for sx in (-1, 1):
        m.add(cone('ponteira', 0.06, 0.2, toon('#5b3a1e'), seg=8, at=(sx * (A - 0.02), 0.82, 0), rot=(0, 0, -sx * 0.6)))


for n in range(1, 9):
    canoe(n)

# Remo (origem no ponto onde roda; o cabo desce): cabo de madeira, punho e pá na cor da equipa.
m = Model('remo')
m.add(cyl('cabo', 0.075, 0.075, 2.3, toon('#e0a96a'), seg=10, at=(0, -0.75, 0)))
m.add(cyl('punho', 0.07, 0.07, 0.28, toon('#5b3a1e'), seg=8, at=(0, 0.4, 0), rot=(PI / 2, 0, 0), bevel=0.02))
blade = capsule('pa', 0.24, 0.5, team('a'), seg=14)
place(blade, at=(0, -1.85, 0), rot=(0, PI / 2, 0), scale=(1, 1, 0.25))
m.add(blade)
m.add(cyl('colar', 0.1, 0.1, 0.08, toon('#5b3a1e'), seg=10, at=(0, -1.45, 0)))

export('canoa')
