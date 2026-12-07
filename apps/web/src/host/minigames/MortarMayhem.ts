/**
 * «Chuva de Morteiros» (todos contra todos / equipas, inspirado no Mortar Mayhem do Pummel Party):
 * cada jogador tem uma grelha 3×3 e começa no meio. Primeiro mostra-se uma sequência de setas;
 * depois, a cada batida, dá um passo com a cruz. No fim de cada batida caem morteiros em todas as
 * casas menos na certa: quem não estiver lá sai. Cada ronda tem mais um passo e vai mais depressa.
 */
import { sound } from '../audio/Sound';
import * as THREE from 'three';
import type { ButtonId } from '@festa/shared';
import { disposeObject, mesh, textSprite, toon } from '../three/materials';
import { explode } from '../three/explosion';
import { RowMinigame, type Rower } from './RowMinigame';
import type { MinigameContext, MinigameDef, MinigameScore } from './types';
import { surface } from '../three/surfaces';

type Dir = 'up' | 'down' | 'left' | 'right';
const DIRS: Dir[] = ['up', 'down', 'left', 'right'];
const ARROW: Record<Dir, string> = { up: '⬆️', down: '⬇️', left: '⬅️', right: '➡️' };
const COLOR: Record<Dir, string> = { up: '#25c26b', down: '#ff3b5c', left: '#2f7dff', right: '#ffd23f' };
const MOVE: Record<Dir, [number, number]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
/** Lado de cada casa da grelha. */
const T = 1.05;
const SPACING = 3.8;
const TILE = '#e9dcc0';
const SHELL_FALL = 0.45;

interface Player {
  r: Rower;
  col: number;
  row: number;
  tiles: THREE.Mesh[];
  points: number;
  /** Bot: quando dá o próximo passo nesta batida e para onde. */
  botWait: number;
  botDir: Dir | null;
}

interface Shell {
  m: THREE.Mesh;
  x: number;
  z: number;
  t: number;
}

class MortarMayhemRun extends RowMinigame {
  protected readonly duration = 90;
  private readonly players: Player[];
  private seq: Dir[] = [];
  /** Casa certa (coluna, linha) depois de cada passo. */
  private targets: [number, number][] = [];
  private phase: 'pause' | 'show' | 'go' = 'pause';
  private phaseT = -1;
  private shown = -1;
  private stepIdx = 0;
  private fired = false;
  private round = 0;
  private arrow: THREE.Sprite | null = null;
  private label: THREE.Sprite | null = null;
  private readonly arrowY: number;
  private readonly arrowH: number;
  private readonly shells: Shell[] = [];
  private readonly shellGeo = new THREE.SphereGeometry(0.22, 10, 8);
  private readonly shellMat = toon('#2b2733');
  private readonly flashes = new Map<THREE.Mesh, number>();

  constructor(ctx: MinigameContext) {
    super(ctx, { spacing: SPACING });
    this.players = this.row.map((r) => {
      const base = mesh(new THREE.BoxGeometry(T * 3 + 0.3, 0.3, T * 3 + 0.3), surface('stone', '#6b5a48'), { receive: true });
      base.position.set(r.x, 0.05, 0);
      this.scene.add(base);
      const tiles: THREE.Mesh[] = [];
      for (let row = 0; row < 3; row++)
        for (let col = 0; col < 3; col++) {
          const tile = mesh(new THREE.BoxGeometry(T - 0.08, 0.12, T - 0.08), surface('pavement', TILE, { unique: true }), { receive: true, cast: false });
          tile.position.set(r.x + (col - 1) * T, 0.26, (row - 1) * T);
          this.scene.add(tile);
          tiles.push(tile);
        }
      r.model.root.position.y = 0.32;
      return { r, col: 1, row: 1, tiles, points: 0, botWait: 0, botDir: null };
    });
    const width = this.row.length * SPACING;
    this.arrowH = 2.2 * Math.max(1, width / 16);
    this.arrowY = 3.6 + this.arrowH;
    this.camera.position.set(0, Math.max(8, width * 0.55), Math.max(10.5, width * 0.85));
    this.camera.lookAt(0, 1.2, 0);
  }

  scores(): MinigameScore[] {
    return this.players.map((p) => ({ id: p.r.seat.id, value: p.r.alive ? `💣 ${p.points}` : '💥' }));
  }

  winners(): string[] {
    return this.survivorsWin();
  }

  private tileAt(p: Player, col: number, row: number): THREE.Mesh {
    return p.tiles[row * 3 + col]!;
  }

  private setSign(text: string | null, color = '#ffffff', height = this.arrowH): void {
    if (this.arrow) {
      this.scene.remove(this.arrow);
      disposeObject(this.arrow);
      this.arrow = null;
    }
    if (!text) return;
    this.arrow = textSprite(text, { height, color, stroke: '#1d1433' });
    this.arrow.position.set(0, this.arrowY, -2.5);
    this.scene.add(this.arrow);
  }

  private setLabel(text: string | null): void {
    if (this.label) {
      this.scene.remove(this.label);
      disposeObject(this.label);
      this.label = null;
    }
    if (!text) return;
    this.label = textSprite(text, { height: this.arrowH * 0.3, color: '#ffffff', stroke: '#1d1433' });
    this.label.position.set(0, this.arrowY - this.arrowH * 0.75, -2.5);
    this.scene.add(this.label);
  }

  private get showBeat(): number {
    return Math.max(0.45, 0.85 - this.round * 0.06);
  }

  private get goBeat(): number {
    return Math.max(0.95, 1.7 - this.round * 0.12);
  }

  private startRound(): void {
    this.round++;
    const len = 2 + this.round;
    // Sequência que nunca sai da grelha (a partir do meio).
    this.seq = [];
    this.targets = [];
    let c = 1;
    let r = 1;
    for (let i = 0; i < len; i++) {
      const ok = DIRS.filter((d) => {
        const nc = c + MOVE[d][0];
        const nr = r + MOVE[d][1];
        return nc >= 0 && nc <= 2 && nr >= 0 && nr <= 2;
      });
      const d = this.ctx.rng.pick(ok);
      c += MOVE[d][0];
      r += MOVE[d][1];
      this.seq.push(d);
      this.targets.push([c, r]);
    }
    // Toda a gente volta ao meio.
    for (const p of this.players) {
      p.col = 1;
      p.row = 1;
    }
    this.phase = 'show';
    this.phaseT = 0;
    this.shown = -1;
  }

  private moveBy(p: Player, d: Dir): void {
    const nc = Math.max(0, Math.min(2, p.col + MOVE[d][0]));
    const nr = Math.max(0, Math.min(2, p.row + MOVE[d][1]));
    if (nc === p.col && nr === p.row) return;
    p.col = nc;
    p.row = nr;
    p.r.model.setAnim('jump');
    p.r.model.faceYaw(Math.atan2(MOVE[d][0], MOVE[d][1]));
    sound.play('step', { vol: 0.4 });
  }

  /** Caem os morteiros em todas as casas menos na certa (só nas grelhas de quem ainda joga). */
  private fire(): void {
    const [tc, tr] = this.targets[this.stepIdx]!;
    for (const p of this.players) {
      if (!p.r.alive) continue;
      for (let row = 0; row < 3; row++)
        for (let col = 0; col < 3; col++) {
          if (col === tc && row === tr) continue;
          const tile = this.tileAt(p, col, row);
          const m = new THREE.Mesh(this.shellGeo, this.shellMat);
          m.position.set(tile.position.x, 14, tile.position.z);
          this.scene.add(m);
          this.shells.push({ m, x: tile.position.x, z: tile.position.z, t: 0 });
        }
    }
    sound.play('whoosh', { vol: 0.5, pitch: 0.6 });
  }

  private impact(): void {
    const [tc, tr] = this.targets[this.stepIdx]!;
    sound.play('boom', { vol: 0.8 });
    for (const p of this.players) {
      if (!p.r.alive) continue;
      for (let row = 0; row < 3; row++)
        for (let col = 0; col < 3; col++) if (col !== tc || row !== tr) this.flashes.set(this.tileAt(p, col, row), 0.5);
      if (p.col === tc && p.row === tr) {
        this.ctx.vibrate(p.r.seat.id, 20);
        continue;
      }
      this.knockOut(p.r);
      p.r.model.setAnim('fall');
      p.r.model.setFaded(true);
      explode(this.scene, p.r.model.root.position.clone().setY(0.6), 0.8, { sound: false });
      this.ctx.vibrate(p.r.seat.id, 350);
    }
    // A casa certa acende-se a verde.
    for (const p of this.players) if (p.r.alive) this.flashes.set(this.tileAt(p, tc, tr), -0.6);
  }

  protected step(dt: number): void {
    this.phaseT += dt;
    if (this.phase === 'pause') {
      if (this.phaseT >= 1) this.startRound();
      return;
    }
    if (this.phase === 'show') {
      const i = Math.floor(this.phaseT / this.showBeat);
      if (i !== this.shown) {
        this.shown = i;
        const d = this.seq[i];
        this.setSign(d ? ARROW[d] : null, d ? COLOR[d] : undefined);
        this.setLabel(d ? `${i + 1}/${this.seq.length}` : null);
        if (d) sound.play('beep', { pitch: 0.8 + DIRS.indexOf(d) * 0.15 });
      }
      // Pequena pausa entre setas: duas iguais seguidas veem-se como duas.
      if (this.arrow) this.arrow.visible = this.phaseT % this.showBeat < this.showBeat * 0.78;
      if (i >= this.seq.length) {
        this.phase = 'go';
        this.phaseT = 0;
        this.stepIdx = 0;
        this.fired = false;
        this.setSign('GO!', '#ffd23f', this.arrowH * 0.6);
        this.setLabel(`1/${this.seq.length}`);
        for (const p of this.players) {
          for (const d of DIRS) this.pressed(p.r, d as ButtonId);
          this.planBot(p);
          if (p.r.alive) this.ctx.vibrate(p.r.seat.id, 60);
        }
      }
      return;
    }
    // 'go': cada um dá o passo desta batida.
    for (const p of this.players) {
      if (!p.r.alive) continue;
      if (this.isBot(p.r)) {
        p.botWait -= dt;
        if (p.botDir && p.botWait <= 0) {
          this.moveBy(p, p.botDir);
          p.botDir = null;
        }
        continue;
      }
      for (const d of DIRS) if (this.pressed(p.r, d as ButtonId)) this.moveBy(p, d);
    }
    if (!this.fired && this.phaseT >= this.goBeat - SHELL_FALL) {
      this.fired = true;
      this.fire();
    }
    if (this.phaseT >= this.goBeat) {
      this.impact();
      this.endIfDecided();
      if (this.ended) return;
      this.stepIdx++;
      this.phaseT = 0;
      this.fired = false;
      if (this.stepIdx >= this.seq.length) {
        for (const p of this.players) if (p.r.alive) p.points++;
        this.setSign(null);
        this.setLabel(null);
        this.phase = 'pause';
        return;
      }
      this.setLabel(`${this.stepIdx + 1}/${this.seq.length}`);
      for (const p of this.players) this.planBot(p);
    }
  }

  /** Bot: decide para onde vai nesta batida (às vezes engana-se) e quando. */
  private planBot(p: Player): void {
    if (!this.isBot(p.r) || !p.r.alive) return;
    const want = this.seq[this.stepIdx]!;
    const miss = Math.max(0.01, 0.1 - this.ctx.botSkill * 0.08 + this.round * 0.012);
    p.botDir = this.ctx.rng.next() < miss ? this.ctx.rng.pick(DIRS.filter((d) => d !== want)) : want;
    p.botWait = 0.2 + this.ctx.rng.next() * (this.goBeat - SHELL_FALL - 0.35);
  }

  protected override animate(dt: number): void {
    for (const p of this.players) {
      const root = p.r.model.root;
      const tx = p.r.x + (p.col - 1) * T;
      const tz = (p.row - 1) * T;
      root.position.x += (tx - root.position.x) * Math.min(1, dt * 14);
      root.position.z += (tz - root.position.z) * Math.min(1, dt * 14);
      if (p.r.alive && p.r.model.anim === 'jump' && Math.hypot(tx - root.position.x, tz - root.position.z) < 0.05) p.r.model.setAnim('idle');
    }
    for (let i = this.shells.length - 1; i >= 0; i--) {
      const s = this.shells[i]!;
      s.t += dt;
      const k = Math.min(1, s.t / SHELL_FALL);
      s.m.position.y = 14 * (1 - k * k) + 0.3;
      if (k >= 1) {
        this.scene.remove(s.m);
        this.shells.splice(i, 1);
      }
    }
    for (const [tile, v] of this.flashes) {
      const mat = tile.material as THREE.MeshStandardMaterial;
      const left = v > 0 ? Math.max(0, v - dt) : Math.min(0, v + dt);
      mat.color.set(TILE).lerp(new THREE.Color(v > 0 ? '#ff7a2a' : '#4cd964'), Math.abs(left) * 1.6);
      if (left === 0) this.flashes.delete(tile);
      else this.flashes.set(tile, left);
    }
  }

  override dispose(): void {
    this.shellGeo.dispose();
    super.dispose();
  }
}

export const MortarMayhem: MinigameDef = {
  id: 'morteiros',
  name: 'Chuva de Morteiros',
  modes: ['ffa', 'teams'],
  description: () => 'Decora as setas! Depois, a cada batida, dá um passo na tua grelha com a cruz. Os morteiros caem em todas as casas menos na certa: quem lá não estiver sai.',
  controls: '✚ Dar um passo',
  stick: 'dpad',
  buttons: [],
  create: (ctx) => new MortarMayhemRun(ctx),
};
