/**
 * Plantas e chão com mais pormenor, em todos os cenários (tabuleiros, minijogos, desportos e
 * mapas do Blender).
 *
 * Os modelos dos packs (KayKit, Kenney) pintam cada peça com uma faixa de cor lisa de uma paleta:
 * as palmeiras vinham cor de menta com tronco salmão, as árvores medievais azul-petróleo, e tudo
 * com brilho de plástico. `foliage` muda o shader desses materiais (sem copiar texturas):
 *  - folhas num verde só (mantém o claro/escuro da paleta) e troncos castanhos;
 *  - padrão de folhas nas partes verdes e de casca nas castanhas, projetado do mundo (triplanar:
 *    não depende das UV, que apontam para a paleta);
 *  - base mais escura (sombra debaixo da copa) e um tom diferente de sítio para sítio;
 *  - sem reflexos (rugosidade 1).
 * `terrain` faz o mesmo ao chão com cor por vértice dos mapas do Blender: folhinhas de relva onde
 * é verde, grão de areia no resto e estrias de rocha nas falésias.
 */
import * as THREE from 'three';
import { grassTexture, rand, sandTexture } from './groundDetail';

/** Modelos de plantas dos packs (chaves de props.ts). */
export const FOLIAGE_KEY = /^(kaykit-forest\/(Tree|Bush|Grass)|kaykit-medieval\/(tree|trees_)|kenney-pirate\/(palm|grass-plant|patch-sand-foliage))/;
/** Plantas num cenário do Blender (o objeto tem o nome do modelo: palm-bend001, Bush_1_A_Color1…). */
export const FOLIAGE_NAME = /^(palm-|Bush_|Grass_|Tree_|tree_single|trees_)/;

/** Quanto se escurece a relva dos terrenos do Blender (cor por vértice muito clara); os tufos também. */
export const TERRAIN_GRASS_SHADE = 0.62;

/** Força do caminho de terra batida por cima da relva (0 = não se vê, 1 = terra opaca). */
const PATH_STRENGTH = 0.7;

/** Textura de pormenor (tons de cinzento, repete-se) e o fator que lhe põe a média em 1. */
interface Detail {
  tex: THREE.Texture;
  gain: number;
}

/** Média (linear) de uma textura de cinzentos desenhada num canvas → fator para a média dar 1. */
function gainOf(canvas: HTMLCanvasElement, srgb: boolean): number {
  const px = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height).data;
  let sum = 0;
  for (let i = 0; i < px.length; i += 4) sum += srgb ? (px[i]! / 255) ** 2.2 : px[i]! / 255;
  return px.length / 4 / sum;
}

function detail(seed: number, draw: (g: CanvasRenderingContext2D, s: number, r: () => number) => void): Detail {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  draw(c.getContext('2d', { willReadFrequently: true })!, 256, rand(seed));
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return { tex, gain: gainOf(c, false) };
}

/** Desenha também do outro lado quando passa da borda (a textura repete-se sem costura). */
function tiled(s: number, x: number, y: number, pad: number, draw: (ox: number, oy: number) => void): void {
  for (const ox of [-s, 0, s])
    for (const oy of [-s, 0, s]) if (x + ox > -pad && x + ox < s + pad && y + oy > -pad && y + oy < s + pad) draw(ox, oy);
}

let leafDetail: Detail | null = null;
let barkDetail: Detail | null = null;

/** Folhagem: folhinhas sobrepostas, cada uma com a sua sombra. */
function leaves(): Detail {
  return (leafDetail ??= detail(5, (g, s, r) => {
    g.fillStyle = '#9a9a9a';
    g.fillRect(0, 0, s, s);
    for (let i = 0; i < 1100; i++) {
      const x = r() * s;
      const y = r() * s;
      const a = r() * Math.PI;
      const len = 5 + r() * 7;
      const w = len * (0.35 + r() * 0.2);
      const v = 150 + Math.floor(r() * 105);
      tiled(s, x, y, 16, (ox, oy) => {
        g.fillStyle = 'rgba(60,60,60,0.3)';
        g.beginPath();
        g.ellipse(x + ox + 1, y + oy + 1.5, len, w, a, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = `rgb(${v},${v},${v})`;
        g.beginPath();
        g.ellipse(x + ox, y + oy, len, w, a, 0, Math.PI * 2);
        g.fill();
      });
    }
  }));
}

/** Casca: estrias ao alto (no canvas, ao longo do y). */
function bark(): Detail {
  return (barkDetail ??= detail(9, (g, s, r) => {
    g.fillStyle = '#c8c8c8';
    g.fillRect(0, 0, s, s);
    for (let i = 0; i < 180; i++) {
      const x = r() * s;
      const y = r() * s;
      const len = 30 + r() * 120;
      const drift = (r() - 0.5) * 6;
      const v = 100 + Math.floor(r() * 150);
      g.strokeStyle = `rgba(${v},${v},${v},0.6)`;
      g.lineWidth = 1 + r() * 3;
      tiled(s, x, y, 160, (ox, oy) => {
        g.beginPath();
        g.moveTo(x + ox, y + oy);
        g.lineTo(x + ox + drift, y + oy + len);
        g.stroke();
      });
    }
  }));
}

// ── Shaders ────────────────────────────────────────────────────────────

const VERTEX_COMMON = /* glsl */ `
varying vec3 vNatPos;
varying vec3 vNatNrm;`;

const VERTEX_MAIN = /* glsl */ `
{
  vec4 natW = vec4(transformed, 1.0);
  vec3 natN = objectNormal;
  #ifdef USE_INSTANCING
    natW = instanceMatrix * natW;
    natN = mat3(instanceMatrix) * natN;
  #endif
  vNatPos = (modelMatrix * natW).xyz;
  vNatNrm = mat3(modelMatrix) * natN;
}`;

const FRAGMENT_COMMON = /* glsl */ `
varying vec3 vNatPos;
varying vec3 vNatNrm;
vec3 natWeights() {
  vec3 w = pow(abs(normalize(vNatNrm)), vec3(4.0));
  return w / (w.x + w.y + w.z);
}
float natTri(sampler2D t, vec3 p, vec3 w) {
  return texture2D(t, p.zy).r * w.x + texture2D(t, p.xz).r * w.y + texture2D(t, p.xy).r * w.z;
}`;

const FOLIAGE_COMMON = /* glsl */ `
uniform sampler2D natLeaf;
uniform sampler2D natBark;
uniform vec2 natGain;
varying float vNatH;
vec3 natHsl(vec3 c) {
  float mx = max(c.r, max(c.g, c.b));
  float mn = min(c.r, min(c.g, c.b));
  float l = (mx + mn) * 0.5;
  float d = mx - mn;
  if (d < 1e-5) return vec3(0.0, 0.0, l);
  float s = l > 0.5 ? d / (2.0 - mx - mn) : d / (mx + mn);
  float h = mx == c.r ? (c.g - c.b) / d + (c.g < c.b ? 6.0 : 0.0) : mx == c.g ? (c.b - c.r) / d + 2.0 : (c.r - c.g) / d + 4.0;
  return vec3(h / 6.0, s, l);
}
vec3 natRgb(vec3 hsl) {
  vec3 k = clamp(abs(mod(hsl.x * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0);
  return hsl.z + hsl.y * (k - 0.5) * (1.0 - abs(2.0 * hsl.z - 1.0));
}`;

// Paleta: verdes (menta, azul-petróleo, lima) → verde-folha; laranjas e salmão → castanho. Depois o
// padrão de folhas/casca (esbatido ao longe: senão vira grão), um tom que muda de sítio para sítio
// e a base da planta mais escura.
// (Só ASCII dentro do GLSL: há drivers que recusam acentos mesmo nos comentários.)
const FOLIAGE_MAIN = /* glsl */ `
{
  vec3 hsl = natHsl(pow(max(diffuseColor.rgb, 0.0), vec3(1.0 / 2.2)));
  float leaf = step(0.15, hsl.y) * step(0.2, hsl.x) * step(hsl.x, 0.6);
  float bark = step(0.15, hsl.y) * max(step(hsl.x, 0.13), step(0.95, hsl.x)) * (1.0 - leaf);
  if (leaf > 0.5) hsl = vec3(0.29 + (hsl.x - 0.4) * 0.12, min(0.75, hsl.y * 0.9 + 0.1), 0.08 + hsl.z * 0.68);
  else if (bark > 0.5) hsl = vec3(0.07, hsl.y * 0.6, 0.08 + hsl.z * 0.62);
  diffuseColor.rgb = pow(max(natRgb(hsl), 0.0), vec3(2.2));
  vec3 w = natWeights();
  float near = 1.0 - smoothstep(25.0, 55.0, length(vViewPosition));
  float dl = mix(1.0, natTri(natLeaf, vNatPos * 0.5, w) * natGain.x, near);
  float db = mix(1.0, natTri(natBark, vNatPos * vec3(1.5, 0.4, 1.5), w) * natGain.y, near);
  float tone = 1.0 + 0.08 * sin(vNatPos.x * 0.31 + 1.7 * sin(vNatPos.z * 0.23));
  diffuseColor.rgb *= mix(1.0, mix(1.0, dl, 0.85) * tone * mix(0.8, 1.06, vNatH), leaf);
  diffuseColor.rgb *= mix(1.0, mix(1.0, db, 0.8) * mix(0.8, 1.0, vNatH), bark);
}`;

const TERRAIN_COMMON = /* glsl */ `
uniform sampler2D natGrass;
uniform sampler2D natSand;
uniform sampler2D natBark;
uniform vec3 natGain;
uniform float natSeaY;
uniform vec3 natSea;
uniform sampler2D natPath;
uniform vec4 natPathRect;`;

// Relva onde a cor é verde, areia no resto, estrias de rocha nas falésias (esbatidas ao longe:
// senão viram grão); e manchas grandes e suaves na relva (mais viçosa ou mais seca).
const TERRAIN_MAIN = /* glsl */ `
{
  vec3 c = diffuseColor.rgb / max(max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)), 1e-4);
  float grass = smoothstep(0.15, 0.45, c.g - max(c.r, c.b));
  vec3 w = natWeights();
  float steep = smoothstep(0.35, 0.7, 1.0 - abs(normalize(vNatNrm).y)) * (1.0 - grass);
  float near = 1.0 - smoothstep(25.0, 55.0, length(vViewPosition));
  float dg = mix(1.0, natTri(natGrass, vNatPos * 0.2, w) * natGain.x, near);
  float ds = mix(1.0, natTri(natSand, vNatPos * 0.25, w) * natGain.y, near);
  float db = mix(1.0, natTri(natBark, vNatPos * vec3(0.5, 0.15, 0.5), w) * natGain.z, near);
  float big = 1.0 + 0.07 * sin(vNatPos.x * 0.09 + 1.8 * sin(vNatPos.z * 0.07)) * sin(vNatPos.z * 0.11 + 0.6);
  diffuseColor.rgb *= mix(mix(ds, dg * big * ${TERRAIN_GRASS_SHADE.toFixed(2)}, grass), db, steep);
  // Caminho de terra batida entre as casas: meio transparente e com a borda irregular.
  float path = texture2D(natPath, (vNatPos.xz - natPathRect.xy) / natPathRect.zw).r;
  path += 0.14 * sin(vNatPos.x * 2.3 + 1.6 * sin(vNatPos.z * 1.7)) * sin(vNatPos.z * 2.9 + 0.8);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.456, 0.254, 0.098) * ds, ${PATH_STRENGTH.toFixed(2)} * smoothstep(0.3, 0.7, path));
  // Fundo do mar: ganha a cor da água com a profundidade (2.4 m abaixo já é igual ao fundo da água).
  diffuseColor.rgb = mix(diffuseColor.rgb, natSea, smoothstep(natSeaY, natSeaY - 2.4, vNatPos.y));
}`;

/** Muda o shader do material e faz com que as cópias (ex.: a transparência do BoardStage) também mudem. */
function patch(mat: THREE.MeshStandardMaterial, key: string, uniforms: Record<string, THREE.IUniform>, vertex: [string, string], fragment: [string, string]): void {
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${vertex[0]}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${vertex[1]}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${fragment[0]}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${fragment[1]}`);
  };
  mat.customProgramCacheKey = () => key;
  const clone = mat.clone;
  mat.clone = function (this: THREE.MeshStandardMaterial) {
    const c = clone.call(this);
    c.onBeforeCompile = this.onBeforeCompile;
    c.customProgramCacheKey = this.customProgramCacheKey;
    c.clone = this.clone;
    return c;
  } as typeof mat.clone;
  mat.needsUpdate = true;
}

const done = new WeakSet<THREE.Material>();

/** Altura de cada vértice dentro do modelo (0 = base, 1 = topo), para a sombra debaixo da copa. */
function heightAttribute(geo: THREE.BufferGeometry): void {
  if (geo.attributes.natH) return;
  geo.computeBoundingBox();
  const { min, max } = geo.boundingBox!;
  const pos = geo.attributes.position!;
  const h = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) h[i] = (pos.getY(i) - min.y) / Math.max(1e-4, max.y - min.y);
  geo.setAttribute('natH', new THREE.BufferAttribute(h, 1));
}

/** Planta de um pack (árvore, palmeira, arbusto, erva): folhas e casca com pormenor (ver acima). */
export function foliage(mesh: THREE.Mesh): void {
  heightAttribute(mesh.geometry);
  for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
    const mat = material as THREE.MeshStandardMaterial;
    if (!mat.isMeshStandardMaterial || done.has(mat)) continue;
    done.add(mat);
    mat.roughness = 1;
    mat.metalness = 0;
    const l = leaves();
    const b = bark();
    patch(
      mat,
      'festa-foliage',
      { natLeaf: { value: l.tex }, natBark: { value: b.tex }, natGain: { value: new THREE.Vector2(l.gain, b.gain) } },
      [`${VERTEX_COMMON}\nattribute float natH;\nvarying float vNatH;`, `${VERTEX_MAIN}\nvNatH = natH;`],
      [`${FRAGMENT_COMMON}\n${FOLIAGE_COMMON}`, FOLIAGE_MAIN],
    );
  }
}

/** Terreno com cor por vértice (mapas do Blender): relva, areia e rocha com pormenor (ver acima). */
/** `path`: máscara do caminho (branco = terra) e o retângulo do mundo que ela cobre (x, z, largura, fundo). */
/** `sea`: nível e cor da água (a mesma `Color` do material: segue-a), para o fundo do mar. */
export function terrain(mesh: THREE.Mesh, path: { tex: THREE.Texture; rect: THREE.Vector4 }, sea?: { level: number; color: THREE.Color }): void {
  const mat = mesh.material as THREE.MeshStandardMaterial;
  if (Array.isArray(mat) || !mat.isMeshStandardMaterial || done.has(mat)) return;
  done.add(mat);
  mat.roughness = 1;
  mat.metalness = 0;
  mat.addEventListener('dispose', () => path.tex.dispose()); // a máscara é só deste mapa
  const grass = grassTexture();
  const sand = sandTexture();
  const b = bark();
  const gain = new THREE.Vector3(gainOf(grass.image as HTMLCanvasElement, true), gainOf(sand.image as HTMLCanvasElement, true), b.gain);
  patch(
    mat,
    'festa-terrain',
    {
      natGrass: { value: grass },
      natSand: { value: sand },
      natBark: { value: b.tex },
      natGain: { value: gain },
      natSeaY: { value: sea?.level ?? -1e6 },
      natSea: { value: sea?.color ?? new THREE.Color() },
      natPath: { value: path.tex },
      natPathRect: { value: path.rect },
    },
    [VERTEX_COMMON, VERTEX_MAIN],
    [`${FRAGMENT_COMMON}\n${TERRAIN_COMMON}`, TERRAIN_MAIN],
  );
}
