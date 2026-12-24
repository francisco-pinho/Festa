/** Materiais com aspeto "cartoon" (toon shading) partilhados por todo o jogo. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { drawIcon, splitRich } from '../../common/icons';

let gradient: THREE.DataTexture | null = null;

/** Rampa de 4 tons (sombra, meia-sombra, meio-tom, luz): cartoon, mas com mais volume. */
function toonGradient(): THREE.DataTexture {
  if (gradient) return gradient;
  gradient = new THREE.DataTexture(new Uint8Array([95, 150, 205, 255]), 4, 1, THREE.RedFormat);
  gradient.minFilter = THREE.NearestFilter;
  gradient.magFilter = THREE.NearestFilter;
  gradient.generateMipmaps = false;
  gradient.needsUpdate = true;
  return gradient;
}

const cache = new Map<string, THREE.MeshToonMaterial>();
/** Os mesmos materiais, para o disposeObject saber depressa que não os pode libertar. */
const cached = new Set<THREE.Material>();
/** Atalho pela cor tal como foi pedida ('#ffd23f', 0xffd23f…), sem converter de cada vez. */
const byInput = new Map<string | number, THREE.MeshToonMaterial>();

/** Material toon (partilhado por cor — não alterar o material devolvido). */
export function toon(color: THREE.ColorRepresentation): THREE.MeshToonMaterial {
  const quick = typeof color === 'object' ? undefined : byInput.get(color);
  if (quick) return quick;
  const key = new THREE.Color(color).getHexString();
  let m = cache.get(key);
  if (!m) {
    m = new THREE.MeshToonMaterial({ color, gradientMap: toonGradient() });
    cache.set(key, m);
    cached.add(m);
  }
  if (typeof color !== 'object') byInput.set(color, m);
  return m;
}

/** Material toon novo (para quem precisa de o alterar, ex.: piscar, transparência). */
export function toonUnique(color: THREE.ColorRepresentation, extra: THREE.MeshToonMaterialParameters = {}) {
  return new THREE.MeshToonMaterial({ color, gradientMap: toonGradient(), ...extra });
}

export function mesh(
  geometry: THREE.BufferGeometry,
  material: THREE.Material | THREE.Material[],
  opts: { cast?: boolean; receive?: boolean } = {},
): THREE.Mesh {
  const m = new THREE.Mesh(geometry, material);
  m.castShadow = opts.cast ?? true;
  m.receiveShadow = opts.receive ?? false;
  return m;
}

/**
 * Junta malhas paradas com o mesmo material numa só (uma chamada de desenho em vez de muitas; o
 * aspeto fica igual). Cada malha conta com a posição que tem no grupo onde a malha junta vai ficar
 * (não as pôr dentro de outros grupos). As sombras são as da primeira.
 */
export function mergeMeshes(meshes: THREE.Mesh[]): THREE.Object3D | null {
  const first = meshes[0];
  if (!first) return null;
  const geos = meshes.map((m) => {
    m.updateMatrix();
    return m.geometry.clone().applyMatrix4(m.matrix);
  });
  const geo = mergeGeometries(geos);
  for (const g of geos) g.dispose();
  // Geometrias que não dão para juntar (atributos diferentes): ficam como estavam.
  if (!geo) return new THREE.Group().add(...meshes);
  for (const m of meshes) m.geometry.dispose();
  return mesh(geo, first.material, { cast: first.castShadow, receive: first.receiveShadow });
}

/**
 * Junta as malhas marcadas com `userData.batch` (filhas diretas de `root`) numa malha por marca e
 * material. Só para cenário parado, e depois de tudo o que ainda as procura (ex.: a relva, que
 * lança raios contra elas: com uma malha enorme cada raio testava as peças todas).
 */
export function batchStatic(root: THREE.Object3D): void {
  const groups = new Map<string, THREE.Mesh[]>();
  for (const o of root.children) {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !m.userData.batch || Array.isArray(m.material) || !m.visible) continue;
    const key = `${m.userData.batch}|${m.material.uuid}|${m.castShadow}|${m.receiveShadow}`;
    let list = groups.get(key);
    if (!list) groups.set(key, (list = []));
    list.push(m);
  }
  for (const list of groups.values()) {
    if (list.length < 2) continue;
    root.remove(...list);
    const merged = mergeMeshes(list);
    if (merged) root.add(merged);
  }
}

/** Textura desenhada num canvas (texto, símbolos das casas, faces dos dados…). */
export function canvasTexture(size: number, draw: (ctx: CanvasRenderingContext2D, size: number) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  draw(canvas.getContext('2d')!, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// Igual a --font em common/theme.css (a fonte carrega antes de se desenhar texto: ver host/main.ts).
export const FONT = "'Fredoka Variable', 'Trebuchet MS', system-ui, sans-serif";
/** Letra gorda dos números grandes do tabuleiro (casas a andar, moedas). Só existe no peso 400. */
export const NUMBER_FONT = `'Lilita One', ${FONT}`;
/** Contorno do texto 3D: --ink em common/theme.css. */
const INK = '#0a0f2a';

/** Lê a textura num nível de mipmap mais fino: sem isto o texto reduzido no ecrã fica mole. */
const sharpenMap: THREE.Material['onBeforeCompile'] = (shader) => {
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <map_fragment>',
    THREE.ShaderChunk.map_fragment.replace('texture2D( map, vMapUv )', 'texture2D( map, vMapUv, -0.75 )'),
  );
};

/** Texto 3D que está sempre virado para a câmara. */
export function textSprite(
  text: string,
  /**
   * `inWorld`: placa do cenário (casas, túneis, lojas…). Fica escondida atrás do que estiver à
   * frente (dados, personagens), em vez de se desenhar sempre por cima de tudo.
   *
   * `number`: números em destaque, com a NUMBER_FONT, contorno duplo, degradé e mais resolução.
   */
  opts: { color?: string; stroke?: string; height?: number; bold?: boolean; inWorld?: boolean; number?: boolean } = {},
): THREE.Sprite {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d')!;
  const fontPx = opts.number ? 288 : 96;
  // Margens e contornos foram afinados para letra de 96 px.
  const u = fontPx / 96;
  const font = opts.number ? `${fontPx}px ${NUMBER_FONT}` : `${opts.bold === false ? '' : 'bold '}${fontPx}px ${FONT}`;
  ctx.font = font;
  // Emojis conhecidos são desenhados como ícones (sem emojis no ecrã).
  const parts = splitRich(text);
  const iconSize = fontPx * 1.08;
  const widthOf = (p: { text?: string; icon?: string }) => (p.icon ? iconSize + 6 * u : ctx.measureText(p.text ?? '').width);
  const w = Math.ceil(parts.reduce((s, p) => s + widthOf(p), 0)) + 40 * u;
  canvas.width = w;
  canvas.height = fontPx + 40 * u;
  ctx.font = font;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  let x = 20 * u;
  const cy = canvas.height / 2;
  const color = opts.color ?? '#ffffff';
  let fill: string | CanvasGradient = color;
  if (opts.number) {
    // Brilho em cima, cor cheia em baixo.
    fill = ctx.createLinearGradient(0, cy - fontPx * 0.36, 0, cy + fontPx * 0.36);
    fill.addColorStop(0, '#ffffff');
    fill.addColorStop(0.55, color);
    fill.addColorStop(1, color);
  }
  for (const p of parts) {
    if (p.icon) {
      drawIcon(ctx, p.icon, x + 3 * u, cy - iconSize / 2, iconSize);
    } else if (p.text) {
      if (opts.number) {
        // Contorno escuro por fora, um pouco descaído: dá volume e separa do cenário.
        ctx.lineWidth = 26 * u;
        ctx.strokeStyle = INK;
        ctx.strokeText(p.text, x, cy + 4 * u);
      }
      ctx.lineWidth = 14 * u;
      ctx.strokeStyle = opts.stroke ?? INK;
      ctx.strokeText(p.text, x, cy);
      ctx.fillStyle = fill;
      ctx.fillText(p.text, x, cy);
    }
    x += widthOf(p);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: !!opts.inWorld, depthWrite: false, transparent: true }));
  if (opts.number) sprite.material.onBeforeCompile = sharpenMap;
  const h = opts.height ?? 1;
  sprite.scale.set((h * canvas.width) / canvas.height, h, 1);
  sprite.renderOrder = opts.inWorld ? 1 : 10;
  return sprite;
}

export interface PlateLine {
  text: string;
  color?: string;
  /** Altura em relação às outras linhas da placa. */
  size?: number;
}

/**
 * Texto (e ícones) pintado num plano `w`×`h`, para pregar numa tabuleta, num placar ou numa
 * barreira: faz parte do cenário, ao contrário do `textSprite`. As linhas encolhem até caberem.
 */
export class TextPlate {
  readonly mesh: THREE.Mesh;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly tex: THREE.CanvasTexture;

  constructor(w: number, h: number, private readonly opts: { bg?: string; icon?: string } = {}) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(w * 200);
    canvas.height = Math.round(h * 200);
    this.ctx = canvas.getContext('2d')!;
    this.tex = new THREE.CanvasTexture(canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = 4;
    this.mesh = mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: this.tex, transparent: !opts.bg }), { cast: false });
  }

  paint(lines: PlateLine[]): void {
    const { ctx } = this;
    const { width: w, height: h } = ctx.canvas;
    ctx.clearRect(0, 0, w, h);
    if (this.opts.bg) {
      ctx.fillStyle = this.opts.bg;
      ctx.fillRect(0, 0, w, h);
    }
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    const pad = h * 0.08;
    let x0 = pad;
    if (this.opts.icon) {
      const s = h * 0.8;
      drawIcon(ctx, this.opts.icon, pad, (h - s) / 2, s);
      x0 += s + pad;
    }
    const room = w - x0 - pad;
    const total = lines.reduce((s, l) => s + (l.size ?? 1), 0);
    let y = pad;
    for (const l of lines) {
      const lineH = ((h - pad * 2) * (l.size ?? 1)) / total;
      const parts = splitRich(l.text);
      const widthAt = (px: number) => {
        ctx.font = `${px}px ${NUMBER_FONT}`;
        return parts.reduce((s, p) => s + (p.icon ? px * 1.1 : ctx.measureText(p.text ?? '').width), 0);
      };
      let px = lineH * 0.84;
      // O contorno (0,16 da letra) também conta para a largura.
      px *= Math.min(1, room / (widthAt(px) + px * 0.16));
      let x = x0 + (room - widthAt(px)) / 2;
      const cy = y + lineH / 2;
      ctx.lineWidth = px * 0.16;
      for (const p of parts) {
        if (p.icon) {
          drawIcon(ctx, p.icon, x + px * 0.05, cy - px / 2, px);
          x += px * 1.1;
        } else if (p.text) {
          ctx.strokeStyle = INK;
          ctx.strokeText(p.text, x, cy);
          ctx.fillStyle = l.color ?? '#ffffff';
          ctx.fillText(p.text, x, cy);
          x += ctx.measureText(p.text).width;
        }
      }
      y += lineH;
    }
    this.tex.needsUpdate = true;
  }
}

export function disposeObject(obj: THREE.Object3D): void {
  // Cópias de modelos (props.ts) partilham geometria e texturas com o original em cache: não se libertam.
  if (obj.userData.prop) return;
  for (const c of obj.children) disposeObject(c);
  {
    const o = obj;
    if (o instanceof THREE.Mesh || o instanceof THREE.Sprite) {
      // Geometria dos modelos do Blender (props.ts): partilhada por todas as cópias.
      if (!o.geometry?.userData.shared) o.geometry?.dispose();
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        if (cached.has(m)) continue;
        // Superfícies partilhadas (three/surfaces.ts): servem para os próximos cenários.
        if (m.userData.shared) continue;
        const map = (m as THREE.MeshBasicMaterial).map;
        if (!map?.userData.shared) map?.dispose();
        m.dispose();
      }
    }
  }
}
