/**
 * Cenário de cada mapa: terreno, caminhos, decoração, lojas, túneis/metro e
 * portões (com o seu estado visual). O BoardStage trata das casas, personagens,
 * dados e câmara; isto trata de "onde" se joga.
 */
import * as THREE from 'three';
import { createRng, getSpace, type Board, type ShopKind, type Space } from '@festa/game';
import { canvasTexture, mesh, textSprite, toon, toonUnique } from '../three/materials';
import { grassTexture } from '../three/groundDetail';
import { damp } from '../three/tweens';
import { Clouds, Water, bush, palmTree, rock, setupSky } from './environment';
import { PROPS, pickProp, prop } from '../three/props';
import { addGrassField, pathTexture } from './realism';
import { addBoardExtras, lavaTexture, stoneTexture, volcanicGround } from './boardExtras';
import { bookcase } from './boardObjects';
import { CABLE_ABOVE, ELEVATOR_RISE } from './rideVehicles';
import { lancetArt, lancetWindow, roseArt, roseWindow } from './stainedGlass';
import { BlenderTheme } from './blenderTheme';

export interface BoardTheme {
  readonly group: THREE.Group;
  /** Limites do mapa (para enquadrar a câmara). */
  readonly bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  setFlags(flags: Record<string, boolean>): void;
  update(dt: number, time: number): void;
  /** Efeito especial quando a roda gigante gira (parque). */
  spinWheel?(): void;
  /** Terreno do Blender, quando acabar de carregar (as casas assentam nele). */
  readonly ground?: Promise<THREE.Mesh | null>;
}

const SHOP_SIGN: Record<ShopKind, { emoji: string; color: string }> = {
  geral: { emoji: '🛒', color: '#1fd1c1' },
  barata: { emoji: '💸', color: '#4cd964' },
  luxo: { emoji: '💎', color: '#b36bff' },
  ultimo: { emoji: '🆘', color: '#ff8c1a' },
};

export function createBoardTheme(board: Board, scene: THREE.Scene): BoardTheme {
  // Mapa feito no Blender: o cenário vem todo do .glb (sem decoração em código).
  if (board.scenery) return new BlenderTheme(board, scene);
  const theme = (() => {
    switch (board.theme) {
      case 'city':
        return new CityTheme(board, scene);
      case 'volcano':
        return new VolcanoTheme(board, scene);
      case 'castle':
        return new CastleTheme(board, scene);
      case 'park':
        return new ParkTheme(board, scene);
      default:
        return new IslandTheme(board, scene);
    }
  })();
  extraDecor(board, theme);
  // Pormenor à Jamboree (marcos, vida, bordas dos caminhos, bases das casas). Antes da relva, para ela
  // não nascer debaixo das coisas novas.
  const extras = addBoardExtras(board, theme.group);
  const update = theme.update.bind(theme);
  const setFlags = theme.setFlags.bind(theme);
  theme.update = (dt, time) => {
    update(dt, time);
    extras.update(dt, time);
  };
  theme.setFlags = (flags) => {
    setFlags(flags);
    extras.setFlags(flags);
  };
  // Relva em 3D por cima dos relvados (depois do cenário, para não nascer debaixo dos adereços).
  // Na ilha a relva é mais cerrada (é quase toda relvado).
  addGrassField(board, theme.group, theme.bounds, board.theme === 'island' ? 13000 : undefined);
  return theme;
}

/**
 * Camada extra de cenário com os modelos detalhados (Quaternius): vedações, carroças, bancas,
 * barris, flores… espalhados longe dos caminhos (e arrumados das casas pelo BoardStage).
 */
function extraDecor(board: Board, theme: BoardTheme): void {
  const { minX, maxX, minZ, maxZ } = theme.bounds;
  const area = { cx: (minX + maxX) / 2, cz: (minZ + maxZ) / 2, w: maxX - minX + 16, d: maxZ - minZ + 16 };
  const pick = (keys: readonly string[], size: { height?: number; width?: number }) => (rng: ReturnType<typeof createRng>) =>
    deco(keys, rng, size, () => new THREE.Group());
  const sizes = (rng: ReturnType<typeof createRng>, keys: readonly string[], h: [number, number]) => pick(keys, { height: h[0] + rng.next() * (h[1] - h[0]) })(rng);
  switch (board.theme) {
    case 'city':
      decorate(board, theme.group, area, 30, 701, (rng) => (rng.next() < 0.5 ? streetBit(rng) : sizes(rng, [...PROPS.trees.slice(0, 5), ...PROPS.plants.slice(0, 2)], [1.2, 4.5])), 2.4);
      break;
    case 'volcano':
      decorate(board, theme.group, area, 26, 702, (rng) => (rng.next() < 0.5 ? sizes(rng, PROPS.fences, [1, 1.4]) : sizes(rng, [...PROPS.camp, ...PROPS.pebbles], [0.6, 1.6])), 2.6, (x, z) => Math.hypot(x, z) < 16);
      break;
    case 'castle':
      // A mobília do salão é posta pelo castleHall (CastleTheme).
      break;
    case 'park':
      decorate(board, theme.group, area, 30, 704, (rng) => {
        const r = rng.next();
        if (r < 0.15) return sizes(rng, ['kaykit-medieval/building_market_red', 'kaykit-medieval/building_market_blue'], [2.4, 2.9]);
        if (r < 0.4) return sizes(rng, ['kaykit-city/bench', 'kaykit-restaurant/crate_tomatoes', 'kaykit-restaurant/crate_carrots'], [0.6, 0.8]);
        return sizes(rng, PROPS.plants, [0.6, 1.4]);
      }, 2.6);
      break;
  }
}

/** Alturas a sério das coisinhas de rua (os modelos vêm em escalas diferentes: um banco de 1 m de altura tinha 4 m de comprido). */
const STREET_H: Record<string, number> = { bench: 0.55, dumpster: 1.1, firehydrant: 0.8, trash_A: 0.45, trash_B: 0.45, box_A: 0.6, box_B: 0.6, bush: 0.8 };

function streetBit(rng: ReturnType<typeof createRng>): THREE.Object3D {
  const key = PROPS.streetSmall[Math.floor(rng.next() * PROPS.streetSmall.length)]!;
  return deco([key], rng, { height: STREET_H[key.split('/')[1]!] ?? 0.7 }, () => new THREE.Group());
}

// ── Utilidades comuns ─────────────────────────────────────

export function boundsOf(spaces: Space[]) {
  return {
    minX: Math.min(...spaces.map((s) => s.x)),
    maxX: Math.max(...spaces.map((s) => s.x)),
    minZ: Math.min(...spaces.map((s) => s.z)),
    maxZ: Math.max(...spaces.map((s) => s.z)),
  };
}

/** Casas com objetos interativos ao lado (alavancas, canhões, banco, portagens): a decoração fica longe. */
export function interactiveSpaces(board: Board): Space[] {
  return [
    ...board.levers.map((l) => getSpace(board, l.spaceId)),
    ...board.cannons.map((c) => getSpace(board, c.spaceId)),
    ...board.tolls.map((t) => getSpace(board, t.from)),
    ...board.gates.filter((g) => g.lever).map((g) => getSpace(board, g.from)),
    ...board.spaces.filter((s) => s.type === 'bank'),
  ];
}

export function segmentsOf(board: Board): [number, number, number, number][] {
  const out: [number, number, number, number][] = [];
  for (const s of board.spaces)
    for (const n of s.next) {
      if (board.tunnels.some((t) => t.from === s.id && t.to === n)) continue;
      const t = getSpace(board, n);
      out.push([s.x, s.z, t.x, t.z]);
    }
  return out;
}

export function distToSegment(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const dx = bx - ax;
  const dz = bz - az;
  const l2 = dx * dx + dz * dz;
  const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2));
  return Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
}

/** Direção "para fora" de uma casa (afastada do centro do mapa). */
function outward(s: Space, cx: number, cz: number): THREE.Vector2 {
  const v = new THREE.Vector2(s.x - cx, s.z - cz);
  return v.lengthSq() < 1e-6 ? new THREE.Vector2(0, 1) : v.normalize();
}

/**
 * Para onde pôr um edifício ao lado de uma casa: sempre do lado de lá do caminho (longe da câmara,
 * que olha de +Z para −Z), para nunca tapar o tabuleiro. Parte da direção «para fora» e, se essa
 * apontar para a câmara, vira-a para trás; depois roda um pouco até o sítio não cair em cima de
 * outro caminho.
 */
function behind(board: Board, s: Space, cx: number, cz: number, dist: number): THREE.Vector2 {
  const out = outward(s, cx, cz);
  const base = out.y > 0 ? new THREE.Vector2(out.x, -out.y) : out;
  const segs = segmentsOf(board);
  const origin = new THREE.Vector2();
  for (const ang of [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2]) {
    const d = base.clone().rotateAround(origin, ang);
    if (d.y > 0.05) continue;
    const x = s.x + d.x * dist;
    const z = s.z + d.y * dist;
    if (segs.every(([ax, az, bx, bz]) => distToSegment(x, z, ax, az, bx, bz) > 2)) return d;
  }
  return base;
}

/** Como o `behind`, mas sempre a direito com as ruas da cidade (para trás, para os lados ou, em último caso, para a frente). */
function squareOut(board: Board, s: Space, dist: number): THREE.Vector2 {
  const segs = segmentsOf(board);
  const sides = [[0, -1], [1, 0], [-1, 0], [0, 1]].map(([x, z]) => new THREE.Vector2(x, z));
  return sides.find((d) => segs.every(([ax, az, bx, bz]) => distToSegment(s.x + d.x * dist, s.z + d.y * dist, ax, az, bx, bz) > dist - 0.3)) ?? sides[0]!;
}

/** Loja: casinha com toldo às riscas e letreiro. */
/** Bancas do mercado medieval (KayKit) para as lojas (menos as néon da cidade), numa cor por tipo de loja. */
const MARKET_STALL: Record<ShopKind, string> = {
  geral: 'kaykit-medieval/building_market_blue',
  barata: 'kaykit-medieval/building_market_green',
  luxo: 'kaykit-medieval/building_market_red',
  ultimo: 'kaykit-medieval/building_market_yellow',
};

function shopBuilding(kind: ShopKind, name: string, neon: boolean, stall?: Record<ShopKind, string>): THREE.Group {
  const g = new THREE.Group();
  const sign = SHOP_SIGN[kind];
  const model = stall && prop(stall[kind], { width: 3 });
  if (model) {
    // Banca do pack: só a tabuleta, o ícone e o nome por cima (a banca já tem o resto).
    const board = mesh(new THREE.BoxGeometry(2.2, 0.7, 0.12), toonUnique(sign.color));
    board.position.set(0, 2.7, 0.2);
    const icon = textSprite(sign.emoji, { height: 1.1, inWorld: true });
    icon.position.set(0, 3.8, 0.2);
    const label = textSprite(name, { height: 0.45, color: '#ffffff', inWorld: true });
    label.position.set(0, 2.7, 0.35);
    g.add(model, board, icon, label);
    return g;
  }
  const base = mesh(new THREE.BoxGeometry(2.6, 2, 2), toon(neon ? '#2b2440' : '#fff4e0'), { receive: true });
  base.position.y = 1;
  const awning = mesh(
    new THREE.BoxGeometry(2.9, 0.18, 1.1),
    new THREE.MeshToonMaterial({
      map: canvasTexture(64, (ctx, s) => {
        for (let i = 0; i < 8; i++) {
          ctx.fillStyle = i % 2 ? '#ffffff' : sign.color;
          ctx.fillRect((i * s) / 8, 0, s / 8, s);
        }
      }),
    }),
  );
  awning.position.set(0, 2.05, 0.9);
  awning.rotation.x = 0.35;
  const door = mesh(new THREE.BoxGeometry(0.8, 1.3, 0.05), toon('#6b4423'), { cast: false });
  door.position.set(0, 0.65, 1.01);
  const board = mesh(
    new THREE.BoxGeometry(2.2, 0.7, 0.12),
    toonUnique(sign.color, neon ? { emissive: sign.color, emissiveIntensity: 0.8 } : {}),
  );
  board.position.set(0, 2.7, 0.6);
  const icon = textSprite(sign.emoji, { height: 1.1, inWorld: true });
  icon.position.set(0, 3.8, 0.6);
  const label = textSprite(name, { height: 0.45, color: '#ffffff', inWorld: true });
  label.position.set(0, 2.7, 0.75);
  g.add(base, awning, door, board, icon, label);
  return g;
}

function addPathStrips(board: Board, group: THREE.Group, style: (s: Space, t: Space) => { width: number; height: number; color: string; y: number } | null): void {
  for (const s of board.spaces)
    for (const n of s.next) {
      if (board.tunnels.some((t) => t.from === s.id && t.to === n)) continue;
      const t = getSpace(board, n);
      const st = style(s, t);
      if (!st) continue;
      const dx = t.x - s.x;
      const dz = t.z - s.z;
      const dy = (t.y ?? 0) - (s.y ?? 0);
      const len = Math.hypot(dx, dz);
      const full = Math.hypot(len, dy);
      // Terra batida/gravilha: textura que se repete a cada ~1,4 m (não estica nos troços compridos).
      const tex = pathTexture().clone();
      tex.needsUpdate = true;
      tex.repeat.set(st.width / 1.4, full / 1.4);
      const mat = toonUnique(st.color, { map: tex });
      const strip = mesh(new THREE.BoxGeometry(st.width, st.height, full), mat, { cast: false, receive: true });
      strip.position.set(s.x + dx / 2, st.y + (s.y ?? 0) + dy / 2, s.z + dz / 2);
      strip.rotation.order = 'YXZ';
      strip.rotation.y = Math.atan2(dx, dz);
      strip.rotation.x = -Math.atan2(dy, len);
      group.add(strip);
      // Borda gasta: uma faixa mais larga e mais escura por baixo (terra pisada à beira do caminho).
      const edgeColor = new THREE.Color(st.color).multiplyScalar(0.72);
      const edge = mesh(new THREE.BoxGeometry(st.width + 0.45, st.height * 0.6, full + 0.3), toonUnique(edgeColor.getStyle(), { map: tex }), { cast: false, receive: true });
      edge.position.copy(strip.position);
      edge.position.y -= st.height * 0.3;
      edge.rotation.copy(strip.rotation);
      group.add(edge);
    }
}

/** Espuma: manchas brancas irregulares (alfa), repetida ao longo da faixa da costa. */
let foamTex: THREE.CanvasTexture | null = null;
function foamTexture(): THREE.CanvasTexture {
  if (foamTex) return foamTex;
  foamTex = canvasTexture(256, (ctx, size) => {
    ctx.clearRect(0, 0, size, size);
    const rng = createRng(61);
    for (let i = 0; i < 260; i++) {
      const x = rng.next() * size;
      const y = rng.next() * size;
      const r = 3 + rng.next() * 14;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(255,255,255,0.9)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
  });
  foamTex.wrapS = foamTex.wrapT = THREE.RepeatWrapping;
  foamTex.repeat.set(0.25, 0.25);
  return foamTex;
}

// ── Paredão à volta do tabuleiro (para não se ver o horizonte infinito) ──

/**
 * Paredão em arco à volta do tabuleiro: atrás e dos lados (à frente, do lado da câmara, fica aberto,
 * como as paredes do salão do castelo). É alto o suficiente para nunca se ver o chão a perder-se no
 * horizonte. Em elipse (`rx`, `rz`), com a orla de cima recortada e as cores a passar de `base`
 * (em baixo) para `top` (em cima), com sulcos mais escuros (`groove`).
 */
function enclosure(
  group: THREE.Group,
  o: { cx: number; cz: number; rx: number; rz: number; height: number; base: string; top: string; groove: string; jag: number; seed: number },
): THREE.Mesh {
  const ARC = Math.PI * 1.5;
  const geo = new THREE.CylinderGeometry(1, 1.12, o.height, 128, 16, true, (Math.PI * 2 - ARC) / 2, ARC);
  const p = geo.attributes.position!;
  const v = new THREE.Vector3();
  const colors: number[] = [];
  const cBase = new THREE.Color(o.base);
  const cTop = new THREE.Color(o.top);
  const cGroove = new THREE.Color(o.groove);
  const k = o.seed * 0.37;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const ang = Math.atan2(v.x, v.z);
    const h = (v.y + o.height / 2) / o.height; // 0 em baixo, 1 em cima
    const ridge = Math.sin(ang * 23 + v.y * 0.21 + k) * 0.5 + Math.sin(ang * 51 - v.y * 0.47 + k * 2) * 0.3 + Math.sin(ang * 7 + v.y * 0.05) * 0.6;
    // Rugas na parede (para fora/dentro) e orla de cima em dentes.
    const rad = 1 + (ridge * o.jag) / Math.max(o.rx, o.rz);
    let y = v.y;
    if (h > 0.97) y += (Math.sin(ang * 13 + k) * 0.5 + Math.sin(ang * 31 + k * 3) * 0.5) * o.height * 0.12;
    p.setXYZ(i, v.x * rad, y, v.z * rad);
    const c = cBase.clone().lerp(cTop, Math.min(1, h * 1.2));
    c.lerp(cGroove, Math.max(0, -ridge) * 0.45);
    colors.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const wall = mesh(geo, toonUnique('#ffffff', { vertexColors: true, side: THREE.DoubleSide }), { cast: false, receive: true });
  wall.scale.set(o.rx, 1, o.rz);
  wall.position.set(o.cx, o.height / 2 - 1.5, o.cz);
  group.add(wall);
  return wall;
}

/** Arranha-céus em arco à volta do tabuleiro da cidade (atrás e dos lados), com janelas acesas. */
function skylineWall(group: THREE.Group, cx: number, cz: number, rx: number, rz: number, seed: number): void {
  const rng = createRng(seed);
  const windows = canvasTexture(128, (ctx, s) => {
    ctx.fillStyle = '#1c1830';
    ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < 8; y++)
      for (let x = 0; x < 4; x++) {
        ctx.fillStyle = Math.random() < 0.55 ? '#ffd98a' : '#2d2848';
        ctx.fillRect(x * (s / 4) + 6, y * (s / 8) + 4, s / 4 - 12, s / 8 - 8);
      }
  });
  windows.wrapS = windows.wrapT = THREE.RepeatWrapping;
  const ARC = Math.PI * 1.5;
  const n = 44;
  for (let i = 0; i < n; i++) {
    const a = (Math.PI * 2 - ARC) / 2 + (ARC * (i + 0.5)) / n;
    const w = 7 + rng.next() * 6;
    const h = 30 + rng.next() * 40;
    const tex = windows.clone();
    tex.needsUpdate = true;
    tex.repeat.set(Math.round(w / 3), Math.round(h / 4));
    const b = mesh(new THREE.BoxGeometry(w, h, w), toonUnique(['#2b2747', '#33304f', '#262238'][i % 3]!, { map: tex, emissive: '#ffffff', emissiveIntensity: 0.12, emissiveMap: tex }), { cast: false });
    b.position.set(cx + Math.sin(a) * rx, h / 2 - 0.5, cz + Math.cos(a) * rz);
    b.rotation.y = a;
    group.add(b);
  }
}

// ── Ilha ──────────────────────────────────────────────────

class IslandTheme implements BoardTheme {
  readonly group = new THREE.Group();
  readonly bounds;
  private readonly water = new Water(500);
  private readonly clouds = new Clouds(createRng(7), 16, 140);
  private readonly bridge = new THREE.Group();
  private readonly caveDoors: THREE.Mesh[] = [];
  private readonly bridgeBarrier: THREE.Mesh;
  private waterTarget = -0.75;
  private bridgeTarget = 0;
  private doorTarget = 0;
  /** Barcos a balançar na água. */
  private readonly ships: THREE.Object3D[] = [];
  private leaves!: Particles;
  private foam!: THREE.Mesh;
  private foamMat!: THREE.MeshBasicMaterial;

  constructor(board: Board, scene: THREE.Scene) {
    setupSky(scene, { fog: [120, 320] });
    this.bounds = boundsOf(board.spaces);
    const land = board.spaces.filter((s) => s.zone !== 'bridge');
    const lb = boundsOf(land);
    const cx = (lb.minX + lb.maxX) / 2;
    const cz = (lb.minZ + lb.maxZ) / 2;
    const a = (lb.maxX - lb.minX) / 2 + 7;
    const b = (lb.maxZ - lb.minZ) / 2 + 7;
    this.group.add(this.water.mesh, this.clouds.group, this.bridge);

    const layer = (aa: number, bb: number, depth: number, top: number, color: string) => {
      const shape = new THREE.Shape();
      for (let i = 0; i <= 120; i++) {
        const th = (i / 120) * Math.PI * 2;
        const c = Math.cos(th);
        const s = Math.sin(th);
        const wobble = 1 + Math.sin(th * 5) * 0.03 + Math.sin(th * 11) * 0.015;
        const x = cx + aa * wobble * Math.sign(c) * Math.abs(c) ** (2 / 3);
        const y = cz + bb * wobble * Math.sign(s) * Math.abs(s) ** (2 / 3);
        if (i === 0) shape.moveTo(x, y);
        else shape.lineTo(x, y);
      }
      const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 1 });
      geo.rotateX(Math.PI / 2);
      const m = mesh(geo, toon(color), { cast: false, receive: true });
      m.position.y = top;
      this.group.add(m);
    };
    layer(a + 3, b + 3, 3, -0.25, '#f2d58b');
    layer(a, b, 3, 0, '#44903a');
    // Montanhas em cone (os caminhos sobem pela encosta): rocha em baixo, relva em cima e bandeira no cume.
    for (const m of board.mountains ?? []) {
      const cone = mesh(new THREE.CylinderGeometry(0.01, m.r, m.h, 40, 6), toon('#7c8a5a'), { receive: true });
      cone.position.set(m.x, m.h / 2 - 0.08, m.z); // cone exato: as casas da encosta ficam à altura certa
      const skirt = mesh(new THREE.CylinderGeometry(m.r, m.r + 1.2, 0.6, 40), toon('#8d8f99'), { receive: true });
      skirt.position.set(m.x, 0.2, m.z);
      const pole = mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.4, 6), toon('#e8e2d0'));
      pole.position.set(m.x + 0.8, m.h + 1.1, m.z);
      const flag = mesh(new THREE.BoxGeometry(0.9, 0.55, 0.04), toonUnique('#ff3b5c'));
      flag.position.set(m.x + 1.25, m.h + 2, m.z);
      this.group.add(cone, skirt, pole, flag);
    }
    // Ilhotas em cima de rochas (planaltos onde ficam os anéis de casas).
    for (const p of board.plateaus ?? []) {
      const cliff = mesh(new THREE.CylinderGeometry(p.r, p.r + 0.9, p.y + 0.6, 28), toon('#8d8f99'), { receive: true });
      cliff.position.set(p.x, (p.y + 0.6) / 2 - 0.6, p.z);
      const top = mesh(new THREE.CylinderGeometry(p.r - 0.15, p.r, 0.25, 28), toon('#3f8a36'), { cast: false, receive: true });
      top.position.set(p.x, p.y - 0.1, p.z);
      this.group.add(cliff, top);
    }

    // Ponto do contorno da ilha (mesma forma das camadas) no ângulo `th`.
    const outline = (aa: number, bb: number, th: number): [number, number] => {
      const c = Math.cos(th);
      const s = Math.sin(th);
      const wobble = 1 + Math.sin(th * 5) * 0.03 + Math.sin(th * 11) * 0.015;
      return [cx + aa * wobble * Math.sign(c) * Math.abs(c) ** (2 / 3), cz + bb * wobble * Math.sign(s) * Math.abs(s) ** (2 / 3)];
    };
    // Espuma onde a água bate na areia (uma faixa branca a pulsar com as ondas).
    {
      const outer = new THREE.Shape();
      const hole = new THREE.Path();
      for (let i = 0; i <= 160; i++) {
        const th = (i / 160) * Math.PI * 2;
        const [ox, oz] = outline(a + 4.6, b + 4.6, th);
        const [ix, iz] = outline(a + 2.9, b + 2.9, th);
        if (i === 0) {
          outer.moveTo(ox, oz);
          hole.moveTo(ix, iz);
        } else {
          outer.lineTo(ox, oz);
          hole.lineTo(ix, iz);
        }
      }
      outer.holes.push(hole);
      const geo = new THREE.ShapeGeometry(outer, 1);
      geo.rotateX(Math.PI / 2);
      this.foamMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.45, depthWrite: false, side: THREE.DoubleSide, map: foamTexture() });
      this.foam = new THREE.Mesh(geo, this.foamMat);
      this.foam.renderOrder = 1;
      this.group.add(this.foam);
    }
    // Pedras e seixos espalhados pela praia.
    {
      const rng = createRng(53);
      for (let i = 0; i < 26; i++) {
        const th = rng.next() * Math.PI * 2;
        const k = 0.6 + rng.next() * 2;
        const [x, z] = outline(a + k, b + k, th);
        const big = rng.next() < 0.3;
        const r = pickProp(PROPS.rocks, rng.next(), { height: big ? 0.8 + rng.next() * 0.9 : 0.25 + rng.next() * 0.3 }) ?? rock(rng);
        r.position.set(x, -0.25, z);
        r.rotation.y = rng.next() * Math.PI * 2;
        r.userData.deco = true;
        this.group.add(r);
      }
    }

    // Caminhos: areia em terra, tábuas na ponte
    addPathStrips(board, this.group, (s, t) => {
      const onBridge = s.zone === 'bridge' || t.zone === 'bridge';
      if (onBridge) return null;
      return { width: 1.1, height: 0.08, color: '#e8d3a2', y: 0.05 };
    });
    // Ponte de tábuas (afunda com a maré alta): tábuas soltas sobre duas vigas, postes a meio de
    // cada troço (fora das casas) e cordas a descair entre eles.
    {
      const bSegs: [Space, Space][] = [];
      for (const s of board.spaces)
        for (const n of s.next) {
          const t = getSpace(board, n);
          if (s.zone === 'bridge' || t.zone === 'bridge') bSegs.push([s, t]);
        }
      const slatGeo = new THREE.BoxGeometry(1.9, 0.12, 0.27);
      const slats: THREE.Matrix4[] = [];
      const brng = createRng(4242);
      const posts = new Map<string, THREE.Vector3[]>(); // ponta de cima dos postes, por troço
      const beamMat = toon('#6e4524');
      const postMat = toon('#5e3a1e');
      for (const [s, t] of bSegs) {
        const dx = t.x - s.x;
        const dz = t.z - s.z;
        const len = Math.hypot(dx, dz) || 1;
        const yaw = Math.atan2(dx, dz);
        const n = Math.max(1, Math.round(len / 0.34));
        for (let i = 0; i < n; i++) {
          const f = (i + 0.5) / n;
          const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw + (brng.next() - 0.5) * 0.08, 0));
          slats.push(new THREE.Matrix4().compose(new THREE.Vector3(s.x + dx * f, 0.1 + brng.next() * 0.02, s.z + dz * f), q, new THREE.Vector3(0.92 + brng.next() * 0.16, 1, 1)));
        }
        const px = dz / len;
        const pz = -dx / len;
        for (const side of [-1, 1]) {
          const beam = mesh(new THREE.BoxGeometry(0.16, 0.18, len), beamMat, { receive: true });
          beam.position.set(s.x + dx / 2 + px * 0.78 * side, -0.02, s.z + dz / 2 + pz * 0.78 * side);
          beam.rotation.y = yaw;
          this.bridge.add(beam);
          const post = mesh(new THREE.CylinderGeometry(0.1, 0.12, 2.6, 8), postMat);
          const top = new THREE.Vector3(s.x + dx / 2 + px * 1.15 * side, 1.15, s.z + dz / 2 + pz * 1.15 * side);
          post.position.set(top.x, top.y - 1.3, top.z);
          const cap = mesh(new THREE.SphereGeometry(0.13, 8, 6), postMat);
          cap.position.copy(top);
          this.bridge.add(post, cap);
          const key = `${s.id}>${t.id}`;
          (posts.get(key) ?? posts.set(key, []).get(key)!).push(top);
        }
      }
      const slatMesh = new THREE.InstancedMesh(slatGeo, toonUnique('#ffffff'), slats.length);
      const shades = ['#b9824a', '#a8743f', '#c4905a', '#9c6a3a'];
      slats.forEach((m, i) => {
        slatMesh.setMatrixAt(i, m);
        slatMesh.setColorAt(i, new THREE.Color(shades[i % shades.length]!));
      });
      slatMesh.castShadow = slatMesh.receiveShadow = true;
      this.bridge.add(slatMesh);
      // Cordas: do poste de um troço ao do troço seguinte, do mesmo lado.
      const ropeMat = toon('#d8c08c');
      for (const [s, t] of bSegs)
        for (const n of t.next) {
          const a = posts.get(`${s.id}>${t.id}`);
          const b = posts.get(`${t.id}>${n}`);
          if (!a || !b) continue;
          for (let side = 0; side < 2; side++) {
            const p0 = a[side]!;
            const p1 = b[side]!;
            const mid = p0.clone().lerp(p1, 0.5);
            mid.y -= 0.35;
            const rope = mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(p0.clone().setY(p0.y - 0.08), mid, p1.clone().setY(p1.y - 0.08)), 10, 0.035, 5), ropeMat, { cast: false });
            this.bridge.add(rope);
          }
        }
    }
    // Barreira da ponte (aparece na maré alta)
    const bridgeGate = board.gates.find((g) => g.name === 'Ponte');
    this.bridgeBarrier = mesh(new THREE.BoxGeometry(2.4, 1.2, 0.3), toonUnique('#ff3b5c'));
    if (bridgeGate) {
      const from = getSpace(board, bridgeGate.from);
      const to = getSpace(board, bridgeGate.to);
      this.bridgeBarrier.position.set((from.x + to.x) / 2, 0.8, (from.z + to.z) / 2);
      this.bridgeBarrier.rotation.y = Math.atan2(to.x - from.x, to.z - from.z);
      const sign = textSprite('🌊 Maré alta', { height: 0.6, inWorld: true });
      sign.position.y = 1.2;
      this.bridgeBarrier.add(sign);
      this.group.add(this.bridgeBarrier);
    }

    // Entradas da gruta (túnel)
    for (const tunnel of board.tunnels) {
      for (const [id, otherId] of [[tunnel.from, tunnel.to], [tunnel.to, tunnel.from]] as const) {
        const s = getSpace(board, id);
        const o = getSpace(board, otherId);
        const dir = new THREE.Vector2(o.x - s.x, o.z - s.z).normalize();
        const cave = new THREE.Group();
        const rng = createRng(id * 7);
        for (let i = 0; i < 7; i++) {
          const r = deco(PROPS.sandRocks, rng, { height: 2 + rng.next() * 1.6 }, () => {
            const o = rock(rng);
            o.scale.setScalar(2 + rng.next() * 1.5);
            return o;
          });
          r.position.set((rng.next() - 0.5) * 4, 0.2, -1.5 - rng.next() * 2);
          cave.add(r);
        }
        const mouth = mesh(new THREE.CircleGeometry(1.1, 20, 0, Math.PI), toon('#120a1e'), { cast: false });
        mouth.position.set(0, 0.05, -0.6);
        const door = mesh(new THREE.BoxGeometry(2.3, 1.4, 0.25), toonUnique('#6b6f78'));
        door.position.set(0, 0.7, -0.4);
        this.caveDoors.push(door);
        const label = textSprite('🕳️ Gruta', { height: 0.6, inWorld: true });
        label.position.set(0, 2.6, -1);
        cave.add(mouth, door, label);
        // Fica atrás da casa, na direção do túnel
        cave.position.set(s.x + dir.x * 2.2, 0, s.z + dir.y * 2.2);
        cave.rotation.y = Math.atan2(-dir.x, -dir.y);
        this.group.add(cave);
      }
    }

    // Lojas
    for (const shop of board.shops) {
      const s = getSpace(board, shop.spaceId);
      const out = behind(board, s, cx, cz, 3);
      const building = shopBuilding(shop.kind, shop.name, false, MARKET_STALL);
      building.position.set(s.x + out.x * 3, 0, s.z + out.y * 3);
      building.rotation.y = Math.atan2(-out.x, -out.y);
      this.group.add(building);
    }

    // Decoração
    const segs = segmentsOf(board);
    const avoid = [...board.shops.map((sh) => getSpace(board, sh.spaceId)), ...board.tunnels.flatMap((t) => [getSpace(board, t.from), getSpace(board, t.to)]), ...interactiveSpaces(board)];
    const rng = createRng(99);
    let placed = 0;
    for (let tries = 0; tries < 4000 && placed < 120; tries++) {
      const x = cx + (rng.next() - 0.5) * a * 2;
      const z = cz + (rng.next() - 0.5) * b * 2;
      if (Math.abs((x - cx) / (a - 2)) ** 3 + Math.abs((z - cz) / (b - 2)) ** 3 >= 1) continue;
      if (!segs.every(([ax, az, bx, bz]) => distToSegment(x, z, ax, az, bx, bz) > 2.6)) continue;
      if (avoid.some((s) => Math.hypot(s.x - x, s.z - z) < 5)) continue;
      // Palmeiras só longe do caminho (a copa abre ~2.5 para cada lado); perto, ficam arbustos.
      const roomy = segs.every(([ax, az, bx, bz]) => distToSegment(x, z, ax, az, bx, bz) > 3.8);
      const r = rng.next();
      const obj =
        // Só palmeiras: as árvores de copa redonda da floresta não ficam bem numa ilha tropical.
        r < 0.46 && roomy
          ? deco(PROPS.palms, rng, { height: 4.2 + rng.next() * 2.4 }, () => palmTree(rng, 0.8 + rng.next() * 0.6))
          : r < 0.72
              ? deco(PROPS.plants, rng, { height: 0.6 + rng.next() * 0.9 }, () => bush(rng))
              : r < 0.84
                ? deco([...PROPS.beach.slice(1, 5), 'kaykit-dungeon/barrel_large', 'kaykit-dungeon/chest', 'kaykit-dungeon/box_large'], rng, { height: 0.8 + rng.next() * 0.4 }, () => bush(rng))
                : r < 0.92
                  ? deco(PROPS.pebbles, rng, { width: 1.2 + rng.next() }, () => rock(rng))
                  : deco([...PROPS.sandRocks, ...PROPS.rocks], rng, { height: 1 + rng.next() * 1.2 }, () => rock(rng));
      obj.position.set(x, 0, z);
      this.group.add(obj);
      placed++;
    }
    // Barcos ao largo, cais, torre de vigia e bandeira pirata na praia.
    const ringPoint = (k: number, extra: number) => {
      const th = k * Math.PI * 2;
      return new THREE.Vector3(cx + Math.cos(th) * (a + extra), 0, cz + Math.sin(th) * (b + extra));
    };
    [0.08, 0.42, 0.7].forEach((k, i) => {
      const ship = pickProp(PROPS.ships, i / 3, { height: 9 + i });
      if (!ship) return;
      const at = ringPoint(k, 16 + i * 4);
      ship.position.copy(at).setY(-1.6);
      ship.rotation.y = Math.atan2(at.x - cx, at.z - cz) + Math.PI / 2;
      this.ships.push(ship);
      this.group.add(ship);
    });
    [0.25, 0.9].forEach((k) => {
      const dock = prop('kenney-pirate/structure-platform-dock', { width: 5 });
      if (!dock) return;
      const at = ringPoint(k, 3.5);
      dock.position.copy(at).setY(-0.9);
      dock.rotation.y = Math.atan2(at.x - cx, at.z - cz);
      this.group.add(dock);
      const boat = prop('kenney-pirate/boat-row-small', { width: 3 });
      if (boat) {
        boat.position.copy(ringPoint(k + 0.015, 6)).setY(-0.7);
        boat.rotation.y = dock.rotation.y + 1.2;
        this.ships.push(boat);
        this.group.add(boat);
      }
    });
    const tower = prop('kenney-pirate/tower-watch', { height: 6 });
    if (tower) {
      tower.position.copy(ringPoint(0.58, -3));
      this.group.add(tower);
    }
    this.leaves = new Particles('leaf', 50, { cx, cz, w: a * 2, d: b * 2, h: 12 }, '#5fbf4a');
    this.group.add(this.leaves.mesh);
    const flag = prop('kenney-pirate/flag-pirate-high', { height: 5 });
    if (flag) {
      flag.position.copy(ringPoint(0.12, -2.5));
      this.group.add(flag);
    }
    scene.add(this.group);
  }

  setFlags(flags: Record<string, boolean>): void {
    const high = !!flags.highTide;
    // A água sobe até cobrir a areia (não a relva) e a ponte afunda por baixo dela.
    this.waterTarget = high ? -0.42 : -0.75;
    this.bridgeTarget = high ? -1.4 : 0;
    this.doorTarget = high ? -2 : 0; // porta da gruta abre (desce) na maré alta
    this.bridgeBarrier.visible = high;
  }

  update(dt: number, time: number): void {
    const k = damp(1.5, dt);
    this.water.mesh.position.y += (this.waterTarget - this.water.mesh.position.y) * k;
    this.bridge.position.y += (this.bridgeTarget - this.bridge.position.y) * k;
    for (const d of this.caveDoors) d.position.y += (0.7 + this.doorTarget - d.position.y) * k;
    this.ships.forEach((sh, i) => {
      const big = (sh.userData.prop as string | undefined)?.includes('ship') ?? false;
      sh.position.y = this.water.mesh.position.y + (big ? -0.9 : 0.05) + Math.sin(time * 0.9 + i) * 0.15;
      sh.rotation.z = Math.sin(time * 0.7 + i * 2) * 0.04;
    });
    this.leaves?.update(dt, time);
    this.water.update(time);
    // A espuma acompanha o nível da água (maré) e vai e vem.
    this.foam.position.y = this.water.mesh.position.y + 0.1;
    this.foamMat.opacity = 0.32 + Math.sin(time * 1.3) * 0.12;
    const tex = this.foamMat.map!;
    tex.offset.x = time * 0.004;
    this.clouds.update(dt);
  }
}


// ── Curvas das viagens (vagoneta, elevador, montanha-russa) ─

/** Curva de uma viagem entre dois pontos do tabuleiro. */
export function rideCurve(from: THREE.Vector3, to: THREE.Vector3, kind: 'cart' | 'elevator' | 'coaster'): THREE.Curve<THREE.Vector3> {
  const mid = from.clone().lerp(to, 0.5);
  if (kind === 'elevator') {
    // Teleférico: sobe a direito no poço, segue pelo cabo (reto, por cima de tudo) e desce no outro poço.
    const top = Math.max(from.y, to.y) + ELEVATOR_RISE;
    const dir = new THREE.Vector3(to.x - from.x, 0, to.z - from.z);
    const r = Math.min(1.2, dir.length() / 2);
    dir.normalize();
    const upA = new THREE.Vector3(from.x, top, from.z);
    const upB = new THREE.Vector3(to.x, top, to.z);
    const path = new THREE.CurvePath<THREE.Vector3>();
    path.add(new THREE.LineCurve3(from, upA.clone().setY(top - r)));
    path.add(new THREE.QuadraticBezierCurve3(upA.clone().setY(top - r), upA, upA.clone().addScaledVector(dir, r)));
    path.add(new THREE.LineCurve3(upA.clone().addScaledVector(dir, r), upB.clone().addScaledVector(dir, -r)));
    path.add(new THREE.QuadraticBezierCurve3(upB.clone().addScaledVector(dir, -r), upB, upB.clone().setY(top - r)));
    path.add(new THREE.LineCurve3(upB.clone().setY(top - r), to));
    return path;
  }
  if (kind === 'cart') {
    // Viaduto: passa por cima dos caminhos que cruza (as personagens têm ~2,3 m).
    return new THREE.CatmullRomCurve3([from, from.clone().lerp(to, 0.07).setY(3), from.clone().lerp(to, 0.2).setY(4.1), mid.clone().setY(4.4), from.clone().lerp(to, 0.8).setY(4.1), from.clone().lerp(to, 0.93).setY(3), to]);
  }
  // Montanha-russa: sobe muito, desce a pique e dá uma volta.
  const dir = to.clone().sub(from);
  const side = new THREE.Vector3(-dir.z, 0, dir.x).normalize().multiplyScalar(8);
  return new THREE.CatmullRomCurve3([
    from,
    from.clone().lerp(to, 0.15).setY(14),
    from.clone().lerp(to, 0.35).add(side).setY(6.5),
    mid.clone().setY(16),
    from.clone().lerp(to, 0.65).sub(side).setY(7),
    from.clone().lerp(to, 0.85).setY(10),
    from.clone().lerp(to, 0.96).setY(4),
    to,
  ]);
}

/** Carris ao longo de uma curva (dois trilhos + travessas), com pilares onde não há caminho por baixo. */
function rails(board: Board, curve: THREE.Curve<THREE.Vector3>, color: string, group: THREE.Group): void {
  const segs = segmentsOf(board);
  const steps = Math.ceil(curve.getLength() / 1.2);
  for (const off of [-0.45, 0.45]) {
    const pts = curve.getSpacedPoints(steps).map((p, i, arr) => {
      const next = arr[Math.min(arr.length - 1, i + 1)]!;
      const prev = arr[Math.max(0, i - 1)]!;
      const dir = next.clone().sub(prev).setY(0).normalize();
      return p.clone().add(new THREE.Vector3(-dir.z, 0, dir.x).multiplyScalar(off)).add(new THREE.Vector3(0, -0.3, 0));
    });
    const tube = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), steps * 2, 0.07, 6), toon(color));
    group.add(tube);
  }
  curve.getSpacedPoints(steps).forEach((p, i, arr) => {
    const next = arr[Math.min(arr.length - 1, i + 1)]!;
    const sleeper = mesh(new THREE.BoxGeometry(1.2, 0.08, 0.25), toon('#5a3a1e'), { cast: false });
    sleeper.position.copy(p).add(new THREE.Vector3(0, -0.35, 0));
    sleeper.rotation.y = Math.atan2(next.x - p.x, next.z - p.z);
    group.add(sleeper);
    if (i % 3 === 0 && p.y > 1.5 && segs.every(([ax, az, bx, bz]) => distToSegment(p.x, p.z, ax, az, bx, bz) > 1.5)) {
      const post = mesh(new THREE.CylinderGeometry(0.12, 0.12, p.y), toon('#8a8f99'));
      post.position.set(p.x, p.y / 2 - 0.3, p.z);
      group.add(post);
    }
  });
}

export function tunnelCurve(board: Board, t: Board['tunnels'][number]): THREE.Curve<THREE.Vector3> {
  const a = getSpace(board, t.from);
  const b = getSpace(board, t.to);
  const kind = t.kind === 'coaster' ? 'coaster' : t.kind === 'elevator' ? 'elevator' : 'cart';
  return rideCurve(new THREE.Vector3(a.x, 0.32 + (a.y ?? 0), a.z), new THREE.Vector3(b.x, 0.32 + (b.y ?? 0), b.z), kind);
}

/** Partículas leves num volume: pirilampos (flutuam e piscam), brasas (sobem) ou folhas (caem a rodar). */
export class Particles {
  readonly mesh: THREE.InstancedMesh;
  private readonly pos: THREE.Vector3[] = [];
  private readonly vel: THREE.Vector3[] = [];
  private readonly phase: number[] = [];
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly sc = new THREE.Vector3();

  constructor(
    private readonly kind: 'firefly' | 'ember' | 'leaf',
    count: number,
    private readonly area: { cx: number; cz: number; w: number; d: number; h: number },
    color: string,
  ) {
    const geo = kind === 'leaf' ? new THREE.PlaneGeometry(0.35, 0.22) : new THREE.SphereGeometry(kind === 'firefly' ? 0.09 : 0.12, 6, 4);
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false });
    this.mesh = new THREE.InstancedMesh(geo, mat, count);
    this.mesh.frustumCulled = false;
    for (let i = 0; i < count; i++) {
      this.pos.push(new THREE.Vector3(area.cx + (Math.random() - 0.5) * area.w, Math.random() * area.h, area.cz + (Math.random() - 0.5) * area.d));
      this.vel.push(new THREE.Vector3((Math.random() - 0.5) * 0.6, kind === 'ember' ? 1 + Math.random() * 2 : kind === 'leaf' ? -0.5 - Math.random() * 0.5 : 0, (Math.random() - 0.5) * 0.6));
      this.phase.push(Math.random() * 10);
    }
  }

  update(dt: number, time: number): void {
    const a = this.area;
    for (let i = 0; i < this.pos.length; i++) {
      const p = this.pos[i]!;
      const v = this.vel[i]!;
      const ph = this.phase[i]!;
      p.x += (v.x + Math.sin(time * 0.7 + ph) * 0.4) * dt;
      p.z += (v.z + Math.cos(time * 0.6 + ph) * 0.4) * dt;
      p.y += (v.y + (this.kind === 'firefly' ? Math.sin(time * 1.3 + ph) * 0.3 : 0)) * dt;
      if (p.y > a.h) p.y = 0;
      if (p.y < 0) p.y = a.h;
      if (Math.abs(p.x - a.cx) > a.w / 2) p.x = a.cx - Math.sign(p.x - a.cx) * (a.w / 2);
      if (Math.abs(p.z - a.cz) > a.d / 2) p.z = a.cz - Math.sign(p.z - a.cz) * (a.d / 2);
      const blink = this.kind === 'firefly' ? 0.3 + 0.7 * Math.max(0, Math.sin(time * 2.5 + ph * 3)) : this.kind === 'ember' ? 1 - p.y / a.h : 1;
      this.q.setFromEuler(new THREE.Euler(time * 2 + ph, time * 1.5 + ph, 0));
      this.sc.setScalar(Math.max(0.05, blink));
      this.m.compose(p, this.q, this.sc);
      this.mesh.setMatrixAt(i, this.m);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/** Modelo de cenário rodado ao acaso; se não estiver carregado usa `fallback`. */
export function deco(keys: readonly string[], rng: ReturnType<typeof createRng>, size: { height?: number; width?: number }, fallback: () => THREE.Object3D): THREE.Object3D {
  const o = pickProp(keys, rng.next(), size) ?? fallback();
  o.rotation.y = rng.next() * Math.PI * 2;
  o.userData.deco = true; // decoração: pode ser afastada das casas (ver BoardStage.declutter)
  return o;
}

/** Pegada no chão (centro e raio) do que já está no cenário, para não pôr nada por cima. */
function footprints(group: THREE.Group): { x: number; z: number; r: number }[] {
  const out: { x: number; z: number; r: number }[] = [];
  for (const o of group.children) {
    if ((o as THREE.InstancedMesh).isInstancedMesh || (o as THREE.Light).isLight || (o as THREE.Sprite).isSprite) continue;
    const f = footprint(o);
    // Chão, paredes e caminhos não contam; o que está no ar também não.
    if (f && f.h > 0.4 && f.y < 2 && f.r < 9) out.push(f);
  }
  return out;
}

function footprint(o: THREE.Object3D): { x: number; z: number; r: number; h: number; y: number } | null {
  const box = new THREE.Box3().setFromObject(o);
  if (box.isEmpty()) return null;
  const w = box.max.x - box.min.x;
  const d = box.max.z - box.min.z;
  return { x: (box.min.x + box.max.x) / 2, z: (box.min.z + box.max.z) / 2, r: (w + d) / 4, h: box.max.y - box.min.y, y: box.min.y };
}

/** Espalha `count` objetos ao acaso, longe dos caminhos, das casas importantes e uns dos outros. */
function decorate(board: Board, group: THREE.Group, area: { cx: number; cz: number; w: number; d: number }, count: number, seed: number, make: (rng: ReturnType<typeof createRng>) => THREE.Object3D, clearance = 2.8, skip?: (x: number, z: number) => boolean): void {
  const segs = segmentsOf(board);
  const avoid = [...board.shops.map((sh) => getSpace(board, sh.spaceId)), ...board.tunnels.flatMap((t) => [getSpace(board, t.from), getSpace(board, t.to)]), ...interactiveSpaces(board)];
  const taken = footprints(group);
  const rng = createRng(seed);
  for (let i = 0; i < count; i++) {
    const obj = make(rng);
    const f = footprint(obj);
    if (!f) continue;
    for (let tries = 0; tries < 40; tries++) {
      const x = area.cx + (rng.next() - 0.5) * area.w;
      const z = area.cz + (rng.next() - 0.5) * area.d;
      // As coisas largas (bancas, rochas) ficam mais longe do caminho do que as pequenas.
      const far = Math.max(clearance, f.r + 1.3);
      if (!segs.every(([ax, az, bx, bz]) => distToSegment(x, z, ax, az, bx, bz) > far)) continue;
      if (avoid.some((s) => Math.hypot(s.x - x, s.z - z) < 4 + f.r)) continue;
      if (taken.some((t) => Math.hypot(t.x - x, t.z - z) < t.r + f.r)) continue;
      if (skip?.(x, z)) continue;
      obj.position.x = x;
      obj.position.z = z;
      obj.userData.deco = true;
      group.add(obj);
      taken.push({ x, z, r: f.r });
      break;
    }
  }
}

/** A primeira destas casas com espaço livre (raio `room`) do lado de lá do caminho, a `dist` dela. */
function roomBeside(board: Board, group: THREE.Group, spaces: Space[], cx: number, cz: number, dist: number, room: number): { x: number; z: number; yaw: number } | null {
  const segs = segmentsOf(board);
  const taken = footprints(group);
  for (const s of spaces) {
    const d = behind(board, s, cx, cz, dist);
    const x = s.x + d.x * dist;
    const z = s.z + d.y * dist;
    if (segs.every(([ax, az, bx, bz]) => distToSegment(x, z, ax, az, bx, bz) > room + 0.9) && taken.every((t) => Math.hypot(t.x - x, t.z - z) > t.r + room)) return { x, z, yaw: Math.atan2(-d.x, -d.y) };
  }
  return null;
}

function shopsFor(board: Board, group: THREE.Group, cx: number, cz: number, neon: boolean, stall?: Record<ShopKind, string>): void {
  for (const shop of board.shops) {
    const s = getSpace(board, shop.spaceId);
    const out = behind(board, s, cx, cz, 3.2);
    const building = shopBuilding(shop.kind, shop.name, neon, stall);
    building.position.set(s.x + out.x * 3.2, s.y ?? 0, s.z + out.y * 3.2);
    building.rotation.y = Math.atan2(-out.x, -out.y);
    group.add(building);
  }
}

// ── Vulcão ────────────────────────────────────────────────

/** Elipse do fundo da cratera onde está o tabuleiro (as paredes ficam à volta dela). */
export function volcanoPit(board: Board) {
  const b = boundsOf(board.spaces);
  return { cx: (b.minX + b.maxX) / 2, cz: (b.minZ + b.maxZ) / 2, rx: (b.maxX - b.minX) / 2 + 18, rz: (b.maxZ - b.minZ) / 2 + 18 };
}

class VolcanoTheme implements BoardTheme {
  readonly group = new THREE.Group();
  readonly bounds;
  private readonly glow: THREE.MeshToonMaterial;
  private readonly light: THREE.PointLight;
  private readonly barrier: THREE.Mesh;
  private readonly rocks: { mesh: THREE.Mesh; vel: THREE.Vector3 }[] = [];
  private erupting = false;
  private embers!: Particles;
  private readonly pit: ReturnType<typeof volcanoPit>;
  private readonly fallTex = lavaTexture();
  private readonly riverTex = lavaTexture();

  /**
   * O tabuleiro está dentro de um vulcão: paredes de rocha basáltica em arco (atrás e dos lados),
   * com cascatas de lava a escorrer e um rio de lava a brilhar ao pé da parede.
   */
  private craterWalls(): void {
    const { cx, cz, rx, rz } = this.pit;
    const H = 60;
    const wall = enclosure(this.group, { cx, cz, rx, rz, height: H, base: '#4a302a', top: '#1c1210', groove: '#120b09', jag: 3, seed: 7 });
    // A lava das cascatas escorre para baixo; a do rio corre ao longo dele (as UV ficam a 5 m por repetição).
    const flowing = (tex: THREE.Texture) => toonUnique('#ffffff', { map: tex, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.7, side: THREE.DoubleSide });
    const lava = flowing(this.fallTex);
    const riverLava = flowing(this.riverTex);
    const tileUv = (geo: THREE.BufferGeometry, u: number, v: number) => {
      const uv = geo.attributes.uv!;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * u, uv.getY(i) * v);
    };
    // Cascatas de lava coladas à parede: cada fiada de pontos encosta ao sítio onde a rocha está.
    wall.updateMatrixWorld();
    const ray = new THREE.Raycaster();
    const rng = createRng(31);
    const ROWS = 14;
    for (let i = 0; i < 9; i++) {
      const a = Math.PI * 0.35 + (Math.PI * 1.3 * (i + rng.next() * 0.6)) / 9;
      const h = 18 + rng.next() * 22;
      const w = 1.2 + rng.next() * 1.4;
      const dir = new THREE.Vector3(Math.sin(a), 0, Math.cos(a));
      const side = new THREE.Vector3(dir.z, 0, -dir.x);
      const geo = new THREE.PlaneGeometry(w, h, 2, ROWS);
      const p = geo.attributes.position!;
      for (let k = 0; k < p.count; k++) {
        // Mais larga em baixo, e a entrar um pouco no chão.
        const y = ((p.getY(k) + h / 2) / h) * (h + 0.4) - 0.4;
        const origin = new THREE.Vector3(cx, Math.max(0.1, y), cz).addScaledVector(side, p.getX(k) * (1.5 - (0.5 * y) / h));
        ray.set(origin, dir);
        const hit = ray.intersectObject(wall, false)[0];
        const d = (hit?.distance ?? rx) - 0.35;
        p.setXYZ(k, origin.x + dir.x * d, y, origin.z + dir.z * d);
      }
      geo.computeVertexNormals();
      tileUv(geo, w / 3, h / 5);
      this.group.add(mesh(geo, lava, { cast: false }));
    }
    // Rio de lava ao pé da parede, a acabar em duas poças.
    // Roda-se a geometria (e não a malha), para a escala da elipse ficar alinhada com a da parede.
    const bend = new THREE.TorusGeometry(1, 0.03, 6, 160, Math.PI * 1.5).rotateZ(-Math.PI / 4).rotateX(-Math.PI / 2); // aberto à frente (+Z)
    tileUv(bend, Math.round((Math.PI * 0.75 * (rx + rz)) / 5), 2);
    const river = mesh(bend, riverLava, { cast: false });
    river.scale.set(rx * 1.04, 1, rz * 1.04);
    river.position.set(cx, 0.03, cz);
    this.group.add(river);
    for (const sx of [-1, 1]) {
      const pool = mesh(new THREE.CircleGeometry(3.4, 24), riverLava, { cast: false });
      pool.rotation.x = -Math.PI / 2;
      pool.position.set(cx + sx * rx * 1.04 * Math.SQRT1_2, 0.06, cz + rz * 1.04 * Math.SQRT1_2);
      this.group.add(pool);
    }
    const glow = new THREE.PointLight('#ff6a2a', 60, 90);
    glow.position.set(cx, 12, cz - rz * 0.8);
    this.group.add(glow);
  }

  constructor(board: Board, scene: THREE.Scene) {
    this.bounds = boundsOf(board.spaces);
    const pit = (this.pit = volcanoPit(board));
    // Dentro da cratera: céu de fumo avermelhado lá em cima e paredes de rocha à volta.
    scene.background = new THREE.Color('#3a1a1e');
    scene.fog = new THREE.Fog('#3a1a1e', 90, 240);
    scene.add(new THREE.HemisphereLight('#ffc9a3', '#3a2a2a', 1.6));
    const sun = new THREE.DirectionalLight('#ffd0a0', 2.2);
    sun.position.set(30, 60, 30);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -70, right: 70, top: 70, bottom: -70, near: 1, far: 220 });
    scene.add(sun);

    const ground = mesh(new THREE.CircleGeometry(110, 64), volcanicGround(), { cast: false, receive: true });
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.02;
    this.group.add(ground);
    addPathStrips(board, this.group, (s, t) => ({ width: 1.3, height: 0.08, color: s.zone === 'crater' || t.zone === 'crater' ? '#2b1d1d' : '#a88a6a', y: 0.04 }));
    this.craterWalls();

    // O vulcão (cone, cratera, rios de lava e fumo) é feito no boardExtras; aqui fica a luz e as pedras da erupção.
    this.glow = toonUnique('#ff5a1f', { emissive: '#ff5a1f', emissiveIntensity: 1.2 });
    this.light = new THREE.PointLight('#ff6a2a', 80, 60);
    this.light.position.set(0, 18, 0);
    this.group.add(this.light);

    // Barreira da cratera (durante a erupção)
    const gate = board.gates[0];
    this.barrier = mesh(new THREE.BoxGeometry(2.4, 1.2, 0.3), toonUnique('#ff3b5c'));
    if (gate) {
      const a = getSpace(board, gate.from);
      const b = getSpace(board, gate.to);
      this.barrier.position.set((a.x + b.x) / 2, 0.8, (a.z + b.z) / 2);
      this.barrier.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
      const sign = textSprite('🌋 Erupção!', { height: 0.6, inWorld: true });
      sign.position.y = 1.2;
      this.barrier.add(sign);
      this.group.add(this.barrier);
    }

    // Vagonetas: carris em arco
    for (const t of board.tunnels) {
      rails(board, tunnelCurve(board, t), '#9aa3ad', this.group);
      for (const id of [t.from, t.to]) {
        const s = getSpace(board, id);
        const sign = textSprite('🛤️', { height: 1.1, inWorld: true });
        sign.position.set(s.x, 3, s.z);
        this.group.add(sign);
      }
    }
    // Entradas da galeria da mina: pórticos de madeira a atravessar o caminho, entre duas casas.
    const mine = board.spaces.filter((sp) => sp.zone === 'mine');
    const wood = toon('#5a3a1e');
    for (const [a, b] of [[mine[0], mine[1]], [mine[mine.length - 2], mine[mine.length - 1]]]) {
      if (!a || !b) continue;
      const portal = new THREE.Group();
      for (const sx of [-1, 1]) {
        const post = mesh(new THREE.BoxGeometry(0.42, 3.5, 0.42), wood);
        post.position.set(sx * 1.75, 1.75, 0);
        const brace = mesh(new THREE.BoxGeometry(0.24, 1.1, 0.24), wood);
        brace.position.set(sx * 1.4, 3.05, 0);
        brace.rotation.z = sx * 0.8;
        portal.add(post, brace);
      }
      const lintel = mesh(new THREE.BoxGeometry(4.5, 0.46, 0.5), wood);
      lintel.position.y = 3.6;
      portal.add(lintel);
      portal.position.set((a.x + b.x) / 2, 0, (a.z + b.z) / 2);
      portal.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
      portal.userData.solid = true;
      this.group.add(portal);
    }
    shopsFor(board, this.group, 0, 0, false, MARKET_STALL);
    // Casa da mina e acampamento dos mineiros, ao longo da galeria (antes das rochas, que se afastam deles).
    const place = (o: THREE.Object3D | null, from: number, dist: number, room: number) => {
      const at = o && roomBeside(board, this.group, [...mine.slice(from), ...mine.slice(0, from)], 0, 0, dist, room);
      if (!at) return;
      o.position.set(at.x, 0, at.z);
      o.rotation.y = at.yaw;
      this.group.add(o);
    };
    place(prop('kaykit-medieval/building_mine_red', { height: 4.5 }), 2, 5.8, 4.6);
    PROPS.camp.forEach((key, i) => place(prop(key, { height: key.includes('tent') ? 2.4 : key.includes('flag') ? 2.6 : 1 }), Math.floor((i / PROPS.camp.length) * mine.length), 3.2, 1.2));
    // Rochas, cristais e árvores secas
    decorate(board, this.group, { cx: pit.cx, cz: pit.cz, w: pit.rx * 2, d: pit.rz * 2 }, 110, 77, (rng) => {
      const r = rng.next();
      if (r < 0.55) {
        const stone = deco(rng.next() < 0.5 ? PROPS.tallRocks : PROPS.rocks, rng, { height: 1.2 + rng.next() * 3 }, () => {
          const o = rock(rng);
          o.scale.setScalar(1 + rng.next() * 1.4);
          (o.material as THREE.Material) = toon(rng.next() < 0.5 ? '#5b4a44' : '#7a665a');
          return o;
        });
        // As rochas do pack são cinzento-claro: aqui ficam basalto escuro, como as paredes.
        stone.traverse((m) => {
          const mm = m as THREE.Mesh;
          if (!mm.isMesh || mm.userData.basalt) return;
          mm.userData.basalt = true;
          const mat = (mm.material as THREE.MeshStandardMaterial).clone();
          mat.color.multiply(new THREE.Color('#6e544a'));
          mm.material = mat;
        });
        return stone;
      }
      if (r < 0.8) {
        const g = new THREE.Group();
        const color = rng.pick(['#3fd0ff', '#b36bff', '#ff6fb5']);
        for (let i = 0; i < 3; i++) {
          const c = mesh(new THREE.ConeGeometry(0.3, 1.4 + rng.next(), 5), toonUnique(color, { emissive: color, emissiveIntensity: 0.5 }));
          c.position.set((i - 1) * 0.4, 0.6, rng.next() * 0.3);
          c.rotation.z = (i - 1) * 0.3;
          g.add(c);
        }
        return g;
      }
      return deco(PROPS.deadTrees, rng, { height: 3 + rng.next() * 2 }, () => {
        const tree = new THREE.Group();
        const trunk = mesh(new THREE.CylinderGeometry(0.12, 0.2, 2.6, 6), toon('#3a2a22'));
        trunk.position.y = 1.3;
        const branch = mesh(new THREE.CylinderGeometry(0.06, 0.1, 1.2, 5), toon('#3a2a22'));
        branch.position.set(0.35, 2, 0);
        branch.rotation.z = -0.8;
        tree.add(trunk, branch);
        return tree;
      });
    }, 2.6, (x, z) => Math.hypot(x, z) < 16 || Math.hypot((x - pit.cx) / pit.rx, (z - pit.cz) / pit.rz) > 0.94);
    this.embers = new Particles('ember', 90, { cx: 0, cz: 0, w: 30, d: 30, h: 26 }, '#ffb347');
    this.group.add(this.embers.mesh);
    scene.add(this.group);
  }

  setFlags(flags: Record<string, boolean>): void {
    this.erupting = !!flags.erupting;
    this.barrier.visible = this.erupting;
  }

  update(dt: number, time: number): void {
    this.glow.emissiveIntensity = (this.erupting ? 2.2 : 1.1) + Math.sin(time * 4) * 0.25;
    this.light.intensity = this.erupting ? 200 + Math.sin(time * 20) * 60 : 80;
    this.embers?.update(dt * (this.erupting ? 3 : 1), time);
    this.fallTex.offset.y += dt * 0.12;
    this.riverTex.offset.x += dt * 0.02;
    if (this.erupting && Math.random() < dt * 14) {
      const m = mesh(new THREE.DodecahedronGeometry(0.4 + Math.random() * 0.4, 0), this.glow);
      m.position.set(0, 17, 0); // boca do vulcão
      this.group.add(m);
      const a = Math.random() * Math.PI * 2;
      this.rocks.push({ mesh: m, vel: new THREE.Vector3(Math.cos(a) * (4 + Math.random() * 6), 14 + Math.random() * 8, Math.sin(a) * (4 + Math.random() * 6)) });
    }
    for (let i = this.rocks.length - 1; i >= 0; i--) {
      const r = this.rocks[i]!;
      r.vel.y -= 25 * dt;
      r.mesh.position.addScaledVector(r.vel, dt);
      r.mesh.rotation.x += dt * 4;
      if (r.mesh.position.y < 0) {
        this.group.remove(r.mesh);
        r.mesh.geometry.dispose();
        this.rocks.splice(i, 1);
      }
    }
  }
}

// ── Castelo ───────────────────────────────────────────────

/** Pilar de canto dos andares do castelo (também usado pelo boardExtras para pôr os estandartes). */
export const CASTLE_TOWER = 'kaykit-dungeon/pillar_decorated';

/** Limites do salão do castelo (paredes atrás e dos lados; a frente fica aberta para a câmara). */
export function castleHallBounds(board: Board) {
  const b = boundsOf(board.spaces);
  return { minX: b.minX - 16, maxX: b.maxX + 16, minZ: b.minZ - 18, maxZ: b.maxZ + 14 };
}

/** Plataformas dos três andares. Atrás sobra mais espaço: é onde ficam as bancas das lojas. */
export function castleFloors(board: Board) {
  return ['floor0', 'floor1', 'floor2'].flatMap((zone) => {
    const sp = board.spaces.filter((s) => s.zone === zone);
    if (!sp.length) return [];
    const b = boundsOf(sp);
    return [{ zone, y: sp[0]!.y ?? 0, minX: b.minX - 3.5, maxX: b.maxX + 3.5, minZ: b.minZ - 5.5, maxZ: b.maxZ + 3.5 }];
  });
}

/** Tapete de canvas: cor de fundo, barra e losango dourados. */
function rugMaterial(main: string, border: string): THREE.MeshToonMaterial {
  return toonUnique('#ffffff', {
    map: canvasTexture(256, (ctx, s) => {
      ctx.fillStyle = border;
      ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = main;
      ctx.fillRect(s * 0.06, s * 0.06, s * 0.88, s * 0.88);
      ctx.strokeStyle = border;
      ctx.lineWidth = s * 0.015;
      ctx.strokeRect(s * 0.12, s * 0.12, s * 0.76, s * 0.76);
      ctx.beginPath();
      ctx.moveTo(s / 2, s * 0.25);
      ctx.lineTo(s * 0.75, s / 2);
      ctx.lineTo(s / 2, s * 0.75);
      ctx.lineTo(s * 0.25, s / 2);
      ctx.closePath();
      ctx.stroke();
    }),
  });
}

/**
 * Interior do castelo à volta do tabuleiro (modelos KayKit Dungeon/Halloween/Mixed): em baixo,
 * paredes com janelas em arco (noite lá fora), estantes e pilares com archotes; por cima, uma
 * parede alta e lisa até ao teto, com pilastras, cornija e vitrais (ogivas e rosáceas); estandartes;
 * mobília encostada às paredes e espalhada pelo salão; tapetes, lustres, o banquete no salão e o
 * trono na torre. Se faltar algum modelo, essa peça não aparece (ou fica a versão simples).
 */
function castleHall(board: Board, group: THREE.Group, flames: THREE.MeshToonMaterial[]): void {
  const hall = castleHallBounds(board);
  const rng = createRng(4242);
  const H = 15;
  // As paredes sobem até onde a câmara do mapa (de cima, ao início) deixava de ver o lado de fora.
  const WALL_TOP = 60;
  const wallMat = toon('#6f6878');
  // As paredes do salão não fazem sombra (a luz da lua entra pelas janelas; com 60 m de parede
  // a sombra cobria meio tabuleiro).
  const noShadow = (o: THREE.Object3D) => o.traverse((c) => (c.castShadow = false));
  const lancets = [0, 1, 2].map((i) => lancetArt(91 + i * 17));
  const roses = [0, 1].map((i) => roseArt(501 + i * 23));
  const sky = new THREE.MeshBasicMaterial({ color: '#2c3a7a' });
  const lights: THREE.Vector3[] = [];
  // Cada parede: início, fim, rotação (virada para dentro) e direção para fora.
  const walls = [
    { ax: hall.minX, az: hall.minZ, bx: hall.maxX, bz: hall.minZ, rot: 0, ox: 0, oz: -1 },
    { ax: hall.minX, az: hall.maxZ, bx: hall.minX, bz: hall.minZ, rot: Math.PI / 2, ox: -1, oz: 0 },
    { ax: hall.maxX, az: hall.minZ, bx: hall.maxX, bz: hall.maxZ, rot: -Math.PI / 2, ox: 1, oz: 0 },
  ];
  walls.forEach((w, wi) => {
    const len = Math.hypot(w.bx - w.ax, w.bz - w.az);
    const n = Math.max(2, Math.round(len / H));
    const piece = len / n;
    // Céu da noite por trás (vê-se pelas janelas de baixo).
    const back = mesh(new THREE.PlaneGeometry(len + 10, piece * 1.2), sky, { cast: false });
    back.position.set((w.ax + w.bx) / 2 + w.ox * 4, piece * 0.6, (w.az + w.bz) / 2 + w.oz * 4);
    back.rotation.y = w.rot;
    group.add(back);
    // Por cima das peças: parede lisa de pedra até ao teto, alinhada com a face de dentro, e uma
    // cornija a separar as duas.
    const cx = (w.ax + w.bx) / 2;
    const cz = (w.az + w.bz) / 2;
    const upH = WALL_TOP - piece;
    const upTex = stoneTexture('#77707e', 6, 4).clone();
    upTex.needsUpdate = true;
    upTex.repeat.set(len / 6, upH / 6);
    const upper = mesh(new THREE.BoxGeometry(len + 4, upH, 1.6), toonUnique('#ffffff', { map: upTex }), { cast: false, receive: true });
    upper.position.set(cx + w.ox * -1, piece + upH / 2, cz + w.oz * -1);
    upper.rotation.y = w.rot;
    group.add(upper);
    const corniceTex = stoneTexture('#8a8290', 2, 8).clone();
    corniceTex.needsUpdate = true;
    corniceTex.repeat.set(len / 4, 1);
    const cornice = mesh(new THREE.BoxGeometry(len + 4, 0.9, 1.4), toonUnique('#ffffff', { map: corniceTex }), { cast: false });
    cornice.position.set(cx - w.ox * 2.1, piece + 0.2, cz - w.oz * 2.1);
    cornice.rotation.y = w.rot;
    group.add(cornice);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      const x = w.ax + (w.bx - w.ax) * t;
      const z = w.az + (w.bz - w.az) * t;
      const kind = (i + wi) % 3 === 0 ? 'wall_shelves' : (i + wi) % 3 === 1 ? 'wall_archedwindow_open' : 'wall';
      const p = prop(`kaykit-dungeon/${kind}`, { width: piece + 0.05 });
      if (p) {
        p.position.set(x, 0, z);
        p.rotation.y = w.rot;
        noShadow(p);
        group.add(p);
      } else {
        const box = mesh(new THREE.BoxGeometry(piece, piece, 1.2), wallMat, { cast: false, receive: true });
        box.position.set(x, piece / 2, z);
        box.rotation.y = w.rot;
        group.add(box);
      }
      // Vitrais na parede alta: uma janela gótica comprida e uma rosácea por cima, entre as
      // pilastras, em molduras de pedra.
      const lw = Math.min(6, piece * 0.42);
      const lh = lw * 3.4;
      const art = lancets[(i + wi) % lancets.length]!;
      const win = lancetWindow(art, lw, lh);
      win.position.set(x - w.ox * 1.82, piece + 4, z - w.oz * 1.82);
      win.rotation.y = w.rot;
      const rd = lw * 1.25;
      const rose = roseWindow(roses[(i + wi) % roses.length]!, rd);
      rose.position.set(x - w.ox * 1.82, Math.min(WALL_TOP - rd / 2 - 2, piece + 4 + lh + 2.2 + rd / 2), z - w.oz * 1.82);
      rose.rotation.y = w.rot;
      group.add(win, rose);
      // Estandarte nas paredes lisas.
      if (kind === 'wall') {
        const banner = prop(i % 2 ? 'kaykit-dungeon/banner_triple_red' : 'kaykit-dungeon/banner_patternB_red', { height: 6 });
        if (banner) {
          banner.position.set(x - w.ox * 2, 4.5, z - w.oz * 2);
          banner.rotation.y = w.rot;
          group.add(banner);
        }
      }
      // Mobília encostada à parede, à frente de cada peça.
      const pick: [string, number] = kind === 'wall_archedwindow_open'
        ? ['kaykit-dungeon/table_long_tablecloth_decorated_A', 2]
        : kind === 'wall'
          ? ['kaykit-mixed2/ornate_mirror', 3.6]
          : ['kaykit-dungeon/barrel_small_stack', 1.8];
      const f = prop(pick[0], { height: pick[1] });
      if (f) {
        f.position.set(x - w.ox * 3.4, 0, z - w.oz * 3.4);
        f.rotation.y = w.rot + (pick[0].includes('table') ? Math.PI / 2 : 0);
        group.add(f);
      }
      // Pilar com archote em cada junta (e nas pontas).
      for (const j of i === 0 ? [0, 1] : [1]) {
        const tj = (i + j) / n;
        const px = w.ax + (w.bx - w.ax) * tj - w.ox * 0.9;
        const pz = w.az + (w.bz - w.az) * tj - w.oz * 0.9;
        const pillar = prop('kaykit-dungeon/pillar_decorated', { height: piece + 0.5 });
        if (pillar) {
          pillar.scale.set(0.5, 1, 0.5);
          pillar.position.set(px, 0, pz);
          pillar.rotation.y = w.rot;
          noShadow(pillar);
          group.add(pillar);
        }
        // Pilastra de pedra a continuar o pilar até ao teto.
        const pil = mesh(new THREE.BoxGeometry(1.8, WALL_TOP - piece, 1.2), toonUnique('#ffffff', { map: corniceTex }), { cast: false });
        pil.position.set(px - w.ox * 1.4, piece + (WALL_TOP - piece) / 2, pz - w.oz * 1.4);
        pil.rotation.y = w.rot;
        group.add(pil);
        const tx = px - w.ox * 1.8;
        const tz = pz - w.oz * 1.8;
        const torch = prop('kaykit-dungeon/torch_mounted', { height: 1.6 });
        if (torch) {
          torch.position.set(tx, 4.2, tz);
          torch.rotation.y = w.rot;
          group.add(torch);
        }
        const fm = toonUnique('#ffb020', { emissive: '#ff8a1a', emissiveIntensity: 1.5 });
        flames.push(fm);
        const flame = mesh(new THREE.SphereGeometry(0.28, 8, 6), fm, { cast: false });
        flame.position.set(tx - w.ox * 0.2, 5.9, tz - w.oz * 0.2);
        group.add(flame);
        lights.push(flame.position.clone());
      }
    }
  });
  // Luz dos archotes: só algumas (luzes pontuais custam caro).
  const step = Math.max(1, Math.floor(lights.length / 8));
  for (let i = 0; i < lights.length; i += step) {
    const l = new THREE.PointLight('#ffb35c', 30, 22);
    l.position.copy(lights[i]!).setY(5);
    group.add(l);
  }
  // Parede da frente e teto: planos que só têm face para dentro. Vistos de dentro (câmaras
  // perto das personagens) fecham o salão; vistos de fora (a câmara do mapa, à frente e por cima)
  // não se desenham, e por isso não tapam nada.
  const innerTex = stoneTexture('#5d5866', 6, 4).clone();
  innerTex.needsUpdate = true;
  innerTex.repeat.set((hall.maxX - hall.minX) / 8, WALL_TOP / 8);
  const front = mesh(new THREE.PlaneGeometry(hall.maxX - hall.minX, WALL_TOP), toonUnique('#ffffff', { map: innerTex }), { cast: false });
  front.position.set((hall.minX + hall.maxX) / 2, WALL_TOP / 2, hall.maxZ);
  front.rotation.y = Math.PI;
  group.add(front);
  const ceilTex = stoneTexture('#3a2e2a', 3, 6).clone();
  ceilTex.needsUpdate = true;
  ceilTex.repeat.set((hall.maxX - hall.minX) / 10, (hall.maxZ - hall.minZ) / 10);
  const ceiling = mesh(new THREE.PlaneGeometry(hall.maxX - hall.minX, hall.maxZ - hall.minZ), toonUnique('#ffffff', { map: ceilTex }), { cast: false });
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set((hall.minX + hall.maxX) / 2, WALL_TOP, (hall.minZ + hall.maxZ) / 2);
  group.add(ceiling);

  castleRooms(board, group, flames);

  // Mobília espalhada pelo salão (fora dos andares e longe dos caminhos).
  const floors = castleFloors(board);
  const ITEMS: [string, number][] = [
    ['kaykit-dungeon/barrel_large', 1.6], ['kaykit-dungeon/keg_decorated', 1.5], ['kaykit-dungeon/crates_stacked', 2.2], ['kaykit-dungeon/box_stacked', 1.8],
    ['kaykit-dungeon/chest', 1.1], ['kaykit-dungeon/trunk_large_A', 1.2], ['kaykit-dungeon/table_medium_tablecloth_decorated_B', 1.6], ['kaykit-dungeon/trunk_medium_B', 1],
    ['kaykit-halloween/coffin_decorated', 0.9], ['kaykit-halloween/skull_candle', 0.8], ['kaykit-halloween/candle_triple', 1.2], ['kaykit-halloween/pumpkin_orange_jackolantern', 1],
    ['kaykit-dungeon/sword_shield', 1.6], ['kaykit-halloween/lantern_standing', 1.6], ['kaykit-dungeon/column', 2.6], ['kaykit-halloween/ribcage', 0.8],
  ];
  decorate(board, group, { cx: (hall.minX + hall.maxX) / 2, cz: (hall.minZ + hall.maxZ) / 2, w: hall.maxX - hall.minX - 8, d: hall.maxZ - hall.minZ - 6 }, 55, 13, () => {
    const [key, h] = ITEMS[Math.floor(rng.next() * ITEMS.length)]!;
    return deco([key], rng, { height: h * (0.9 + rng.next() * 0.25) }, () => new THREE.Group());
  }, 3.2, (x, z) => floors.some((f) => x > f.minX - 1.5 && x < f.maxX + 1.5 && z > f.minZ - 1.5 && z < f.maxZ + 1.5));
}

/**
 * O recheio de cada divisão, no meio dos caminhos (as posições seguem o createCastleBoard; o que
 * calhar em cima de um caminho não se põe): cemitério e esplanada no pátio, biblioteca e banquete
 * nos dois lados do salão, e o trono na torre.
 */
function castleRooms(board: Board, group: THREE.Group, flames: THREE.MeshToonMaterial[]): void {
  const segs = segmentsOf(board);
  const floors = castleFloors(board);
  const onPath = (x: number, z: number, room: number) => segs.some(([ax, az, bx, bz]) => distToSegment(x, z, ax, az, bx, bz) < room + 1.3);
  const put = (zone: string, key: string, height: number, x: number, z: number, yaw = 0, lift = 0) => {
    const f = floors.find((fl) => fl.zone === zone);
    const o = f && prop(key, { height });
    if (!o) return;
    o.position.set(x, f.y + lift, z);
    o.rotation.y = yaw;
    if (onPath(x, z, footprint(o)?.r ?? 0)) return;
    group.add(o);
  };
  const rug = (zone: string, x: number, z: number, w: number, d: number, color: string) => {
    const f = floors.find((fl) => fl.zone === zone);
    if (!f) return;
    const r = mesh(new THREE.PlaneGeometry(w, d), rugMaterial(color, '#c9a227'), { cast: false, receive: true });
    r.rotation.x = -Math.PI / 2;
    r.position.set(x, f.y + 0.04, z);
    group.add(r);
  };
  // Lustre: aro de ferro com velas, preso por uma corrente que sobe até fora de vista.
  const chandelier = (zone: string, x: number, z: number) => {
    const f = floors.find((fl) => fl.zone === zone);
    if (!f) return;
    const ch = new THREE.Group();
    const ring = mesh(new THREE.TorusGeometry(1.6, 0.09, 6, 28), toon('#2f2f3a'));
    ring.rotation.x = Math.PI / 2;
    ch.add(ring);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const candle = mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.35, 6), toon('#f2ead8'));
      candle.position.set(Math.cos(a) * 1.6, 0.2, Math.sin(a) * 1.6);
      const fm = toonUnique('#ffd060', { emissive: '#ffb030', emissiveIntensity: 1.6 });
      flames.push(fm);
      const fl = mesh(new THREE.SphereGeometry(0.09, 6, 4), fm, { cast: false });
      fl.position.set(candle.position.x, 0.46, candle.position.z);
      ch.add(candle, fl);
    }
    for (let i = 0; i < 2; i++) {
      const bar = mesh(new THREE.BoxGeometry(3.2, 0.08, 0.08), toon('#2f2f3a'), { cast: false });
      bar.rotation.y = (i * Math.PI) / 2;
      ch.add(bar);
    }
    // Corrente curta: comprida, cruzava o ecrã de cima a baixo na vista do jogo.
    const chain = mesh(new THREE.CylinderGeometry(0.05, 0.05, 5, 5), toon('#2f2f3a'), { cast: false });
    chain.position.y = 2.5;
    ch.add(chain);
    ch.position.set(x, f.y + 11, z);
    group.add(ch);
    const glow = new THREE.PointLight('#ffcf80', 38, 26); // mais forte: é a luz principal de cada andar
    glow.position.set(x, f.y + 10.5, z);
    group.add(glow);
  };

  // Pátio: cemitério a oeste, esplanada da taberna a este, árvores secas à frente (o poço, ao meio, é do boardExtras).
  chandelier('floor0', 0, 24);
  put('floor0', 'kaykit-halloween/crypt', 3.4, -22, 21.5, 0.5);
  for (const [i, x] of [-17.5, -15, -12.5].entries()) put('floor0', ['kaykit-halloween/gravestone', 'kaykit-halloween/grave_B', 'kaykit-halloween/gravemarker_A'][i]!, 1.5, x, 22.5 + (i % 2) * 0.6, (i - 1) * 0.15);
  put('floor0', 'kaykit-halloween/tree_dead_medium', 4, -25.5, 25, 1);
  put('floor0', 'kaykit-dungeon/table_medium_tablecloth_decorated_B', 1.6, 21, 22.5, 0.2);
  for (const [x, z] of [[19, 22.2], [23, 22.8], [21, 24.6]] as const) put('floor0', 'kaykit-dungeon/stool', 0.8, x, z);
  put('floor0', 'kaykit-dungeon/keg_decorated', 1.7, 16.2, 21.5, 0.3);
  put('floor0', 'kaykit-dungeon/barrel_large', 1.6, 14, 22.6);
  put('floor0', 'kaykit-halloween/tree_dead_large', 5, -11, 32.5, 2);
  put('floor0', 'kaykit-halloween/tree_dead_medium', 4, 11.5, 32.3, 0.7);
  put('floor0', 'kaykit-halloween/pumpkin_orange_jackolantern', 1, -7.6, 33.2, 0.3);
  put('floor0', 'kaykit-halloween/pumpkin_orange_jackolantern', 1.2, 8, 32.8, -0.4);
  put('floor0', 'kaykit-halloween/lantern_standing', 1.7, 0, 33);
  // Entrada da escadaria: dois pilares de guarda, e carga encostada ao andar de cima.
  for (const sx of [-1, 1]) {
    put('floor0', 'kaykit-dungeon/pillar_decorated', 4.2, sx * 5, 12.6);
    put('floor0', 'kaykit-halloween/lantern_standing', 1.7, sx * 7.5, 23);
    const torch = new THREE.PointLight('#ffb060', 30, 18);
    torch.position.set(sx * 9, 4, 14);
    group.add(torch);
  }
  put('floor0', 'kaykit-dungeon/crates_stacked', 2.2, -11, 12, 0.3);
  put('floor0', 'kaykit-dungeon/barrel_large', 1.6, -13.4, 12.4);
  put('floor0', 'kaykit-dungeon/barrel_small_stack', 1.6, -24, 12.6, 0.4);
  put('floor0', 'kaykit-dungeon/box_stacked', 2, 11, 12, -0.3);
  put('floor0', 'kaykit-dungeon/keg_decorated', 1.7, 13.6, 12.4, -0.2);
  put('floor0', 'kaykit-dungeon/trunk_large_A', 1.2, 24, 12.8, 0.3);

  // Salão: biblioteca (esquerda) e banquete (direita).
  rug('floor1', -11, -4.5, 9, 6.5, '#23405e');
  chandelier('floor1', -11, -5.5);
  const hall = floors.find((f) => f.zone === 'floor1');
  for (const x of hall ? [-14.6, -11, -7.4] : []) {
    if (onPath(x, -10.4, 1.2)) continue;
    const shelf = bookcase();
    shelf.position.set(x, hall!.y, -10.4);
    group.add(shelf);
  }
  put('floor1', 'kaykit-dungeon/table_medium_tablecloth_decorated_B', 1.6, -11, -4.5);
  put('floor1', 'kaykit-dungeon/chair', 1.5, -13.2, -4.5, Math.PI);
  put('floor1', 'kaykit-dungeon/chair', 1.5, -8.8, -4.5); // o modelo da cadeira está virado para −X
  put('floor1', 'kaykit-dungeon/candle_triple', 1.2, -14.6, -2.2);
  put('floor1', 'kaykit-dungeon/trunk_large_A', 1.2, -16.6, -6, Math.PI / 2);
  rug('floor1', 11, -5.5, 10, 7, '#6b1a22');
  chandelier('floor1', 11, -5.5);
  put('floor1', 'kaykit-dungeon/table_long_tablecloth_decorated_A', 2, 11, -5.5, Math.PI / 2);
  for (const dx of [-1.4, 0, 1.4]) for (const side of [-1, 1]) put('floor1', 'kaykit-dungeon/chair', 1.5, 11 + dx, -5.5 + side * 1.9, (-side * Math.PI) / 2);
  put('floor1', 'kaykit-dungeon/keg_decorated', 1.6, 14.4, -10.2);
  put('floor1', 'kaykit-dungeon/barrel_small_stack', 1.6, 7.6, -10.2);
  put('floor1', 'kaykit-dungeon/candle_triple', 1.2, 16, -2.4);

  // Torre: o trono num estrado, com o tesouro do rei dos lados.
  const top = floors.find((f) => f.zone === 'floor2');
  if (!top || onPath(-1, -34, 2)) return;
  rug('floor2', -1, -32, 8, 8, '#3a1f5c');
  chandelier('floor2', -1, -34);
  for (const [i, w] of [5, 3.6].entries()) {
    const dais = mesh(new THREE.BoxGeometry(w, 0.3, w * 0.7), toon(i ? '#a39a8a' : '#8a8072'), { receive: true });
    dais.position.set(-1, top.y + 0.15 + i * 0.3, -35.5);
    group.add(dais);
  }
  put('floor2', 'kaykit-dungeon/chair', 3, -1, -35.7, Math.PI / 2, 0.6);
  for (const sx of [-1, 1]) {
    put('floor2', 'kaykit-dungeon/candle_triple', 1.4, -1 + sx * 3.4, -35);
    put('floor2', 'kaykit-dungeon/column', 3.2, -1 + sx * 5.4, -36.6);
    put('floor2', sx < 0 ? 'kaykit-dungeon/chest_gold' : 'kaykit-dungeon/coin_stack_large', sx < 0 ? 1.2 : 1, -1 + sx * 5.2, -32.6, sx * -0.4);
  }
}

class CastleTheme implements BoardTheme {
  readonly group = new THREE.Group();
  readonly bounds;
  private readonly doors: { gate: Board['gates'][number]; door: THREE.Object3D }[] = [];
  private readonly ghost: THREE.Sprite;
  private readonly flames: THREE.MeshToonMaterial[] = [];
  private fireflies: Particles | null = null;
  private readonly pulleys: THREE.Mesh[] = [];
  private readonly braziers: THREE.Mesh[] = [];

  constructor(board: Board, scene: THREE.Scene) {
    this.bounds = boundsOf(board.spaces);
    // Dentro do castelo: um grande salão de pedra (sem teto, aberto à frente para a câmara).
    // Luz sombria: ambiente frio e baixo (luar pelas janelas), e o calor vem dos archotes, braseiros e lustres.
    scene.background = new THREE.Color('#0b0814');
    scene.fog = new THREE.Fog('#0b0814', 70, 190);
    scene.add(new THREE.HemisphereLight('#9a8fd6', '#1c1828', 1.35));
    const moon = new THREE.DirectionalLight('#a9b8ff', 1.15);
    moon.position.set(-30, 60, 40);
    moon.castShadow = true;
    moon.shadow.mapSize.set(2048, 2048);
    Object.assign(moon.shadow.camera, { left: -60, right: 60, top: 60, bottom: -60, near: 1, far: 200 });
    scene.add(moon);
    // Chão de lajes.
    const floorTex = stoneTexture('#5d5866', 4, 4).clone();
    floorTex.needsUpdate = true;
    floorTex.repeat.set(220 / 5, 220 / 5);
    const ground = mesh(new THREE.PlaneGeometry(220, 220), toonUnique('#ffffff', { map: floorTex }), { cast: false, receive: true });
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.02;
    this.group.add(ground);

    // Plataformas dos andares (pedra)
    const stairs = board.spaces.filter((s) => s.zone === 'stairs');
    for (const { zone, y, ...f } of castleFloors(board)) {
      // Retângulo com um recorte à frente onde a escadaria sobe (senão os últimos degraus ficavam dentro da pedra).
      const inner = stairs.filter((s) => s.x > f.minX && s.x < f.maxX && s.z < f.maxZ && s.z > f.maxZ - 3.5 && (s.y ?? 0) < y - 0.1);
      const h = Math.max(0.3, y);
      const shape = new THREE.Shape();
      shape.moveTo(f.minX, -f.minZ);
      shape.lineTo(f.minX, -f.maxZ);
      for (const s of inner) for (const [x, z] of [[-1.8, f.maxZ], [-1.8, f.maxZ - 4.1], [1.8, f.maxZ - 4.1], [1.8, f.maxZ]] as const) shape.lineTo(s.x + x, -z);
      shape.lineTo(f.maxX, -f.maxZ);
      shape.lineTo(f.maxX, -f.minZ);
      const slabTex = stoneTexture(zone === 'floor0' ? '#80735f' : '#7d7466').clone();
      slabTex.needsUpdate = true;
      slabTex.repeat.set(1 / 4, 1 / 4); // as UV da extrusão vêm em metros
      const slab = mesh(new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false }), toonUnique('#ffffff', { map: slabTex }), { receive: true });
      slab.rotation.x = -Math.PI / 2;
      slab.position.y = y ? 0 : -0.28;
      this.group.add(slab);
      // Nos cantos: pilares de pedra que seguram o andar (vêm do chão do salão), com um braseiro em cima.
      for (const [cx, cz] of [[f.minX, f.minZ], [f.maxX, f.minZ], [f.minX, f.maxZ], [f.maxX, f.maxZ]] as const) {
        const ph = y + 6;
        const pillar = prop(CASTLE_TOWER, { height: ph });
        if (pillar) {
          const k = Math.min(1, 2.6 / (2.23 * (ph / 4))); // largura fixa (~2,6 m), seja qual for a altura
          pillar.scale.set(k, 1, k);
          pillar.position.set(cx, 0, cz);
          this.group.add(pillar);
        } else {
          const tex = stoneTexture('#8a8072').clone();
          tex.needsUpdate = true;
          tex.repeat.set(3, ph / 1.4);
          const col = mesh(new THREE.CylinderGeometry(1.1, 1.3, ph, 16), toonUnique('#ffffff', { map: tex }));
          col.position.set(cx, ph / 2, cz);
          this.group.add(col);
        }
        // Braseiro: taça de ferro com fogo (a chama tremeluz no update).
        const bowl = mesh(new THREE.CylinderGeometry(0.9, 0.45, 0.6, 14), toon('#2f2f3a'));
        bowl.position.set(cx, ph + 0.3, cz);
        const coals = mesh(new THREE.CylinderGeometry(0.8, 0.8, 0.08, 14), toonUnique('#ff5a1f', { emissive: '#ff3a00', emissiveIntensity: 1.2 }), { cast: false });
        coals.position.set(cx, ph + 0.58, cz);
        const flameMat = toonUnique('#ffb020', { emissive: '#ff8a1a', emissiveIntensity: 1.5 });
        this.flames.push(flameMat);
        const fire = mesh(new THREE.ConeGeometry(0.6, 1.4, 10), flameMat, { cast: false });
        fire.position.set(cx, ph + 1.3, cz);
        this.braziers.push(fire);
        this.group.add(bowl, coals, fire);
      }
    }
    addPathStrips(board, this.group, () => ({ width: 1.3, height: 0.1, color: '#a39a8a', y: 0.05 }));

    // Elevadores: teleférico. Em cada ponta, um mastro de ferro ao lado da casa com um braço e uma
    // roldana por cima dela; entre as roldanas, o cabo por onde a cabine segue (ver rideVehicles).
    const iron = toon('#2f2f3a');
    const brass = toon('#c9a227');
    for (const t of board.tunnels.filter((t) => t.kind === 'elevator')) {
      const a = getSpace(board, t.from);
      const b = getSpace(board, t.to);
      const cableY = Math.max(a.y ?? 0, b.y ?? 0) + 0.32 + ELEVATOR_RISE + CABLE_ABOVE;
      for (const s of [a, b]) {
        const out = behind(board, s, 0, 0, 2.2);
        const mx = s.x + out.x * 2.2;
        const mz = s.z + out.y * 2.2;
        const y0 = s.y ?? 0;
        const h = cableY + 0.8 - y0;
        const mast = mesh(new THREE.BoxGeometry(0.32, h, 0.32), iron);
        mast.position.set(mx, y0 + h / 2, mz);
        const armLen = Math.hypot(mx - s.x, mz - s.z);
        const arm = mesh(new THREE.BoxGeometry(0.22, 0.22, armLen + 0.3), iron);
        arm.position.set((mx + s.x) / 2, cableY + 0.65, (mz + s.z) / 2);
        arm.rotation.y = Math.atan2(s.x - mx, s.z - mz);
        const wheel = mesh(new THREE.TorusGeometry(0.42, 0.09, 8, 20), brass);
        wheel.position.set(s.x, cableY + 0.2, s.z);
        wheel.rotation.y = Math.atan2((s === a ? b : a).x - s.x, (s === a ? b : a).z - s.z) + Math.PI / 2;
        const axle = mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.5, 6), iron);
        axle.position.set(s.x, cableY + 0.42, s.z);
        this.group.add(mast, arm, wheel, axle);
        this.pulleys.push(wheel);
        const sign = textSprite('🛗', { height: 1.1, inWorld: true });
        sign.position.set(mx, cableY + 1.6, mz);
        this.group.add(sign);
      }
      const pa = new THREE.Vector3(a.x, cableY, a.z);
      const pb = new THREE.Vector3(b.x, cableY, b.z);
      const cable = mesh(new THREE.CylinderGeometry(0.05, 0.05, pa.distanceTo(pb), 6), toon('#1d1d24'), { cast: false });
      cable.position.copy(pa).lerp(pb, 0.5);
      cable.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), pb.clone().sub(pa).normalize());
      this.group.add(cable);
    }
    // Portas nas escadarias
    for (const gate of board.gates.filter((g) => !g.lever)) {
      const a = getSpace(board, gate.from);
      const b = getSpace(board, gate.to);
      const pivot = new THREE.Group();
      // Portão de ferro do cemitério (KayKit Halloween); sem ele, a porta de madeira feita à mão.
      const iron = prop('kaykit-halloween/fence_gate', { width: 2.2 });
      if (iron) {
        iron.scale.y = 1.4; // mais alto que a vedação do cemitério, para ler como porta
        iron.position.set(1.1, 0, 0);
        pivot.add(iron);
      } else {
        const door = mesh(new THREE.BoxGeometry(2.2, 2.6, 0.2), toon('#6b4423'));
        door.position.set(1.1, 1.3, 0);
        const knob = mesh(new THREE.SphereGeometry(0.12, 8, 6), toon('#ffd23f'), { cast: false });
        knob.position.set(1.9, 1.3, 0.15);
        pivot.add(door, knob);
      }
      pivot.position.set((a.x + b.x) / 2 - 1.1, ((a.y ?? 0) + (b.y ?? 0)) / 2, (a.z + b.z) / 2);
      this.group.add(pivot);
      this.doors.push({ gate, door: pivot });
    }
    shopsFor(board, this.group, 0, -6, false, MARKET_STALL);
    const b0 = boundsOf(board.spaces);
    // Fantasma
    this.ghost = textSprite('👻', { height: 2.4, inWorld: true });
    this.group.add(this.ghost);
    // O salão: paredes, pilares, archotes, mobília, tapetes, lustres e o banquete.
    castleHall(board, this.group, this.flames);
    this.fireflies = new Particles('firefly', 90, { cx: 0, cz: (b0.minZ + b0.maxZ) / 2, w: 80, d: 90, h: 10 }, '#ffcf8a');
    this.group.add(this.fireflies.mesh);
    scene.add(this.group);
  }

  setFlags(flags: Record<string, boolean>): void {
    for (const d of this.doors) {
      const open = (flags[d.gate.flag] ?? false) === d.gate.openWhen;
      d.door.userData.target = open ? -1.6 : 0;
    }
  }

  update(dt: number, time: number): void {
    for (const d of this.doors) d.door.rotation.y += (((d.door.userData.target as number) ?? 0) - d.door.rotation.y) * damp(3, dt);
    this.ghost.position.set(Math.sin(time * 0.3) * 24, 9 + Math.sin(time * 1.3) * 1.2, -6 + Math.cos(time * 0.23) * 22);
    (this.ghost.material as THREE.SpriteMaterial).opacity = 0.55 + Math.sin(time * 2) * 0.25;
    this.flames.forEach((f, i) => (f.emissiveIntensity = 1.2 + Math.sin(time * 9 + i) * 0.4));
    for (const w of this.pulleys) w.rotation.z = time * 0.6;
    this.braziers.forEach((f, i) => f.scale.set(1, 1 + Math.sin(time * 11 + i * 1.7) * 0.15, 1));
    this.fireflies?.update(dt, time);
  }
}

// ── Parque de diversões ───────────────────────────────────

/** Cavalinho do carrossel, virado para +Z. */
function carouselHorse(color: string): THREE.Group {
  const g = new THREE.Group();
  const coat = toon(color);
  const part = (w: number, h: number, d: number, x: number, y: number, z: number, mat = coat, tilt = 0) => {
    const m = mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.rotation.x = tilt;
    g.add(m);
  };
  part(0.42, 0.5, 1.15, 0, 0, 0);
  part(0.28, 0.75, 0.34, 0, 0.42, 0.6, coat, 0.45); // pescoço
  part(0.26, 0.28, 0.55, 0, 0.78, 0.88, coat, 0.25); // cabeça
  part(0.1, 0.6, 0.16, 0, 0.55, 0.4, toon('#8b4a2b'), 0.45); // crina
  part(0.12, 0.6, 0.14, 0, -0.02, -0.68, toon('#8b4a2b'), 0.5); // cauda
  part(0.48, 0.14, 0.45, 0, 0.3, -0.05, toon('#ff5a5f')); // sela
  for (const x of [-0.14, 0.14]) {
    part(0.12, 0.55, 0.14, x, -0.45, 0.5, coat, -0.7); // a galope
    part(0.12, 0.55, 0.14, x, -0.45, -0.5, coat, 0.7);
  }
  return g;
}

class ParkTheme implements BoardTheme {
  readonly group = new THREE.Group();
  readonly bounds;
  private readonly wheel = new THREE.Group();
  private wheelSpeed = 0.15;
  private readonly cabins: THREE.Object3D[] = [];
  private readonly horses: THREE.Object3D[] = [];
  private readonly balloons: THREE.Object3D[] = [];
  private readonly carousel = new THREE.Group();
  private confetti: Particles | null = null;

  constructor(board: Board, scene: THREE.Scene) {
    setupSky(scene, { fog: [140, 320] });
    this.bounds = boundsOf(board.spaces);
    const { minX, maxX, minZ, maxZ } = this.bounds;
    // Relva cortada às riscas (dois verdes), com as folhinhas da relva por cima.
    const lawn = canvasTexture(512, (ctx, s) => {
      for (let i = 0; i < 8; i++) {
        ctx.fillStyle = i % 2 ? '#4a9a3e' : '#418d36';
        ctx.fillRect((i * s) / 8, 0, s / 8, s);
      }
      ctx.globalCompositeOperation = 'multiply';
      ctx.drawImage(grassTexture().image as HTMLCanvasElement, 0, 0, s, s);
    });
    lawn.wrapS = lawn.wrapT = THREE.RepeatWrapping;
    lawn.repeat.set(260 / 32, 220 / 32);
    const ground = mesh(new THREE.PlaneGeometry(260, 220), toonUnique('#ffffff', { map: lawn }), { cast: false, receive: true });
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.02;
    this.group.add(ground);
    // Colinas altas à volta (atrás e dos lados), para não se ver o relvado a perder-se no horizonte.
    enclosure(this.group, { cx: (minX + maxX) / 2, cz: (minZ + maxZ) / 2, rx: (maxX - minX) / 2 + 26, rz: (maxZ - minZ) / 2 + 24, height: 42, base: '#3f8a36', top: '#2f6a2a', groove: '#234a1f', jag: 5, seed: 3 });
    const pathColor = (s: Space, t: Space) => (s.zone === 'midway' || t.zone === 'midway' ? '#ffd1e8' : s.zone === 'wheel' || t.zone === 'wheel' ? '#cfe8ff' : '#f2d58b');
    addPathStrips(board, this.group, (s, t) => ({ width: 1.5, height: 0.08, color: pathColor(s, t), y: 0.04 }));

    // Roda gigante (atrás das casas da roda)
    const wheelSpaces = board.wheel?.map((id) => getSpace(board, id)) ?? [];
    if (wheelSpaces.length) {
      // Dentro do arco das casas, com folga para as cabines.
      const b = boundsOf(wheelSpaces);
      const cx = (b.minX + b.maxX) / 2;
      const cz = (b.minZ + b.maxZ) / 2;
      const R = 6;
      const base = new THREE.Group();
      base.position.set(cx, R + 3.5, cz);
      const ring = mesh(new THREE.TorusGeometry(R, 0.25, 8, 48), toon('#ff6fb5'));
      this.wheel.add(ring);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const spoke = mesh(new THREE.CylinderGeometry(0.08, 0.08, R * 2), toon('#ffffff'));
        spoke.rotation.z = a;
        this.wheel.add(spoke);
        // Cabine pendurada do aro: banco, varão e toldo (ficam sempre a direito, ver update).
        const cabin = new THREE.Group();
        const color = toon(['#ffd23f', '#3fd0ff', '#4cd964', '#ff5a5f'][i % 4]!);
        const seat = mesh(new THREE.BoxGeometry(1.2, 0.6, 1.2), color);
        seat.position.y = -1.1;
        const rod = mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.1, 6), toon('#ffffff'));
        rod.position.y = -0.5;
        const top = mesh(new THREE.ConeGeometry(0.95, 0.45, 8), color);
        top.position.y = 0.1;
        cabin.add(seat, rod, top);
        this.cabins.push(cabin);
        cabin.position.set(Math.cos(a) * R, Math.sin(a) * R, 0);
        this.wheel.add(cabin);
      }
      base.add(this.wheel);
      const axle = mesh(new THREE.CylinderGeometry(0.3, 0.3, 3.4, 12).rotateX(Math.PI / 2), toon('#9aa3ad'));
      base.add(axle);
      const H = R + 3.5;
      for (const z of [-1.5, 1.5])
        for (const side of [-1, 1]) {
          const leg = mesh(new THREE.CylinderGeometry(0.22, 0.3, Math.hypot(H, 2.8)), toon('#9aa3ad'));
          leg.position.set(side * 1.4, -H / 2, z);
          leg.rotation.z = side * Math.atan2(2.8, H);
          base.add(leg);
        }
      this.group.add(base);
    }

    // Montanha-russa (e pontos do percurso, para não pôr nada por baixo)
    const coasterPts = board.tunnels.flatMap((t) => tunnelCurve(board, t).getSpacedPoints(60));
    for (const t of board.tunnels) {
      rails(board, tunnelCurve(board, t), '#ff3b5c', this.group);
      for (const id of [t.from, t.to]) {
        const s = getSpace(board, id);
        const sign = textSprite('🎢', { height: 1.2, inWorld: true });
        sign.position.set(s.x, 3.2, s.z);
        this.group.add(sign);
      }
    }

    // Carrossel ao centro
    const base = mesh(new THREE.CylinderGeometry(4, 4, 0.5, 24), toon('#ffd23f'));
    base.position.y = 0.25;
    const awning = canvasTexture(256, (ctx, s) => {
      for (let i = 0; i < 12; i++) {
        ctx.fillStyle = i % 2 ? '#ffffff' : '#ff5a5f';
        ctx.fillRect((i * s) / 12, 0, s / 12 + 1, s);
      }
    });
    const roof = mesh(new THREE.ConeGeometry(4.6, 2.2, 24), toonUnique('#ffffff', { map: awning }));
    roof.position.y = 5.2;
    const brim = mesh(new THREE.CylinderGeometry(4.6, 4.6, 0.45, 24, 1, true), toonUnique('#ffffff', { map: awning, side: THREE.DoubleSide }));
    brim.position.y = 3.9;
    const knob = mesh(new THREE.SphereGeometry(0.35, 12, 8), toon('#ffd23f'));
    knob.position.y = 6.4;
    const pole = mesh(new THREE.CylinderGeometry(0.6, 0.6, 4), toon('#ffd1e8'));
    pole.position.y = 2.3;
    this.carousel.add(base, roof, brim, knob, pole);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const horse = carouselHorse(['#ffffff', '#ffd1e8', '#cfe8ff'][i % 3]!);
      horse.position.set(Math.cos(a) * 2.9, 1.2, Math.sin(a) * 2.9);
      horse.rotation.y = -a; // de lado para o centro, a andar à roda
      this.horses.push(horse);
      const rod = mesh(new THREE.CylinderGeometry(0.05, 0.05, 3.5), toon('#ffd23f'));
      rod.position.set(Math.cos(a) * 2.9, 2.2, Math.sin(a) * 2.9);
      this.carousel.add(horse, rod);
    }
    // No meio da praça (o createParkBoard desenha-a à volta da origem).
    this.group.add(this.carousel);
    this.group.userData.carousel = this.carousel.position.clone();

    shopsFor(board, this.group, (minX + maxX) / 2, (minZ + maxZ) / 2, false, MARKET_STALL);
    // Tenda grande no meio da zona do circo.
    const big = prop('kaykit-mixed1/circus_tent', { width: 11 });
    if (big && segmentsOf(board).every(([ax, az, bx, bz]) => distToSegment(-28, -15, ax, az, bx, bz) > 7)) {
      big.position.set(-28, 0, -15);
      this.group.add(big);
    }
    // Tendas, balões e bancas
    decorate(board, this.group, { cx: 0, cz: 0, w: (maxX - minX) + 40, d: (maxZ - minZ) + 40 }, 70, 21, (rng) => {
      const r = rng.next();
      if (r < 0.3) {
        const stalls = PROPS.park.filter((k) => k.includes('market'));
        const food = PROPS.food.filter((k) => k.includes('table'));
        const stall = rng.next() < 0.75;
        return deco(stall ? stalls : food, rng, { height: stall ? 2.6 + rng.next() * 0.5 : 1.3 }, () => {
          const g = new THREE.Group();
          const color = rng.pick(['#ff5a5f', '#3fa7ff', '#b36bff', '#4cd964']);
          const tent = mesh(new THREE.ConeGeometry(2, 2.6, 8), toonUnique(color));
          tent.position.y = 1.3;
          const flag = mesh(new THREE.ConeGeometry(0.25, 0.6, 4), toon('#ffd23f'));
          flag.position.y = 2.9;
          g.add(tent, flag);
          return g;
        });
      }
      if (r < 0.42) {
        const bits = [...PROPS.park.filter((k) => /bench|trash|flower/.test(k)), 'kaykit-city/streetlight'];
        const key = bits[Math.floor(rng.next() * bits.length)]!;
        return deco([key], rng, key.includes('streetlight') ? { height: 4.2 } : key.includes('flower') ? { height: 1.2 } : { height: 0.7 }, () => new THREE.Group());
      }
      if (r < 0.65) {
        const g = new THREE.Group();
        const balloon = mesh(new THREE.SphereGeometry(0.6, 12, 10), toonUnique(rng.pick(['#ff5a5f', '#ffd23f', '#3fd0ff', '#ff6fb5', '#4cd964'])));
        balloon.position.y = 4 + rng.next() * 2;
        balloon.scale.y = 1.2;
        const string = mesh(new THREE.CylinderGeometry(0.02, 0.02, balloon.position.y), toon('#ffffff'), { cast: false });
        string.position.y = balloon.position.y / 2;
        g.add(balloon, string);
        this.balloons.push(balloon);
        return g;
      }
      return deco([...PROPS.park.filter((k) => /tree/i.test(k)), ...PROPS.trees.slice(0, 4)], rng, { height: 3.5 + rng.next() * 2 }, () => palmTree(rng, 0.8 + rng.next() * 0.4));
    }, 3, (x, z) => coasterPts.some((p) => Math.hypot(p.x - x, p.z - z) < 4.5));
    this.confetti = new Particles('leaf', 70, { cx: (minX + maxX) / 2, cz: (minZ + maxZ) / 2, w: maxX - minX + 20, d: maxZ - minZ + 20, h: 14 }, '#ff6fb5');
    this.group.add(this.confetti.mesh);
    // Entrada do parque junto à partida e moinhos de minigolfe.
    const start = getSpace(board, board.startId);
    const entrance = prop('kaykit-platformer/arch_wide_red', { width: 9 });
    if (entrance) {
      // À frente da praça, entre as folhas do labirinto e dos doces, para se entrar a olhar para o carrossel.
      const z = start.z + 20;
      if (segmentsOf(board).every(([ax, az, bx, bz]) => distToSegment(start.x, z, ax, az, bx, bz) > 6.5)) entrance.position.set(start.x, 0, z);
      else {
        const o = behind(board, start, (minX + maxX) / 2, (minZ + maxZ) / 2, 5);
        entrance.position.set(start.x + o.x * 5, 0, start.z + o.y * 5);
        entrance.rotation.y = Math.atan2(o.x, o.y);
      }
      this.group.add(entrance);
    }
    [[maxX + 14, minZ + 6], [minX - 14, maxZ - 6]].forEach(([x, z], i) => {
      const w = prop(i ? 'kaykit-medieval/building_windmill_red' : 'kaykit-medieval/building_windmill_yellow', { height: 6 });
      if (!w) return;
      w.position.set(x!, 0, z!);
      w.rotation.y = i * 2;
      this.group.add(w);
    });
    scene.add(this.group);
  }

  /** A roda gira mais depressa quando muda as pessoas de sítio. */
  spinWheel(): void {
    this.wheelSpeed = 2.5;
  }

  setFlags(): void {}

  update(dt: number, time: number): void {
    this.wheel.rotation.z += this.wheelSpeed * dt;
    for (const c of this.cabins) c.rotation.z = -this.wheel.rotation.z;
    this.wheelSpeed += (0.15 - this.wheelSpeed) * damp(0.8, dt);
    this.carousel.rotation.y += dt * 0.6;
    this.horses.forEach((h, i) => (h.position.y = 1.2 + Math.sin(time * 2.4 + (i % 2) * Math.PI) * 0.25));
    this.confetti?.update(dt, time);
    this.balloons.forEach((b, i) => (b.position.x = Math.sin(time * 1.2 + i) * 0.2));
  }
}

// ── Cidade ────────────────────────────────────────────────

class CityTheme implements BoardTheme {
  readonly group = new THREE.Group();
  readonly bounds;
  private readonly lights: { gate: Board['gates'][number]; red: THREE.MeshToonMaterial; green: THREE.MeshToonMaterial }[] = [];
  private readonly neon: THREE.MeshToonMaterial[] = [];
  private readonly atom = new THREE.Group();

  constructor(board: Board, scene: THREE.Scene) {
    this.bounds = boundsOf(board.spaces);
    const { minX, maxX, minZ, maxZ } = this.bounds;
    const cx = (minX + maxX) / 2;
    const cz = (minZ + maxZ) / 2;

    // Céu ao entardecer e luz de cidade
    scene.background = new THREE.Color('#231a4d');
    scene.fog = new THREE.Fog('#231a4d', 90, 220);
    scene.add(new THREE.HemisphereLight('#a99bff', '#2a2440', 1.4));
    const moon = new THREE.DirectionalLight('#ffe6c4', 1.9);
    moon.position.set(-30, 60, 30);
    moon.castShadow = true;
    moon.shadow.mapSize.set(2048, 2048);
    Object.assign(moon.shadow.camera, { left: -60, right: 60, top: 60, bottom: -60, near: 1, far: 200 });
    scene.add(moon);

    const ground = mesh(new THREE.PlaneGeometry(260, 220), toon('#3a3550'), { cast: false, receive: true });
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.02;
    this.group.add(ground);
    const RX = (maxX - minX) / 2 + 38;
    const RZ = (maxZ - minZ) / 2 + 36;
    // Arranha-céus à volta (atrás e dos lados): a cidade continua, sem horizonte vazio.
    skylineWall(this.group, (minX + maxX) / 2, (minZ + maxZ) / 2, RX, RZ, 55);
    // Passeios por baixo das ruas e estradas
    addPathStrips(board, this.group, () => ({ width: 4.2, height: 0.06, color: '#8d8aa0', y: 0.0 }));
    addPathStrips(board, this.group, () => ({ width: 2.8, height: 0.08, color: '#26232f', y: 0.02 }));
    // Riscas no meio das estradas
    for (const [ax, az, bx, bz] of segmentsOf(board)) {
      const len = Math.hypot(bx - ax, bz - az);
      for (let d = 0.6; d < len - 0.6; d += 1.6) {
        const f = d / len;
        const dash = mesh(new THREE.BoxGeometry(0.12, 0.02, 0.7), toon('#ffd23f'), { cast: false });
        dash.position.set(ax + (bx - ax) * f, 0.07, az + (bz - az) * f);
        dash.rotation.y = Math.atan2(bx - ax, bz - az);
        this.group.add(dash);
      }
    }

    // Prédios: grelha à volta e dentro dos quarteirões, longe das ruas
    const segs = segmentsOf(board);
    const frontage = [...board.shops.map((sh) => getSpace(board, sh.spaceId)), ...board.spaces.filter((s) => s.zone === 'metro')];
    // As casas e os sítios onde vão ficar a loja ou a boca do metro.
    const doors = frontage.map((s) => {
      const out = squareOut(board, s, 3.6);
      return { x: s.x + out.x * 3.6, z: s.z + out.y * 3.6 };
    });
    const avoid: { x: number; z: number }[] = [...frontage, ...doors, ...interactiveSpaces(board)];
    const rng = createRng(4242);
    const windowTex = (hue: number) =>
      canvasTexture(64, (ctx, s) => {
        ctx.fillStyle = '#1a1626';
        ctx.fillRect(0, 0, s, s);
        for (let y = 4; y < s; y += 10)
          for (let x = 4; x < s; x += 10) {
            const lit = Math.random() < 0.55;
            ctx.fillStyle = lit ? `hsl(${hue}, 90%, ${60 + Math.random() * 20}%)` : '#2c2840';
            ctx.fillRect(x, y, 6, 6);
          }
      });
    const texes = [45, 190, 300, 30].map(windowTex);
    for (let x = minX - 18; x <= maxX + 18; x += 6) {
      for (let z = minZ - 18; z <= maxZ + 18; z += 6) {
        const px = x + (rng.next() - 0.5) * 1.5;
        const pz = z + (rng.next() - 0.5) * 1.5;
        if (!segs.every(([ax, az, bx, bz]) => distToSegment(px, pz, ax, az, bx, bz) > 4.6)) continue;
        if (avoid.some((s) => Math.hypot(s.x - px, s.z - pz) < 6)) continue;
        if (((px - cx) / (RX - 10)) ** 2 + ((pz - cz) / (RZ - 10)) ** 2 > 1) continue; // já dentro dos arranha-céus do fundo
        const inside = px > minX && px < maxX && pz > minZ && pz < maxZ;
        if (inside && rng.next() < 0.8) {
          const b = pickProp(PROPS.buildings, rng.next(), { width: 4.4 });
          if (b) {
            b.position.set(px, 0, pz);
            b.rotation.y = Math.floor(rng.next() * 4) * (Math.PI / 2);
            b.userData.deco = true; // fica transparente se tapar uma personagem
            this.group.add(b);
            continue;
          }
        }
        // À frente de uma rua (a câmara está em +Z) só prédios baixos, para não a taparem.
        const cap = Math.min(22, ...board.spaces.filter((s) => Math.abs(s.x - px) < 5 && s.z < pz).map((s) => (pz - s.z - 2) * 1.3));
        const h = Math.max(3, Math.min(cap, inside ? 3 + rng.next() * 7 : 6 + rng.next() * 16));
        const tex = texes[Math.floor(rng.next() * texes.length)]!.clone();
        tex.needsUpdate = true;
        tex.repeat.set(1, Math.max(1, Math.round(h / 4)));
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        const mat = toonUnique('#ffffff', { map: tex, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.55 });
        // Telhado liso (com a textura das janelas parecia ter janelas no teto).
        const roof = toon('#2a2638');
        const bld = mesh(new THREE.BoxGeometry(4.2, h, 4.2), [mat, mat, roof, roof, mat, mat], { receive: true });
        bld.position.set(px, h / 2, pz);
        bld.userData.deco = true; // fica transparente se tapar uma personagem
        this.group.add(bld);
        if (rng.next() < 0.3) {
          const color = ['#ff3bd4', '#3fd0ff', '#ffd23f', '#4cd964'][Math.floor(rng.next() * 4)]!;
          const nm = toonUnique(color, { emissive: color, emissiveIntensity: 1.2 });
          this.neon.push(nm);
          const sign = mesh(new THREE.BoxGeometry(3, 0.5, 0.15), nm, { cast: false });
          // O letreiro vai com o prédio (fica transparente com ele).
          sign.position.set(0, h / 2 + 0.5, 2.1);
          bld.add(sign);
        }
      }
    }

    // Semáforos nos portões
    for (const gate of board.gates.filter((g) => !g.lever)) {
      const from = getSpace(board, gate.from);
      const to = getSpace(board, gate.to);
      const dir = new THREE.Vector2(to.x - from.x, to.z - from.z).normalize();
      const pole = new THREE.Group();
      const post = mesh(new THREE.CylinderGeometry(0.1, 0.1, 3.2), toon('#2b2b38'));
      post.position.y = 1.6;
      const box = mesh(new THREE.BoxGeometry(0.5, 1.1, 0.4), toon('#1b1b24'));
      box.position.y = 3.3;
      const red = toonUnique('#ff3b5c', { emissive: '#ff3b5c', emissiveIntensity: 1 });
      const green = toonUnique('#4cd964', { emissive: '#4cd964', emissiveIntensity: 1 });
      const r = mesh(new THREE.SphereGeometry(0.16, 10, 8), red, { cast: false });
      r.position.set(0, 3.55, 0.22);
      const gr = mesh(new THREE.SphereGeometry(0.16, 10, 8), green, { cast: false });
      gr.position.set(0, 3.05, 0.22);
      pole.add(post, box, r, gr);
      pole.position.set(from.x + dir.x * 1.6 + dir.y * 1.6, 0, from.z + dir.y * 1.6 - dir.x * 1.6);
      pole.rotation.y = Math.atan2(-dir.x, -dir.y);
      this.group.add(pole);
      this.lights.push({ gate, red, green });
    }

    // Estações de metro
    for (const s of board.spaces.filter((sp) => sp.zone === 'metro')) {
      const out = squareOut(board, s, 3.6);
      const st = new THREE.Group();
      // Boca do metro: muretes de três lados e degraus a descer lá para dentro.
      const wall = toon('#8d8aa0');
      for (const [w, d, x, z] of [[2.8, 0.2, 0, -1.3], [0.2, 2.6, -1.3, 0], [0.2, 2.6, 1.3, 0]] as const) {
        const m = mesh(new THREE.BoxGeometry(w, 0.95, d), wall, { receive: true });
        m.position.set(x, 0.47, z);
        st.add(m);
      }
      for (let i = 0; i < 5; i++) {
        const h = 0.6 - i * 0.12;
        const step = mesh(new THREE.BoxGeometry(2.4, h, 0.5), toon(['#b9b4d0', '#9c96b8', '#7c769c', '#5c567c', '#3a3558'][i]!), { receive: true });
        step.position.set(0, h / 2, 1 - i * 0.5);
        st.add(step);
        // Fita de luz na borda de cada degrau, para se ver a escada a descer.
        const edge = mesh(new THREE.BoxGeometry(2.3, 0.05, 0.06), toon('#ffd23f'), { cast: false });
        edge.position.set(0, h + 0.01, 1.21 - i * 0.5);
        st.add(edge);
      }
      const neon = toonUnique('#3fd0ff', { emissive: '#3fd0ff', emissiveIntensity: 1.2 });
      this.neon.push(neon);
      for (const x of [-1.3, 1.3]) {
        const p = mesh(new THREE.BoxGeometry(0.16, 2.3, 0.16), toon('#2b2440'));
        p.position.set(x, 1.15, -1.3);
        st.add(p);
      }
      const beam = mesh(new THREE.BoxGeometry(2.9, 0.35, 0.2), neon, { cast: false });
      beam.position.set(0, 2.4, -1.3);
      const sign = textSprite('Ⓜ️', { height: 1, inWorld: true });
      sign.position.set(0, 3.2, -1.3);
      st.add(beam, sign);
      st.position.set(s.x + out.x * 3.6, 0, s.z + out.y * 3.6);
      st.userData.solid = true;
      st.rotation.y = Math.atan2(-out.x, -out.y);
      this.group.add(st);
    }

    // Monumento no meio da rotunda: relvado redondo, pedestal e um átomo de néon a rodar.
    const plaza = board.spaces.filter((s) => s.zone === 'plaza');
    if (plaza.length) {
      const p = boundsOf(plaza);
      const m = new THREE.Group();
      m.userData.solid = true;
      m.position.set((p.minX + p.maxX) / 2, 0, (p.minZ + p.maxZ) / 2);
      const r = (p.maxX - p.minX) / 2 - 2.6;
      const lawn = mesh(new THREE.CylinderGeometry(r, r, 0.14, 40), toon('#3f7d4a'), { cast: false, receive: true });
      lawn.position.y = 0.07;
      const kerb = mesh(new THREE.TorusGeometry(r, 0.14, 6, 48), toon('#b9b6c8'));
      kerb.rotation.x = Math.PI / 2;
      kerb.position.y = 0.12;
      m.add(lawn, kerb);
      for (const [w, h, y] of [[2, 0.4, 0.3], [1.5, 0.5, 0.7], [0.7, 1.4, 1.6]] as const) {
        const block = mesh(new THREE.CylinderGeometry(w * 0.92, w, h, 8), toon('#8d8aa0'), { receive: true });
        block.position.y = y;
        m.add(block);
      }
      this.atom.position.y = 4;
      ['#ff3bd4', '#3fd0ff', '#ffd23f'].forEach((color, i) => {
        const nm = toonUnique(color, { emissive: color, emissiveIntensity: 1.2 });
        this.neon.push(nm);
        const ring = mesh(new THREE.TorusGeometry(1.6, 0.09, 8, 40), nm, { cast: false });
        ring.rotation.set(Math.PI / 2, (i * Math.PI) / 3, 0);
        this.atom.add(ring);
      });
      this.atom.add(mesh(new THREE.SphereGeometry(0.45, 16, 12), toonUnique('#ffffff', { emissive: '#ffffff', emissiveIntensity: 0.6 }), { cast: false }));
      m.add(this.atom);
      this.group.add(m);
    }

    // Lojas com letreiro néon
    for (const shop of board.shops) {
      const s = getSpace(board, shop.spaceId);
      const out = squareOut(board, s, 3.4);
      const building = shopBuilding(shop.kind, shop.name, true);
      building.position.set(s.x + out.x * 3.4, 0, s.z + out.y * 3.4);
      building.userData.solid = true;
      building.rotation.y = Math.atan2(-out.x, -out.y);
      this.group.add(building);
    }

    // Candeeiros, carros estacionados, bancos e pormenores ao longo das ruas.
    const srng = createRng(77);
    const ring = boundsOf(plaza.length ? plaza : [getSpace(board, board.startId)]);
    const roundabout = new THREE.Vector2((ring.minX + ring.maxX) / 2, (ring.minZ + ring.maxZ) / 2);
    segs.forEach(([ax, az, bx, bz], i) => {
      if (i % 2) return;
      const len = Math.hypot(bx - ax, bz - az) || 1;
      const nx = -(bz - az) / len;
      const nz = (bx - ax) / len;
      const side = srng.next() < 0.5 ? -1 : 1;
      const mx = (ax + bx) / 2 + nx * 2.3 * side;
      const mz = (az + bz) / 2 + nz * 2.3 * side;
      if (avoid.some((sp) => Math.hypot(sp.x - mx, sp.z - mz) < 4.5)) return;
      if (Math.hypot(mx - roundabout.x, mz - roundabout.y) < 6) return;
      if (segs.some((q) => distToSegment(mx, mz, ...q) < 2.2)) return; // em cima da rua do lado, num cruzamento
      const r = srng.next();
      const key = r < 0.4 ? 'kaykit-city/streetlight' : r < 0.65 ? PROPS.cars[Math.floor(srng.next() * PROPS.cars.length)]! : r < 0.8 ? 'kaykit-city/bench' : r < 0.9 ? 'kaykit-city/firehydrant' : 'kaykit-city/dumpster';
      const size = key.includes('streetlight') ? { height: 4.4 } : key.includes('car') ? { width: 2.6 } : key.includes('bench') ? { width: 1.8 } : key.includes('hydrant') ? { height: 0.8 } : { width: 1.6 };
      const o = prop(key, size);
      if (!o) return;
      o.position.set(mx, 0, mz);
      o.rotation.y = Math.atan2(bx - ax, bz - az) + (key.includes('car') ? 0 : side > 0 ? Math.PI / 2 : -Math.PI / 2);
      this.group.add(o);
    });
    // Candeeiros: ao lado das casas e altos (por cima das casas queimavam os dados, que flutuam ali perto).
    for (let i = 0; i < 6; i++) {
      const s = board.spaces[Math.floor((i / 6) * board.spaces.length)]!;
      const lamp = new THREE.PointLight('#ffd9a0', 22, 22);
      const away = new THREE.Vector2(s.x - (this.bounds.minX + this.bounds.maxX) / 2, s.z - (this.bounds.minZ + this.bounds.maxZ) / 2);
      if (away.lengthSq() < 0.01) away.set(1, 0);
      away.normalize().multiplyScalar(3.5);
      lamp.position.set(s.x + away.x, 8, s.z + away.y);
      this.group.add(lamp);
    }
    scene.add(this.group);
  }

  setFlags(flags: Record<string, boolean>): void {
    for (const l of this.lights) {
      const open = (flags[l.gate.flag] ?? false) === l.gate.openWhen;
      l.green.emissiveIntensity = open ? 1.6 : 0.05;
      l.red.emissiveIntensity = open ? 0.05 : 1.6;
    }
  }

  update(_dt: number, time: number): void {
    this.atom.rotation.y = time * 0.5;
    this.neon.forEach((m, i) => (m.emissiveIntensity = 1 + Math.sin(time * 3 + i) * 0.3 + (Math.sin(time * 17 + i * 5) > 0.97 ? -0.8 : 0)));
  }
}
