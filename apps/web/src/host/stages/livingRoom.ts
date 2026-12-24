/**
 * Sala de estar do ecrã inicial: parquet e paredes de papel com lambrim. Na parede de trás, o
 * sofá cinzento com três quadros em fila por cima, uma estante alta e a lareira de pedra
 * acesa (com faúlhas); à frente, a mesa de centro, duas cadeiras-ovo, um monte de almofadas e um
 * puff, plantas e a televisão de tubo onde passa o menu dos jogos. Os modelos são da KayKit (a TV
 * do Sketchfab, ver docs/ASSETS.md); a lareira, o quadro do QR e o móvel da TV são do Blender
 * (blender/modelos/sala.py). Sem a TV, fica uma TV plana feita à mão (o menu tem de passar nalgum lado).
 *
 * Cabem 10 jogadores, cada um no seu sítio e a fazer alguma coisa: três no sofá, dois nas
 * cadeiras-ovo, dois no chão, um à estante, um a aquecer as mãos à lareira e um a beber.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { CharacterAnim } from '../three/CharacterModel';
import { canvasTexture, mesh, toon, toonUnique } from '../three/materials';
import { PROPS, kit, model, prop } from '../three/props';
import { CrtScreen } from './crtScreen';

/** Lugares por ordem de chegada: posição, para onde olha e o que está a fazer. */
export const ROOM_SEATS: { x: number; z: number; yaw: number; y?: number; anim: CharacterAnim }[] = [
  // Sofá principal (3 lugares): o lugar 1 (centro) é a referência; 2 e 3 são os lados.
  { x: 0, z: -5.55, yaw: 0, y: 0.66, anim: 'sit' },
  { x: -1.25, z: -5.55, yaw: 0, y: 0.66, anim: 'sit' },
  { x: 1.25, z: -5.55, yaw: 0, y: 0.66, anim: 'sit' },
  // Cadeirões (um de cada lado), virados para a mesa de centro.
  { x: -3.5, z: -3.05, yaw: 1.05, y: 0.62, anim: 'sit' },
  { x: 3.5, z: -3.05, yaw: -1.05, y: 0.62, anim: 'sit' },
  // Pufes no chão, à frente da mesa.
  { x: -1.7, z: -1.15, yaw: 0.3, y: 0.32, anim: 'sit' },
  { x: 2.1, z: -1.15, yaw: -0.3, y: 0.32, anim: 'sit' },
  // De pé, a mexer nas mãos: um ao lado do cadeirão esquerdo, um à frente da lareira (virado para
  // a câmara) e um no canto direito.
  { x: -3.9, z: -2.25, yaw: 0.25, y: 0, anim: 'fiddle' },
  { x: 6.8, z: -6.6, yaw: -0.47, y: 0, anim: 'fiddle' },
  { x: 6.0, z: -3.5, yaw: -1.0, y: 0, anim: 'fiddle' },
];

/** Modelos usados na sala (carregar antes de a montar). */
export const ROOM_PROPS: readonly string[] = [
  // A TV de tubo (o menu dos jogos passa no vidro dela).
  'crt-tv/crt-tv',
  // Do Blender: lareira, quadro do QR e móvel da TV.
  kit('sala'),
  // KayKit (CC0): mobília, quadros, plantas, tapetes, estantes, caneca e pufes.
  'kaykit-furniture/couch_pillows',
  'kaykit-furniture/armchair_pillows',
  'kaykit-furniture/table_low',
  'kaykit-furniture/lamp_standing',
  'kaykit-furniture/cactus_medium_A',
  'kaykit-furniture/cactus_medium_B',
  'kaykit-furniture/shelf_B_large_decorated',
  'kaykit-furniture/book_set',
  'kaykit-mixed2/frame_A_large',
  'kaykit-mixed2/frame_B_large',
  'kaykit-furniture/cabinet_medium_decorated',
  'kaykit-holiday/hot_chocolate_decorated',
  'kaykit-holiday/footstool_red',
  'kaykit-holiday/footstool_green',
  // Não é da sala: a moeda que cai no ecrã de resultados (ResultsStage), carregada aqui no arranque.
  'kaykit-boardgame/coin_gold',
  // Também não: o dado da montra (ShowcaseStage) e do tabuleiro, os acessórios das personagens e o
  // microfone e o laço do narrador.
  kit('dado'),
  kit('acessorios'),
  kit('narrador'),
  // Os pódios (resultados e fim da festa) e a ilha da montra, com palmeiras da Kenney.
  kit('resultados'),
  ...PROPS.palms,
];

/** Parede de trás (face da frente do lambrim): onde se encostam estantes, quadros e a lareira. */
const WALL_Z = -8.96;

/**
 * Moldura da KayKit (Mixed Bag 2) com uma pintura nossa no lugar da imagem de exemplo
 * (o material «placeholder» do modelo).
 */
function framed(key: string, height: number, painting: THREE.Texture): THREE.Group | null {
  const f = prop(key, { height });
  if (!f) return null;
  painting.flipY = false; // UVs do glTF
  const mat = toonUnique('#ffffff', { map: painting });
  f.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    if (Array.isArray(m.material)) m.material = m.material.map((x) => (x.name === 'placeholder' ? mat : x));
    else if (m.material.name === 'placeholder') m.material = mat;
  });
  return f;
}

/** Pintura: campo com colinas, casinha, árvore e sol. */
function landscapePainting(): THREE.CanvasTexture {
  return canvasTexture(512, (ctx, s) => {
    const sky = ctx.createLinearGradient(0, 0, 0, s * 0.6);
    sky.addColorStop(0, '#7cc6ff');
    sky.addColorStop(1, '#ffe2b0');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath();
    ctx.arc(s * 0.78, s * 0.22, s * 0.09, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    for (const [x, y, r] of [[0.2, 0.18, 0.06], [0.28, 0.16, 0.07], [0.36, 0.19, 0.05]] as const) {
      ctx.beginPath();
      ctx.arc(s * x, s * y, s * r, 0, Math.PI * 2);
      ctx.fill();
    }
    const hill = (color: string, y: number, amp: number, ph: number) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, s);
      for (let x = 0; x <= s; x += 8) ctx.lineTo(x, s * y + Math.sin(x / s * Math.PI * 2 + ph) * s * amp);
      ctx.lineTo(s, s);
      ctx.fill();
    };
    hill('#6cc06a', 0.6, 0.05, 0.5);
    hill('#4fa356', 0.72, 0.04, 2.2);
    // Casinha
    ctx.fillStyle = '#fff4e0';
    ctx.fillRect(s * 0.2, s * 0.52, s * 0.18, s * 0.14);
    ctx.fillStyle = '#d9534f';
    ctx.beginPath();
    ctx.moveTo(s * 0.18, s * 0.53);
    ctx.lineTo(s * 0.29, s * 0.43);
    ctx.lineTo(s * 0.4, s * 0.53);
    ctx.fill();
    ctx.fillStyle = '#7a4f28';
    ctx.fillRect(s * 0.27, s * 0.59, s * 0.04, s * 0.07);
    // Árvore
    ctx.fillStyle = '#7a4f28';
    ctx.fillRect(s * 0.66, s * 0.5, s * 0.03, s * 0.14);
    ctx.fillStyle = '#3f8f45';
    ctx.beginPath();
    ctx.arc(s * 0.675, s * 0.47, s * 0.08, 0, Math.PI * 2);
    ctx.fill();
  });
}

/** Pintura: jarra com flores, fundo azul. */
function flowersPainting(): THREE.CanvasTexture {
  return canvasTexture(512, (ctx, s) => {
    ctx.fillStyle = '#3f6fb5';
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#5a86c9';
    ctx.fillRect(0, s * 0.7, s, s * 0.3);
    ctx.strokeStyle = '#3f8f45';
    ctx.lineWidth = s * 0.015;
    const heads: [number, number, string][] = [[0.35, 0.3, '#ff6fb5'], [0.5, 0.22, '#ffd23f'], [0.65, 0.32, '#ff7a3c'], [0.42, 0.42, '#ffffff'], [0.58, 0.44, '#b36bff']];
    for (const [x, y] of heads) {
      ctx.beginPath();
      ctx.moveTo(s * 0.5, s * 0.62);
      ctx.quadraticCurveTo(s * (0.5 + (x - 0.5) * 0.3), s * 0.5, s * x, s * y);
      ctx.stroke();
    }
    for (const [x, y, c] of heads) {
      ctx.fillStyle = c;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(s * x + Math.cos(a) * s * 0.035, s * y + Math.sin(a) * s * 0.035, s * 0.03, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#ffe9a8';
      ctx.beginPath();
      ctx.arc(s * x, s * y, s * 0.022, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#f2c14e';
    ctx.beginPath();
    ctx.moveTo(s * 0.4, s * 0.6);
    ctx.lineTo(s * 0.6, s * 0.6);
    ctx.lineTo(s * 0.57, s * 0.8);
    ctx.lineTo(s * 0.43, s * 0.8);
    ctx.fill();
  });
}

/** Põe `o` em (x, y) com as costas encostadas à parede de trás. */
function againstWall(g: THREE.Object3D, o: THREE.Object3D | null, x: number, y: number): THREE.Object3D | null {
  if (!o) return null;
  o.position.set(x, y, 0);
  o.updateMatrixWorld(true);
  o.position.z = WALL_Z - new THREE.Box3().setFromObject(o).min.z;
  g.add(o);
  return o;
}

/** Televisão (canto da frente, à direita, virada para o sofá): onde aparece o menu dos jogos. */
const TV = { x: 6.6, z: -1.2, y: 2.0 };
const TV_YAW = Math.atan2(0 - TV.x, -6.5 - TV.z);
/**
 * Vista da câmara de frente para o ecrã da televisão (o ecrã enche quase toda a altura do jogo).
 * Acertada quando a sala é montada, conforme o tamanho do ecrã da TV.
 */
export const TV_VIEW = {
  pos: new THREE.Vector3(TV.x + Math.sin(TV_YAW) * 3.95, TV.y + 0.05, TV.z + Math.cos(TV_YAW) * 3.95),
  look: new THREE.Vector3(TV.x, TV.y, TV.z),
};
/** Abertura vertical da câmara da sala (ShowcaseStage) e quanto da altura o ecrã da TV ocupa. */
const ROOM_FOV = 40;
const TV_FILL = 0.86;

export interface LivingRoom {
  group: THREE.Group;
  /** Ecrã da televisão (desligado até se ir para o menu dos jogos). */
  tv: CrtScreen;
  /** Quadro do QR de entrada em cima da mesa (escondido até receber a imagem). */
  qr: { group: THREE.Object3D; setImage(src: HTMLCanvasElement): void };
  update(time: number): void;
}

// ── Texturas ──────────────────────────────────────────────

function rand(seed: number): () => number {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

/** Soalho: tábuas compridas desencontradas, com veios e nós. */
function planks(): THREE.CanvasTexture {
  const r = rand(7);
  const t = canvasTexture(512, (ctx, s) => {
    const rows = 8;
    const h = s / rows;
    for (let row = 0; row < rows; row++) {
      let x = -r() * s * 0.5;
      while (x < s) {
        const w = s * (0.35 + r() * 0.4);
        const tone = 0.85 + r() * 0.25;
        ctx.fillStyle = `rgb(${Math.round(196 * tone)},${Math.round(138 * tone)},${Math.round(84 * tone)})`;
        ctx.fillRect(x, row * h, w, h);
        // Veios
        ctx.strokeStyle = `rgba(110,62,28,${0.18 + r() * 0.15})`;
        ctx.lineWidth = 1.5;
        for (let k = 0; k < 5; k++) {
          const y0 = row * h + 6 + r() * (h - 12);
          ctx.beginPath();
          ctx.moveTo(x, y0);
          ctx.bezierCurveTo(x + w * 0.3, y0 + (r() - 0.5) * 8, x + w * 0.7, y0 + (r() - 0.5) * 8, x + w, y0 + (r() - 0.5) * 4);
          ctx.stroke();
        }
        if (r() < 0.35) {
          ctx.fillStyle = 'rgba(90,50,20,0.45)';
          ctx.beginPath();
          ctx.ellipse(x + w * r(), row * h + h / 2, 5, 3, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = 'rgba(70,40,18,0.7)';
        ctx.fillRect(x, row * h, 2, h);
        x += w;
      }
      ctx.fillStyle = 'rgba(70,40,18,0.7)';
      ctx.fillRect(0, row * h + h - 2, s, 2);
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(3.5, 2.5);
  return t;
}

/** Papel de parede verde-salva: riscas largas em dois tons com um losango creme pequeno. */
function wallpaper(): THREE.CanvasTexture {
  return canvasTexture(128, (ctx, s) => {
    ctx.fillStyle = '#8fc4a9';
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#9dceb4';
    ctx.fillRect(0, 0, s / 2, s);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(s / 2 - 2, 0, 2, s);
    ctx.fillRect(s - 2, 0, 2, s);
    ctx.fillStyle = 'rgba(255,246,225,0.55)';
    for (const [x, y] of [[s / 4, s / 4], [(3 * s) / 4, (3 * s) / 4]] as const) {
      ctx.beginPath();
      ctx.moveTo(x, y - 7);
      ctx.lineTo(x + 5, y);
      ctx.lineTo(x, y + 7);
      ctx.lineTo(x - 5, y);
      ctx.fill();
    }
  });
}

/** Lambrim creme: um painel almofadado com sombra em baixo e luz em cima. */
function wainscot(): THREE.CanvasTexture {
  return canvasTexture(128, (ctx, s) => {
    ctx.fillStyle = '#f2e6cf';
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#e8d9bc';
    ctx.fillRect(14, 16, s - 28, s - 32);
    ctx.strokeStyle = 'rgba(150,120,80,0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(14, s - 16);
    ctx.lineTo(s - 14, s - 16);
    ctx.lineTo(s - 14, 16);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.beginPath();
    ctx.moveTo(14, s - 16);
    ctx.lineTo(14, 16);
    ctx.lineTo(s - 14, 16);
    ctx.stroke();
  });
}

/** Material com `tex` repetida `rx`×`ry` (cada parede tem o seu, para os motivos não esticarem). */
function tiled(tex: THREE.CanvasTexture, rx: number, ry: number): THREE.MeshToonMaterial {
  const t = tex.clone();
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.needsUpdate = true;
  return toonUnique('#ffffff', { map: t });
}

/**
 * Paredes: papel de parede em cima, lambrim de painéis em baixo, com rodapé, régua (por cima do
 * lambrim) e sanca (no teto) a fechar as juntas. Peças inteiras, sem emendas à vista.
 */
function buildDrawnWalls(g: THREE.Group): void {
  const H = 9.2; // altura da parede
  const LOW = 2.3; // altura do lambrim
  const paperTex = wallpaper();
  const woodTex = wainscot();
  const trim = toon('#fbf4e6');
  const base = toon('#6e4a2c');
  // Uma parede de comprimento `len`; `inward` aponta para dentro da sala (só muda a espessura das molduras).
  const wall = (len: number, along: 'x' | 'z', pos: THREE.Vector3, inward: number) => {
    const box = (w: number, h: number, d: number) =>
      along === 'x' ? new THREE.BoxGeometry(w, h, d) : new THREE.BoxGeometry(d, h, w);
    const at = (m: THREE.Mesh, y: number, out: number) => {
      m.position.copy(pos);
      m.position.y = y;
      if (along === 'x') m.position.z += inward * out;
      else m.position.x += inward * out;
      g.add(m);
    };
    // Papel (0.4 de espessura) e lambrim 0.05 mais à frente: a face do lambrim é a WALL_Z.
    at(mesh(box(len, H - LOW, 0.4), tiled(paperTex, len / 2.2, (H - LOW) / 2.2), { cast: false, receive: true }), LOW + (H - LOW) / 2, 0);
    at(mesh(box(len, LOW, 0.45), tiled(woodTex, len / 1.6, 1), { cast: false, receive: true }), LOW / 2, 0.025);
    at(mesh(box(len, 0.16, 0.52), trim, { cast: false, receive: true }), LOW + 0.04, 0.06); // régua
    at(mesh(box(len, 0.36, 0.52), base, { cast: false, receive: true }), 0.18, 0.06); // rodapé
    at(mesh(box(len, 0.3, 0.6), trim, { cast: false, receive: true }), H - 0.15, 0.1); // sanca
  };
  // Trás e frente: a da frente só se vê ao olhar para a TV; sem ela via-se o fundo roxo.
  wall(28, 'x', new THREE.Vector3(0, 0, -9.2), 1);
  wall(28, 'x', new THREE.Vector3(0, 0, 9.2), -1);
  for (const sx of [-1, 1]) wall(20, 'z', new THREE.Vector3(sx * 13.8, 0, -1), -sx);
}

function soft(): THREE.CanvasTexture {
  return canvasTexture(64, (ctx, s) => {
    const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
  });
}

const rbox = (w: number, h: number, d: number, r = 0.18) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2, h / 2, d / 2) * 0.98);

function place(g: THREE.Object3D, o: THREE.Object3D | null, x: number, y: number, z: number, ry = 0): THREE.Object3D | null {
  if (!o) return null;
  o.position.set(x, y, z);
  o.rotation.y = ry;
  g.add(o);
  return o;
}

/**
 * Pose sentada das personagens (animação «Sit_Floor_Idle», medida nos modelos KayKit): o rabo fica à
 * altura da raiz, as costas ≈ 0.45 atrás e os ombros ≈ 0.6 para cada lado.
 */
const SIT = { back: 0.47, half: 0.62, chest: 0.45 };

/**
 * Acerta um lugar sentado em cima de `model`, com raios: o rabo assenta na superfície, as costas
 * encostam ao encosto (sem entrar nele) e, entre dois braços, fica ao meio. `sink` afunda um
 * bocadinho (almofadas moles). O modelo já tem de estar no sítio (com a matriz atualizada).
 */
function fitSeat(seat: (typeof ROOM_SEATS)[number], model: THREE.Object3D, sink = 0, ceil = 0.7): void {
  const ray = new THREE.Raycaster();
  const fwd = new THREE.Vector3(Math.sin(seat.yaw), 0, Math.cos(seat.yaw));
  const side = new THREE.Vector3(fwd.z, 0, -fwd.x);
  // Os raios para baixo partem de `ceil` da altura do modelo (para não baterem no topo do encosto ou na cúpula da cadeira-ovo).
  const mb = new THREE.Box3().setFromObject(model);
  const top = mb.min.y + (mb.max.y - mb.min.y) * ceil + 0.01;
  const hit = (from: THREE.Vector3, dir: THREE.Vector3, far: number) => {
    ray.set(from, dir);
    ray.far = far;
    return ray.intersectObject(model, true)[0] ?? null;
  };
  const surface = () => hit(new THREE.Vector3(seat.x - fwd.x * 0.15, top, seat.z - fwd.z * 0.15), new THREE.Vector3(0, -1, 0), top + 1)?.point.y ?? 0;
  let y = surface();
  for (let i = 0; i < 3; i++) {
    const chest = new THREE.Vector3(seat.x, y + SIT.chest, seat.z);
    // Costas: encosta ao que estiver atrás (até 1.2), sem entrar.
    const b = hit(chest, fwd.clone().negate(), SIT.back + 1.2);
    if (b) {
      const shift = SIT.back + 0.03 - b.distance;
      seat.x += fwd.x * shift;
      seat.z += fwd.z * shift;
    }
    // Lados: entre dois braços fica ao meio; se só um estiver perto de mais, afasta-se dele.
    const l = hit(chest, side.clone().negate(), SIT.half + 0.6);
    const r = hit(chest, side, SIT.half + 0.6);
    let dx = 0;
    if (l && r) dx = (r.distance - l.distance) / 2;
    else if (l && l.distance < SIT.half) dx = SIT.half - l.distance;
    else if (r && r.distance < SIT.half) dx = r.distance - SIT.half;
    seat.x += side.x * dx;
    seat.z += side.z * dx;
    y = surface();
  }
  seat.y = y - sink;
}

// ── Sala ──────────────────────────────────────────────────

export function buildLivingRoom(scene: THREE.Scene): LivingRoom {
  const g = new THREE.Group();
  scene.background = new THREE.Color('#2a1f3d');
  scene.fog = null;
  const updaters: ((dt: number, time: number) => void)[] = [];

  // Luz de interior: ambiente quente, sol baixo a entrar pela janela, lareira e candeeiro.
  g.add(new THREE.HemisphereLight('#ffeedd', '#5a3a2a', 1.25));
  const sun = new THREE.DirectionalLight('#ffd9a8', 1.9);
  sun.position.set(-3, 11, -2);
  sun.target.position.set(1, 0, 2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera;
  sc.left = sc.bottom = -16;
  sc.right = sc.top = 16;
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.04;
  g.add(sun, sun.target);
  const fill = new THREE.DirectionalLight('#c9d4ff', 0.5);
  fill.position.set(6, 8, 12);
  g.add(fill);

  // ── Chão e paredes ──
  // Soalho e paredes desenhados à mão (peças inteiras: as paredes KayKit mostravam as emendas).
  const floor = mesh(new THREE.BoxGeometry(28, 0.3, 20), toonUnique('#ffffff', { map: planks() }), { cast: false, receive: true });
  floor.position.set(0, -0.15, -1);
  g.add(floor);
  buildDrawnWalls(g);

  // ── Disposição ──
  // Tudo à escala das personagens (2.3 de altura, ≈ 1.5 unidades por metro real): sofá encostado à
  // parede de trás com a mesa de centro à frente; cadeirões dos lados, virados para a mesa e para a
  // sala; estante e alvo de dardos à esquerda, estante baixa e lareira à direita; mesa dos petiscos
  // à esquerda, à frente; a TV no canto da frente, à direita, virada para o sofá.
  // Os lugares sentados acertam-se depois com `fitSeat` (rabo no assento, costas no encosto).

  // ── Sofá de 3 lugares (KayKit «couch_pillows») ──
  // Esticado na largura para caberem três personagens (são largas).
  const graySofa = prop('kaykit-furniture/couch_pillows', { height: 1.75 });
  const sofaSeats: THREE.Object3D[] = [];
  if (graySofa) {
    graySofa.scale.x *= 4.8 / Math.max(0.01, new THREE.Box3().setFromObject(graySofa).getSize(new THREE.Vector3()).x);
    graySofa.updateMatrixWorld(true);
    const sb = new THREE.Box3().setFromObject(graySofa);
    graySofa.position.set(0, 0, WALL_Z + 0.15 - sb.min.z);
    g.add(graySofa);
    const front = graySofa.position.z + sb.max.z;
    // Valores absolutos: a sala é montada de novo a cada lobby e o fitSeat mexe nestes lugares.
    [0, -1.25, 1.25].forEach((x, i) => Object.assign(ROOM_SEATS[i]!, { x, z: front - 0.45, yaw: 0 }));
    sofaSeats.push(graySofa, graySofa, graySofa);
  }
  const sofaFront = graySofa ? ROOM_SEATS[0]!.z + 0.45 : -5.6;

  // ── Por cima do sofá, em fila e ao centro: dois quadros e um espelho (KayKit Mixed Bag 2) ──
  // A base fica acima das cabeças de quem está sentado (≈ 2.7).
  const PIC_Y = 2.95;
  againstWall(g, framed('kaykit-mixed2/frame_A_large', 1.3, landscapePainting()), -1.75, PIC_Y);
  againstWall(g, framed('kaykit-mixed2/frame_B_large', 1.3, flowersPainting()), 1.75, PIC_Y);
  // Prateleira com livros e coisas por cima dos quadros.
  againstWall(g, prop('kaykit-furniture/shelf_B_large_decorated', { width: 2.4 }), 0, PIC_Y + 1.75);

  // ── Mesa de centro (KayKit «table_low») em cima de um tapete às riscas, com chocolate quente e livros ──
  const TABLE_Z = sofaFront + 2.0;
  const table = prop('kaykit-furniture/table_low', { width: 3.0 });
  place(g, table, 0, 0, TABLE_Z);
  const tableTop = table ? new THREE.Box3().setFromObject(table).max.y : 0.69;
  // Nas pontas, para o quadro do QR (ao meio) não os tapar.
  place(g, prop('kaykit-holiday/hot_chocolate_decorated', { height: 0.3 }), -1.1, tableTop, TABLE_Z + 0.1, 0.4);
  place(g, prop('kaykit-furniture/book_set', { height: 0.35 }), 1.15, tableTop, TABLE_Z - 0.1, -0.3);

  // ── Quadro do QR de entrada: moldura grande de pé no chão, à frente da mesa, virada para a câmara ──
  // O topo fica à altura do tampo + 1.3; não tapa o sofá (só o tampo da mesa ao meio).
  const qr = new THREE.Group();
  const QR_SIZE = 1.9;
  // Sem luz nem sombras: o QR fica branco e preto puros, para a câmara do telemóvel o ler.
  const qrMat = new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false });
  const qrFace = new THREE.Mesh(new THREE.PlaneGeometry(QR_SIZE - 0.2, QR_SIZE - 0.2), qrMat);
  qrFace.position.set(0, QR_SIZE / 2, 0.055);
  // Moldura e apoio do Blender (1.9 x 1.9, o QR entre as ripas).
  qr.add(model('sala', 'quadro_qr'), qrFace);
  qr.rotation.x = -0.18; // um pouco inclinado para trás
  qr.visible = false; // até chegar o QR
  place(g, qr, 0, 0, TABLE_Z + 1.2);

  // ── Cadeirões (KayKit «armchair_pillows»), um de cada lado ──
  // Virados para a mesa e um pouco para a sala; largos q.b. para uma personagem (≈ 1.7).
  const chairSeats: (THREE.Object3D | null)[] = [];
  for (const sx of [-1, 1]) {
    const seat = ROOM_SEATS[sx < 0 ? 3 : 4]!;
    Object.assign(seat, { x: sx * 3.5, z: TABLE_Z + 0.2, yaw: -sx * 1.05 });
    const model = prop('kaykit-furniture/armchair_pillows', { height: 1.75 });
    if (!model) {
      chairSeats.push(null);
      continue;
    }
    // Alarga para ≈ 1.7 de largura (as personagens têm a cabeça e os braços largos).
    const cb = new THREE.Box3().setFromObject(model);
    const k = 1.7 / Math.max(0.01, cb.max.x - cb.min.x);
    model.scale.set(k, 1, k);
    model.position.set(seat.x, 0, seat.z);
    model.rotation.y = seat.yaw;
    g.add(model);
    chairSeats.push(model);
  }

  // ── No chão, à frente da mesa: dois pufes (KayKit Holiday «footstool»), em cima de um tapete oval ──
  const seat5 = Object.assign(ROOM_SEATS[5]!, { x: -1.7, z: TABLE_Z + 2.6, yaw: 0.3 });
  const seat6 = Object.assign(ROOM_SEATS[6]!, { x: 2.1, z: TABLE_Z + 2.6, yaw: -0.3 });
  const pile = place(g, prop('kaykit-holiday/footstool_red', { width: 1.5 }), seat5.x, 0, seat5.z, seat5.yaw);
  const bean = place(g, prop('kaykit-holiday/footstool_green', { width: 1.5 }), seat6.x, 0, seat6.z, seat6.yaw);

  // ── Lareira acesa, com faúlhas (à direita, na parede de trás) ──
  // A KayKit não tem lareira: é a de tijolo do Blender, com as chamas (chama_0..6) a tremer.
  const FIRE_X = 7.3;
  const fireZ = -8.4;
  const fire = model('sala', 'lareira');
  /** Boca do lume (centro e tamanho), no referencial da lareira. */
  const mouth = { y: 1.1, w: 2.4, h: 2 };
  const k = mouth.w / 2.4;
  const floorY = mouth.y - mouth.h / 2;
  const flameZ = 0.45;
  const flames = Array.from({ length: 7 }, (_, i) => fire.getObjectByName(`chama_${i}`)!);
  for (const f of flames) f.userData.x = f.position.x;
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft(), color: '#ff9a3c', transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }));
  glow.scale.set(3.2 * k, 2.4 * k, 1);
  glow.position.set(0, mouth.y - 0.1, flameZ + 0.45);
  fire.add(glow);
  const fireLight = new THREE.PointLight('#ff9a3c', 16, 13);
  // Dentro da boca do lume: à frente ficava colada à cara de quem está no lugar 9 (z -6.6) e queimava-a.
  fireLight.position.set(0, mouth.y + 0.1, flameZ + 0.1);
  fire.add(fireLight);
  fire.position.set(FIRE_X, 0, fireZ);
  g.add(fire);
  // Faúlhas a subir da boca do lume.
  const mm = new THREE.Matrix4();
  const sparkY = floorY + 0.3;
  const sparkZ = fireZ + flameZ + 0.1;
  const sparks = new THREE.InstancedMesh(new THREE.SphereGeometry(0.035, 4, 3), new THREE.MeshBasicMaterial({ color: '#ffcf5a', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }), 24);
  const sparkP = Array.from({ length: 24 }, () => ({ p: new THREE.Vector3(FIRE_X, sparkY + Math.random() * 1.4, sparkZ), v: 0.6 + Math.random() }));
  sparks.frustumCulled = false;
  g.add(sparks);
  updaters.push((dt, time) => {
    sparkP.forEach((s, i) => {
      s.p.y += s.v * dt;
      s.p.x = FIRE_X + Math.sin(time * 3 + i) * 0.35 * k;
      if (s.p.y > sparkY + 1.4) s.p.set(FIRE_X + (Math.random() - 0.5) * 1.2 * k, sparkY, sparkZ + Math.random() * 0.2);
      sparks.setMatrixAt(i, mm.makeTranslation(s.p.x, s.p.y, s.p.z));
    });
    sparks.instanceMatrix.needsUpdate = true;
  });

  // ── Cómoda baixa à direita do sofá (KayKit «cabinet_medium_decorated») ──
  againstWall(g, prop('kaykit-furniture/cabinet_medium_decorated', { width: 2.0 }), 3.95, 0);
  // Candeeiro à esquerda do sofá, atrás do cadeirão esquerdo: no cruzamento do eixo do sofá
  // (a sua profundidade) com o eixo do cadeirão (a sua largura).
  const sofaAxisZ = graySofa ? new THREE.Box3().setFromObject(graySofa).getCenter(new THREE.Vector3()).z : sofaFront - 0.6;
  place(g, prop('kaykit-furniture/lamp_standing', { height: 2.6 }), ROOM_SEATS[3]!.x, 0, sofaAxisZ, 0);

  // ── Plantas nos cantos (catos em vaso da KayKit) ──
  for (const [px, pz, seed] of [[-6.0, -8.0, 3], [10.0, -8.0, 7], [-5.6, -3.0, 11]] as const)
    place(g, prop(seed === 7 ? 'kaykit-furniture/cactus_medium_B' : 'kaykit-furniture/cactus_medium_A', { height: 1.2 }), px, 0, pz, seed);

  // ── Lugares sentados: rabo no assento e costas no encosto, sem entrar nos modelos ──
  g.updateMatrixWorld(true);
  // Lugar 3 (direita): 0.5 mais baixo e mais à frente, sentado na almofada azul.
  sofaSeats.forEach((m, i) => fitSeat(ROOM_SEATS[i]!, m, i === 2 ? 0.5 : 0));
  if (graySofa) ROOM_SEATS[2]!.z += 0.5;
  // Cadeirões: 0.2 mais baixo.
  chairSeats.forEach((m, i) => m && fitSeat(ROOM_SEATS[3 + i]!, m, 0.2));
  if (pile) fitSeat(seat5, pile, 0, 1);
  if (bean) fitSeat(seat6, bean, 0.06, 1);

  // ── Televisão de tubo num móvel baixo, no canto da frente (virada para o sofá) ──
  // Desligada até o VIP carregar em Ⓨ; aí liga e o menu dos jogos passa no vidro dela.
  let tv: CrtScreen;
  {
    const tvg = new THREE.Group();
    const CAB_TOP = 0.8;
    const CAB_FRONT = 0.6;
    /** Centro e tamanho do vidro (no referencial do móvel). */
    const glass = { center: new THREE.Vector3(0, TV.y, 0.12), w: 2.0, h: 1.13 };
    let depth = 1.2;
    // Modelo «CRT TV» (Timothy Ahene, Sketchfab, Free Standard). Vem virado para trás.
    const crt = prop('crt-tv/crt-tv', { height: 1.7 });
    let screenMesh = null as THREE.Mesh | null;
    if (crt) {
      crt.rotation.y = Math.PI;
      crt.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(crt);
      depth = Math.max(1.0, box.max.z - box.min.z + 0.3);
      crt.position.set(0, CAB_TOP, CAB_FRONT - 0.15 - box.max.z);
      crt.updateMatrixWorld(true);
      crt.getObjectByName('Screen')?.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) screenMesh = o as THREE.Mesh;
      });
      tvg.add(crt);
    }
    // Móvel do Blender (2.6 de largura, tampo em CAB_TOP): o corpo estica até ao fundo da TV.
    const cab = model('sala', 'movel_tv');
    cab.position.z = CAB_FRONT;
    cab.scale.z = depth;
    const doors = model('sala', 'movel_tv_portas');
    doors.position.z = CAB_FRONT;
    tvg.add(cab, doors);
    if (screenMesh) {
      const sm = screenMesh;
      const box = new THREE.Box3().setFromObject(sm);
      box.getCenter(glass.center);
      glass.w = box.max.x - box.min.x;
      glass.h = box.max.y - box.min.y;
      // A parte do vidro que tem imagem (as coordenadas de textura não ocupam o quadrado todo).
      const uv = sm.geometry.getAttribute('uv');
      const r: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity];
      for (let i = 0; i < uv.count; i++) {
        r[0] = Math.min(r[0], uv.getX(i));
        r[1] = Math.min(r[1], uv.getY(i));
        r[2] = Math.max(r[2], uv.getX(i));
        r[3] = Math.max(r[3], uv.getY(i));
      }
      tv = new CrtScreen(sm, sm.material, { aspect: glass.w / glass.h, uvRect: r });
    } else {
      // Sem o modelo: TV plana feita à mão.
      const stand = mesh(rbox(0.8, 0.1, 0.5, 0.04), toon('#1d1d24'));
      stand.position.y = CAB_TOP + 0.05;
      const neck = mesh(new THREE.BoxGeometry(0.16, 0.4, 0.1), toon('#1d1d24'));
      neck.position.y = CAB_TOP + 0.3;
      const bezel = mesh(rbox(glass.w + 0.25, glass.h + 0.25, 0.18, 0.06), toon('#15151c'));
      bezel.position.y = TV.y;
      const off = new THREE.MeshBasicMaterial({ color: '#0b0b10' });
      const screen = mesh(new THREE.PlaneGeometry(glass.w, glass.h), off, { cast: false });
      screen.position.copy(glass.center);
      tvg.add(stand, neck, bezel, screen);
      tv = new CrtScreen(screen, off, { aspect: glass.w / glass.h, uvRect: [0, 0, 1, 1] });
    }
    tvg.position.set(TV.x, 0, TV.z);
    tvg.rotation.y = TV_YAW;
    g.add(tvg);
    // A câmara pára de frente para o vidro, à distância certa para o ecrã encher o jogo.
    tvg.updateMatrixWorld(true);
    const front = new THREE.Vector3(Math.sin(TV_YAW), 0, Math.cos(TV_YAW));
    const center = tvg.localToWorld(glass.center.clone());
    const dist = glass.h / 2 / Math.tan(THREE.MathUtils.degToRad(ROOM_FOV / 2)) / TV_FILL;
    TV_VIEW.look.copy(center);
    TV_VIEW.pos.copy(center).addScaledVector(front, dist);
    // Luz que a TV deita na sala quando está ligada.
    const tvGlow = new THREE.PointLight('#a9b8ff', 0, 7);
    tvGlow.position.copy(center).addScaledVector(front, 1.2);
    g.add(tvGlow);
    updaters.push((_dt, time) => {
      tv.update(time);
      tvGlow.intensity = 4 * tv.level;
    });
  }

  scene.add(g);
  let last = -1;
  return {
    group: g,
    tv,
    qr: {
      group: qr,
      setImage(src: HTMLCanvasElement) {
        // Textura nova a cada QR: a placa gráfica não aceita mudar o tamanho de uma já enviada (ficava preta).
        qrMat.map?.dispose();
        const tex = new THREE.CanvasTexture(src);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.magFilter = THREE.NearestFilter; // quadrados do QR nítidos
        tex.generateMipmaps = false;
        qrMat.map = tex;
        qrMat.needsUpdate = true;
      },
    },
    update(time: number) {
      const dt = last < 0 ? 0 : Math.min(0.1, time - last);
      last = time;
      // A lareira tremeluz.
      fireLight.intensity = 14 + Math.sin(time * 9) * 2.4 + Math.sin(time * 23) * 1.4;
      (glow.material as THREE.SpriteMaterial).opacity = 0.45 + Math.sin(time * 11) * 0.08;
      flames.forEach((f, i) => {
        f.scale.y = 1 + Math.sin(time * (7 + i) + i) * 0.2;
        f.position.x = (f.userData.x as number) + Math.sin(time * 5 + i * 2) * 0.04;
      });
      for (const u of updaters) u(dt, time);
    },
  };
}
