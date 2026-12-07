/**
 * «Luzes por Ordem» (duelo, inspirado no Light Speed do Mario Party 7): cada um tem um painel com
 * seis lâmpadas (as quatro setas da cruz, Ⓐ e Ⓑ). Por um instante aparecem números nas lâmpadas:
 * é a ordem para as acender. Depois acende-as por essa ordem o mais depressa que conseguires;
 * se errares, o teu painel apaga-se todo e recomeças. Quem acender tudo primeiro ganha. Melhor de 3.
 */
import { sound } from '../audio/Sound';
import * as THREE from 'three';
import type { ButtonId } from '@festa/shared';
import { disposeObject, mesh, textSprite, toonUnique } from '../three/materials';
import { DuelMinigame, type Duelist } from './DuelMinigame';
import type { MinigameContext, MinigameDef, MinigameScore } from './types';
import { surface } from '../three/surfaces';

const LAMPS: ButtonId[] = ['up', 'right', 'down', 'left', 'a', 'b'];
const LABEL: Record<string, [string, string]> = {
  up: ['⬆', '#ffffff'],
  right: ['➡', '#ffffff'],
  down: ['⬇', '#ffffff'],
  left: ['⬅', '#ffffff'],
  a: ['A', '#25c26b'],
  b: ['B', '#ff3b5c'],
};
/** Posição de cada lâmpada no painel: cruz à esquerda, Ⓐ e Ⓑ à direita. */
const SPOT: [number, number][] = [
  [-0.7, 0.75],
  [0.05, 0],
  [-0.7, -0.75],
  [-1.45, 0],
  [1.2, 0.45],
  [1.2, -0.55],
];
const OFF = '#4a4458';
const ON = '#ffe34a';
const SHOW = 2.4;
const LOCK = 0.5;

interface Board {
  d: Duelist;
  bulbs: THREE.Mesh[];
  numbers: (THREE.Sprite | null)[];
  progress: number;
  lock: number;
  botNext: number;
  center: THREE.Vector3;
}

class LightSpeedRun extends DuelMinigame {
  protected readonly duration = 22;
  private readonly boards: Board[] = [];
  private readonly order: number[];
  private phase: 'show' | 'go' = 'show';
  private phaseT = 0;
  private winner: Duelist | null = null;

  constructor(ctx: MinigameContext) {
    super(ctx, { ground: '#8fd16a', spacing: 3.2, faceCamera: true, scenery: { radius: 10, count: 26 } });
    const n = Math.min(LAMPS.length, 3 + (ctx.round ?? 1));
    this.order = ctx.rng.shuffle(LAMPS.map((_, i) => i)).slice(0, n);
    for (const d of this.duelists) {
      // Painel atrás de cada um, à altura da cabeça.
      const center = new THREE.Vector3(d.side * 3.2, 3.3, -1.2);
      const panel = mesh(new THREE.BoxGeometry(3.9, 2.4, 0.25), surface('metal', '#2b2236', { metal: 0.3 }));
      panel.position.copy(center);
      const legs = mesh(new THREE.BoxGeometry(0.2, 2.2, 0.2), surface('metal', '#2b2236', { metal: 0.3, along: 'y' }));
      legs.position.set(center.x, 1.1, center.z);
      this.scene.add(panel, legs);
      const bulbs = SPOT.map(([x, y], i) => {
        const bulb = mesh(new THREE.SphereGeometry(0.32, 16, 12), toonUnique(OFF, { emissive: '#000000' }), { cast: false });
        bulb.position.set(center.x + x, center.y + y, center.z + 0.2);
        const [text, color] = LABEL[LAMPS[i]!]!;
        const tag = textSprite(text, { height: 0.26, color, stroke: '#1d1433', inWorld: true });
        tag.position.set(bulb.position.x + 0.42, bulb.position.y - 0.25, center.z + 0.25);
        this.scene.add(bulb, tag);
        return bulb;
      });
      this.boards.push({ d, bulbs, numbers: bulbs.map(() => null), progress: 0, lock: 0, botNext: 0, center });
    }
    // Mostra a ordem: números nas lâmpadas (iguais nos dois painéis).
    for (const b of this.boards)
      this.order.forEach((lamp, k) => {
        const s = textSprite(String(k + 1), { height: 0.5, color: '#ffd23f', stroke: '#1d1433' });
        s.position.copy(b.bulbs[lamp]!.position).add(new THREE.Vector3(0, 0, 0.35));
        this.scene.add(s);
        b.numbers[lamp] = s;
      });
    this.camera.position.set(0, 4.2, 12.5);
    this.camera.lookAt(0, 2.2, 0);
  }

  scores(): MinigameScore[] {
    return this.boards.map((b) => ({ id: b.d.seat.id, value: `💡 ${b.progress}/${this.order.length}` }));
  }

  winners(): string[] {
    if (this.winner) return [this.winner.seat.id];
    const [a, b] = this.boards as [Board, Board];
    return a.progress === b.progress ? [] : [(a.progress > b.progress ? a : b).d.seat.id];
  }

  override start(): void {
    for (const b of this.boards) for (const k of LAMPS) this.ctx.pad(b.d.seat.id).consumePress(k);
    super.start();
  }

  private light(b: Board, lamp: number, on: boolean, color = ON): void {
    const m = b.bulbs[lamp]!.material as THREE.MeshToonMaterial;
    m.color.set(on ? color : OFF);
    m.emissive.set(on ? color : '#000000');
    m.emissiveIntensity = on ? 0.6 : 0;
  }

  private press(b: Board, lamp: number): void {
    if (this.order[b.progress] === lamp) {
      this.light(b, lamp, true);
      b.progress++;
      sound.play('beep', { pitch: 0.9 + b.progress * 0.12, vol: 0.5 });
      this.ctx.vibrate(b.d.seat.id, 20);
      if (b.progress >= this.order.length && !this.winner) {
        this.winner = b.d;
        sound.play('cheer');
        this.float('Tudo aceso!', b.center.x, b.center.y + 1.6, '#ffd23f', 0.7);
        this.endGame();
      }
      return;
    }
    // Errou: apaga tudo (fica vermelho um instante) e recomeça.
    b.progress = 0;
    b.lock = LOCK;
    for (let i = 0; i < LAMPS.length; i++) this.light(b, i, true, '#ff3b5c');
    b.d.model.setAnim('sad');
    this.ctx.vibrate(b.d.seat.id, 200);
    sound.play('block', { vol: 0.5 });
  }

  protected step(dt: number): void {
    this.phaseT += dt;
    if (this.phase === 'show') {
      // Ninguém carrega enquanto se mostra a ordem.
      for (const b of this.boards) for (const k of LAMPS) this.ctx.pad(b.d.seat.id).consumePress(k);
      if (this.phaseT >= SHOW) {
        for (const b of this.boards)
          for (const s of b.numbers) {
            if (!s) continue;
            this.scene.remove(s);
            disposeObject(s);
          }
        this.phase = 'go';
        sound.play('go');
        for (const b of this.boards) {
          b.botNext = 0.35 + this.ctx.rng.next() * 0.3;
          this.ctx.vibrate(b.d.seat.id, 60);
        }
      }
      return;
    }
    const skill = this.ctx.botSkill;
    for (const b of this.boards) {
      const pad = this.ctx.pad(b.d.seat.id);
      if (b.lock > 0) {
        b.lock -= dt;
        for (const k of LAMPS) pad.consumePress(k);
        if (b.lock <= 0) {
          for (let i = 0; i < LAMPS.length; i++) this.light(b, i, false);
          b.d.model.setAnim('idle');
        }
        continue;
      }
      if (this.isBot(b.d)) {
        b.botNext -= dt;
        if (b.botNext <= 0) {
          // Bots: mais lentos e mais esquecidos nos níveis fracos.
          b.botNext = 0.3 + (1 - skill) * 0.3 + this.ctx.rng.next() * 0.15;
          const want = this.order[b.progress]!;
          const wrong = this.ctx.rng.next() < 0.03 + (1 - skill) * 0.1 + this.order.length * 0.005;
          this.press(b, wrong ? this.ctx.rng.pick(LAMPS.map((_, i) => i).filter((i) => i !== want)) : want);
        }
        continue;
      }
      for (let i = 0; i < LAMPS.length; i++) {
        if (!pad.consumePress(LAMPS[i]!)) continue;
        this.press(b, i);
        break;
      }
    }
  }
}

export const LightSpeed: MinigameDef = {
  id: 'luzes-ordem',
  name: 'Luzes por Ordem',
  modes: ['ffa'],
  duel: true,
  rounds: 3,
  description: () => 'Decora os números que aparecem nas lâmpadas! Depois acende-as por essa ordem com as setas, A e B. Se errares, o painel apaga-se e recomeças. Quem acender tudo primeiro ganha.',
  controls: '✚ Setas · Ⓐ · Ⓑ (pela ordem)',
  stick: 'dpad',
  buttons: [
    { id: 'a', label: 'A' },
    { id: 'b', label: 'B' },
  ],
  create: (ctx) => new LightSpeedRun(ctx),
};
