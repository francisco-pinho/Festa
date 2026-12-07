/**
 * Desenho das superfícies de three/surfaces.ts (sem three.js: corre num Web Worker, para a sala
 * não engasgar enquanto se desenham). Cada tipo é desenhado em 512×512 (repete-se sem costura) e
 * sai em duas imagens RGBA:
 *  - cor: RGB = multiplicador da cor do material (÷2, média 1); A = multiplicador da rugosidade (÷4);
 *  - relevo: RG = normal (x, y); B = máscara da cor de acento.
 */

export type SurfaceKind =
  | 'planks'
  | 'wood'
  | 'bark'
  | 'stone'
  | 'cobble'
  | 'brick'
  | 'rock'
  | 'tiles'
  | 'metal'
  | 'tread'
  | 'rubber'
  | 'asphalt'
  | 'pavement'
  | 'sand'
  | 'grass'
  | 'dirt'
  | 'snow'
  | 'ice'
  | 'clay'
  | 'felt'
  | 'fabric'
  | 'tartan'
  | 'hay'
  | 'plaster'
  | 'paint';

export const SURFACE_KINDS: readonly SurfaceKind[] = [
  'planks', 'wood', 'bark', 'stone', 'cobble', 'brick', 'rock', 'tiles', 'metal', 'tread', 'rubber', 'asphalt', 'pavement',
  'sand', 'grass', 'dirt', 'snow', 'ice', 'clay', 'felt', 'fabric', 'tartan', 'hay', 'plaster', 'paint',
];

const S = 512;
const N = S * S;
type Rnd = () => number;

// ── Ferramentas de desenho ─────────────────────────────────────────────

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const wrap = (v: number) => ((v % S) + S) % S;
const at = (x: number, y: number) => wrap(y) * S + wrap(x);

/** O que um tipo desenha: cor (multiplicador por canal, em tons «à vista»), altura, rugosidade e acento. */
class Fields {
  readonly r = new Float32Array(N).fill(1);
  readonly g = new Float32Array(N).fill(1);
  readonly b = new Float32Array(N).fill(1);
  /** Altura (0 = fundo, 1 = alto). */
  readonly h = new Float32Array(N).fill(0.5);
  /** Multiplicador da rugosidade do material. */
  readonly ro = new Float32Array(N).fill(1);
  /** Quanto o píxel leva a cor de acento (0–1). */
  readonly acc = new Float32Array(N);
  set(i: number, r: number, g = r, b = r): void {
    this.r[i] = r;
    this.g[i] = g;
    this.b[i] = b;
  }
  mul(i: number, r: number, g = r, b = r): void {
    this.r[i]! *= r;
    this.g[i]! *= g;
    this.b[i]! *= b;
  }
  /** Mistura com outra cor (multiplicadores) na proporção `a`. */
  mix(i: number, a: number, r: number, g = r, b = r): void {
    this.r[i] = this.r[i]! + (r - this.r[i]!) * a;
    this.g[i] = this.g[i]! + (g - this.g[i]!) * a;
    this.b[i] = this.b[i]! + (b - this.b[i]!) * a;
  }
}

const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

/** Ruído de valor que se repete na textura: `px`×`py` células (alongado quando são diferentes). */
function noise(px: number, py: number, r: Rnd): Float32Array {
  px = Math.max(1, Math.min(S, Math.round(px)));
  py = Math.max(1, Math.min(S, Math.round(py)));
  const lat = new Float32Array(px * py);
  for (let i = 0; i < lat.length; i++) lat[i] = r();
  const out = new Float32Array(N);
  const x0 = new Int32Array(S);
  const x1 = new Int32Array(S);
  const tx = new Float32Array(S);
  for (let x = 0; x < S; x++) {
    const f = (x / S) * px;
    const i = Math.floor(f);
    x0[x] = i % px;
    x1[x] = (i + 1) % px;
    tx[x] = fade(f - i);
  }
  for (let y = 0; y < S; y++) {
    const f = (y / S) * py;
    const j = Math.floor(f);
    const ty = fade(f - j);
    const r0 = (j % py) * px;
    const r1 = ((j + 1) % py) * px;
    for (let x = 0; x < S; x++) {
      const t = tx[x]!;
      const a = lat[r0 + x0[x]!]!;
      const b = lat[r0 + x1[x]!]!;
      const c = lat[r1 + x0[x]!]!;
      const d = lat[r1 + x1[x]!]!;
      const top = a + (b - a) * t;
      out[y * S + x] = top + (c + (d - c) * t - top) * ty;
    }
  }
  return out;
}

/** Estica um campo para 0–1. */
function norm(f: Float32Array): Float32Array {
  let lo = Infinity;
  let hi = -Infinity;
  for (let i = 0; i < f.length; i++) {
    lo = Math.min(lo, f[i]!);
    hi = Math.max(hi, f[i]!);
  }
  const k = 1 / Math.max(1e-6, hi - lo);
  for (let i = 0; i < f.length; i++) f[i] = (f[i]! - lo) * k;
  return f;
}

/** Várias oitavas de ruído, já esticadas para 0–1. */
function fbm(px: number, py: number, octaves: number, r: Rnd, gain = 0.5): Float32Array {
  const out = new Float32Array(N);
  let amp = 1;
  for (let o = 0; o < octaves; o++) {
    const n = noise(px * 2 ** o, py * 2 ** o, r);
    for (let i = 0; i < N; i++) out[i]! += n[i]! * amp;
    amp *= gain;
  }
  return norm(out);
}

/** Valor de um campo num ponto qualquer (bilinear, com a repetição da textura). */
function sample(f: Float32Array, x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const tx = x - ix;
  const ty = y - iy;
  const a = f[at(ix, iy)]!;
  const b = f[at(ix + 1, iy)]!;
  const c = f[at(ix, iy + 1)]!;
  const d = f[at(ix + 1, iy + 1)]!;
  return a + (b - a) * tx + (c - a + (d - c - b + a) * tx) * ty;
}

/** Células (pedras, lajes): para cada píxel, a célula, a distância à borda dela e a posição dentro. */
interface Cells {
  /** Distância à borda da célula (em píxeis). */
  edge: Float32Array;
  /** Distância ao centro da célula (em píxeis). */
  f1: Float32Array;
  id: Int32Array;
  /** Posição do píxel em relação ao centro da célula (em células). */
  ox: Float32Array;
  oy: Float32Array;
  count: number;
}

function cells(n: number, r: Rnd, jitter = 0.8): Cells {
  const cx = new Float32Array(n * n);
  const cy = new Float32Array(n * n);
  for (let i = 0; i < n * n; i++) {
    cx[i] = 0.5 + (r() - 0.5) * jitter;
    cy[i] = 0.5 + (r() - 0.5) * jitter;
  }
  const out: Cells = { edge: new Float32Array(N), f1: new Float32Array(N), id: new Int32Array(N), ox: new Float32Array(N), oy: new Float32Array(N), count: n * n };
  const px = S / n;
  for (let y = 0; y < S; y++) {
    const fy = ((y + 0.5) / S) * n;
    const gy0 = Math.floor(fy);
    for (let x = 0; x < S; x++) {
      const fx = ((x + 0.5) / S) * n;
      const gx0 = Math.floor(fx);
      // Ponto mais perto
      let d1 = Infinity;
      let ax = 0;
      let ay = 0;
      let best = 0;
      for (let j = -1; j <= 1; j++)
        for (let i = -1; i <= 1; i++) {
          const gx = gx0 + i;
          const gy = gy0 + j;
          const k = (((gy % n) + n) % n) * n + (((gx % n) + n) % n);
          const qx = gx + cx[k]!;
          const qy = gy + cy[k]!;
          const d = (qx - fx) ** 2 + (qy - fy) ** 2;
          if (d < d1) {
            d1 = d;
            ax = qx;
            ay = qy;
            best = k;
          }
        }
      // Distância à borda: a menor distância às mediatrizes com os vizinhos.
      let edge = Infinity;
      const bx0 = Math.floor(ax);
      const by0 = Math.floor(ay);
      for (let j = -2; j <= 2; j++)
        for (let i = -2; i <= 2; i++) {
          const gx = bx0 + i;
          const gy = by0 + j;
          const k = (((gy % n) + n) % n) * n + (((gx % n) + n) % n);
          const qx = gx + cx[k]!;
          const qy = gy + cy[k]!;
          const dx = qx - ax;
          const dy = qy - ay;
          const l = Math.hypot(dx, dy);
          if (l < 1e-5) continue;
          const e = -((fx - (ax + qx) / 2) * dx + (fy - (ay + qy) / 2) * dy) / l;
          if (e < edge) edge = e;
        }
      const o = y * S + x;
      out.edge[o] = edge * px;
      out.f1[o] = Math.sqrt(d1) * px;
      out.id[o] = best;
      out.ox[o] = fx - ax;
      out.oy[o] = fy - ay;
    }
  }
  return out;
}

/** Percorre uma elipse (com a repetição da textura): `fn(i, d)` com d = 0 no centro e 1 na borda. */
function disc(cx: number, cy: number, rx: number, ry: number, rot: number, fn: (i: number, d: number) => void): void {
  const R = Math.ceil(Math.max(rx, ry)) + 1;
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  const ix = Math.round(cx);
  const iy = Math.round(cy);
  for (let y = -R; y <= R; y++)
    for (let x = -R; x <= R; x++) {
      const dx = ix + x - cx;
      const dy = iy + y - cy;
      const u = (dx * c + dy * s) / rx;
      const v = (-dx * s + dy * c) / ry;
      const d = Math.sqrt(u * u + v * v);
      if (d <= 1) fn(at(ix + x, iy + y), d);
    }
}

const scratch = new Float32Array(N);
const touched: number[] = [];

/** Traço com `w` px de largura por uma linha de pontos: `fn(i, cobertura)` uma vez por píxel. */
function stroke(pts: readonly (readonly [number, number])[], w: number, fn: (i: number, cov: number) => void): void {
  const R = w / 2 + 1;
  for (let k = 0; k + 1 < pts.length; k++) {
    const [ax, ay] = pts[k]!;
    const [bx, by] = pts[k + 1]!;
    const dx = bx - ax;
    const dy = by - ay;
    const l2 = dx * dx + dy * dy || 1;
    // Cada píxel à volta do segmento: cobertura pela distância ao segmento.
    for (let y = Math.floor(Math.min(ay, by) - R); y <= Math.ceil(Math.max(ay, by) + R); y++)
      for (let x = Math.floor(Math.min(ax, bx) - R); x <= Math.ceil(Math.max(ax, bx) + R); x++) {
        const t = clamp01(((x - ax) * dx + (y - ay) * dy) / l2);
        const cov = clamp01(w / 2 + 0.5 - Math.hypot(x - ax - dx * t, y - ay - dy * t));
        if (cov <= 0) continue;
        const o = at(x, y);
        if (scratch[o] === 0) touched.push(o);
        if (cov > scratch[o]!) scratch[o] = cov;
      }
  }
  for (const o of touched) {
    fn(o, scratch[o]!);
    scratch[o] = 0;
  }
  touched.length = 0;
}

/** Linha curva ao calhas (riscos, fendas, palhas): `n` pontos a partir de (x, y) na direção `a`. */
function wander(x: number, y: number, a: number, len: number, bend: number, r: Rnd, n = 8): [number, number][] {
  const pts: [number, number][] = [[x, y]];
  const step = len / n;
  for (let k = 0; k < n; k++) {
    a += (r() - 0.5) * bend;
    x += Math.cos(a) * step;
    y += Math.sin(a) * step;
    pts.push([x, y]);
  }
  return pts;
}

// ── Os tipos ───────────────────────────────────────────────────────────
// Convenção: as tábuas, veios, fibras e palhas correm ao longo de x (u) da textura.

/** Soalho/deque: tábuas com juntas desencontradas, veios, nós e pregos nas pontas. */
function planks(f: Fields, r: Rnd): void {
  const rows = 12;
  const grain = fbm(3, 72, 4, r);
  const fibre = noise(8, 256, r);
  for (let row = 0; row < rows; row++) {
    const y0 = Math.round((row * S) / rows);
    const y1 = Math.round(((row + 1) * S) / rows);
    const bh = y1 - y0;
    const n = 1 + Math.floor(r() * 3);
    const start = r() * S;
    const cuts: number[] = [];
    for (let k = 0; k < n; k++) cuts.push(wrap(start + (k + (r() - 0.5) * 0.45) * (S / n)));
    cuts.sort((a, b) => a - b);
    const tint = cuts.map(() => 0.82 + r() * 0.32);
    const warm = cuts.map(() => (r() - 0.5) * 0.12);
    const gx = cuts.map(() => Math.floor(r() * S));
    const gy = cuts.map(() => Math.floor(r() * S));
    const cup = cuts.map(() => r() * 0.08);
    for (let x = 0; x < S; x++) {
      let k = cuts.length - 1;
      for (let c = 0; c < cuts.length; c++) if (x >= cuts[c]!) k = c;
      let dj = S;
      for (const c of cuts) dj = Math.min(dj, Math.abs(x - c), S - Math.abs(x - c));
      for (let y = y0; y < y1; y++) {
        const i = y * S + x;
        const fy = (y + 0.5 - y0) / bh;
        const de = Math.min(Math.min(fy, 1 - fy) * bh, dj + 0.5);
        if (de < 1.25) {
          // Junta: fresta funda e escura.
          f.set(i, 0.2, 0.18, 0.16);
          f.h[i] = 0;
          f.ro[i] = 1.5;
          continue;
        }
        const gi = wrap(y + gy[k]!) * S + wrap(x + gx[k]!);
        const g = grain[gi]!;
        const line = Math.pow(0.5 + 0.5 * Math.cos(g * 30), 7);
        const fib = fibre[gi]!;
        const t = tint[k]! * (0.92 + 0.16 * g) * (1 - 0.24 * line) * (0.95 + 0.1 * fib) * (0.7 + 0.3 * smooth(1.2, 8, de));
        f.set(i, t * (1 + warm[k]!), t, t * (1 - warm[k]! * 1.3));
        f.h[i] = 0.3 + 0.6 * smooth(1.2, 4.5, de) - 0.05 * line + 0.03 * fib - cup[k]! * (2 * fy - 1) ** 2;
        f.ro[i] = 0.85 + 0.35 * line + 0.15 * (1 - fib);
      }
    }
    // Pregos: dois em cada ponta de tábua.
    for (const c of cuts)
      for (const side of [-6, 6])
        for (const fy of [0.27, 0.73])
          disc(c + side, y0 + fy * bh, 1.9, 1.9, 0, (i, d) => {
            f.acc[i] = Math.max(f.acc[i]!, 1 - d * d);
            f.h[i] = Math.min(f.h[i]!, 0.75 - 0.25 * (1 - d));
            f.ro[i] = 0.55;
          });
  }
  // Nós: anel escuro com o veio à volta.
  for (let k = 0; k < 7; k++) {
    const row = Math.floor(r() * rows);
    const cy = ((row + 0.3 + r() * 0.4) * S) / rows;
    const cx = r() * S;
    const rx = 5 + r() * 7;
    const ry = rx * (0.42 + r() * 0.15);
    disc(cx, cy, rx * 2.2, ry * 2.2, 0, (i, d) => {
      const dd = d * 2.2;
      if (dd < 1) f.mul(i, 0.55 + 0.25 * dd, 0.5 + 0.25 * dd, 0.45 + 0.25 * dd);
      else f.mul(i, 0.9 + 0.1 * smooth(1, 2.2, dd));
      f.mul(i, 1 - 0.3 * Math.exp(-(((dd - 1) / 0.18) ** 2)));
      if (dd < 1) f.h[i]! += 0.06 * (1 - dd);
    });
  }
}

/** Madeira maciça (postes, vigas, mesas, caixotes): veios compridos e um ou outro nó. */
function wood(f: Fields, r: Rnd): void {
  const grain = fbm(2, 22, 5, r);
  const fibre = noise(6, 256, r);
  const tone = fbm(2, 3, 3, r);
  for (let i = 0; i < N; i++) {
    const line = Math.pow(0.5 + 0.5 * Math.cos(grain[i]! * 30), 4);
    const t = (0.9 + 0.16 * tone[i]!) * (1 - 0.36 * line) * (0.94 + 0.12 * fibre[i]!);
    f.set(i, t * 1.02, t, t * 0.96);
    f.h[i] = 0.5 - 0.14 * line + 0.05 * fibre[i]!;
    f.ro[i] = 0.9 + 0.3 * line;
  }
  for (let k = 0; k < 3; k++) {
    const rx = 4 + r() * 5;
    disc(r() * S, r() * S, rx * 2, rx, 0, (i, d) => {
      const dd = d * 2;
      if (dd < 1) f.mul(i, 0.6 + 0.3 * dd);
      f.mul(i, 1 - 0.25 * Math.exp(-(((dd - 1) / 0.2) ** 2)));
    });
  }
}

/** Casca de árvore: placas compridas, sulcos fundos e musgo nos sulcos. */
function bark(f: Fields, r: Rnd): void {
  const furrow = fbm(2, 16, 5, r);
  const cracks = noise(10, 16, r);
  const moss = fbm(3, 3, 4, r);
  const fine = noise(64, 256, r);
  for (let i = 0; i < N; i++) {
    const ridge = 1 - Math.abs(2 * furrow[i]! - 1);
    let h = Math.pow(ridge, 0.8) * (0.85 + 0.15 * fine[i]!);
    if (cracks[i]! > 0.8) h *= 0.55; // placas partidas de lado
    const t = 0.3 + 0.85 * h;
    f.set(i, t * 1.02, t * 0.96, t * 0.9);
    f.h[i] = h;
    f.acc[i] = smooth(0.55, 0.85, moss[i]!) * smooth(0.55, 0.2, h) * 0.85;
  }
}

/** Lajes de pedra irregulares com argamassa, tons diferentes, bordas gastas e algum líquen. */
function stone(f: Fields, r: Rnd): void {
  const c = cells(6, r, 0.85);
  const surf = fbm(12, 12, 4, r);
  const fine = noise(170, 170, r);
  const lichen = fbm(5, 5, 4, r);
  const tint = Array.from({ length: c.count }, () => 0.8 + r() * 0.34);
  const warm = Array.from({ length: c.count }, () => (r() - 0.5) * 0.1);
  const tilt = Array.from({ length: c.count }, () => [r() - 0.5, r() - 0.5] as const);
  for (let i = 0; i < N; i++) {
    const e = c.edge[i]!;
    if (e < 2.4) {
      f.set(i, 0.85 + 0.2 * fine[i]!);
      f.h[i] = 0.04;
      f.ro[i] = 1.3;
      f.acc[i] = 1;
      continue;
    }
    const id = c.id[i]!;
    const t = tint[id]! * (0.86 + 0.26 * surf[i]!) * (0.94 + 0.12 * fine[i]!) * (0.72 + 0.28 * smooth(2.4, 14, e));
    f.set(i, t * (1 + warm[id]!), t, t * (1 - warm[id]!));
    const lich = smooth(0.66, 0.82, lichen[i]!) * smooth(4, 12, e) * 0.5;
    f.mix(i, lich, t * 1.08, t * 1.08, t * 0.62);
    const [ax, ay] = tilt[id]!;
    f.h[i] = 0.22 + 0.62 * smooth(2.4, 9, e) + 0.1 * surf[i]! + 0.1 * (c.ox[i]! * ax + c.oy[i]! * ay);
    f.ro[i] = 0.95 + 0.2 * (1 - surf[i]!);
  }
}

/** Calçada de pedras redondas (gastas e polidas no topo), com areia nas juntas. */
function cobble(f: Fields, r: Rnd): void {
  const c = cells(11, r, 0.7);
  const fine = noise(128, 128, r);
  const tone = fbm(4, 4, 3, r);
  const tint = Array.from({ length: c.count }, () => 0.74 + r() * 0.42);
  const warm = Array.from({ length: c.count }, () => (r() - 0.5) * 0.14);
  for (let i = 0; i < N; i++) {
    const e = c.edge[i]!;
    if (e < 2.6) {
      f.set(i, 0.9 + 0.2 * fine[i]!);
      f.h[i] = 0.02;
      f.ro[i] = 1.3;
      f.acc[i] = 1;
      continue;
    }
    const id = c.id[i]!;
    const dome = Math.sqrt(smooth(2.6, 17, e));
    const t = tint[id]! * (0.9 + 0.15 * tone[i]!) * (0.95 + 0.1 * fine[i]!) * (0.75 + 0.25 * dome);
    f.set(i, t * (1 + warm[id]!), t, t * (1 - warm[id]!));
    f.h[i] = 0.1 + 0.85 * dome;
    f.ro[i] = 1.15 - 0.4 * dome;
  }
}

/** Tijolo à vista: fiadas desencontradas, argamassa clara, tijolos queimados e arestas lascadas. */
function brick(f: Fields, r: Rnd): void {
  const rows = 14;
  const cols = 6;
  const bw = S / cols;
  const pits = noise(90, 90, r);
  const chip = noise(40, 40, r);
  const tone = fbm(6, 6, 3, r);
  const tint = Array.from({ length: rows * cols }, () => (r() < 0.1 ? 0.68 : 0.84 + r() * 0.3));
  const hue = Array.from({ length: rows * cols }, () => (r() - 0.5) * 0.14);
  const shift = Array.from({ length: rows }, (_, k) => (k % 2 ? bw / 2 : 0) + (r() - 0.5) * 8);
  for (let y = 0; y < S; y++) {
    const row = Math.floor((y * rows) / S);
    const y0 = (row * S) / rows;
    const y1 = ((row + 1) * S) / rows;
    for (let x = 0; x < S; x++) {
      const i = y * S + x;
      const xx = wrap(x + shift[row]!);
      const col = Math.floor(xx / bw);
      const de = Math.min(xx - col * bw, (col + 1) * bw - xx, y + 0.5 - y0, y1 - y - 0.5) - 1.8;
      const chipped = de < 4.5 && chip[i]! > 0.72;
      if (de < 0 || (chipped && de < 2.5)) {
        f.set(i, 0.9 + 0.15 * pits[i]!);
        f.h[i] = 0.1 + (chipped ? 0.2 : 0);
        f.ro[i] = 1.3;
        f.acc[i] = 1;
        continue;
      }
      const id = row * cols + col;
      const t = tint[id]! * (0.9 + 0.14 * tone[i]!) * (0.93 + 0.14 * pits[i]!) * (0.82 + 0.18 * smooth(0, 6, de));
      f.set(i, t * (1 + hue[id]!), t * (1 - hue[id]! * 0.5), t * (1 - hue[id]!));
      f.h[i] = 0.45 + 0.5 * smooth(0, 3.5, de) - (pits[i]! > 0.78 ? 0.12 : 0);
      f.ro[i] = 1.05 + 0.1 * pits[i]!;
    }
  }
}

/** Rocha: lascas e arestas, fendas fundas, estratos e líquen claro. */
function rock(f: Fields, r: Rnd): void {
  const base = fbm(4, 4, 6, r, 0.55);
  const ridge = fbm(5, 5, 5, r, 0.5);
  const wx = fbm(3, 3, 4, r);
  const wy = fbm(3, 3, 4, r);
  const lichen = fbm(9, 9, 4, r);
  const fine = noise(200, 200, r);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const i = y * S + x;
      // Cristas e vincos tortos (ruído com cristas, deformado por outro ruído).
      const n = sample(ridge, x + (wx[i]! - 0.5) * 90, y + (wy[i]! - 0.5) * 90);
      const rg = Math.pow(1 - Math.abs(2 * n - 1), 1.6);
      const strata = 0.5 + 0.5 * Math.sin((y / S) * Math.PI * 2 * 6 + base[i]! * 9);
      const h = 0.45 * base[i]! + 0.45 * rg + 0.08 * fine[i]!;
      const t = (0.6 + 0.6 * h) * (0.93 + 0.09 * strata) * (0.7 + 0.3 * smooth(0.05, 0.35, rg));
      f.set(i, t * 1.01, t, t * 0.98);
      f.h[i] = h;
      f.ro[i] = 1 + 0.15 * fine[i]!;
      f.acc[i] = smooth(0.8, 0.92, lichen[i]!) * smooth(0.5, 0.75, h) * 0.55;
    }
  // Fendas finas e tortas.
  for (let k = 0; k < 14; k++)
    stroke(wander(r() * S, r() * S, r() * Math.PI * 2, 60 + r() * 140, 1.2, r, 10), 1 + r() * 1.4, (i, cov) => {
      f.mul(i, 1 - 0.55 * cov);
      f.h[i]! -= 0.3 * cov;
      f.acc[i] = 0;
    });
}

/** Azulejo/mosaico: quadrados vidrados (brilham), juntas claras e um ou outro canto lascado. */
function tiles(f: Fields, r: Rnd): void {
  const n = 8;
  const tw = S / n;
  const fine = noise(64, 64, r);
  const tint = Array.from({ length: n * n }, () => 0.94 + r() * 0.12);
  const chipped = Array.from({ length: n * n }, () => (r() < 0.12 ? Math.floor(r() * 4) : -1));
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const i = y * S + x;
      const cx = Math.floor(x / tw);
      const cy = Math.floor(y / tw);
      const lx = x + 0.5 - cx * tw;
      const ly = y + 0.5 - cy * tw;
      const de = Math.min(lx, tw - lx, ly, tw - ly) - 2.4;
      const id = cy * n + cx;
      const corner = chipped[id]!;
      const cxl = corner & 1 ? tw - lx : lx;
      const cyl = corner & 2 ? tw - ly : ly;
      if (de < 0 || (corner >= 0 && cxl + cyl < 9)) {
        f.set(i, 0.85 + 0.2 * fine[i]!);
        f.h[i] = 0.05;
        f.ro[i] = 2.4;
        f.acc[i] = 1;
        continue;
      }
      const t = tint[id]! * (0.97 + 0.05 * fine[i]!) * (0.9 + 0.1 * smooth(0, 4, de));
      f.set(i, t);
      f.h[i] = 0.4 + 0.5 * smooth(0, 3, de) + 0.02 * fine[i]!;
      f.ro[i] = 0.75 + 0.3 * fine[i]!;
    }
}

/** Metal escovado: estrias finas, riscos e pequenas mossas. */
function metal(f: Fields, r: Rnd): void {
  const brush = noise(3, 512, r);
  const brush2 = noise(12, 256, r);
  const dents = fbm(6, 6, 3, r);
  const tone = fbm(3, 3, 3, r);
  for (let i = 0; i < N; i++) {
    const s = 0.6 * brush[i]! + 0.4 * brush2[i]!;
    const smudge = smooth(0.5, 0.9, tone[i]!);
    const t = (0.86 + 0.18 * s) * (1 - 0.05 * smudge);
    f.set(i, t);
    f.h[i] = 0.5 + 0.06 * s + 0.12 * smooth(0.6, 0.9, dents[i]!);
    f.ro[i] = (0.7 + 0.6 * s) * (1 + 0.6 * smudge);
  }
  for (let k = 0; k < 90; k++) {
    const pts = wander(r() * S, r() * S, r() * Math.PI * 2, 15 + r() * 110, 0.25, r, 5);
    stroke(pts, 0.8 + r() * 0.8, (i, cov) => {
      f.mul(i, 1 + 0.18 * cov);
      f.h[i]! -= 0.06 * cov;
      f.ro[i] = f.ro[i]! * (1 - 0.4 * cov);
    });
  }
}

/** Chapa xadrez (antiderrapante): losangos em relevo, alternados, gastos no topo. */
function tread(f: Fields, r: Rnd): void {
  const p = 32;
  const grime = fbm(5, 5, 4, r);
  const fine = noise(128, 128, r);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const i = y * S + x;
      const cx = Math.floor(x / p);
      const cy = Math.floor(y / p);
      const lx = (x + 0.5) / p - cx - 0.5;
      const ly = (y + 0.5) / p - cy - 0.5;
      const sgn = (cx + cy) % 2 ? 1 : -1;
      const u = (lx + sgn * ly) * Math.SQRT1_2;
      const v = (lx - sgn * ly) * Math.SQRT1_2;
      const d = Math.abs(u) / 0.4 + Math.abs(v) / 0.1;
      const top = smooth(1.05, 0.55, d);
      const g = smooth(0.5, 0.95, grime[i]!) * (1 - top);
      const t = (0.8 + 0.35 * top) * (1 - 0.07 * g) * (0.96 + 0.08 * fine[i]!);
      f.set(i, t);
      f.h[i] = 0.2 + 0.7 * top;
      f.ro[i] = 1.1 - 0.45 * top + 0.3 * g;
    }
}

/** Tapete rolante de borracha: nervuras de lado a lado e gasto no meio. */
function rubber(f: Fields, r: Rnd): void {
  const p = 24;
  const fine = noise(256, 256, r);
  const wear = fbm(2, 6, 3, r);
  for (let y = 0; y < S; y++) {
    const ly = ((y + 0.5) % p) / p;
    const rib = smooth(0.2, 0.32, ly) * smooth(0.62, 0.5, ly);
    for (let x = 0; x < S; x++) {
      const i = y * S + x;
      const t = (0.9 + 0.12 * rib) * (0.95 + 0.07 * fine[i]!) * (0.94 + 0.1 * wear[i]!);
      f.set(i, t);
      f.h[i] = 0.25 + 0.6 * rib + 0.03 * fine[i]!;
      f.ro[i] = 1 - 0.15 * rib;
    }
  }
}

/** Asfalto: brita clara, manchas, fendas e um remendo mais escuro. */
function asphalt(f: Fields, r: Rnd): void {
  const stain = fbm(6, 6, 5, r);
  const fine = noise(256, 256, r);
  for (let i = 0; i < N; i++) {
    f.set(i, (0.84 + 0.26 * stain[i]!) * (0.92 + 0.16 * fine[i]!));
    f.h[i] = 0.45 + 0.1 * fine[i]!;
  }
  for (let k = 0; k < 6; k++)
    stroke(wander(r() * S, r() * S, r() * Math.PI * 2, 50 + r() * 120, 1.4, r, 12), 0.9 + r(), (i, cov) => {
      f.mul(i, 1 - 0.45 * cov);
      f.h[i]! -= 0.3 * cov;
    });
  for (let k = 0; k < 6000; k++) {
    const v = r();
    disc(r() * S, r() * S, 0.7 + r() * 1.1, 0.6 + r() * 0.9, r() * 3, (i, d) => {
      f.acc[i] = Math.max(f.acc[i]!, (v * 0.55 + 0.1) * (1 - d * d));
      f.h[i] = Math.max(f.h[i]!, 0.55 + 0.25 * (1 - d));
      f.ro[i] = 0.8;
    });
  }
}

/** Passeio de lajetas de betão: juntas, poros, manchas e pastilhas elásticas coladas. */
function pavement(f: Fields, r: Rnd): void {
  const n = 5;
  const sw = S / n;
  const stain = fbm(5, 5, 4, r);
  const fine = noise(200, 200, r);
  const tint = Array.from({ length: n * n }, () => 0.9 + r() * 0.18);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const i = y * S + x;
      const cx = Math.floor(x / sw);
      const cy = Math.floor(y / sw);
      const de = Math.min(x + 0.5 - cx * sw, (cx + 1) * sw - x - 0.5, y + 0.5 - cy * sw, (cy + 1) * sw - y - 0.5) - 1.8;
      if (de < 0) {
        f.set(i, 0.5);
        f.h[i] = 0.05;
        f.ro[i] = 1.2;
        continue;
      }
      const t = tint[cy * n + cx]! * (0.88 + 0.2 * stain[i]!) * (0.94 + 0.1 * fine[i]!) * (0.86 + 0.14 * smooth(0, 6, de));
      f.set(i, t);
      f.h[i] = 0.4 + 0.45 * smooth(0, 3, de) + 0.04 * fine[i]!;
      f.ro[i] = 1;
    }
  // Poros e pastilhas.
  for (let k = 0; k < 900; k++)
    disc(r() * S, r() * S, 0.8 + r() * 0.7, 0.8 + r() * 0.7, 0, (i, d) => {
      f.mul(i, 0.78 + 0.22 * d);
      f.h[i]! -= 0.05 * (1 - d);
    });
  for (let k = 0; k < 9; k++) {
    const rr = 2.5 + r() * 2.5;
    disc(r() * S, r() * S, rr, rr * (0.8 + r() * 0.2), r() * 3, (i, d) => {
      f.mul(i, d > 0.75 ? 0.85 : 0.68);
      f.h[i]! += 0.04;
      f.ro[i] = 0.7;
    });
  }
}

/** Areia: grão fino, ondas do vento, conchas e seixos. */
function sand(f: Fields, r: Rnd): void {
  const warp = fbm(3, 3, 4, r);
  const tone = fbm(4, 4, 4, r);
  const grainy = noise(256, 256, r);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const i = y * S + x;
      const ph = ((y + warp[i]! * 70 + Math.sin((x / S) * Math.PI * 4) * 10) / S) * Math.PI * 2 * 9;
      const rip = 0.5 + 0.5 * Math.sin(ph + 0.6 * Math.sin(ph));
      const t = (0.88 + 0.2 * tone[i]!) * (0.94 + 0.1 * rip) * (0.92 + 0.16 * grainy[i]!) * (0.96 + 0.08 * r());
      f.set(i, t * 1.01, t, t * 0.97);
      f.h[i] = 0.3 + 0.5 * rip + 0.06 * grainy[i]!;
      f.ro[i] = 1;
    }
  for (let k = 0; k < 70; k++) {
    const rx = 1.4 + r() * 2.6;
    const shell = r() < 0.6;
    disc(r() * S, r() * S, rx, rx * (0.5 + r() * 0.4), r() * 3, (i, d) => {
      if (shell) f.acc[i] = Math.max(f.acc[i]!, 1 - d * d * 0.6);
      else f.mul(i, 0.62 + 0.25 * d, 0.6 + 0.25 * d, 0.6 + 0.3 * d);
      f.h[i] = Math.max(f.h[i]!, 0.7 + 0.25 * (1 - d));
      f.ro[i] = shell ? 0.6 : 0.9;
    });
  }
}

/** Relva: muitas folhinhas de vários verdes, trevos, manchas mais secas e umas florinhas brancas. */
function grass(f: Fields, r: Rnd): void {
  const patches = fbm(4, 4, 4, r);
  const fine = noise(128, 128, r);
  for (let i = 0; i < N; i++) {
    const p = patches[i]!;
    const t = 0.58 + 0.14 * fine[i]!;
    // Manchas mais escuras/viçosas e mais secas/amareladas.
    const dry = smooth(0.6, 0.85, p);
    const lush = smooth(0.4, 0.15, p);
    f.set(i, t * (1 + 0.16 * dry - 0.08 * lush), t * (1 + 0.04 * dry + 0.03 * lush), t * (1 - 0.25 * dry - 0.05 * lush));
    f.h[i] = 0.25;
    f.ro[i] = 1;
  }
  // Tufos: folhas juntas à volta de um centro (ao longe lê-se como relva cheia e irregular).
  const tufts = Array.from({ length: 900 }, () => [r() * S, r() * S, 0.85 + r() * 0.4] as const);
  for (let k = 0; k < 22000; k++) {
    const inTuft = r() < 0.45;
    const tf = tufts[Math.floor(r() * tufts.length)]!;
    const x = inTuft ? tf[0] + (r() - 0.5) * 10 : r() * S;
    const y = inTuft ? tf[1] + (r() - 0.5) * 10 : r() * S;
    const a = r() * Math.PI * 2;
    const len = 3 + r() * 6;
    const v = (0.72 + r() * 0.6) * (inTuft ? tf[2] : 1);
    const yel = (r() - 0.35) * 0.24;
    stroke(
      [
        [x, y],
        [x + Math.cos(a) * len, y + Math.sin(a) * len],
      ],
      1 + r() * 0.8,
      (i, cov) => {
        f.mix(i, cov * 0.85, v * (1 + yel), v * (1 + yel * 0.3), v * (1 - yel));
        f.h[i] = Math.max(f.h[i]!, 0.25 + 0.6 * cov * v);
      },
    );
  }
  // Trevos: três folhinhas redondas mais escuras.
  for (let k = 0; k < 40; k++) {
    const cx = r() * S;
    const cy = r() * S;
    for (let l = 0; l < 3 + Math.floor(r() * 3); l++) {
      const ox = cx + (r() - 0.5) * 14;
      const oy = cy + (r() - 0.5) * 14;
      for (let p = 0; p < 3; p++) {
        const a = (p / 3) * Math.PI * 2 + r();
        disc(ox + Math.cos(a) * 2.4, oy + Math.sin(a) * 2.4, 2.4, 2.1, a, (i, d) => {
          f.set(i, 0.72 + 0.12 * d, 0.92 + 0.1 * d, 0.72 + 0.1 * d);
          f.h[i] = Math.max(f.h[i]!, 0.75 - 0.2 * d);
        });
      }
    }
  }
  // Florinhas brancas (poucas).
  for (let k = 0; k < 26; k++) {
    const cx = r() * S;
    const cy = r() * S;
    for (let p = 0; p < 5; p++) {
      const a = (p / 5) * Math.PI * 2;
      disc(cx + Math.cos(a) * 1.5, cy + Math.sin(a) * 1.5, 1.3, 1.1, a, (i, d) => {
        f.acc[i] = Math.max(f.acc[i]!, 1 - d * 0.5);
        f.h[i] = 0.95;
      });
    }
    disc(cx, cy, 1, 1, 0, (i) => {
      f.acc[i] = 0;
      f.set(i, 1.6, 1.4, 0.4);
    });
  }
}

/** Terra batida: manchas, seixos cinzentos, gretas secas e pegadas de chuva. */
function dirt(f: Fields, r: Rnd): void {
  const base = fbm(6, 6, 5, r);
  const clods = fbm(24, 24, 3, r);
  const fine = noise(200, 200, r);
  for (let i = 0; i < N; i++) {
    const cl = smooth(0.55, 0.75, clods[i]!);
    const t = (0.8 + 0.32 * base[i]!) * (0.92 + 0.16 * fine[i]!) * (0.92 + 0.14 * cl);
    f.set(i, t * 1.02, t, t * 0.95);
    f.h[i] = 0.3 + 0.25 * base[i]! + 0.25 * cl + 0.08 * fine[i]!;
    f.ro[i] = 1;
  }
  // Gretas secas: poucas, finas e tortas.
  for (let k = 0; k < 10; k++)
    stroke(wander(r() * S, r() * S, r() * Math.PI * 2, 30 + r() * 70, 1.6, r, 8), 0.8 + r() * 0.8, (i, cov) => {
      f.mul(i, 1 - 0.4 * cov);
      f.h[i]! -= 0.25 * cov;
    });
  // Seixos com sombra, cinzentos ou da cor da terra.
  for (let k = 0; k < 70; k++) {
    const x = r() * S;
    const y = r() * S;
    const rx = 3 + r() ** 2 * 8;
    const ry = rx * (0.6 + r() * 0.35);
    const rot = r() * 3;
    const gray = r() < 0.65;
    const sh = 0.75 + r() * 0.45;
    disc(x + rx * 0.3, y + rx * 0.35, rx * 1.15, ry * 1.15, rot, (i, d) => f.mul(i, 0.75 + 0.25 * d));
    disc(x, y, rx, ry, rot, (i, d) => {
      if (gray) f.acc[i] = Math.max(f.acc[i]!, 1 - d ** 4);
      f.set(i, sh * (1.08 - 0.3 * d));
      f.h[i] = Math.max(f.h[i]!, 0.6 + 0.4 * Math.sqrt(1 - d * d));
      f.ro[i] = 0.8;
    });
  }
}

/** Neve: montinhos suaves com sombras azuladas e cristais que cintilam. */
function snow(f: Fields, r: Rnd): void {
  const drift = fbm(3, 3, 5, r);
  const fine = noise(96, 96, r);
  for (let i = 0; i < N; i++) {
    const h = 0.88 * drift[i]! + 0.12 * fine[i]!;
    const shade = smooth(0.5, 0.05, h);
    f.set(i, 1 - 0.14 * shade, 1 - 0.08 * shade, 1 + 0.03 * shade);
    f.h[i] = h;
    f.ro[i] = 1.05;
  }
  for (let k = 0; k < 3500; k++) {
    const i = at(Math.floor(r() * S), Math.floor(r() * S));
    f.ro[i] = 0.12;
    f.mul(i, 1.06);
  }
}

/** Gelo: riscos dos patins, fendas brancas, bolhas presas e zonas foscas. */
function ice(f: Fields, r: Rnd): void {
  const frost = fbm(4, 4, 4, r);
  const c = cells(3, r, 0.9);
  const crackMask = fbm(3, 3, 3, r);
  const fine = noise(64, 64, r);
  for (let i = 0; i < N; i++) {
    const fr = smooth(0.58, 0.85, frost[i]!);
    const clear = smooth(0.4, 0.15, frost[i]!);
    f.set(i, (1 + 0.05 * fine[i]!) * (1 - 0.18 * clear), (1 + 0.05 * fine[i]!) * (1 - 0.1 * clear), 1 + 0.04 * fine[i]!);
    f.h[i] = 0.5 + 0.06 * fine[i]!;
    f.ro[i] = 1 + 2.2 * fr;
    f.acc[i] = 0.5 * fr;
    if (c.edge[i]! < 1.3 && crackMask[i]! > 0.5) {
      f.acc[i] = 0.9;
      f.h[i] = 0.2;
      f.ro[i] = 3;
    }
  }
  for (let k = 0; k < 110; k++) {
    const pts = wander(r() * S, r() * S, r() * Math.PI * 2, 60 + r() * 260, 0.18, r, 10);
    const w = 0.7 + r() * 1.2;
    stroke(pts, w, (i, cov) => {
      f.acc[i] = Math.max(f.acc[i]!, 0.8 * cov);
      f.h[i]! -= 0.08 * cov;
      f.ro[i] = Math.max(f.ro[i]!, 1 + 2.5 * cov);
    });
  }
  for (let k = 0; k < 160; k++) {
    const rr = 0.8 + r() * 2.2;
    disc(r() * S, r() * S, rr, rr, 0, (i, d) => {
      f.acc[i] = Math.max(f.acc[i]!, d > 0.6 ? 0.7 : 0.2);
    });
  }
}

/** Barro batido (ringue de sumo): liso, com areia salpicada e marcas da vassoura. */
function clay(f: Fields, r: Rnd): void {
  const tone = fbm(5, 5, 4, r);
  const fine = noise(160, 160, r);
  for (let i = 0; i < N; i++) {
    const t = (0.9 + 0.16 * tone[i]!) * (0.96 + 0.08 * fine[i]!);
    f.set(i, t * 1.01, t, t * 0.97);
    f.h[i] = 0.5 + 0.05 * fine[i]!;
    f.ro[i] = 1;
  }
  // Marcas da vassoura: varridelas em arco, cada uma com vários riscos lado a lado (as cerdas).
  for (let k = 0; k < 34; k++) {
    const cx = r() * S;
    const cy = r() * S;
    const rad = 90 + r() * 240;
    const a0 = r() * Math.PI * 2;
    const span = 0.25 + r() * 0.35;
    const bristles = 4 + Math.floor(r() * 5);
    for (let b = 0; b < bristles; b++) {
      const rr = rad + b * (2.6 + r() * 1.4);
      const pts: [number, number][] = [];
      for (let s = 0; s <= 14; s++) {
        const a = a0 + (span * s) / 14 + (r() - 0.5) * 0.004;
        pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
      }
      const light = b % 2 === 0;
      stroke(pts, 1 + r() * 0.8, (i, cov) => {
        f.mul(i, 1 + (light ? 0.07 : -0.08) * cov);
        f.h[i]! += (light ? 0.06 : -0.06) * cov;
      });
    }
  }
  for (let k = 0; k < 5000; k++) {
    const i = at(Math.floor(r() * S), Math.floor(r() * S));
    f.acc[i] = 0.4 + r() * 0.5;
  }
}

/** Feltro (mesa de jogo): fibras finas e alguns fiapos. */
function felt(f: Fields, r: Rnd): void {
  const a = noise(256, 256, r);
  const b = noise(90, 90, r);
  for (let i = 0; i < N; i++) {
    const t = 0.94 + 0.06 * a[i]! + 0.04 * b[i]!;
    f.set(i, t);
    f.h[i] = 0.5 + 0.08 * a[i]!;
    f.ro[i] = 1;
  }
  for (let k = 0; k < 260; k++)
    stroke(wander(r() * S, r() * S, r() * Math.PI * 2, 6 + r() * 14, 1.4, r, 4), 0.7, (i, cov) => f.mul(i, 1 + 0.12 * cov));
}

/** Serapilheira/lona: fios cruzados por cima e por baixo, com pelos. */
function fabric(f: Fields, r: Rnd): void {
  const p = 8;
  const fuzz = noise(256, 256, r);
  const stains = fbm(3, 3, 4, r);
  const threadX = Array.from({ length: S / p }, () => 0.9 + r() * 0.2);
  const threadY = Array.from({ length: S / p }, () => 0.9 + r() * 0.2);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const i = y * S + x;
      const cx = Math.floor(x / p);
      const cy = Math.floor(y / p);
      const fu = (x + 0.5) / p - cx;
      const fv = (y + 0.5) / p - cy;
      const warp = Math.sin(Math.PI * fu);
      const weft = Math.sin(Math.PI * fv);
      const warpTop = (cx + cy) % 2 === 0;
      const h = warpTop ? warp * (0.55 + 0.45 * weft) : weft * (0.55 + 0.45 * warp);
      const tone = warpTop ? threadX[cx]! : threadY[cy]!;
      const t = tone * (0.62 + 0.42 * h) * (0.94 + 0.12 * fuzz[i]!) * (0.9 + 0.14 * stains[i]!);
      f.set(i, t);
      f.h[i] = h;
      f.ro[i] = 1;
    }
}

/** Pista de atletismo: borracha granulada com grânulos mais claros. */
function tartan(f: Fields, r: Rnd): void {
  const g = noise(256, 256, r);
  const tone = fbm(4, 4, 3, r);
  for (let i = 0; i < N; i++) {
    const t = (0.9 + 0.16 * g[i]!) * (0.95 + 0.08 * tone[i]!);
    f.set(i, t);
    f.h[i] = 0.3 + 0.5 * g[i]!;
    f.ro[i] = 1;
  }
  for (let k = 0; k < 2500; k++)
    disc(r() * S, r() * S, 0.8 + r() * 0.6, 0.7 + r() * 0.5, r() * 3, (i, d) => {
      f.mul(i, 1.18 - 0.1 * d);
      f.h[i] = Math.max(f.h[i]!, 0.8);
    });
}

/** Palha (fardos): palhas compridas sobrepostas, de vários dourados, com sombra por baixo. */
function hay(f: Fields, r: Rnd): void {
  for (let i = 0; i < N; i++) {
    f.set(i, 0.42, 0.38, 0.32);
    f.h[i] = 0;
  }
  for (let k = 0; k < 4200; k++) {
    const x = r() * S;
    const y = r() * S;
    const a = (r() - 0.5) * 0.7;
    const len = 25 + r() * 90;
    const w = 1.2 + r() * 1.6;
    const v = 0.7 + r() * 0.65;
    const pale = r() < 0.3;
    const layer = 0.3 + 0.7 * (k / 4200);
    const pts = wander(x, y, a, len, 0.15, r, 3);
    // Sombra por baixo e a palha por cima.
    stroke(
      pts.map(([px, py]) => [px + 1, py + 1.4] as const),
      w + 1,
      (i, cov) => f.mul(i, 1 - 0.22 * cov),
    );
    stroke(pts, w, (i, cov) => {
      f.mix(i, cov, v * (pale ? 1.1 : 1.05), v * (pale ? 1.08 : 0.98), v * (pale ? 0.95 : 0.75));
      f.h[i] = Math.max(f.h[i]!, layer * cov);
    });
  }
}

/** Estuque pintado: relevo da colher, manchas e uma ou outra fissura. */
function plaster(f: Fields, r: Rnd): void {
  const bumps = fbm(14, 14, 4, r);
  const trowel = fbm(3, 5, 3, r);
  const fine = noise(200, 200, r);
  for (let i = 0; i < N; i++) {
    const t = (0.92 + 0.12 * trowel[i]!) * (0.95 + 0.06 * bumps[i]!) * (0.97 + 0.05 * fine[i]!);
    f.set(i, t);
    f.h[i] = 0.4 + 0.4 * bumps[i]! + 0.06 * fine[i]!;
    f.ro[i] = 1;
  }
  for (let k = 0; k < 4; k++)
    stroke(wander(r() * S, r() * S, r() * Math.PI * 2, 40 + r() * 90, 1.1, r, 9), 0.9, (i, cov) => {
      f.mul(i, 1 - 0.35 * cov);
      f.h[i]! -= 0.15 * cov;
    });
}

/** Tinta sobre madeira (painéis, peças coloridas): pinceladas e o veio por baixo. */
function paint(f: Fields, r: Rnd): void {
  const brush = noise(3, 160, r);
  const grain = fbm(2, 40, 4, r);
  const tone = fbm(3, 3, 3, r);
  for (let i = 0; i < N; i++) {
    const line = Math.pow(0.5 + 0.5 * Math.cos(grain[i]! * 30), 8);
    const t = (0.95 + 0.06 * brush[i]!) * (0.96 + 0.06 * tone[i]!) * (1 - 0.06 * line);
    f.set(i, t);
    f.h[i] = 0.5 + 0.05 * brush[i]! - 0.06 * line;
    f.ro[i] = 0.9 + 0.2 * brush[i]!;
  }
}

/** Pseudoaleatório com semente (o desenho é sempre igual). */
function rand(seed: number): Rnd {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

/** Cada tipo: o desenho e a inclinação do relevo (quanto a altura pesa na normal). */
const ART: Record<SurfaceKind, { draw: (f: Fields, r: Rnd) => void; slope: number }> = {
  planks: { draw: planks, slope: 4 },
  wood: { draw: wood, slope: 3 },
  bark: { draw: bark, slope: 4 },
  stone: { draw: stone, slope: 3.5 },
  cobble: { draw: cobble, slope: 3.5 },
  brick: { draw: brick, slope: 3.5 },
  rock: { draw: rock, slope: 5 },
  tiles: { draw: tiles, slope: 3 },
  metal: { draw: metal, slope: 2 },
  tread: { draw: tread, slope: 4 },
  rubber: { draw: rubber, slope: 4 },
  asphalt: { draw: asphalt, slope: 3 },
  pavement: { draw: pavement, slope: 3 },
  sand: { draw: sand, slope: 3.5 },
  grass: { draw: grass, slope: 3 },
  dirt: { draw: dirt, slope: 3 },
  snow: { draw: snow, slope: 7 },
  ice: { draw: ice, slope: 2 },
  clay: { draw: clay, slope: 3 },
  felt: { draw: felt, slope: 1.5 },
  fabric: { draw: fabric, slope: 2 },
  tartan: { draw: tartan, slope: 2 },
  hay: { draw: hay, slope: 3 },
  plaster: { draw: plaster, slope: 2.5 },
  paint: { draw: paint, slope: 2 },
};

export const SURFACE_SIZE = S;

/** Desenha um tipo: as imagens de cor e de relevo (RGBA, S×S). */
export function drawSurface(kind: SurfaceKind): { color: Uint8Array; relief: Uint8Array } {
  const art = ART[kind];
  const f = new Fields();
  art.draw(f, rand(1000 + SURFACE_KINDS.indexOf(kind) * 97));
  // Os multiplicadores foram pensados «à vista»: passam a lineares e a média fica em 1.
  const mean = [0, 0, 0];
  const chans = [f.r, f.g, f.b];
  for (let c = 0; c < 3; c++) {
    const ch = chans[c]!;
    let sum = 0;
    for (let i = 0; i < N; i++) {
      const v = Math.max(0, ch[i]!) ** 2.2;
      ch[i] = v;
      sum += v;
    }
    mean[c] = sum / N;
  }
  const color = new Uint8Array(N * 4);
  const relief = new Uint8Array(N * 4);
  const k = art.slope;
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const i = y * S + x;
      for (let c = 0; c < 3; c++) color[i * 4 + c] = Math.round(clamp01(chans[c]![i]! / mean[c]! / 2) * 255);
      color[i * 4 + 3] = Math.round(clamp01(f.ro[i]! / 4) * 255);
      // Na imagem, a linha 0 é v = 0: a normal sai das diferenças em x e em y.
      const nx = -(f.h[at(x + 1, y)]! - f.h[at(x - 1, y)]!) * k;
      const ny = -(f.h[at(x, y + 1)]! - f.h[at(x, y - 1)]!) * k;
      const l = Math.hypot(nx, ny, 1);
      relief[i * 4] = Math.round((nx / l / 2 + 0.5) * 255);
      relief[i * 4 + 1] = Math.round((ny / l / 2 + 0.5) * 255);
      relief[i * 4 + 2] = Math.round(clamp01(f.acc[i]!) * 255);
      relief[i * 4 + 3] = 255;
    }
  return { color, relief };
}
