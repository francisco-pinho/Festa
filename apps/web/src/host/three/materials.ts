/** Materiais com aspeto "cartoon" (toon shading) partilhados por todo o jogo. */
import * as THREE from 'three';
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

/** Material toon (partilhado por cor — não alterar o material devolvido). */
export function toon(color: THREE.ColorRepresentation): THREE.MeshToonMaterial {
  const key = new THREE.Color(color).getHexString();
  let m = cache.get(key);
  if (!m) {
    m = new THREE.MeshToonMaterial({ color, gradientMap: toonGradient() });
    cache.set(key, m);
  }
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
/** Contorno do texto 3D: --ink em common/theme.css. */
const INK = '#0a0f2a';

/** Texto 3D que está sempre virado para a câmara. */
export function textSprite(
  text: string,
  /**
   * `inWorld`: placa do cenário (casas, túneis, lojas…). Fica escondida atrás do que estiver à
   * frente (dados, personagens), em vez de se desenhar sempre por cima de tudo.
   */
  opts: { color?: string; stroke?: string; height?: number; bold?: boolean; inWorld?: boolean } = {},
): THREE.Sprite {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d')!;
  const fontPx = 96;
  const font = `${opts.bold === false ? '' : 'bold '}${fontPx}px ${FONT}`;
  ctx.font = font;
  // Emojis conhecidos são desenhados como ícones (sem emojis no ecrã).
  const parts = splitRich(text);
  const iconSize = fontPx * 1.08;
  const widthOf = (p: { text?: string; icon?: string }) => (p.icon ? iconSize + 6 : ctx.measureText(p.text ?? '').width);
  const w = Math.ceil(parts.reduce((s, p) => s + widthOf(p), 0)) + 40;
  canvas.width = w;
  canvas.height = fontPx + 40;
  ctx.font = font;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 14;
  let x = 20;
  const cy = canvas.height / 2;
  for (const p of parts) {
    if (p.icon) {
      drawIcon(ctx, p.icon, x + 3, cy - iconSize / 2, iconSize);
    } else if (p.text) {
      ctx.strokeStyle = opts.stroke ?? INK;
      ctx.strokeText(p.text, x, cy);
      ctx.fillStyle = opts.color ?? '#ffffff';
      ctx.fillText(p.text, x, cy);
    }
    x += widthOf(p);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: !!opts.inWorld, depthWrite: false, transparent: true }));
  const h = opts.height ?? 1;
  sprite.scale.set((h * canvas.width) / canvas.height, h, 1);
  sprite.renderOrder = opts.inWorld ? 1 : 10;
  return sprite;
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
        if ([...cache.values()].includes(m as THREE.MeshToonMaterial)) continue;
        // Superfícies partilhadas (three/surfaces.ts): servem para os próximos cenários.
        if (m.userData.shared) continue;
        (m as THREE.MeshBasicMaterial).map?.dispose();
        m.dispose();
      }
    }
  }
}
