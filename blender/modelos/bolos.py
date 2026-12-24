"""«Bolos em Série» (minigames/CakeFactory.ts): forno, embaladora, passadeira, rolos, bicos, bolo e coberturas."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403

reset()

BELT_Y = 0.9
HALF = 7
MOUTH_Y = BELT_Y + 0.45
METAL = surf('metal', '#9aa3ad')
STEEL = surf('metal', '#c0c8d0')
DARK_METAL = surf('metal', '#5b5f66')


def mouth(m, glow, inner):
    """Boca virada para +x: moldura de metal, fundo escuro e (no forno) brasas em baixo."""
    w, h, x = 1.4, 0.95, 1.1
    t = 0.12
    m.add(
        box('moldura_cima', 0.14, t, w + 2 * t, METAL, at=(x, MOUTH_Y + h / 2 + t / 2, 0), bevel=0.03),
        box('moldura_baixo', 0.16, t, w + 2 * t, METAL, at=(x, MOUTH_Y - h / 2 - t / 2, 0), bevel=0.03),
        box('moldura_e', 0.14, h, t, METAL, at=(x, MOUTH_Y, w / 2 + t / 2), bevel=0.03),
        box('moldura_d', 0.14, h, t, METAL, at=(x, MOUTH_Y, -w / 2 - t / 2), bevel=0.03),
        cast=False,
    )
    m.add(quad('fundo', w, h, basic(inner), at=(x + 0.004, MOUTH_Y, 0), rot=(0, PI / 2, 0)), cast=False)
    if glow:
        m.add(quad('brasas', w * 0.92, 0.3, basic(glow), at=(x + 0.008, MOUTH_Y - h / 2 + 0.17, 0), rot=(0, PI / 2, 0)), cast=False)
        # Brilho das brasas, mais fraco por cima.
        m.add(quad('calor', w * 0.92, 0.25, basic('#c2410c'), at=(x + 0.007, MOUTH_Y - h / 2 + 0.42, 0), rot=(0, PI / 2, 0)), cast=False)


# Forno (entrada da passadeira): tijolo, chaminé, base de pedra, botões.
m = Model('forno')
BRICK = surf('brick', '#b5523b')
m.add(
    box('corpo', 2.2, 2.2, 1.9, BRICK, at=(0, 1.3, 0), bevel=0.06),
    box('base', 2.36, 0.22, 2.06, surf('stone', '#8d8478'), at=(0, 0.11, 0), bevel=0.04),
    box('tampo', 2.32, 0.14, 2.02, surf('stone', '#8d8478'), at=(0, 2.43, 0), bevel=0.04),
    receive=True,
)
mouth(m, '#ff8a2a', '#5a1a08')
m.add(
    cyl('chamine', 0.22, 0.26, 1.1, DARK_METAL, seg=16, at=(-0.5, 2.95, -0.3), bevel=0.02),
    cyl('chamine_aro', 0.29, 0.29, 0.12, DARK_METAL, seg=16, at=(-0.5, 3.48, -0.3), bevel=0.03),
    cyl('chamine_pe', 0.34, 0.36, 0.1, DARK_METAL, seg=16, at=(-0.5, 2.53, -0.3), bevel=0.02),
)
for z in (-0.5, 0.5):
    m.add(
        cyl('botao_base', 0.11, 0.11, 0.05, METAL, seg=16, at=(1.12, 2.08, z), rot=(0, 0, PI / 2), bevel=0.015),
        cyl('botao', 0.07, 0.08, 0.1, toon('#2b2b33'), seg=12, at=(1.17, 2.08, z), rot=(0, 0, PI / 2), bevel=0.015),
        box('botao_risco', 0.02, 0.1, 0.02, toon('#ffd23f'), at=(1.225, 2.11, z), bevel=0),
        cast=False,
    )
# Termómetro redondo ao meio.
m.add(
    cyl('relogio', 0.16, 0.16, 0.05, METAL, seg=20, at=(1.12, 2.08, 0), rot=(0, 0, PI / 2), bevel=0.015),
    cyl('relogio_vidro', 0.125, 0.125, 0.02, toon('#fff7e6'), seg=20, at=(1.15, 2.08, 0), rot=(0, 0, PI / 2)),
    box('relogio_ponteiro', 0.01, 0.1, 0.02, toon('#e8333c'), at=(1.165, 2.11, 0.02), rot=(0.5, 0, 0), bevel=0),
    cast=False,
)

# Embaladora (saída): caixa de cartão com fita e laço por cima.
m = Model('embaladora')
CARD = surf('paint', '#d9a35f')
RED = toon('#e8333c')
m.add(
    box('corpo', 2.2, 2.4, 1.9, CARD, at=(0, 1.2, 0), bevel=0.05),
    box('tampa', 2.28, 0.28, 1.98, surf('paint', '#c99350'), at=(0, 2.28, 0), bevel=0.04),
    receive=True,
)
mouth(m, None, '#120c08')
m.add(
    box('fita', 2.32, 0.06, 0.25, RED, at=(0, 2.43, 0), bevel=0.02),
    box('fita2', 0.25, 0.06, 2.02, RED, at=(0, 2.43, 0), bevel=0.02),
    box('fita_lado_e', 0.25, 2.4, 0.04, RED, at=(0, 1.2, 0.975), bevel=0.01),
    box('fita_lado_d', 0.25, 2.4, 0.04, RED, at=(0, 1.2, -0.975), bevel=0.01),
    box('fita_lado_t', 0.04, 2.4, 0.25, RED, at=(-1.125, 1.2, 0), bevel=0.01),
    cast=False,
)
for s in (-1, 1):
    m.add(torus('laco', 0.17, 0.055, RED, seg=20, tseg=8, at=(s * 0.18, 2.6, 0), rot=(0, 0, s * 0.5), arc=TAU))
    m.add(box('ponta', 0.1, 0.03, 0.3, RED, at=(s * 0.12, 2.47, s * 0.25), rot=(0, s * 0.4, 0), bevel=0.01), cast=False)
m.add(sphere('no', 0.09, RED, seg=12, rings=8, at=(0, 2.56, 0)))

# Passadeira: base de borracha, rebordos de metal, rodapé escuro e a faixa da cor da equipa (slot a).
m = Model('passadeira')
L = HALF * 2 + 1
m.add(
    box('base', L, BELT_Y - 0.12, 1.3, surf('rubber', '#3a3a4a'), at=(0, (BELT_Y - 0.12) / 2 + 0.12, 0), bevel=0.04),
    box('rodape', L - 0.1, 0.12, 1.2, toon('#24242e'), at=(0, 0.06, 0), bevel=0.02),
    box('tapete', L + 0.02, 0.04, 1.24, surf('rubber', '#2c2c38'), at=(0, BELT_Y - 0.02, 0), bevel=0.015),
    receive=True,
)
for z in (-0.655, 0.655):
    m.add(box('rebordo', L + 0.04, 0.08, 0.05, STEEL, at=(0, BELT_Y - 0.08, z), bevel=0.015), cast=False)
for x in range(-HALF, HALF + 1, 2):
    m.add(cyl('parafuso', 0.035, 0.035, 0.02, STEEL, seg=8, at=(x, BELT_Y - 0.08, 0.685), rot=(PI / 2, 0, 0)), cast=False)
m.add(box('faixa', L, 0.06, 0.12, team('a'), at=(0, BELT_Y + 0.01, 0.66), bevel=0.015), cast=False)

# Rolo: gira à volta do próprio eixo (y); ranhuras para se ver a rodar.
m = Model('rolo')
r = cyl('rolo', 0.09, 0.09, 1.2, toon('#8a8a99'), seg=10, bevel=0.012, smooth=0)
m.add(r, cast=False)
for i in range(5):
    a = TAU * i / 5
    m.add(box('ranhura', 0.02, 1.14, 0.03, toon('#5e5e6c'), at=(math.cos(a) * 0.088, 0, math.sin(a) * 0.088), rot=(0, -a, 0), bevel=0), cast=False)
m.add(cyl('tampa', 0.06, 0.06, 1.24, toon('#c9ccd4'), seg=10), cast=False)

# Posto: braço por cima da passadeira com o bico (estrela de pasteleiro) e a marca no chão.
m = Model('posto')
m.add(
    box('braco', 0.15, 0.15, 1.2, surf('metal', '#c0c8d0', along='z'), at=(0, BELT_Y + 1.6, -0.6), bevel=0.03),
    cyl('colar', 0.12, 0.12, 0.08, STEEL, seg=16, at=(0, BELT_Y + 1.6, -1.18), rot=(PI / 2, 0, 0), bevel=0.02),
    cyl('pescoco', 0.09, 0.11, 0.18, STEEL, seg=16, at=(0, BELT_Y + 1.5, 0), bevel=0.02),
    cyl('anel', 0.24, 0.24, 0.06, toon('#ffd23f'), seg=20, at=(0, BELT_Y + 1.42, 0), bevel=0.02),
)
# Bico em estrela: cone com estrias.
noz = cone('bico', 0.22, 0.4, STEEL, seg=32, at=(0, BELT_Y + 1.35 - 0.02, 0), rot=(PI, 0, 0))
deform(noz, lambda x, y, z: (x * (1 + 0.1 * math.cos(8 * math.atan2(z, x))), y, z * (1 + 0.1 * math.cos(8 * math.atan2(z, x)))))
m.add(noz)
m.add(box('marca', 0.06, 0.02, 1.25, toon('#ffd23f'), at=(0, BELT_Y + 0.03, 0), bevel=0.008), cast=False)

# Bolo: pão de ló com recheio, num prato com aba. Origem no topo do bolo.
m = Model('bolo')
sponge = lathe('pao', [(0, -0.4), (0.58, -0.4), (0.585, -0.32), (0.57, -0.12), (0.555, -0.03), (0.52, 0), (0, 0.005)], toon('#f2c98a'), seg=28)
m.add(sponge)
m.add(lathe('recheio', [(0.583, -0.24), (0.592, -0.22), (0.592, -0.18), (0.581, -0.16)], toon('#fff3e0'), seg=28), cast=False)
m.add(lathe('prato', [(0, -0.42), (0.6, -0.42), (0.66, -0.4), (0.72, -0.37), (0.71, -0.36), (0.64, -0.385), (0, -0.385)], toon('#f4f1ea'), seg=28), cast=False)

# Coberturas (cada uma na sua posição em cima do bolo; o jogo só mexe em x/z).
m = Model('natas')
m.add(lathe('natas', [(0, 0), (0.55, 0), (0.545, 0.06), (0.51, 0.11), (0.47, 0.125), (0, 0.13)], toon('#fffaf0'), seg=28))
for i in range(10):
    a = TAU * i / 10
    d = lathe('bolinha', [(0, 0), (0.07, 0), (0.075, 0.03), (0.05, 0.07), (0.02, 0.1), (0, 0.11)], toon('#fffaf0'), seg=8, at=(math.cos(a) * 0.43, 0.11, math.sin(a) * 0.43), rot=(0, a, 0), smooth=0)
    m.add(d, cast=False)

m = Model('chocolate')
m.add(lathe('chocolate', [(0, 0.12), (0.5, 0.12), (0.505, 0.15), (0.48, 0.175), (0, 0.18)], toon('#6b3a1f'), seg=28))
for i in range(9):
    a = TAU * (i + 0.3) / 9
    h = 0.02 + 0.025 * ((i * 5) % 3)
    m.add(capsule('pingo', 0.03, h, toon('#6b3a1f'), seg=8, at=(math.cos(a) * 0.495, 0.135 - h / 2, math.sin(a) * 0.495)), cast=False)

m = Model('morango')
m.add(lathe('morango', [(0, -0.09), (0.03, -0.075), (0.065, -0.03), (0.09, 0.03), (0.08, 0.065), (0.04, 0.08), (0, 0.082)], toon('#e8333c'), seg=12))
for i in range(5):
    a = TAU * i / 5
    m.add(box('folha', 0.07, 0.012, 0.03, toon('#3f9b3a'), at=(math.cos(a) * 0.04, 0.085, math.sin(a) * 0.04), rot=(0, -a, 0.35), bevel=0.004), cast=False)
for i in range(6):
    a = TAU * i / 6 + 0.4
    m.add(sphere('semente', 0.008, toon('#ffd23f'), seg=4, rings=3, at=(math.cos(a) * 0.075, 0.0 + (i % 2) * 0.03, math.sin(a) * 0.075)), cast=False)

m = Model('vela')
m.add(cyl('vela', 0.04, 0.04, 0.35, toon('#7fb8ff'), seg=12, at=(0, 0.35, 0), bevel=0.008))
for i in range(4):
    m.add(cyl('risca', 0.042, 0.042, 0.03, toon('#ffffff'), seg=12, at=(0, 0.22 + i * 0.08, 0), rot=(0.25, 0, 0)), cast=False)
m.add(cyl('pavio', 0.006, 0.006, 0.05, toon('#2b2b33'), seg=4, at=(0, 0.545, 0)), cast=False)
m.add(lathe('chama', [(0, 0.52), (0.035, 0.545), (0.045, 0.575), (0.03, 0.615), (0, 0.66)], toon('#ffb21e', e='#ff8a00', ei=0.6), seg=10), cast=False)

# Confeito: pauzinho arredondado, na cor que o jogo der (slot a).
m = Model('confeito')
m.add(capsule('confeito', 0.015, 0.035, team('a'), seg=6, rot=(0, 0, PI / 2)), cast=False)

export('bolos')
