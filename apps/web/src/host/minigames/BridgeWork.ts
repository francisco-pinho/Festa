/**
 * «Constrói a Ponte» (duelo, inspirado no Bridge Work do Mario Party 7): cada um constrói a sua
 * ponte sobre o rio, tábua a tábua. Por cima da cabeça aparece o botão a carregar (Ⓐ, Ⓑ ou uma seta
 * da cruz): acerta e a tábua fica pregada; erra e ficas tonto um bocado. Quem chegar primeiro à
 * outra margem ganha (se o tempo acabar, ganha quem tiver mais tábuas).
 */
import { sound } from '../audio/Sound';
import * as THREE from 'three';
import type { ButtonId } from '@festa/shared';
import { disposeObject, mesh, textSprite, toon } from '../three/materials';
import { DuelMinigame, type Duelist } from './DuelMinigame';
import type { MinigameContext, MinigameDef, MinigameScore } from './types';
import { surface } from '../three/surfaces';
import { Water } from '../stages/environment';
import { themeWater } from './scenery';

const PLANKS = 12;
const START_X = -6.9;
const LANE_Z = [-1.6, 1.6];
const STUN = 0.65;
const BUTTONS: ButtonId[] = ['a', 'b', 'up', 'down', 'left', 'right'];
const LABEL: Partial<Record<ButtonId, [string, string]>> = {
  a: ['A', '#25c26b'],
  b: ['B', '#ff3b5c'],
  up: ['⬆', '#ffffff'],
  down: ['⬇', '#ffffff'],
  left: ['⬅', '#ffffff'],
  right: ['➡', '#ffffff'],
};

interface Builder {
  d: Duelist;
  z: number;
  planks: THREE.Mesh[];
  want: ButtonId;
  prompt: THREE.Sprite | null;
  stun: number;
  botNext: number;
  done: boolean;
}

class BridgeWorkRun extends DuelMinigame {
  protected readonly duration = 40;
  private readonly builders: Builder[] = [];
  private readonly river = new Water(PLANKS + 0.4);
  private winner: Duelist | null = null;

  constructor(ctx: MinigameContext) {
    super(ctx, { ground: '#44903a', scenery: { radius: 10, count: 26 } });
    // Rio de margem a margem e o sítio de cada tábua (as tábuas aparecem à medida que se constrói).
    // Água a sério (ondinhas e reflexos), achatada para as ondas não passarem por cima das tábuas.
    this.river.mesh.scale.set(1, 0.3, 9 / (PLANKS + 0.4));
    this.river.mesh.position.set(0, 0.04, 0);
    themeWater(this.river.mesh, ctx.theme);
    this.scene.add(this.river.mesh);
    for (const sx of [-1, 1]) {
      const bank = mesh(new THREE.BoxGeometry(0.3, 0.25, 9), surface('dirt', '#c9a26b'), { cast: false });
      bank.position.set(sx * (PLANKS / 2 + 0.25), 0.1, 0);
      this.scene.add(bank);
    }
    this.duelists.forEach((d, i) => {
      const z = LANE_Z[i]!;
      d.model.root.position.set(START_X, 0, z);
      d.model.faceYaw(Math.PI / 2, true);
      const planks: THREE.Mesh[] = [];
      for (let k = 0; k < PLANKS; k++) {
        const plank = mesh(new THREE.BoxGeometry(0.92, 0.14, 1.5), surface('wood', k % 2 ? '#a8743f' : '#b8844f', { along: 'z' }), { receive: true });
        plank.position.set(-PLANKS / 2 + 0.5 + k, 0.12, z);
        plank.visible = false;
        this.scene.add(plank);
        planks.push(plank);
      }
      // Cordas da ponte (postes nas duas margens).
      for (const sx of [-1, 1])
        for (const sz of [-0.8, 0.8]) {
          const post = mesh(new THREE.CylinderGeometry(0.07, 0.08, 1.1, 6), surface('wood', '#7a4a22', { along: 'y' }));
          post.position.set(sx * (PLANKS / 2 + 0.3), 0.55, z + sz);
          this.scene.add(post);
        }
      const flag = mesh(new THREE.BoxGeometry(0.05, 0.4, 0.6), toon(i ? '#ff3b5c' : '#2f7dff'), { cast: false });
      flag.position.set(PLANKS / 2 + 1.4, 1.4, z + 0.3);
      const pole = mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.7, 6), toon('#ffffff'));
      pole.position.set(PLANKS / 2 + 1.4, 0.85, z);
      this.scene.add(flag, pole);
      this.builders.push({ d, z, planks, want: 'a', prompt: null, stun: 0, botNext: 0.6, done: false });
    });
    this.camera.position.set(0, 6.5, 13.5);
    this.camera.lookAt(0, 0.6, 0);
    for (const b of this.builders) this.newPrompt(b);
  }

  private built(b: Builder): number {
    return b.planks.filter((p) => p.visible).length;
  }

  scores(): MinigameScore[] {
    return this.builders.map((b) => ({ id: b.d.seat.id, value: `🧱 ${this.built(b)}/${PLANKS}` }));
  }

  winners(): string[] {
    if (this.winner) return [this.winner.seat.id];
    const [a, b] = this.builders as [Builder, Builder];
    const na = this.built(a);
    const nb = this.built(b);
    return na === nb ? [] : [(na > nb ? a : b).d.seat.id];
  }

  override start(): void {
    // Descarta carregadelas na cruz feitas antes do «JÁ!».
    for (const b of this.builders) for (const k of BUTTONS) this.ctx.pad(b.d.seat.id).consumePress(k);
    super.start();
  }

  private showPrompt(b: Builder, color?: string): void {
    if (b.prompt) {
      b.d.model.root.remove(b.prompt);
      disposeObject(b.prompt);
      b.prompt = null;
    }
    if (b.done) return;
    const [text, c] = LABEL[b.want]!;
    b.prompt = textSprite(text, { height: 0.9, color: color ?? c, stroke: '#1d1433' });
    b.prompt.position.y = 3.3;
    b.d.model.root.add(b.prompt);
  }

  private newPrompt(b: Builder): void {
    b.want = this.ctx.rng.pick(BUTTONS.filter((k) => k !== b.want));
    this.showPrompt(b);
  }

  private press(b: Builder, k: ButtonId): void {
    if (k !== b.want) {
      b.stun = STUN;
      b.d.model.setAnim('dizzy');
      b.d.model.flash('#ff2a2a');
      this.showPrompt(b, '#8a8a99');
      this.ctx.vibrate(b.d.seat.id, 200);
      sound.play('block', { vol: 0.5 });
      return;
    }
    const n = this.built(b);
    const plank = b.planks[n]!;
    plank.visible = true;
    plank.scale.set(1, 4, 1);
    this.ctx.vibrate(b.d.seat.id, 20);
    sound.play('punch', { vol: 0.35, pitch: 1.2 + n * 0.04 });
    if (n + 1 >= PLANKS) {
      b.done = true;
      this.showPrompt(b);
      if (!this.winner) {
        this.winner = b.d;
        sound.play('cheer');
        this.float('Chegou!', PLANKS / 2, 3.5, '#ffd23f', 0.9);
        this.endGame();
      }
      return;
    }
    this.newPrompt(b);
  }

  protected step(dt: number): void {
    const skill = this.ctx.botSkill;
    for (const b of this.builders) {
      const pad = this.ctx.pad(b.d.seat.id);
      if (b.stun > 0) {
        b.stun -= dt;
        for (const k of BUTTONS) pad.consumePress(k);
        if (b.stun <= 0) {
          b.d.model.setAnim('idle');
          this.showPrompt(b);
        }
        continue;
      }
      if (this.isBot(b.d)) {
        b.botNext -= dt;
        if (b.botNext <= 0) {
          // Bots: tempo de reação e erros conforme a dificuldade.
          b.botNext = 0.26 + (1 - skill) * 0.32 + this.ctx.rng.next() * 0.15;
          const wrong = this.ctx.rng.next() < 0.03 + (1 - skill) * 0.07;
          this.press(b, wrong ? this.ctx.rng.pick(BUTTONS.filter((k) => k !== b.want)) : b.want);
        }
        continue;
      }
      for (const k of BUTTONS) {
        if (!pad.consumePress(k)) continue;
        this.press(b, k);
        break;
      }
    }
  }

  override update(dt: number, time: number): void {
    super.update(dt, time);
    this.river.update(time);
    for (const b of this.builders) {
      // Anda até à última tábua (ou até à bandeira, no fim).
      const n = this.built(b);
      const tx = b.done ? PLANKS / 2 + 0.9 : n ? -PLANKS / 2 + 0.5 + (n - 1) : START_X;
      const root = b.d.model.root;
      const dx = tx - root.position.x;
      root.position.x += dx * Math.min(1, dt * 8);
      // Em cima das tábuas fica um pouco mais alto do que nas margens.
      root.position.y = Math.abs(root.position.x) < PLANKS / 2 ? 0.19 : 0;
      if (b.stun <= 0 && !this.ended) b.d.model.setAnim(Math.abs(dx) > 0.08 ? 'walk' : 'idle');
      for (const p of b.planks) if (p.visible && p.scale.y > 1) p.scale.y = Math.max(1, p.scale.y - dt * 14);
    }
  }
}

export const BridgeWork: MinigameDef = {
  id: 'constroi-ponte',
  name: 'Constrói a Ponte',
  modes: ['ffa'],
  duel: true,
  description: () => 'Constrói a tua ponte tábua a tábua! Carrega no botão que aparece por cima da tua cabeça (A, B ou uma seta). Se errares, ficas tonto. Quem chegar primeiro à outra margem ganha.',
  controls: '✚ Setas · Ⓐ · Ⓑ (o que aparecer)',
  stick: 'dpad',
  buttons: [
    { id: 'a', label: 'A' },
    { id: 'b', label: 'B' },
  ],
  create: (ctx) => new BridgeWorkRun(ctx),
};
