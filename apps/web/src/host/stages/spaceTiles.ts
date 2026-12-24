/**
 * Casas do tabuleiro: peça de jogo envernizada, com relevo.
 *
 *  - corpo: disco com a borda de cima arredondada, mais escuro em baixo;
 *  - tampo: anel de esmalte creme com friso e pinos, campo do meio na cor da casa (gradiente com
 *    luz de cima e raios de sol), e o símbolo do tipo em relevo, com sombra;
 *  - o relevo vem de um mapa de alturas desenhado com as mesmas formas (mapa de normais), por isso
 *    os bordos do anel, os pinos e o símbolo apanham a luz sem geometria a mais.
 * Uma textura e um material por tipo de casa; a geometria é a mesma para todas.
 */
import * as THREE from 'three';
import type { SpaceType } from '@festa/game';
import { C as circle, P as poly, R as rect } from '../../common/icons';
import { canvasTexture, FONT, mesh } from '../three/materials';

export const TILE_R = 1.15;
/** A partida é uma plataforma maior, onde cabem os 4 lado a lado (os vizinhos estão a ~3,4). */
export const START_SCALE = 1.7;
/** Raio da casa `type` (a partida é maior). */
export const tileRadius = (type: SpaceType): number => TILE_R * (type === 'start' ? START_SCALE : 1);
/** Altura do tampo (onde as personagens pousam). */
export const TILE_TOP = 0.32;
/** Borda arredondada do corpo; o tampo vai até onde ela começa. */
const BEVEL = 0.1;
const TOP_R = TILE_R * 1.03 - BEVEL;
/** Resolução das texturas do tampo (dá para ver de perto). */
const S = 512;

export const SPACE_STYLE: Record<SpaceType, { color: string; symbol: string }> = {
  start: { color: '#ecebe4', symbol: '▶' },
  blue: { color: '#2f7dff', symbol: '+' },
  red: { color: '#ff3b5c', symbol: '−' },
  lucky: { color: '#25c26b', symbol: '♣' },
  unlucky: { color: '#7b3fd1', symbol: '!' },
  event: { color: '#ffa41b', symbol: '?' },
  shop: { color: '#1fd1c1', symbol: '🛒' },
  item: { color: '#ff6fb5', symbol: '🎁' },
  vs: { color: '#ffd23f', symbol: 'VS' },
  villain: { color: '#3b2a4d', symbol: '😈' },
  bank: { color: '#e0a800', symbol: '🏦' },
  cannon: { color: '#4a4f58', symbol: '💥' },
  lever: { color: '#a0522d', symbol: '🎚️' },
};

/**
 * Símbolo no tampo de cada tipo de casa: silhuetas simples (grelha 24×24, caminhos SVG), sem
 * emojis. Cada parte pinta; `stroke` traça em vez de pintar; `cut` recorta (deixa ver o fundo:
 * pormenores dentro da silhueta). Os tipos sem desenho escrevem o texto do SPACE_STYLE (?, VS).
 */
type Glyph = { d: string; stroke?: number; cut?: boolean }[];
const SPACE_GLYPHS: Partial<Record<SpaceType, Glyph>> = {
  start: [{ d: poly([[8, 4.5], [19.5, 12], [8, 19.5]]) }],
  blue: [{ d: rect(9.8, 3.5, 4.4, 17, 2.2) + rect(3.5, 9.8, 17, 4.4, 2.2) }],
  red: [{ d: rect(3.5, 9.8, 17, 4.4, 2.2) }],
  // Trevo de quatro folhas com pé.
  lucky: [
    { d: 'M12 14Q12 19 15 22.5', stroke: 2.2 },
    { d: circle(8, 7.5, 4.3) + circle(16, 7.5, 4.3) + circle(8, 15.5, 4.3) + circle(16, 15.5, 4.3) },
    { d: 'M12 2.5V20.5M3 11.5H21', stroke: 1.1, cut: true },
  ],
  unlucky: [{ d: rect(10.2, 3, 3.6, 12.5, 1.8) + circle(12, 19.3, 2.2) }],
  // Carrinho de compras.
  shop: [
    { d: 'M2.5 4.5H6L8.2 15.5H18.5', stroke: 2 },
    { d: poly([[6.6, 7], [21, 7], [19, 13], [7.8, 13]]) },
    { d: circle(9.5, 19, 2) + circle(17, 19, 2) },
  ],
  // Presente com fita e laço.
  item: [
    { d: rect(4, 11, 16, 9.5, 1.2) + rect(3, 7.5, 18, 4, 1) },
    { d: 'M12 7.5V20.5', stroke: 2, cut: true },
    { d: 'M12 7.5C10 3.5 6.5 3.8 7.2 6.2 7.6 7.4 10 7.5 12 7.5 14 7.5 16.4 7.4 16.8 6.2 17.5 3.8 14 3.5 12 7.5Z' },
  ],
  // Cara de diabo: cornos, olhos e sorriso.
  villain: [
    { d: circle(12, 13.5, 7.5) + poly([[5.2, 10], [4, 3], [9.6, 7.2]]) + poly([[18.8, 10], [20, 3], [14.4, 7.2]]) },
    { d: poly([[7.8, 11.2], [11, 12.6], [8.4, 14]]) + poly([[16.2, 11.2], [13, 12.6], [15.6, 14]]), cut: true },
    { d: 'M8.8 16.6Q12 19.4 15.2 16.6', stroke: 1.4, cut: true },
  ],
  // Banco: telhado, três colunas e degrau.
  bank: [{ d: poly([[2.5, 9], [12, 3.2], [21.5, 9]]) + rect(3, 18.3, 18, 2.7, 0.5) + rect(5, 10.3, 2.6, 7) + rect(10.7, 10.3, 2.6, 7) + rect(16.4, 10.3, 2.6, 7) }],
  // Canhão: cano com boca e culatra, roda com raios (o contorno da roda separa-a do cano).
  cannon: [
    { d: poly([[3.2, 13.2], [17.6, 6.2], [20.2, 11.4], [5.8, 18.4]]) + poly([[16.6, 5], [19.1, 3.8], [22.4, 10.6], [19.9, 11.8]]) + circle(4, 16.2, 2.3) },
    { d: circle(10.5, 16.8, 4.8), stroke: 1.4, cut: true },
    { d: circle(10.5, 16.8, 4.3) },
    { d: 'M10.5 13.6V20M7.3 16.8H13.7', stroke: 0.9, cut: true },
  ],
  // Alavanca: base, haste e bola.
  lever: [
    { d: 'M12 17L17 5.5', stroke: 2.4 },
    { d: circle(17.4, 5, 3) },
    { d: rect(4.5, 16, 15, 5, 1.6) },
  ],
};

/** Símbolo do tipo num canvas transparente do tamanho do tampo (`ink` nas partes cheias). */
function glyphCanvas(type: SpaceType, ink: string): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = ctx.strokeStyle = ink;
  const glyph = SPACE_GLYPHS[type];
  if (!glyph) {
    const { symbol } = SPACE_STYLE[type];
    ctx.font = `bold ${Math.round(S * (symbol.length > 1 ? 0.37 : 0.52))}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(symbol, S / 2, S * 0.53);
    return c;
  }
  const k = (S * 0.53) / 24;
  ctx.translate(S / 2 - 12 * k, S / 2 - 12 * k);
  ctx.scale(k, k);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const part of glyph) {
    const path = new Path2D(part.d);
    ctx.globalCompositeOperation = part.cut ? 'destination-out' : 'source-over';
    if (part.stroke) {
      ctx.lineWidth = part.stroke;
      ctx.stroke(path);
    } else ctx.fill(path);
  }
  return c;
}

/** Tintas do tampo: as mesmas formas dão o mapa de cor e o de alturas. */
interface TopInks {
  ring: string;
  stripe: string;
  field: string | CanvasGradient;
  rays: string | null;
  groove: string;
  stud: string;
  shadow: boolean;
}

function drawTop(g: CanvasRenderingContext2D, inks: TopInks, glyph: HTMLCanvasElement): void {
  const c = S / 2;
  const disc = (r: number) => {
    g.beginPath();
    g.arc(c, c, r, 0, Math.PI * 2);
  };
  // Anel de esmalte (até à borda) com um friso fino junto à borda.
  g.fillStyle = inks.ring;
  g.fillRect(0, 0, S, S);
  g.strokeStyle = inks.stripe;
  g.lineWidth = S * 0.012;
  disc(c * 0.955);
  g.stroke();
  // Pinos à volta, no anel.
  g.fillStyle = inks.stud;
  for (let i = 0; i < 12; i++) {
    const a = ((i + 0.5) / 12) * Math.PI * 2;
    g.beginPath();
    g.arc(c + Math.cos(a) * c * 0.895, c + Math.sin(a) * c * 0.895, S * 0.017, 0, Math.PI * 2);
    g.fill();
  }
  // Campo do meio, rebaixado, com raios de sol e um sulco à volta.
  g.fillStyle = inks.field;
  disc(c * 0.8);
  g.fill();
  if (inks.rays) {
    g.save();
    disc(c * 0.8);
    g.clip();
    g.fillStyle = inks.rays;
    for (let i = 0; i < 16; i += 2) {
      g.beginPath();
      g.moveTo(c, c);
      g.arc(c, c, c, (i / 16) * Math.PI * 2, ((i + 1) / 16) * Math.PI * 2);
      g.fill();
    }
    g.restore();
  }
  g.strokeStyle = inks.groove;
  g.lineWidth = S * 0.02;
  disc(c * 0.8);
  g.stroke();
  // Símbolo.
  g.save();
  if (inks.shadow) {
    g.shadowColor = 'rgba(0,0,0,0.38)';
    g.shadowBlur = S * 0.02;
    g.shadowOffsetY = S * 0.014;
  }
  g.drawImage(glyph, 0, 0);
  g.restore();
}

/** Mapa de normais a partir de um mapa de alturas (cinzentos; o canvas desce em y, as UV sobem em v). */
function normalMapFrom(height: HTMLCanvasElement, strength: number): THREE.CanvasTexture {
  const src = height.getContext('2d')!.getImageData(0, 0, S, S).data;
  const out = document.createElement('canvas');
  out.width = out.height = S;
  const octx = out.getContext('2d')!;
  const img = octx.createImageData(S, S);
  const at = (x: number, y: number) => src[(Math.min(S - 1, Math.max(0, y)) * S + Math.min(S - 1, Math.max(0, x))) * 4]! / 255;
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const nx = -(at(x + 1, y) - at(x - 1, y)) * strength;
      const ny = (at(x, y + 1) - at(x, y - 1)) * strength;
      const l = Math.hypot(nx, ny, 1);
      const i = (y * S + x) * 4;
      img.data[i] = (nx / l / 2 + 0.5) * 255;
      img.data[i + 1] = (ny / l / 2 + 0.5) * 255;
      img.data[i + 2] = (1 / l / 2 + 0.5) * 255;
      img.data[i + 3] = 255;
    }
  octx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(out);
  tex.anisotropy = 8;
  return tex;
}

function topMaterial(type: SpaceType): THREE.MeshPhysicalMaterial {
  const { color } = SPACE_STYLE[type];
  const base = new THREE.Color(color);
  const tint = (k: number) => base.clone().lerp(new THREE.Color(k > 0 ? '#ffffff' : '#000000'), Math.abs(k)).getStyle();
  // Símbolo com um gradiente por cima (mais claro em cima, como a luz).
  const glyph = glyphCanvas(type, type === 'start' ? '#2f7dff' : '#ffffff');
  const gctx = glyph.getContext('2d')!;
  gctx.setTransform(1, 0, 0, 1, 0, 0);
  gctx.globalCompositeOperation = 'source-atop';
  const shade = gctx.createLinearGradient(0, S * 0.25, 0, S * 0.75);
  shade.addColorStop(0, 'rgba(255,255,255,0.15)');
  shade.addColorStop(1, 'rgba(0,0,0,0.14)');
  gctx.fillStyle = shade;
  gctx.fillRect(0, 0, S, S);
  const map = canvasTexture(S, (g) => {
    const field = g.createRadialGradient(S / 2, S * 0.36, 0, S / 2, S / 2, S * 0.4);
    field.addColorStop(0, tint(0.14));
    field.addColorStop(0.55, color);
    field.addColorStop(1, tint(-0.28));
    drawTop(g, { ring: '#f4efe2', stripe: tint(-0.05), field, rays: 'rgba(255,255,255,0.06)', groove: tint(-0.4), stud: color, shadow: true }, glyph);
    // Grão fino (esmalte, não plástico liso).
    for (let i = 0; i < 4000; i++) {
      g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)';
      g.fillRect(Math.random() * S, Math.random() * S, 1.5, 1.5);
    }
  });
  map.anisotropy = 8;
  // Alturas: anel alto, friso e sulco fundos, campo rebaixado, pinos e símbolo altos (com bisel).
  const hc = document.createElement('canvas');
  hc.width = hc.height = S;
  const h = hc.getContext('2d', { willReadFrequently: true })!;
  h.filter = `blur(${S * 0.006}px)`;
  drawTop(h, { ring: '#c8c8c8', stripe: '#909090', field: '#707070', rays: null, groove: '#383838', stud: '#ffffff', shadow: false }, glyphCanvas(type, '#ffffff'));
  return new THREE.MeshPhysicalMaterial({ map, normalMap: normalMapFrom(hc, 7), roughness: 0.5, clearcoat: 0.5, clearcoatRoughness: 0.28 });
}

let bodyGeo: THREE.LatheGeometry | null = null;
let topGeo: THREE.CircleGeometry | null = null;

/** Corpo: disco com a borda de cima arredondada (de y = 0.02 a TILE_TOP), mais escuro em baixo. */
function bodyGeometry(): THREE.LatheGeometry {
  if (bodyGeo) return bodyGeo;
  const side = TILE_TOP - BEVEL;
  const pts = [new THREE.Vector2(0, 0.02), new THREE.Vector2(TILE_R * 1.06, 0.02), new THREE.Vector2(TILE_R * 1.06, 0.05), new THREE.Vector2(TILE_R * 1.03, side)];
  for (let i = 1; i <= 6; i++) {
    const a = (i / 6) * (Math.PI / 2);
    pts.push(new THREE.Vector2(TOP_R + Math.cos(a) * BEVEL, side + Math.sin(a) * BEVEL));
  }
  pts.push(new THREE.Vector2(0, TILE_TOP));
  bodyGeo = new THREE.LatheGeometry(pts, 64);
  const pos = bodyGeo.attributes.position!;
  const col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) col.fill(0.6 + 0.4 * THREE.MathUtils.smoothstep(pos.getY(i), 0.02, TILE_TOP), i * 3, i * 3 + 3);
  bodyGeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return bodyGeo;
}

const tops = new Map<SpaceType, THREE.MeshPhysicalMaterial>();
const bodies = new Map<SpaceType, THREE.Material>();

function topOf(type: SpaceType): THREE.MeshPhysicalMaterial {
  let m = tops.get(type);
  if (!m) tops.set(type, (m = topMaterial(type)));
  return m;
}

/** Tampos destes tipos de casa, lado a lado, virados para a câmara e por cima de tudo. */
export function spaceIcons(types: SpaceType[], height: number): THREE.Sprite {
  const px = 192;
  const canvas = document.createElement('canvas');
  canvas.width = px * types.length;
  canvas.height = px;
  const g = canvas.getContext('2d')!;
  types.forEach((type, i) => {
    const x = (i + 0.5) * px;
    g.save();
    g.beginPath();
    g.arc(x, px / 2, px * 0.47, 0, Math.PI * 2);
    g.clip();
    g.drawImage(topOf(type).map!.image as HTMLCanvasElement, i * px, 0, px, px);
    g.restore();
    // Contorno escuro, para se destacar do cenário.
    g.strokeStyle = '#0a0f2a';
    g.lineWidth = px * 0.045;
    g.beginPath();
    g.arc(x, px / 2, px * 0.47, 0, Math.PI * 2);
    g.stroke();
  });
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthTest: false, depthWrite: false, transparent: true }));
  sprite.scale.set(height * types.length, height, 1);
  sprite.renderOrder = 10;
  return sprite;
}

/** Uma casa do tipo pedido, com a base em y = 0 (o tampo fica em TILE_TOP). */
export function spaceTile(type: SpaceType): THREE.Group {
  if (!bodies.has(type)) {
    bodies.set(type, new THREE.MeshPhysicalMaterial({ color: SPACE_STYLE[type].color, vertexColors: true, roughness: 0.5, clearcoat: 0.45, clearcoatRoughness: 0.3 }));
  }
  topGeo ??= new THREE.CircleGeometry(TOP_R, 64);
  const body = mesh(bodyGeometry(), bodies.get(type)!, { cast: false, receive: true });
  // O círculo deitado fica com as UV direitas para a câmara (v para −z, u para +x).
  const top = mesh(topGeo, topOf(type), { cast: false, receive: true });
  top.rotation.x = -Math.PI / 2;
  top.position.y = TILE_TOP + 0.002;
  const g = new THREE.Group();
  g.add(body, top);
  return g;
}
