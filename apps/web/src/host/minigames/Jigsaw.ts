/**
 * «Puzzle» (todos contra todos, inspirado no Face Lift / Jigsaw Jumble): cada um tem um quadro
 * de 3×3 peças com as peças viradas ao calhas. Escolhe a peça com a cruz e roda-a com Ⓐ (para a
 * direita) ou Ⓑ (para a esquerda) até a imagem ficar certa. Quem acabar primeiro ganha.
 * Primeiro veem-se todos; antes de começar, a câmara sobe para os quadros e o ecrã divide-se: uma
 * parte por jogador, com a cara e o nome (as personagens ficavam à frente dos quadros).
 */
import { sound } from '../audio/Sound';
import * as THREE from 'three';
import { getCharacter } from '@festa/game';
import type { ButtonId } from '@festa/shared';
import type { SplitScreen } from '../three/Engine';
import { canvasTexture, FONT, mesh } from '../three/materials';
import { portrait } from '../three/portraits';
import { kit, model } from '../three/props';
import { ease } from '../three/tweens';
import { RowMinigame, type Rower } from './RowMinigame';
import type { MinigameContext, MinigameDef, MinigameScore } from './types';
import { rankBy } from './rank';

const N = 3;
const TILE = 0.62;
const SPACING = 2.5;
const BOARD_Y = 2.6;
const BOARD_Z = -0.84;
/** Segundos da passagem para o ecrã dividido (cabe na contagem «3, 2, 1»). */
const SPLIT_TIME = 1.2;
/** O que cada parte do ecrã mostra: o quadro e, por baixo, a placa com o nome. */
const VIEW = { halfW: 1.25, bottom: 0.9, top: 4 };

/** Desenha uma de duas imagens (paisagem com casa ou barco no mar): fáceis de ver se estão viradas. */
function picture(kind: number): THREE.Texture {
  return canvasTexture(512, (c, s) => {
    if (kind % 2 === 0) {
      const sky = c.createLinearGradient(0, 0, 0, s);
      sky.addColorStop(0, '#6ec6ff');
      sky.addColorStop(1, '#d8f1ff');
      c.fillStyle = sky;
      c.fillRect(0, 0, s, s);
      c.fillStyle = '#ffd23f';
      c.beginPath();
      c.arc(s * 0.82, s * 0.18, s * 0.1, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#5cbf4a';
      c.beginPath();
      c.ellipse(s * 0.3, s * 0.95, s * 0.6, s * 0.35, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#3f9a3a';
      c.beginPath();
      c.ellipse(s * 0.85, s, s * 0.5, s * 0.3, 0, 0, Math.PI * 2);
      c.fill();
      // Casa com telhado vermelho e porta.
      c.fillStyle = '#f2e3c6';
      c.fillRect(s * 0.18, s * 0.48, s * 0.3, s * 0.24);
      c.fillStyle = '#d6452f';
      c.beginPath();
      c.moveTo(s * 0.13, s * 0.5);
      c.lineTo(s * 0.33, s * 0.32);
      c.lineTo(s * 0.53, s * 0.5);
      c.fill();
      c.fillStyle = '#7a4a22';
      c.fillRect(s * 0.29, s * 0.6, s * 0.08, s * 0.12);
      // Árvore.
      c.fillStyle = '#8a5a2b';
      c.fillRect(s * 0.68, s * 0.5, s * 0.05, s * 0.2);
      c.fillStyle = '#2f7d2c';
      c.beginPath();
      c.arc(s * 0.705, s * 0.45, s * 0.1, 0, Math.PI * 2);
      c.fill();
    } else {
      c.fillStyle = '#ffb48a';
      c.fillRect(0, 0, s, s * 0.6);
      c.fillStyle = '#ff7a4a';
      c.beginPath();
      c.arc(s * 0.25, s * 0.55, s * 0.14, Math.PI, 0);
      c.fill();
      c.fillStyle = '#2f7dff';
      c.fillRect(0, s * 0.55, s, s * 0.45);
      c.strokeStyle = '#bfe6ff';
      c.lineWidth = 6;
      for (let y = 0.65; y < 1; y += 0.1) {
        c.beginPath();
        c.moveTo(s * 0.05, s * y);
        c.lineTo(s * 0.35, s * y);
        c.stroke();
      }
      // Barco à vela.
      c.fillStyle = '#8a5a2b';
      c.beginPath();
      c.moveTo(s * 0.5, s * 0.62);
      c.lineTo(s * 0.92, s * 0.62);
      c.lineTo(s * 0.84, s * 0.74);
      c.lineTo(s * 0.58, s * 0.74);
      c.fill();
      c.fillStyle = '#ffffff';
      c.beginPath();
      c.moveTo(s * 0.72, s * 0.2);
      c.lineTo(s * 0.72, s * 0.6);
      c.lineTo(s * 0.52, s * 0.6);
      c.fill();
      c.fillStyle = '#ff3b5c';
      c.fillRect(s * 0.72, s * 0.2, s * 0.12, s * 0.07);
      c.fillStyle = '#1b1033';
      c.font = `bold ${s * 0.12}px ${FONT}`;
      c.fillText('★', s * 0.08, s * 0.2);
    }
  });
}

/** Placa com a cara e o nome do jogador, com a borda na cor dele. */
function namePlate(name: string, characterId: string): THREE.Sprite {
  const H = 128;
  const canvas = document.createElement('canvas');
  const c = canvas.getContext('2d')!;
  const font = `bold 72px ${FONT}`;
  c.font = font;
  const W = (canvas.width = Math.ceil(H + 16 + c.measureText(name).width + 48));
  canvas.height = H;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const { color } = getCharacter(characterId);
  c.fillStyle = color;
  c.beginPath();
  c.roundRect(0, 0, W, H, H / 2);
  c.fill();
  c.fillStyle = '#1d1433';
  c.beginPath();
  c.roundRect(8, 8, W - 16, H - 16, H / 2 - 8);
  c.fill();
  c.fillStyle = '#ffffff';
  c.font = font;
  c.textBaseline = 'middle';
  c.fillText(name, H + 16, H / 2 + 4);
  const face = new Image();
  face.onload = () => {
    c.beginPath();
    c.arc(H / 2, H / 2, H / 2 - 8, 0, Math.PI * 2);
    c.clip();
    c.fillStyle = color;
    c.fillRect(0, 0, H, H);
    c.drawImage(face, 0, 0, H, H);
    tex.needsUpdate = true;
  };
  face.src = portrait(characterId);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, depthWrite: false, transparent: true }));
  // Nomes compridos encolhem para caber na parte do ecrã.
  const h = Math.min(0.5, ((VIEW.halfW * 2 - 0.1) * H) / W);
  sprite.scale.set((h * W) / H, h, 1);
  sprite.renderOrder = 10;
  return sprite;
}

interface Board {
  r: Rower;
  easel: THREE.Object3D;
  plate: THREE.Sprite;
  /** Câmara da parte do ecrã deste jogador. */
  cam: THREE.PerspectiveCamera;
  tiles: THREE.Mesh[];
  /** Rotação de cada peça em quartos de volta (0 = certa). */
  rot: number[];
  cursor: number;
  frame: THREE.Group;
  done: number | null;
  botWait: number;
}

class JigsawRun extends RowMinigame {
  protected duration = 45;
  private readonly boards: Board[];
  private readonly tex: THREE.Texture;
  private readonly sun: THREE.DirectionalLight;
  /** Posição da câmara que mostra todos. */
  private readonly wide: THREE.Vector3;
  private splitting = false;
  /** Passagem para o ecrã dividido: 0 = câmara com todos, 1 = dividido. */
  private split = 0;
  /** Quanto as partes já cresceram do quadro até ao seu lugar no ecrã (0 a 1). */
  private growth = 0;

  constructor(ctx: MinigameContext) {
    super(ctx, { spacing: SPACING });
    this.tex = picture((ctx.round ?? 1) + ctx.rng.int(0, 1));
    // As mesmas peças viradas para todos (é justo), com pelo menos 6 erradas.
    const start = Array.from({ length: N * N }, () => ctx.rng.int(0, 3));
    for (const i of ctx.rng.shuffle([...start.keys()]).slice(0, 6)) if (!start[i]) start[i] = ctx.rng.int(1, 3);
    this.boards = this.row.map((r, i) => {
      const easel = model('puzzle', 'cavalete');
      easel.position.x = r.x;
      this.scene.add(easel);
      const tiles: THREE.Mesh[] = [];
      for (let i = 0; i < N * N; i++) {
        const col = i % N;
        const row = Math.floor(i / N);
        const geo = new THREE.PlaneGeometry(TILE - 0.03, TILE - 0.03);
        // Cada peça mostra a sua parte da imagem.
        const uv = geo.attributes.uv!;
        for (let k = 0; k < uv.count; k++) uv.setXY(k, (col + uv.getX(k)) / N, (N - 1 - row + uv.getY(k)) / N);
        const tile = mesh(geo, new THREE.MeshBasicMaterial({ map: this.tex }), { cast: false });
        tile.position.set(r.x + (col - 1) * TILE, BOARD_Y + (1 - row) * TILE, -0.82);
        this.scene.add(tile);
        tiles.push(tile);
      }
      const frame = model('puzzle', 'cursor');
      this.scene.add(frame);
      r.model.root.position.z = 0.6;
      const plate = namePlate(r.seat.name, r.seat.characterId);
      plate.position.set(r.x, 1.17, -0.6);
      plate.visible = false;
      this.scene.add(plate);
      const cam = new THREE.PerspectiveCamera(45, 1, 0.1, 300);
      cam.layers.enable(i + 1);
      return { r, easel, plate, cam, tiles, rot: [...start], cursor: 4, frame, done: null, botWait: 0.8 + ctx.rng.next() };
    });
    const width = this.row.length * SPACING;
    this.camera.position.set(0, 3.4, Math.max(8.5, width * 0.85));
    this.camera.lookAt(0, 2, 0);
    this.camera.layers.enableAll();
    this.wide = this.camera.position.clone();
    this.sun = this.scene.children.find((o): o is THREE.DirectionalLight => o instanceof THREE.DirectionalLight)!;
  }

  /**
   * Com o ecrã dividido, cada quadro fica na sua camada (cada parte só vê o seu, sem os vizinhos nos
   * lados) e as personagens noutra, que só a câmara principal vê.
   */
  private separate(on: boolean): void {
    this.boards.forEach((b, i) => {
      for (const o of [b.easel, b.frame, b.plate, ...b.tiles]) o.traverse((c) => c.layers.set(on ? i + 1 : 0));
      b.r.model.root.traverse((c) => c.layers.set(on ? this.boards.length + 1 : 0));
      b.plate.visible = on;
    });
  }

  intro(): void {
    this.splitting = true;
  }

  private setSplit(value: number): void {
    const was = this.growth > 0;
    this.split = THREE.MathUtils.clamp(value, 0, 1);
    // Primeiro a câmara sobe e chega-se aos quadros; a meio, cada quadro começa a crescer para o seu canto.
    const pan = ease.inOut(Math.min(1, this.split / 0.5));
    this.growth = ease.inOut(THREE.MathUtils.clamp((this.split - 0.35) / 0.65, 0, 1));
    this.camera.position.set(0, this.wide.y + 1.2 * pan, this.wide.z * (1 - 0.2 * pan));
    this.camera.lookAt(0, 2 + 0.6 * pan, BOARD_Z * pan);
    if (this.growth > 0 !== was) this.separate(!was);
    // Ecrã todo dividido: sombras de todos os quadros, mas não das personagens (não se veem).
    const shadows = this.sun.shadow.camera.layers;
    if (this.growth === 1) {
      shadows.enableAll();
      shadows.disable(this.boards.length + 1);
    } else shadows.set(0);
  }

  override views(): SplitScreen | null {
    const g = this.growth;
    if (!g) return null;
    const { lerp } = THREE.MathUtils;
    const n = this.boards.length;
    const rows = n <= 3 ? 1 : 2;
    const cols = Math.ceil(n / rows);
    const gapX = 0.002;
    const gapY = gapX * this.camera.aspect;
    const midY = (VIEW.top + VIEW.bottom) / 2;
    const tan = Math.tan(THREE.MathUtils.degToRad(45 / 2));
    this.camera.updateMatrixWorld();
    const p = new THREE.Vector3();
    const list = this.boards.map((b, i) => {
      // De onde o quadro está na câmara principal…
      p.set(b.r.x - VIEW.halfW, VIEW.top, BOARD_Z).project(this.camera);
      const [x0, y0] = [(p.x + 1) / 2, (1 - p.y) / 2];
      p.set(b.r.x + VIEW.halfW, VIEW.bottom, BOARD_Z).project(this.camera);
      const [x1, y1] = [(p.x + 1) / 2, (1 - p.y) / 2];
      // …até ao seu lugar na grelha (a última fila fica centrada se tiver menos jogadores).
      const row = Math.floor(i / cols);
      const inRow = Math.min(cols, n - row * cols);
      const x = lerp(x0, ((i % cols) + (cols - inRow) / 2) / cols + gapX, g);
      const y = lerp(y0, row / rows + gapY, g);
      const w = lerp(x1 - x0, 1 / cols - 2 * gapX, g);
      const h = lerp(y1 - y0, 1 / rows - 2 * gapY, g);
      // A câmara recua o preciso para o quadro e a placa caberem em altura e em largura.
      const aspect = (this.camera.aspect * w) / h;
      b.cam.position.set(b.r.x, midY, BOARD_Z + Math.max(VIEW.top - midY, VIEW.halfW / aspect) / tan);
      return { camera: b.cam, x, y, w, h };
    });
    return { list, cover: g === 1 };
  }

  override hideCharacters(): void {
    super.hideCharacters();
    // O ecrã de resultados usa esta cena com outra câmara: tudo volta ao normal.
    this.ended = true;
    this.setSplit(0);
  }

  private wrong(b: Board): number {
    return b.rot.filter((x) => x !== 0).length;
  }

  private score(b: Board): number {
    return b.done !== null ? 1000 - b.done : N * N - this.wrong(b);
  }

  scores(): MinigameScore[] {
    return this.boards.map((b) => ({ id: b.r.seat.id, value: b.done !== null ? '🧩 feito!' : `🧩 ${N * N - this.wrong(b)}/${N * N}` }));
  }

  winners(): string[] {
    const best = Math.max(...this.boards.map((b) => this.score(b)));
    const top = this.boards.filter((b) => Math.abs(this.score(b) - best) < 1e-6);
    return top.length === this.boards.length ? [] : top.map((b) => b.r.seat.id);
  }

  override ranking(): string[][] {
    return rankBy(this.boards.map((b) => b.r.seat.id), (id) => this.score(this.boards.find((b) => b.r.seat.id === id)!));
  }

  override start(): void {
    for (const b of this.boards) for (const k of ['up', 'down', 'left', 'right'] as ButtonId[]) this.pressed(b.r, k);
    // No treino começa-se logo a jogar, sem a passagem.
    this.setSplit(1);
    super.start();
  }

  private turn(b: Board, dir: 1 | -1): void {
    b.rot[b.cursor] = (b.rot[b.cursor]! + dir + 4) % 4;
    sound.play('click', { vol: 0.35 });
    this.ctx.vibrate(b.r.seat.id, 15);
    if (this.wrong(b) === 0) {
      b.done = this.elapsed;
      b.frame.visible = false;
      b.r.model.setAnim('cheer');
      sound.play('cheer', { vol: 0.6 });
      this.float('Feito!', b.r.x, BOARD_Y - 0.2, '#4cd964', 0.6, -0.5).layers.set(this.boards.indexOf(b) + 1);
      this.ctx.vibrate(b.r.seat.id, 200);
      if (this.boards.every((x) => x.done !== null)) this.endGame();
      // Depois do primeiro, os outros só têm mais 6 segundos (para os lugares).
      else this.duration = Math.min(this.duration, this.elapsed + 6);
    }
  }

  private move(b: Board, k: ButtonId): void {
    const col = b.cursor % N;
    const row = Math.floor(b.cursor / N);
    if (k === 'left' && col > 0) b.cursor--;
    if (k === 'right' && col < N - 1) b.cursor++;
    if (k === 'up' && row > 0) b.cursor -= N;
    if (k === 'down' && row < N - 1) b.cursor += N;
  }

  protected step(dt: number): void {
    for (const b of this.boards) {
      if (b.done !== null) continue;
      if (this.isBot(b.r)) {
        b.botWait -= dt;
        if (b.botWait > 0) continue;
        b.botWait = 0.28 + (1 - this.ctx.botSkill) * 0.4 + this.ctx.rng.next() * 0.2;
        const target = b.rot.findIndex((x) => x !== 0);
        if (target < 0) continue;
        if (b.cursor !== target) {
          const [tc, tr] = [target % N, Math.floor(target / N)];
          const [cc, cr] = [b.cursor % N, Math.floor(b.cursor / N)];
          this.move(b, cc !== tc ? (cc < tc ? 'right' : 'left') : cr < tr ? 'down' : 'up');
        } else {
          // Os melhores rodam para o lado mais curto.
          const smart = this.ctx.rng.next() < 0.4 + this.ctx.botSkill * 0.6;
          this.turn(b, smart && b.rot[target] === 1 ? -1 : 1);
        }
        continue;
      }
      for (const k of ['up', 'down', 'left', 'right'] as ButtonId[]) if (this.pressed(b.r, k)) this.move(b, k);
      if (this.pressed(b.r, 'a')) this.turn(b, -1);
      if (this.pressed(b.r, 'b')) this.turn(b, 1);
    }
  }

  protected override animate(dt: number): void {
    if (this.ended ? this.split > 0 : this.splitting && this.split < 1) this.setSplit(this.split + ((this.ended ? -1 : 1) * dt) / SPLIT_TIME);
    for (const b of this.boards) {
      b.tiles.forEach((t, i) => {
        // Rotação suave até ao quarto de volta certo (a figura roda para a direita com Ⓐ).
        const target = (b.rot[i]! * Math.PI) / 2;
        let diff = target - t.rotation.z;
        diff = Math.atan2(Math.sin(diff), Math.cos(diff));
        t.rotation.z += diff * Math.min(1, dt * 14);
      });
      const tile = b.tiles[b.cursor]!;
      b.frame.position.set(tile.position.x, tile.position.y, -0.78);
    }
  }

  override dispose(): void {
    this.tex.dispose();
    super.dispose();
  }
}

export const Jigsaw: MinigameDef = {
  id: 'puzzle',
  rounds: 2,
  name: 'Puzzle',
  modes: ['ffa'],
  description: () => 'As peças do teu quadro estão viradas! Escolhe uma peça com a cruz e roda-a com Ⓐ (para a direita) ou Ⓑ (para a esquerda). Quem acertar a imagem primeiro ganha.',
  controls: '✚ Escolher a peça · Ⓐ ↻ · Ⓑ ↺',
  stick: 'dpad',
  buttons: [
    { id: 'a', label: 'Rodar ↻' },
    { id: 'b', label: 'Rodar ↺' },
  ],
  props: [kit('puzzle')],
  create: (ctx) => new JigsawRun(ctx),
};
