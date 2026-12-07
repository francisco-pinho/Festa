/**
 * Superfícies com pormenor para os cenários dos minijogos: madeira (tábuas, veios, casca), pedra
 * (lajes, calçada, tijolo, rocha), metal (escovado, chapa xadrez), chãos (relva, areia, terra,
 * neve, gelo, barro, asfalto, passeio, pista de atletismo), tecidos (feltro, serapilheira, palha) e
 * acabamentos (azulejo, estuque, tinta, borracha).
 *
 * Cada tipo é desenhado em código uma só vez (512×512, repete-se sem costura) em duas texturas:
 *  - cor: multiplica a cor do material (tábuas mais claras e mais escuras, juntas, nós, pedras de
 *    tons diferentes…) e, no alfa, a rugosidade (o verniz e o metal brilham, as juntas não);
 *  - relevo: mapa de normais (juntas fundas, pedras abauladas, veios, ondas da areia) e uma máscara
 *    de «cor de acento» (argamassa clara entre tijolos, flores na relva, seixos cinzentos na terra,
 *    musgo na casca, riscos brancos no gelo).
 * O shader projeta-as pelas três direções (triplanar) em metros: não depende das UV, por isso serve
 * para caixas, cilindros e formas de qualquer tamanho, sempre à mesma escala. Ao longe o pormenor
 * fino esbate-se (senão vira grão) e há manchas grandes e suaves (mais claro/escuro, mais quente/frio)
 * para a repetição não se notar.
 */
import * as THREE from 'three';
import { rand } from './groundDetail';
import { drawSurface, SURFACE_KINDS, SURFACE_SIZE, type SurfaceKind } from './surfaceArt';

export type { SurfaceKind };

/**
 * Cada tipo: o tamanho de uma repetição (m), a força do relevo, a rugosidade e o metal, a cor de
 * acento e quanto variam as manchas grandes.
 */
interface Spec {
  size: number;
  bump: number;
  rough: number;
  metal?: number;
  accent?: string;
  macro: number;
}

const SPECS: Record<SurfaceKind, Spec> = {
  planks: { size: 2.4, bump: 0.9, rough: 0.78, accent: '#3c3a40', macro: 0.1 },
  wood: { size: 1.4, bump: 0.5, rough: 0.75, macro: 0.08 },
  bark: { size: 1.2, bump: 1.1, rough: 0.95, accent: '#4f6b26', macro: 0.1 },
  stone: { size: 3, bump: 1, rough: 0.9, accent: '#6d675e', macro: 0.12 },
  cobble: { size: 2, bump: 1.1, rough: 0.8, accent: '#8a7a62', macro: 0.12 },
  brick: { size: 2.2, bump: 1, rough: 0.9, accent: '#cfc8bb', macro: 0.1 },
  rock: { size: 4, bump: 1.25, rough: 0.95, accent: '#c4bd86', macro: 0.14 },
  tiles: { size: 2.4, bump: 0.6, rough: 0.3, accent: '#e4e0d8', macro: 0.04 },
  metal: { size: 1.6, bump: 0.35, rough: 0.42, metal: 0.55, macro: 0.06 },
  tread: { size: 2.6, bump: 0.9, rough: 0.45, metal: 0.65, macro: 0.06 },
  rubber: { size: 2.2, bump: 0.8, rough: 0.85, macro: 0.05 },
  asphalt: { size: 4, bump: 0.6, rough: 0.92, accent: '#aaa7b2', macro: 0.1 },
  pavement: { size: 3, bump: 0.7, rough: 0.88, macro: 0.08 },
  sand: { size: 3, bump: 0.9, rough: 1, accent: '#fff3e2', macro: 0.12 },
  grass: { size: 2.6, bump: 0.9, rough: 1, accent: '#f6f3e8', macro: 0.25 },
  dirt: { size: 3, bump: 0.9, rough: 1, accent: '#9a968e', macro: 0.16 },
  snow: { size: 5, bump: 1, rough: 0.7, macro: 0.05 },
  ice: { size: 4, bump: 0.35, rough: 0.08, accent: '#ffffff', macro: 0.04 },
  clay: { size: 3, bump: 0.7, rough: 0.95, accent: '#f1e2bd', macro: 0.1 },
  felt: { size: 1, bump: 0.3, rough: 1, macro: 0.05 },
  fabric: { size: 0.6, bump: 0.7, rough: 1, macro: 0.05 },
  tartan: { size: 1.5, bump: 0.5, rough: 0.95, macro: 0.06 },
  hay: { size: 1.2, bump: 1, rough: 1, macro: 0.08 },
  plaster: { size: 3, bump: 0.5, rough: 0.95, macro: 0.06 },
  paint: { size: 2, bump: 0.3, rough: 0.6, macro: 0.04 },
};

// ── Texturas ───────────────────────────────────────────────────────────

function dataTexture(data: Uint8Array, size: number): THREE.DataTexture {
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

interface Baked {
  /** RGB: multiplicador da cor (÷2, média 1); A: multiplicador da rugosidade (÷4). */
  color: THREE.DataTexture;
  /** RG: normal (x, y); B: máscara da cor de acento. */
  relief: THREE.DataTexture;
  ready: boolean;
}

const baked = new Map<SurfaceKind, Baked>();

/** Põe o desenho nas texturas (até lá ficam neutras: cor 1, sem relevo nem acento). */
function fill(b: Baked, color: Uint8Array, relief: Uint8Array): void {
  if (b.ready) return;
  b.ready = true;
  b.color.image.data = color;
  b.relief.image.data = relief;
  b.color.needsUpdate = true;
  b.relief.needsUpdate = true;
}

/**
 * O desenho é feito num Web Worker (cada tipo leva 0,1–0,4 s: na linha principal engasgava a sala).
 * Sem worker (não devia acontecer), desenha-se aqui.
 */
let worker: Worker | null | undefined;

function getWorker(): Worker | null {
  if (worker !== undefined) return worker;
  try {
    worker = new Worker(new URL('./surfaceWorker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (e: MessageEvent<{ kind: SurfaceKind; color: Uint8Array; relief: Uint8Array }>) => {
      const b = baked.get(e.data.kind);
      if (b) fill(b, e.data.color, e.data.relief);
    };
    worker.onerror = () => {
      // O worker falhou: desenha aqui o que falta.
      worker = null;
      for (const [kind, b] of baked)
        if (!b.ready) {
          const d = drawSurface(kind);
          fill(b, d.color, d.relief);
        }
    };
  } catch {
    worker = null;
  }
  return worker;
}

function bake(kind: SurfaceKind): Baked {
  let b = baked.get(kind);
  if (b) return b;
  const S = SURFACE_SIZE;
  const color = new Uint8Array(S * S * 4);
  const relief = new Uint8Array(S * S * 4);
  for (let i = 0; i < S * S; i++) {
    color.set([128, 128, 128, 64], i * 4);
    relief.set([128, 128, 0, 255], i * 4);
  }
  b = { color: dataTexture(color, S), relief: dataTexture(relief, S), ready: false };
  baked.set(kind, b);
  const w = getWorker();
  if (w) w.postMessage(kind);
  else {
    const d = drawSurface(kind);
    fill(b, d.color, d.relief);
  }
  return b;
}

const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

let macroTex: THREE.DataTexture | null = null;

/** Manchas grandes e suaves (R: claro/escuro, G: quente/frio, B: mais/menos pormenor). */
function macro(): THREE.DataTexture {
  if (macroTex) return macroTex;
  const r = rand(4242);
  const M = 128;
  const field = () => {
    // Ruído de valor 128×128, que se repete (3 oitavas).
    const out = new Float32Array(M * M);
    let amp = 1;
    for (const p of [3, 6, 12]) {
      const lat = Array.from({ length: p * p }, () => r());
      for (let y = 0; y < M; y++)
        for (let x = 0; x < M; x++) {
          const fx = (x / M) * p;
          const fy = (y / M) * p;
          const ix = Math.floor(fx);
          const iy = Math.floor(fy);
          const tx = fade(fx - ix);
          const ty = fade(fy - iy);
          const g = (a: number, b: number) => lat[(b % p) * p + (a % p)]!;
          const top = g(ix, iy) + (g(ix + 1, iy) - g(ix, iy)) * tx;
          const bot = g(ix, iy + 1) + (g(ix + 1, iy + 1) - g(ix, iy + 1)) * tx;
          out[y * M + x]! += (top + (bot - top) * ty) * amp;
        }
      amp *= 0.5;
    }
    let lo = Infinity;
    let hi = -Infinity;
    for (const v of out) {
      lo = Math.min(lo, v);
      hi = Math.max(hi, v);
    }
    return out.map((v) => (v - lo) / (hi - lo));
  };
  const a = field();
  const b = field();
  const c = field();
  const data = new Uint8Array(M * M * 4);
  for (let i = 0; i < M * M; i++) {
    data[i * 4] = Math.round(a[i]! * 255);
    data[i * 4 + 1] = Math.round(b[i]! * 255);
    data[i * 4 + 2] = Math.round(c[i]! * 255);
    data[i * 4 + 3] = 255;
  }
  macroTex = dataTexture(data, M);
  return macroTex;
}

// ── Shader ─────────────────────────────────────────────────────────────
// (Só ASCII dentro do GLSL: há drivers que recusam acentos mesmo nos comentários.)

const VERTEX_COMMON = /* glsl */ `
uniform vec3 surfOffset;
varying vec3 vSurfP;
varying vec3 vSurfN;
varying vec3 vSurfAx;
varying vec3 vSurfAy;
varying vec3 vSurfAz;`;

// Posicao e normal no espaco da projecao (mundo, ou o proprio objeto em metros com SURF_LOCAL) e
// os eixos desse espaco vistos da camara (para inclinar a normal no fragmento).
const VERTEX_MAIN = /* glsl */ `
{
  #ifdef USE_INSTANCING
    mat4 sM = modelMatrix * instanceMatrix;
  #else
    mat4 sM = modelMatrix;
  #endif
  #ifdef SURF_LOCAL
    vec3 sc = vec3(length(sM[0].xyz), length(sM[1].xyz), length(sM[2].xyz));
    vec3 sp = transformed * sc + surfOffset;
    vec3 sn = objectNormal / sc;
    mat3 sV = mat3(viewMatrix * sM);
    vec3 ax = normalize(sV[0]);
    vec3 ay = normalize(sV[1]);
    vec3 az = normalize(sV[2]);
  #else
    vec3 sp = (sM * vec4(transformed, 1.0)).xyz + surfOffset;
    vec3 sn = (vec4(transformedNormal, 0.0) * viewMatrix).xyz;
    vec3 ax = viewMatrix[0].xyz;
    vec3 ay = viewMatrix[1].xyz;
    vec3 az = viewMatrix[2].xyz;
  #endif
  #if defined(SURF_ALONG_Y)
    sp = sp.yxz; sn = sn.yxz; { vec3 t = ax; ax = ay; ay = t; }
  #elif defined(SURF_ALONG_Z)
    sp = sp.zyx; sn = sn.zyx; { vec3 t = ax; ax = az; az = t; }
  #endif
  vSurfP = sp;
  vSurfN = sn;
  vSurfAx = ax;
  vSurfAy = ay;
  vSurfAz = az;
}`;

const FRAGMENT_COMMON = /* glsl */ `
uniform sampler2D surfColor;
uniform sampler2D surfRelief;
uniform sampler2D surfMacro;
uniform float surfScale;
uniform float surfBump;
uniform float surfDetail;
uniform float surfMacroAmt;
uniform vec3 surfAccent;
uniform vec2 surfFade;
varying vec3 vSurfP;
varying vec3 vSurfN;
varying vec3 vSurfAx;
varying vec3 vSurfAy;
varying vec3 vSurfAz;
vec4 surfC;
vec3 surfD;
float surfNear;`;

// Cor: o pormenor multiplica a cor (esbate-se ao longe), a cor de acento entra pela mascara e as
// manchas grandes mudam o tom devagar. Cada plano da projecao da a sua inclinacao da normal.
const FRAGMENT_COLOR = /* glsl */ `
{
  vec3 sw = pow(abs(normalize(vSurfN)), vec3(4.0));
  sw /= sw.x + sw.y + sw.z;
  vec3 p = vSurfP * surfScale;
  vec2 uvX = p.zy;
  vec2 uvY = p.xz;
  vec2 uvZ = p.xy;
  surfC = (texture2D(surfColor, uvX) * sw.x + texture2D(surfColor, uvY) * sw.y + texture2D(surfColor, uvZ) * sw.z) * vec4(2.0, 2.0, 2.0, 4.0);
  vec4 rX = texture2D(surfRelief, uvX);
  vec4 rY = texture2D(surfRelief, uvY);
  vec4 rZ = texture2D(surfRelief, uvZ);
  vec2 nX = rX.xy * 2.0 - 1.0;
  vec2 nY = rY.xy * 2.0 - 1.0;
  vec2 nZ = rZ.xy * 2.0 - 1.0;
  surfD = vec3(0.0, nX.y, nX.x) * sw.x + vec3(nY.x, 0.0, nY.y) * sw.y + vec3(nZ.x, nZ.y, 0.0) * sw.z;
  float acc = rX.z * sw.x + rY.z * sw.y + rZ.z * sw.z;
  vec3 q = vSurfP / 23.0;
  vec3 m = texture2D(surfMacro, q.zy).rgb * sw.x + texture2D(surfMacro, q.xz).rgb * sw.y + texture2D(surfMacro, q.xy).rgb * sw.z - 0.5;
  surfNear = 1.0 - smoothstep(surfFade.x, surfFade.y, length(vViewPosition));
  float k = surfDetail * mix(0.4, 1.0, surfNear) * (0.8 + m.b * 0.4);
  vec3 detail = max(mix(vec3(1.0), surfC.rgb, k), vec3(0.0));
  diffuseColor.rgb = mix(diffuseColor.rgb * detail, surfAccent * mix(1.0, surfC.g, k), acc * mix(0.5, 1.0, surfNear));
  diffuseColor.rgb *= (1.0 + m.r * surfMacroAmt * 1.4) * (vec3(1.0) + vec3(1.0, 0.35, -0.7) * m.g * surfMacroAmt);
}`;

const FRAGMENT_ROUGH = /* glsl */ `
roughnessFactor = clamp(roughnessFactor * mix(1.0, surfC.a, surfNear * surfDetail), 0.03, 1.0);`;

const FRAGMENT_NORMAL = /* glsl */ `
normal = normalize(normal + (vSurfAx * surfD.x + vSurfAy * surfD.y + vSurfAz * surfD.z) * surfBump * mix(0.2, 1.0, surfNear));`;

export interface SurfaceOpts {
  /** Tamanho do padrão (2 = tudo duas vezes maior: tábuas mais largas, pedras maiores…). */
  scale?: number;
  /**
   * A textura acompanha o objeto (coisas que mexem ou inclinam: plataformas que caem, a ilha que
   * inclina). Sem isto, a textura fica presa ao mundo (melhor para o que está parado: o padrão não se
   * repete igual em peças lado a lado).
   */
  local?: boolean;
  /** Direção das tábuas, veios e fibras: x (por omissão), y (postes, troncos) ou z. */
  along?: 'x' | 'y' | 'z';
  rough?: number;
  metal?: number;
  /** Força do relevo (1 = a do tipo). */
  bump?: number;
  /** Força do pormenor na cor (1 = toda). */
  detail?: number;
  /** Cor de acento (argamassa, flores, seixos…); `false` = sem acento. */
  accent?: string | false;
  /** Ao longe o pormenor esbate-se entre estas distâncias (m). */
  fade?: [number, number];
  /** Material só para este objeto (para quem lhe muda a cor ou o brilho durante o jogo). */
  unique?: boolean;
  /** Vidro, gelo, verniz: material físico (clearcoat…). */
  physical?: THREE.MeshPhysicalMaterialParameters;
  /** Outros parâmetros do material (emissive, transparent, side…). */
  params?: THREE.MeshStandardMaterialParameters;
}

const cache = new Map<string, THREE.MeshStandardMaterial>();
let localCount = 0;

/**
 * Material com o pormenor do tipo `kind` na cor `color`. Partilhado (não alterar) a menos que
 * `unique` ou `local`.
 */
export function surface(kind: SurfaceKind, color: THREE.ColorRepresentation, opts: SurfaceOpts = {}): THREE.MeshStandardMaterial {
  const shared = !opts.unique && !opts.local;
  const key = `${kind}|${new THREE.Color(color).getHexString()}|${JSON.stringify(opts)}`;
  if (shared) {
    const hit = cache.get(key);
    if (hit) return hit;
  }
  const spec = SPECS[kind];
  const tex = bake(kind);
  const base = { color, roughness: opts.rough ?? spec.rough, metalness: opts.metal ?? spec.metal ?? 0, ...opts.params };
  const mat = opts.physical ? new THREE.MeshPhysicalMaterial({ ...base, ...opts.physical }) : new THREE.MeshStandardMaterial(base);
  const accent = opts.accent === false ? null : (opts.accent ?? spec.accent ?? null);
  const fadeAt = opts.fade ?? [32, 90];
  // Cada objeto «local» começa num sítio diferente do padrão (peças iguais não ficam iguais).
  const off = opts.local ? new THREE.Vector3(...[0, 1, 2].map((k) => (((localCount * 7919 + k * 104729) % 1000) / 1000) * 37)) : new THREE.Vector3();
  if (opts.local) localCount++;
  const uniforms: Record<string, THREE.IUniform> = {
    surfColor: { value: tex.color },
    surfRelief: { value: tex.relief },
    surfMacro: { value: macro() },
    surfScale: { value: 1 / (spec.size * (opts.scale ?? 1)) },
    surfBump: { value: spec.bump * (opts.bump ?? 1) },
    surfDetail: { value: opts.detail ?? 1 },
    surfMacroAmt: { value: spec.macro },
    surfAccent: { value: accent ? new THREE.Color(accent) : new THREE.Color(0, 0, 0) },
    surfFade: { value: new THREE.Vector2(...fadeAt) },
    surfOffset: { value: off },
  };
  const defines = [opts.local ? '#define SURF_LOCAL' : '', opts.along === 'y' ? '#define SURF_ALONG_Y' : opts.along === 'z' ? '#define SURF_ALONG_Z' : ''].join('\n');
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `${defines}\n#include <common>\n${VERTEX_COMMON}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${VERTEX_MAIN}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${FRAGMENT_COMMON}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${FRAGMENT_COLOR}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${FRAGMENT_ROUGH}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${FRAGMENT_NORMAL}`);
    // Sem acento: a mascara nao conta.
    if (!accent) shader.fragmentShader = shader.fragmentShader.replace('acc * mix(0.5, 1.0, surfNear)', '0.0');
  };
  const progKey = `festa-surface-${opts.local ? 'l' : 'w'}${opts.along ?? 'x'}${accent ? 'a' : ''}`;
  mat.customProgramCacheKey = () => progKey;
  // As cópias (ex.: para piscar) levam o mesmo shader e os mesmos valores.
  const clone = mat.clone;
  mat.clone = function (this: THREE.MeshStandardMaterial) {
    const c = clone.call(this);
    c.onBeforeCompile = this.onBeforeCompile;
    c.customProgramCacheKey = this.customProgramCacheKey;
    c.clone = this.clone;
    // A cópia é só desta peça: deita-se fora com ela.
    delete c.userData.shared;
    keepTextures(c);
    return c;
  } as typeof mat.clone;
  mat.userData.surface = kind;
  // Fora do JSON: o clone() de three copia o userData por JSON (seria um milhão de números).
  const keepTextures = (m: THREE.Material) => Object.defineProperty(m.userData, 'textures', { value: [tex.color, tex.relief, macro()], enumerable: false, configurable: true });
  keepTextures(mat);
  if (shared) {
    mat.userData.shared = true;
    cache.set(key, mat);
  }
  return mat;
}

/**
 * Materiais para uma laje (caixa ou cilindro): `top` em cima e `side` nos lados e em baixo.
 * (Caixa: faces +x −x +y −y +z −z; cilindro: lado, tampa de cima, tampa de baixo.)
 */
export function slab(geo: THREE.BufferGeometry, top: THREE.Material, side: THREE.Material): THREE.Material[] {
  if (geo.type === 'CylinderGeometry') return [side, top, side];
  return [side, side, top, side, side, side];
}

/**
 * Desenha já todas as texturas (no worker, enquanto se espera na sala): assim o primeiro minijogo
 * já as tem prontas.
 */
export function prepareSurfaces(): void {
  // Sem worker, desenhar tudo de uma vez engasgava a sala: fica para quando cada tipo for preciso.
  if (!getWorker()) return;
  for (const k of SURFACE_KINDS) bake(k);
}
