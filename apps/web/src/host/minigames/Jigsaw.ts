/**
 * «Puzzle» (todos contra todos, inspirado no Face Lift / Jigsaw Jumble): cada um tem um quadro
 * de 3×3 peças com as peças viradas ao calhas. Escolhe a peça com a cruz e roda-a com Ⓐ (para a
 * direita) ou Ⓑ (para a esquerda) até a imagem ficar certa. Quem acabar primeiro ganha.
 */
import { sound } from '../audio/Sound';
import * as THREE from 'three';
import type { ButtonId } from '@festa/shared';
import { canvasTexture, FONT, mesh, toon } from '../three/materials';
import { RowMinigame, type Rower } from './RowMinigame';
import type { MinigameContext, MinigameDef, MinigameScore } from './types';
import { rankBy } from './rank';
import { surface } from '../three/surfaces';

const N = 3;
const TILE = 0.62;
const SPACING = 2.5;
const BOARD_Y = 2.6;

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

interface Board {
  r: Rower;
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

  constructor(ctx: MinigameContext) {
    super(ctx, { spacing: SPACING });
    this.tex = picture((ctx.round ?? 1) + ctx.rng.int(0, 1));
    // As mesmas peças viradas para todos (é justo), com pelo menos 6 erradas.
    const start = Array.from({ length: N * N }, () => ctx.rng.int(0, 3));
    for (const i of ctx.rng.shuffle([...start.keys()]).slice(0, 6)) if (!start[i]) start[i] = ctx.rng.int(1, 3);
    this.boards = this.row.map((r) => {
      const easel = mesh(new THREE.BoxGeometry(N * TILE + 0.3, N * TILE + 0.3, 0.12), surface('wood', '#6b4a2a'));
      easel.position.set(r.x, BOARD_Y, -0.9);
      const leg = mesh(new THREE.BoxGeometry(0.12, BOARD_Y, 0.12), surface('wood', '#6b4a2a', { along: 'y' }));
      leg.position.set(r.x, BOARD_Y / 2, -1);
      this.scene.add(easel, leg);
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
      const frame = new THREE.Group();
      for (const [w, h, x, y] of [
        [TILE, 0.06, 0, TILE / 2],
        [TILE, 0.06, 0, -TILE / 2],
        [0.06, TILE, -TILE / 2, 0],
        [0.06, TILE, TILE / 2, 0],
      ] as const) {
        const bar = mesh(new THREE.BoxGeometry(w, h, 0.04), toon('#ffd23f'), { cast: false });
        bar.position.set(x, y, 0);
        frame.add(bar);
      }
      this.scene.add(frame);
      r.model.root.position.z = 0.6;
      return { r, tiles, rot: [...start], cursor: 4, frame, done: null, botWait: 0.8 + ctx.rng.next() };
    });
    const width = this.row.length * SPACING;
    this.camera.position.set(0, 3.4, Math.max(8.5, width * 0.85));
    this.camera.lookAt(0, 2, 0);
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
      this.float('Feito!', b.r.x, BOARD_Y + 1.4, '#4cd964', 0.6);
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
  create: (ctx) => new JigsawRun(ctx),
};
