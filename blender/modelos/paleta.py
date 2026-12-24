"""
Paleta de cores do jogo, à maneira da KayKit: uma imagem com um degradé vertical por cor (claro em
cima, escuro em baixo), usada por todos os modelos do Blender (kit.py) e pelo jogo (props.ts, 'pal').

- As primeiras casas são as das próprias texturas da KayKit (CC0); uma cor parecida com uma delas usa essa.
- As outras cores ganham uma casa nova, com um degradé igual aos da KayKit à volta da cor pedida.

`paleta.json` guarda as casas e a que cada cor calhou: só se acrescenta (as casas nunca mudam de sítio,
senão os .glb já feitos ficavam com as cores trocadas). A imagem é models/festa/paleta.png.
"""
import json
import os
import struct
import zlib

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
PACKS = os.path.abspath(os.path.join(HERE, '..', '..', 'apps', 'web', 'public', 'models'))
JSON = os.path.join(HERE, 'paleta.json')
PNG = os.path.join(PACKS, 'festa', 'paleta.png')

COLS, ROWS, SIZE, STOPS = 16, 16, 1024, 8
CW, CH = SIZE // COLS, SIZE // ROWS
SNAP = 11  # diferença (Lab) até à qual se usa a cor da KayKit
ATLASES = [
    'kaykit-mixed1/kaykit_texture_A', 'kaykit-dungeon/dungeon_texture', 'kaykit-restaurant/restaurantbits_texture',
    'kaykit-city/citybits_texture', 'kaykit-holiday/holiday_bits_texture', 'kaykit-platformer/platformer_texture',
]


def _lin(v):
    return np.where(v <= 0.04045, v / 12.92, ((v + 0.055) / 1.055) ** 2.4)


def _srgb(v):
    v = np.clip(v, 0, 1)
    return np.where(v <= 0.0031308, v * 12.92, 1.055 * v ** (1 / 2.4) - 0.055)


_M = np.array([[0.4124, 0.3576, 0.1805], [0.2126, 0.7152, 0.0722], [0.0193, 0.1192, 0.9505]])
_W = np.array([0.95047, 1.0, 1.08883])


def lab(rgb):
    x = (_lin(np.asarray(rgb, float)) @ _M.T) / _W
    f = np.where(x > 0.008856, np.cbrt(x), 7.787 * x + 16 / 116)
    return np.stack([116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])], -1)


def unlab(v):
    v = np.asarray(v, float)
    fy = (v[..., 0] + 16) / 116
    f = np.stack([fy + v[..., 1] / 500, fy, fy - v[..., 2] / 200], -1)
    x = np.where(f > 0.206893, f ** 3, (f - 16 / 116) / 7.787) * _W
    return _srgb(x @ np.linalg.inv(_M).T)


def _rgb(c):
    return np.array([int(c[i:i + 2], 16) / 255 for i in (1, 3, 5)])


def _hex(v):
    return '#' + ''.join(f'{int(round(float(x) * 255)):02x}' for x in np.clip(v, 0, 1))


_WEIGHT = np.array([1, 1.5, 2, 2, 1.5, 1, 0.6, 0.4])


def _far(a, b):
    """Diferença entre dois degradés (conta mais a parte de cima, que é a que mais se vê)."""
    d = np.linalg.norm(lab(np.array([_rgb(c) for c in a])) - lab(np.array([_rgb(c) for c in b])), axis=-1)
    return float((d * _WEIGHT).sum() / _WEIGHT.sum())


def _gradient(c):
    """Degradé à KayKit com a cor `c` no terço de cima: aclara para cima, escurece e arrefece para baixo."""
    L, a, b = lab(_rgb(c))
    up, down = min(9, 3 + L * 0.12), 5 + L * 0.28
    out = []
    for i in range(STOPS):
        t = i / (STOPS - 1) - 2.5 / (STOPS - 1)
        d = -t / 0.36 * up if t < 0 else -t / 0.64 * down
        k = max(0, t) / 0.64
        out.append(_hex(unlab(np.array([np.clip(L + d, 0, 100), a * (1 + 0.04 * k) + 2.5 * k, b * (1 - 0.1 * k) - 5 * k]))))
    return out


def _from_packs():
    """As casas (8 × 4) das texturas da KayKit, sem repetidas."""
    import bpy
    cells = []
    for name in ATLASES:
        img = bpy.data.images.load(os.path.join(PACKS, *f'{name}.png'.split('/')))
        w, h = img.size
        px = np.array(img.pixels[:]).reshape(h, w, 4)[::-1, :, :3]
        bpy.data.images.remove(img)
        for r in range(4):
            for c in range(8):
                x = int((c + 0.35) * w / 8)
                ys = [int((r + 0.03 + 0.94 * i / (STOPS - 1)) * h / 4) for i in range(STOPS)]
                stops = [_hex(px[y, x]) for y in ys]
                L = lab(np.array([_rgb(s) for s in stops]))
                if L[0][0] > 90 and L[-1][0] < 20:
                    continue  # espaço livre (branco a preto)
                if any(np.abs(L - lab(np.array([_rgb(s) for s in o]))).max() < 4 for o in cells):
                    continue
                cells.append(stops)
    return cells


_data = None
_dirty = False


def _load():
    global _data, _dirty
    if _data is None:
        if os.path.exists(JSON):
            with open(JSON, encoding='utf-8') as f:
                _data = json.load(f)
        else:
            _data = {'cells': _from_packs(), 'colors': {}}
            _dirty = True
            save()
    return _data


def cell(color):
    """A casa da cor `color` ('#rrggbb'); se não houver nenhuma parecida, cria-a."""
    global _dirty
    d = _load()
    c = color.lower()
    if c in d['colors']:
        return d['colors'][c]
    want = _gradient(c)
    dist = [_far(s, want) for s in d['cells']]
    i = int(np.argmin(dist))
    if dist[i] > SNAP and len(d['cells']) < COLS * ROWS:
        d['cells'].append(want)
        i = len(d['cells']) - 1
    d['colors'][c] = i
    _dirty = True
    return i


def uv(i, t):
    """UV (Blender) na casa `i`, à altura `t` do degradé (0 = cimo, claro; 1 = fundo, escuro)."""
    r, c = divmod(i, COLS)
    y = r + 0.05 + 0.9 * min(1, max(0, t))
    return ((c + 0.5) / COLS, 1 - y / ROWS)


def save():
    global _dirty
    if not _dirty:
        return
    img = np.zeros((SIZE, SIZE, 3))
    at = np.linspace(0, STOPS - 1, CH)
    for i, stops in enumerate(_data['cells']):
        r, c = divmod(i, COLS)
        g = np.array([_rgb(s) for s in stops])
        col = np.stack([np.interp(at, range(STOPS), g[:, k]) for k in range(3)], -1)
        img[r * CH:(r + 1) * CH, c * CW:(c + 1) * CW] = col[:, None]
    raw = np.zeros((SIZE, SIZE * 3 + 1), np.uint8)
    raw[:, 1:] = np.round(img * 255).astype(np.uint8).reshape(SIZE, -1)

    def chunk(kind, data):
        return struct.pack('>I', len(data)) + kind + data + struct.pack('>I', zlib.crc32(kind + data))

    os.makedirs(os.path.dirname(PNG), exist_ok=True)
    with open(PNG, 'wb') as f:
        f.write(b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', SIZE, SIZE, 8, 2, 0, 0, 0))
                + chunk(b'IDAT', zlib.compress(raw.tobytes(), 9)) + chunk(b'IEND', b''))
    with open(JSON, 'w', encoding='utf-8', newline='\n') as f:
        json.dump(_data, f, indent=0)
    _dirty = False
