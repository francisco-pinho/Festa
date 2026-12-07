/**
 * «Escalada» (todos contra todos / equipas): cada um sobe a sua parte de uma parede de escalada.
 * Carrega em Ⓐ (ou abana o telemóvel) para subir; caem pedras pela parede (a marca vermelha no topo
 * avisa por onde) e ◀ ▶ muda de coluna para fugir. Quem leva com uma pedra escorrega para baixo.
 * Quem chegar primeiro ao topo ganha (em equipas, ganha a equipa dele).
 */
import { sound } from '../audio/Sound';
import * as THREE from 'three';
import type { ButtonId } from '@festa/shared';
import { mesh, toon, toonUnique } from '../three/materials';
import { RowMinigame, type Rower } from './RowMinigame';
import type { MinigameContext, MinigameDef, MinigameScore } from './types';
import { rankBy } from './rank';
import { surface } from '../three/surfaces';

const LANE = 2.2;
const COLS = [-0.65, 0, 0.65];
const TOP = 14;
const CLIMB = 0.32;
const COOLDOWN = 0.08;
const ROCK_SPEED = 9;
const WARN = 0.8;
const WALL_Z = -0.6;

interface Climber {
  r: Rower;
  h: number;
  col: number;
  cooldown: number;
  stun: number;
  lastClimb: number;
  botNext: number;
}

interface Rock {
  lane: number;
  col: number;
  y: number;
  m: THREE.Mesh;
  warn: number;
  marker: THREE.Mesh;
}

class ClimbRun extends RowMinigame {
  protected readonly duration = 45;
  private readonly climbers: Climber[];
  private readonly rocks: Rock[] = [];
  private next = 1.5;
  private winner: Climber | null = null;
  private readonly rockGeo = new THREE.DodecahedronGeometry(0.38, 0);
  private readonly rockMat = surface('rock', '#7a6a5a', { local: true });
  private readonly markerGeo = new THREE.BoxGeometry(0.5, 0.18, 0.1);
  private camY = 3;

  constructor(ctx: MinigameContext) {
    super(ctx, { spacing: LANE, decor: false });
    const width = this.row.length * LANE + 1;
    // Parede com presas coloridas e uma faixa clara a separar as pistas.
    const wall = mesh(new THREE.BoxGeometry(width, TOP + 3, 0.6), surface('rock', '#b9a48a'), { receive: true });
    wall.position.set(0, (TOP + 3) / 2, WALL_Z - 0.3);
    this.scene.add(wall);
    const holdColors = ['#ff3b5c', '#2f7dff', '#ffd23f', '#25c26b', '#ff8a3a', '#7a3fd1'];
    for (let i = 0; i < width * TOP * 0.7; i++) {
      const hold = mesh(new THREE.SphereGeometry(0.09 + ctx.rng.next() * 0.06, 6, 5), toon(ctx.rng.pick(holdColors)), { cast: false });
      hold.scale.z = 0.5;
      hold.position.set((ctx.rng.next() - 0.5) * width, 0.3 + ctx.rng.next() * TOP, WALL_Z);
      this.scene.add(hold);
    }
    for (let i = 1; i < this.row.length; i++) {
      const line = mesh(new THREE.BoxGeometry(0.06, TOP + 3, 0.05), toon('#e8dcc8'), { cast: false });
      line.position.set((i - this.row.length / 2) * LANE, (TOP + 3) / 2, WALL_Z + 0.02);
      this.scene.add(line);
    }
    // Topo: beiral com bandeirinhas.
    const ledge = mesh(new THREE.BoxGeometry(width, 0.3, 1.4), surface('wood', '#8a6a4a'));
    ledge.position.set(0, TOP + 0.15, WALL_Z + 0.2);
    this.scene.add(ledge);
    for (const r of this.row) {
      const flag = mesh(new THREE.BoxGeometry(0.5, 0.35, 0.04), toonUnique('#ffd23f'), { cast: false });
      flag.position.set(r.x, TOP + 1.2, WALL_Z + 0.3);
      const pole = mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.2, 6), toon('#ffffff'));
      pole.position.set(r.x - 0.25, TOP + 0.9, WALL_Z + 0.3);
      this.scene.add(flag, pole);
      r.model.faceYaw(Math.PI, true);
      r.model.setAnim('catch');
    }
    this.climbers = this.row.map((r) => ({ r, h: 0, col: 1, cooldown: 0, stun: 0, lastClimb: -1, botNext: 0.3 }));
    this.placeCamera(1);
  }

  private placeCamera(k: number): void {
    const width = this.row.length * LANE;
    const lead = Math.max(...this.climbers.map((c) => c.h));
    const target = Math.max(3, Math.min(TOP - 1.5, lead + 1.5));
    this.camY += (target - this.camY) * k;
    this.camera.position.set(0, this.camY + 1.5, Math.max(10, width * 0.9 + 2));
    this.camera.lookAt(0, this.camY, WALL_Z);
  }

  private score(id: string): number {
    const c = this.climbers.find((x) => x.r.seat.id === id)!;
    if (this.ctx.mode === 'ffa') return c.h + (c === this.winner ? 100 : 0);
    const mates = this.climbers.filter((x) => x.r.seat.team === c.r.seat.team);
    return mates.reduce((s, x) => s + x.h, 0) / mates.length + (this.winner && this.winner.r.seat.team === c.r.seat.team ? 100 : 0);
  }

  scores(): MinigameScore[] {
    return this.climbers.map((c) => ({ id: c.r.seat.id, value: `🧗 ${Math.floor(c.h)}/${TOP} m` }));
  }

  winners(): string[] {
    const ids = this.climbers.map((c) => c.r.seat.id);
    const best = Math.max(...ids.map((id) => this.score(id)));
    if (best <= 0.01) return [];
    const top = ids.filter((id) => Math.abs(this.score(id) - best) < 1e-6);
    return top.length === ids.length ? [] : top;
  }

  override ranking(): string[][] {
    return rankBy(this.climbers.map((c) => c.r.seat.id), (id) => this.score(id));
  }

  override start(): void {
    for (const c of this.climbers) for (const k of ['left', 'right'] as ButtonId[]) this.ctx.pad(c.r.seat.id).consumePress(k);
    super.start();
  }

  private spawnRocks(): void {
    // A mesma pedra (mesma coluna, mesmo tempo) em todas as pistas: é justo para todos.
    const col = this.ctx.rng.int(0, 2);
    this.climbers.forEach((c, lane) => {
      const marker = new THREE.Mesh(this.markerGeo, new THREE.MeshBasicMaterial({ color: '#ff3b5c', transparent: true, opacity: 0.9 }));
      marker.position.set(c.r.x + COLS[col]!, TOP - 0.2, WALL_Z + 0.1);
      const m = new THREE.Mesh(this.rockGeo, this.rockMat);
      m.position.set(c.r.x + COLS[col]!, TOP + 1, WALL_Z + 0.35);
      m.visible = false;
      this.scene.add(marker, m);
      this.rocks.push({ lane, col, y: TOP + 1, m, warn: WARN, marker });
    });
    const pace = Math.min(1, this.elapsed / this.duration);
    this.next = (1.7 - pace * 0.9) * (0.7 + this.ctx.rng.next() * 0.6);
  }

  private climb(c: Climber): void {
    if (c.cooldown > 0 || c.stun > 0 || this.winner) return;
    c.cooldown = COOLDOWN;
    c.h = Math.min(TOP, c.h + CLIMB);
    c.lastClimb = this.elapsed;
    if (Math.floor(c.h * 3) % 2 === 0) sound.play('step', { vol: 0.2, pitch: 1.3 });
    if (c.h >= TOP) {
      this.winner = c;
      sound.play('cheer');
      this.float('Topo!', c.r.x, TOP + 2.4, '#ffd23f', 0.9);
      this.endGame();
    }
  }

  protected step(dt: number): void {
    this.next -= dt;
    if (this.next <= 0) this.spawnRocks();
    const skill = this.ctx.botSkill;
    for (const c of this.climbers) {
      c.cooldown -= dt;
      if (c.stun > 0) {
        c.stun -= dt;
        for (const k of ['a', 'left', 'right'] as ButtonId[]) this.pressed(c.r, k);
        continue;
      }
      if (this.isBot(c.r)) {
        // Bots: sobem a 5–9 por segundo e fogem das pedras que vêm na sua coluna.
        const danger = this.rocks.find((k) => k.lane === this.climbers.indexOf(c) && k.col === c.col && k.y > c.h && (k.warn > 0 || (k.y - c.h - 1) / ROCK_SPEED < 0.6));
        if (danger && this.ctx.rng.next() < 0.04 + skill * 0.12) c.col = c.col === 0 ? 1 : c.col === 2 ? 1 : this.ctx.rng.pick([0, 2]);
        c.botNext -= dt;
        if (c.botNext <= 0) {
          c.botNext = 1 / (5 + skill * 4) + this.ctx.rng.next() * 0.04;
          this.climb(c);
        }
        continue;
      }
      if (this.pressed(c.r, 'left')) c.col = Math.max(0, c.col - 1);
      if (this.pressed(c.r, 'right')) c.col = Math.min(2, c.col + 1);
      if (this.pressed(c.r, 'a')) this.climb(c);
    }
    for (let i = this.rocks.length - 1; i >= 0; i--) {
      const k = this.rocks[i]!;
      if (k.warn > 0) {
        k.warn -= dt;
        (k.marker.material as THREE.MeshBasicMaterial).opacity = 0.4 + Math.abs(Math.sin(this.elapsed * 14)) * 0.6;
        if (k.warn <= 0) {
          this.scene.remove(k.marker);
          (k.marker.material as THREE.Material).dispose();
          k.m.visible = true;
        }
        continue;
      }
      k.y -= ROCK_SPEED * dt;
      k.m.position.y = k.y;
      k.m.rotation.z += dt * 6;
      const c = this.climbers[k.lane]!;
      if (c.col === k.col && c.stun <= 0 && k.y < c.h + 1.9 && k.y > c.h + 0.2) {
        // Pedrada: escorrega 2 m e fica atordoado um instante.
        c.h = Math.max(0, c.h - 2);
        c.stun = 0.7;
        c.r.model.flash('#ff2a2a');
        this.ctx.vibrate(c.r.seat.id, 250);
        sound.play('hit', { vol: 0.5 });
        this.scene.remove(k.m);
        this.rocks.splice(i, 1);
        continue;
      }
      if (k.y < -1) {
        this.scene.remove(k.m);
        this.rocks.splice(i, 1);
      }
    }
  }

  protected override animate(dt: number): void {
    for (const c of this.climbers) {
      const root = c.r.model.root;
      const tx = c.r.x + COLS[c.col]!;
      root.position.x += (tx - root.position.x) * Math.min(1, dt * 12);
      root.position.y += (c.h - root.position.y) * Math.min(1, dt * 14);
      root.position.z = WALL_Z + 0.25;
      if (this.ended) continue;
      const anim = c.stun > 0 ? 'hurt' : this.elapsed - c.lastClimb < 0.2 ? 'walk' : 'catch';
      if (c.r.model.anim !== anim) c.r.model.setAnim(anim);
    }
    this.placeCamera(Math.min(1, dt * 2.5));
  }

  override dispose(): void {
    this.rockGeo.dispose();
    this.markerGeo.dispose();
    super.dispose();
  }
}

export const Climb: MinigameDef = {
  id: 'escalada',
  name: 'Escalada',
  modes: ['ffa', 'teams'],
  description: () => 'Sobe a parede! Carrega em Ⓐ (ou abana o telemóvel) para subir. Caem pedras: a marca vermelha no topo mostra a coluna — muda de coluna com ◀ ▶. Quem chegar primeiro ao topo ganha.',
  controls: 'Ⓐ Subir (ou abanar) · ◀ ▶ Mudar de coluna',
  stick: 'dpad',
  shake: true,
  buttons: [{ id: 'a', label: 'Subir' }],
  create: (ctx) => new ClimbRun(ctx),
};
