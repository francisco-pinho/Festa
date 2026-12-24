/** Peças de cenário partilhadas: céu, luzes, mar, nuvens e a estrela. */
import * as THREE from 'three';
import { SKY_HORIZON, SKY_INTENSITY, skyTexture } from '../three/groundDetail';
import type { Rng } from '@festa/game';

export function setupSky(scene: THREE.Scene, opts: { fog?: [number, number] } = {}): THREE.DirectionalLight {
  // Céu com gradiente e nuvens (em vez de uma cor lisa).
  scene.background = skyTexture();
  scene.backgroundIntensity = SKY_INTENSITY;
  const [near, far] = opts.fog ?? [90, 220];
  // Nevoeiro da cor do horizonte (com a mesma intensidade): o mar e a terra ao longe fundem-se no céu.
  scene.fog = new THREE.Fog(new THREE.Color().setStyle(SKY_HORIZON, THREE.LinearSRGBColorSpace).multiplyScalar(SKY_INTENSITY), near, far);

  scene.add(new THREE.HemisphereLight('#e8f6ff', '#6a8f4a', 1.6));
  const sun = new THREE.DirectionalLight('#fff3dc', 2.6);
  sun.position.set(30, 60, 25);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const s = sun.shadow.camera;
  s.left = -50;
  s.right = 50;
  s.top = 50;
  s.bottom = -50;
  s.near = 1;
  s.far = 160;
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.04;
  scene.add(sun, sun.target);
  return sun;
}

/** Mapa de normais da água (ondinhas): soma de ondas com frequências inteiras, por isso repete-se sem costuras. */
let waterNormals: THREE.CanvasTexture | null = null;
export function waterNormalMap(): THREE.CanvasTexture {
  if (waterNormals) return waterNormals;
  const S = 256;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  const img = g.createImageData(S, S);
  // Ondas: [freq x, freq y, amplitude, fase]
  const waves: [number, number, number, number][] = [];
  let seed = 5;
  const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 18; i++) {
    const fx = Math.round((r() - 0.5) * 2 * (2 + i));
    const fy = Math.round((r() - 0.5) * 2 * (2 + i)) || 1;
    waves.push([fx, fy, 1 / (1 + i * 0.45), r() * Math.PI * 2]);
  }
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      let dx = 0;
      let dy = 0;
      for (const [fx, fy, a, p] of waves) {
        const k = Math.cos(((fx * x + fy * y) / S) * Math.PI * 2 + p) * a;
        dx += k * fx;
        dy += k * fy;
      }
      const n = new THREE.Vector3(-dx * 0.06, -dy * 0.06, 1).normalize();
      const o = (y * S + x) * 4;
      img.data[o] = (n.x * 0.5 + 0.5) * 255;
      img.data[o + 1] = (n.y * 0.5 + 0.5) * 255;
      img.data[o + 2] = (n.z * 0.5 + 0.5) * 255;
      img.data[o + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  waterNormals = new THREE.CanvasTexture(c);
  waterNormals.wrapS = waterNormals.wrapT = THREE.RepeatWrapping;
  return waterNormals;
}

/** Ruído e placas de crosta da lava (coordenadas do mundo, em metros). */
const LAVA_GLSL = /* glsl */ `
uniform float uTime;
varying vec2 vLavaPos;
vec2 lavaHash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.xx + q.yz) * q.zy);
}
float lavaNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(lavaHash(i).x, lavaHash(i + vec2(1.0, 0.0)).x, f.x),
             mix(lavaHash(i + vec2(0.0, 1.0)).x, lavaHash(i + vec2(1.0, 1.0)).x, f.x), f.y);
}
float lavaFbm(vec2 p) {
  float s = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) {
    s += a * lavaNoise(p);
    p = mat2(1.6, 1.2, -1.2, 1.6) * p;
    a *= 0.5;
  }
  return s;
}
// Distância à fenda entre duas placas (0 = na fenda).
float lavaPlates(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  float d1 = 8.0, d2 = 8.0;
  for (int y = -1; y <= 1; y++)
    for (int x = -1; x <= 1; x++) {
      vec2 g = vec2(float(x), float(y));
      vec2 h = lavaHash(i + g);
      float d = length(g + 0.5 + 0.38 * sin(uTime * 0.15 + 6.2831 * h) - f);
      if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
    }
  return d2 - d1;
}
`;

/**
 * Lava: placas de crosta escura a derivar devagar sobre rocha derretida, com as fendas a brilhar
 * (amarelo no fundo, vermelho junto à crosta) e algumas zonas abertas onde a crosta ainda não secou.
 */
function lavaMaterial(uTime: { value: number }): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.9, envMapIntensity: 0.4 });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uTime;
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', 'uniform float uTime;\nvarying vec2 vLavaPos;\nvoid main() {')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        // Ondas como as da água, mas baixas e lentas: a lava é espessa.
        transformed.y += sin(position.x * 0.15 + uTime * 0.4) * 0.08 + cos(position.z * 0.18 + uTime * 0.3) * 0.06;
        vLavaPos = (modelMatrix * vec4(position, 1.0)).xz;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', `${LAVA_GLSL}\nvoid main() {`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec2 lavaP = vLavaPos + vec2(uTime * 0.1, uTime * 0.06);
        lavaP += 1.3 * (vec2(lavaNoise(vLavaPos * 0.45 + uTime * 0.05), lavaNoise(vLavaPos * 0.45 + 17.0 - uTime * 0.04)) - 0.5);
        float lavaGrain = lavaFbm(lavaP * 1.7);
        float lavaEdge = lavaPlates(lavaP * 0.42) + (lavaGrain - 0.47) * 0.5;
        // Zonas mais quentes: a crosta recua e as fendas alargam.
        float lavaHot = smoothstep(0.5, 0.85, lavaNoise(vLavaPos * 0.16 + uTime * 0.03));
        float lavaCrust = smoothstep(0.02, 0.2, lavaEdge - lavaHot * 0.2);
        diffuseColor.rgb = mix(vec3(0.03, 0.008, 0.004), mix(vec3(0.008, 0.005, 0.005), vec3(0.06, 0.036, 0.03), lavaGrain), lavaCrust);`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `{
          // Relevo da crosta, tirado da altura no ecrã; ao longe suaviza, senão cintila.
          float lavaH = (lavaCrust * 0.16 + lavaGrain * lavaCrust * 0.3) * (1.0 - smoothstep(40.0, 90.0, length(vViewPosition)));
          vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
          vec3 r1 = cross(sy, normal), r2 = cross(normal, sx);
          float det = dot(sx, r1);
          normal = normalize(abs(det) * normal - sign(det) * (dFdx(lavaH) * r1 + dFdy(lavaH) * r2));
        }`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `{
          float heat = (1.0 - lavaCrust) * (0.35 + 1.1 * lavaFbm(lavaP * 0.9 - uTime * 0.12));
          vec3 glow = mix(vec3(0.3, 0.005, 0.0), vec3(0.95, 0.085, 0.002), smoothstep(0.3, 0.85, heat));
          glow = mix(glow, vec3(1.5, 0.42, 0.02), smoothstep(0.85, 1.15, heat));
          totalEmissiveRadiance += glow * smoothstep(0.0, 0.25, heat);
          // A crosta junto às fendas fica em brasa.
          totalEmissiveRadiance += vec3(0.22, 0.012, 0.0) * lavaCrust * (1.0 - smoothstep(0.1, 0.5, lavaEdge - lavaHot * 0.2));
        }`,
      );
  };
  mat.customProgramCacheKey = () => 'festa-lava';
  return mat;
}

/**
 * Água: ondas grandes calculadas na placa gráfica, ondinhas com dois mapas de normais a deslizar
 * em sentidos diferentes, reflexo do céu e efeito de Fresnel (vista de cima é mais escura e
 * transparente; ao longe, rasante, fica clara e espelhada), com brilhos do sol.
 * A cor de base é `material.color`; `setLava` troca a água por lava.
 */
export class Water {
  readonly mesh: THREE.Mesh;
  private readonly geometry: THREE.PlaneGeometry;
  private readonly uniforms = { uTime: { value: 0 } };
  private readonly waterMat: THREE.MeshPhysicalMaterial;

  constructor(size = 400) {
    this.geometry = new THREE.PlaneGeometry(size, size, 120, 120);
    this.geometry.rotateX(-Math.PI / 2);
    const normalMap = waterNormalMap();
    const rep = size / 9;
    const mat = new THREE.MeshPhysicalMaterial({
      color: '#0d5585',
      // Mais rugosa e com pouco verniz: com a câmara baixa virada para o sol (pesca, mar do tabuleiro)
      // o reflexo fazia uma faixa branca enorme.
      roughness: 0.3,
      metalness: 0,
      clearcoat: 0.18,
      clearcoatRoughness: 0.3,
      normalMap,
      normalScale: new THREE.Vector2(0.55, 0.55),
      transparent: true,
      opacity: 0.9,
      envMapIntensity: 0.85,
    });
    const u = this.uniforms;
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = u.uTime;
      shader.uniforms.uRep = { value: rep };
      shader.vertexShader = shader.vertexShader
        .replace('void main() {', 'uniform float uTime;\nvarying vec2 vWUv;\nvoid main() {')
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          // Ondas grandes (soma de senos) e a normal correspondente.
          float wx = position.x, wz = position.z;
          float h = sin(wx * 0.15 + uTime * 1.2) * 0.16 + cos(wz * 0.18 + uTime * 0.9) * 0.13
                  + sin((wx + wz) * 0.31 + uTime * 1.7) * 0.05;
          float dhx = cos(wx * 0.15 + uTime * 1.2) * 0.024 + cos((wx + wz) * 0.31 + uTime * 1.7) * 0.0155;
          float dhz = -sin(wz * 0.18 + uTime * 0.9) * 0.0234 + cos((wx + wz) * 0.31 + uTime * 1.7) * 0.0155;
          transformed.y += h;
          vWUv = vec2(wx, wz);`,
        )
        .replace(
          '#include <beginnormal_vertex>',
          `#include <beginnormal_vertex>
          {
            float wx = position.x, wz = position.z;
            float dhx = cos(wx * 0.15 + uTime * 1.2) * 0.024 + cos((wx + wz) * 0.31 + uTime * 1.7) * 0.0155;
            float dhz = -sin(wz * 0.18 + uTime * 0.9) * 0.0234 + cos((wx + wz) * 0.31 + uTime * 1.7) * 0.0155;
            objectNormal = normalize(vec3(-dhx, 1.0, -dhz));
          }`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace('void main() {', 'uniform float uTime;\nuniform float uRep;\nvarying vec2 vWUv;\nvoid main() {')
        // Duas camadas de ondinhas a deslizar em sentidos diferentes.
        .replace(
          '#include <normal_fragment_maps>',
          `{
            vec2 uvA = vWUv / 9.0 + vec2(uTime * 0.018, uTime * 0.011);
            vec2 uvB = vWUv / 5.3 * mat2(0.8, 0.6, -0.6, 0.8) - vec2(uTime * 0.013, -uTime * 0.02);
            vec3 nA = texture2D(normalMap, uvA).xyz * 2.0 - 1.0;
            vec3 nB = texture2D(normalMap, uvB).xyz * 2.0 - 1.0;
            // Ao longe as ondinhas viram pontinhos a brilhar: ficam mais suaves.
            float rip = mix(1.0, 0.2, smoothstep(25.0, 70.0, length(vViewPosition)));
            vec3 mapN = normalize(vec3((nA.xy + nB.xy) * normalScale * rip, 1.0));
            normal = normalize(tbn * mapN);
          }
          // Fresnel: cor funda vista de cima, clara e mais opaca ao longe.
          float fres = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0);
          diffuseColor.rgb = mix(diffuseColor.rgb * 0.55, diffuseColor.rgb * 1.15 + vec3(0.02, 0.05, 0.06), fres);
          diffuseColor.a = mix(diffuseColor.a * 0.85, 1.0, fres);`,
        );
    };
    mat.customProgramCacheKey = () => 'festa-water';
    this.waterMat = mat;
    this.mesh = new THREE.Mesh(this.geometry, mat);
    this.mesh.position.y = -0.7;
    this.mesh.receiveShadow = true;
    // Fundo com a cor da água (a mesma cor): sem ele, a água transparente
    // deixa ver o céu por baixo, muito mais claro do que o mar.
    const bedMat = new THREE.MeshLambertMaterial();
    bedMat.color = mat.color;
    const bed = new THREE.Mesh(new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2), bedMat);
    bed.position.y = -3;
    this.mesh.add(bed);
  }

  get isLava(): boolean {
    return this.mesh.material !== this.waterMat;
  }

  /** Troca entre água e lava. */
  setLava(on: boolean): void {
    if (on !== this.isLava) this.mesh.material = on ? lavaMaterial(this.uniforms.uTime) : this.waterMat;
  }

  update(time: number): void {
    this.uniforms.uTime.value = time;
  }
}

export class Clouds {
  readonly group = new THREE.Group();
  private readonly speeds: number[] = [];

  constructor(rng: Rng, count = 12, radius = 90) {
    const mat = new THREE.MeshToonMaterial({ color: '#ffffff' });
    for (let i = 0; i < count; i++) {
      const c = new THREE.Group();
      for (let k = 0; k < 4; k++) {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(2 + rng.next() * 2, 10, 8), mat);
        puff.position.set(k * 2.5, rng.next() * 1.2, rng.next() * 1.5);
        c.add(puff);
      }
      const a = rng.next() * Math.PI * 2;
      c.position.set(Math.cos(a) * radius * (0.5 + rng.next() * 0.5), 25 + rng.next() * 15, Math.sin(a) * radius * 0.6);
      this.group.add(c);
      this.speeds.push(0.5 + rng.next());
    }
  }

  update(dt: number): void {
    this.group.children.forEach((c, i) => {
      c.position.x += dt * this.speeds[i]!;
      if (c.position.x > 120) c.position.x = -120;
    });
  }
}

/** Estrela de 5 pontas em 3D. */
export function starMesh(size = 1, color = '#ffd23f'): THREE.Mesh {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? size : size * 0.45;
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: size * 0.3,
    bevelEnabled: true,
    bevelThickness: size * 0.12,
    bevelSize: size * 0.1,
    bevelSegments: 2,
  });
  geo.center();
  const mat = new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: 0.45,
    metalness: 0.3,
    roughness: 0.3,
  });
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true;
  return m;
}
