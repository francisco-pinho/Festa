/**
 * «Picos Fantasma» (todos contra todos / equipas, inspirado no Spooky Spikes do Pummel Party):
 * vêm obstáculos por trás em direção à fila: picos no chão (Ⓐ saltar) ou uma barra de fantasmas à
 * altura da cabeça (Ⓑ baixar — quem saltar contra ela também é apanhado). Cada vez mais depressa.
 * Quem for apanhado sai; ganha o último de pé.
 */
import { sound } from '../audio/Sound';
import * as THREE from 'three';
import { disposeObject, mesh, textSprite, toon, toonUnique } from '../three/materials';
import { RowMinigame, type Rower } from './RowMinigame';
import type { MinigameContext, MinigameDef, MinigameScore } from './types';
import { surface } from '../three/surfaces';

const SPACING = 1.9;
const JUMP = 0.62;
const JUMP_H = 1.25;
const DUCK = 0.7;
const START_Z = -34;

type Kind = 'low' | 'high';

interface Obstacle {
  kind: Kind;
  group: THREE.Group;
  z: number;
}

interface Player {
  r: Rower;
  air: number;
  duck: number;
  dodged: number;
  /** Bot: obstáculo para que já decidiu o que fazer e quando. */
  botFor: Obstacle | null;
  botAt: number;
  botAction: 'a' | 'b' | null;
}

class SpookySpikesRun extends RowMinigame {
  protected readonly duration = 55;
  private readonly players: Player[];
  private readonly obstacles: Obstacle[] = [];
  private readonly half: number;
  private next = 1.2;
  private speed = 8;
  private readonly spikeMat = toon('#c9c2d6');

  constructor(ctx: MinigameContext) {
    super(ctx, { spacing: SPACING, ground: '#4a5a3a' });
    this.half = (this.row.length * SPACING) / 2 + 1;
    // Caminho de pedra escura por onde vêm os obstáculos.
    const path = mesh(new THREE.PlaneGeometry(this.half * 2 + 1, 44), surface('cobble', '#4b4058'), { cast: false, receive: true });
    path.rotation.x = -Math.PI / 2;
    path.position.set(0, 0.02, -14);
    this.scene.add(path);
    this.scene.background = new THREE.Color('#5b4a7a'); // céu de fim de tarde assombrado
    this.players = this.row.map((r) => ({ r, air: 0, duck: 0, dodged: 0, botFor: null, botAt: 0, botAction: null }));
    const width = this.row.length * SPACING;
    this.camera.position.set(0, 5.5, Math.max(9.5, width * 0.95));
    this.camera.lookAt(0, 1, -3);
  }

  scores(): MinigameScore[] {
    return this.players.map((p) => ({ id: p.r.seat.id, value: p.r.alive ? `👻 ${p.dodged}` : '💀' }));
  }

  winners(): string[] {
    return this.survivorsWin();
  }

  private build(kind: Kind): THREE.Group {
    const g = new THREE.Group();
    if (kind === 'low') {
      const strip = mesh(new THREE.BoxGeometry(this.half * 2, 0.1, 0.5), toon('#2e2638'), { cast: false });
      strip.position.y = 0.05;
      g.add(strip);
      const geo = new THREE.ConeGeometry(0.16, 0.6, 6);
      for (let x = -this.half + 0.2; x <= this.half - 0.2; x += 0.42) {
        const s = new THREE.Mesh(geo, this.spikeMat);
        s.position.set(x, 0.38, 0);
        g.add(s);
      }
    } else {
      // Barra de fantasmas à altura da cabeça, presa a dois postes.
      const bar = mesh(new THREE.BoxGeometry(this.half * 2, 0.5, 0.4), toonUnique('#d9d2ff', { transparent: true, opacity: 0.75, emissive: '#6b4bd1', emissiveIntensity: 0.35 }), { cast: false });
      bar.position.y = 1.75;
      g.add(bar);
      for (const side of [-1, 1]) {
        const post = mesh(new THREE.CylinderGeometry(0.1, 0.12, 2.1, 8), toon('#3a2f48'));
        post.position.set(side * this.half, 1.05, 0);
        g.add(post);
      }
      for (let x = -this.half + 1; x < this.half; x += 2.4) {
        const ghost = textSprite('👻', { height: 0.8, inWorld: true });
        ghost.position.set(x, 1.8, 0.25);
        g.add(ghost);
      }
    }
    g.position.z = START_Z;
    this.scene.add(g);
    return g;
  }

  private spawn(): void {
    const kind: Kind = this.ctx.rng.next() < 0.5 ? 'low' : 'high';
    this.obstacles.push({ kind, group: this.build(kind), z: START_Z });
    const pace = Math.min(1, this.elapsed / this.duration);
    // Às vezes vêm dois seguidos (o segundo do outro tipo).
    if (pace > 0.3 && this.ctx.rng.next() < 0.3) {
      const other: Kind = kind === 'low' ? 'high' : 'low';
      const gap = 1.1 + (1 - pace) * 0.4;
      this.obstacles.push({ kind: other, group: this.build(other), z: START_Z - gap * this.speed });
    }
    this.next = (2.2 - pace * 1.1) * (0.8 + this.ctx.rng.next() * 0.4);
  }

  private hit(p: Player): void {
    this.knockOut(p.r);
    p.r.model.setAnim('fall');
    p.r.model.setFaded(true);
    p.r.model.root.position.y = 0;
    this.float('💀', p.r.x, 2.4, '#ff6b7a');
    this.ctx.vibrate(p.r.seat.id, 350);
    sound.play('hit');
  }

  protected step(dt: number): void {
    this.speed = Math.min(18, 8 + this.elapsed * 0.18);
    this.next -= dt;
    if (this.next <= 0) this.spawn();
    for (const p of this.players) {
      if (!p.r.alive) continue;
      if (this.isBot(p.r)) this.think(p);
      if (this.pressed(p.r, 'a') && p.air <= 0 && p.duck <= 0) {
        p.air = JUMP;
        p.r.model.setAnim('jump');
        sound.play('whoosh', { vol: 0.25, pitch: 1.4 });
      }
      if (this.pressed(p.r, 'b') && p.air <= 0 && p.duck <= 0) {
        p.duck = DUCK;
        p.r.model.setAnim('crouch');
      }
      p.air = Math.max(0, p.air - dt);
      p.duck = Math.max(0, p.duck - dt);
      p.r.model.root.position.y = p.air > 0 ? Math.sin((1 - p.air / JUMP) * Math.PI) * JUMP_H : 0;
      if (p.air === 0 && p.duck === 0 && (p.r.model.anim === 'jump' || p.r.model.anim === 'crouch')) p.r.model.setAnim('idle');
    }
    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      const o = this.obstacles[i]!;
      const before = o.z;
      o.z += this.speed * dt;
      o.group.position.z = o.z;
      if (before < 0 && o.z >= 0) {
        sound.play('whoosh', { vol: 0.35, pitch: o.kind === 'low' ? 0.8 : 1.2 });
        for (const p of this.players) {
          if (!p.r.alive) continue;
          const y = p.r.model.root.position.y;
          const safe = o.kind === 'low' ? y > 0.4 : p.duck > 0 && y < 0.2;
          if (safe) {
            p.dodged++;
            this.ctx.vibrate(p.r.seat.id, 15);
          } else this.hit(p);
        }
        this.endIfDecided();
      }
      if (o.z > 8) {
        this.scene.remove(o.group);
        disposeObject(o.group);
        this.obstacles.splice(i, 1);
      }
    }
  }

  /** Bot: vê o próximo obstáculo e salta/baixa-se um pouco antes (com erros conforme a dificuldade). */
  private think(p: Player): void {
    const next = this.obstacles.filter((o) => o.z < 0).sort((a, b) => b.z - a.z)[0];
    if (!next) return;
    if (p.botFor !== next) {
      p.botFor = next;
      const skill = this.ctx.botSkill;
      const wrong = this.ctx.rng.next() < 0.1 - skill * 0.08 + this.speed * 0.004;
      const right: 'a' | 'b' = next.kind === 'low' ? 'a' : 'b';
      p.botAction = wrong ? (right === 'a' ? 'b' : 'a') : right;
      // Quanto falta (em segundos) quando carrega: o meio do salto/do baixar deve calhar na passagem.
      const ideal = (p.botAction === 'a' ? JUMP : DUCK) * 0.45;
      p.botAt = ideal + (this.ctx.rng.next() * 2 - 1) * (0.05 + (1 - skill) * 0.16);
    }
    if (!p.botAction) return;
    const eta = -next.z / this.speed;
    if (eta <= p.botAt) {
      this.botPress(p.r, p.botAction);
      p.botAction = null;
    }
  }
}

export const SpookySpikes: MinigameDef = {
  id: 'picos-fantasma',
  rounds: 2,
  name: 'Picos Fantasma',
  modes: ['ffa', 'teams'],
  description: () => 'Vêm obstáculos por trás! Picos no chão: salta com Ⓐ. Barra de fantasmas: baixa-te com Ⓑ (não saltes contra ela!). Quem for apanhado sai.',
  controls: 'Ⓐ Saltar · Ⓑ Baixar',
  stick: false,
  buttons: [
    { id: 'a', label: 'Saltar' },
    { id: 'b', label: 'Baixar' },
  ],
  create: (ctx) => new SpookySpikesRun(ctx),
};
