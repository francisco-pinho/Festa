/**
 * «Fruta Certa» (todos contra todos e duelo, inspirado no Fruit Focus do Wii Party): passam frutas
 * a voar por trás da fila (maçãs, bananas, laranjas e uvas, misturadas e às vezes em molho).
 * No fim, carrega na seta da fruta que apareceu MAIS vezes (a primeira seta é a resposta).
 * Quem acertar ganha pontos (quem acertar mais depressa ganha mais). Três rondas.
 */
import { sound } from '../audio/Sound';
import * as THREE from 'three';
import type { ButtonId } from '@festa/shared';
import { disposeObject, mesh, textSprite, toon } from '../three/materials';
import { RowMinigame, type Rower } from './RowMinigame';
import type { MinigameContext, MinigameDef, MinigameScore } from './types';
import { rankBy } from './rank';
import { surface } from '../three/surfaces';

type Fruit = 'apple' | 'banana' | 'orange' | 'grapes';
const FRUITS: Fruit[] = ['apple', 'banana', 'orange', 'grapes'];
/** Seta de cada fruta (na mesma ordem de FRUITS). */
const KEYS: ButtonId[] = ['up', 'right', 'down', 'left'];
const LEGEND: [number, number][] = [
  [0, 1.1],
  [1.5, 0],
  [0, -1.1],
  [-1.5, 0],
];
const ROUNDS = 3;
const WATCH = 9;
const ANSWER = 6;
const SPACING = 2.4;

/** Fruta de desenho animado com cerca de 0,8 m, centrada na origem. */
function fruitModel(f: Fruit): THREE.Group {
  const g = new THREE.Group();
  const stem = (y: number) => {
    const s = mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.18, 6), toon('#6b3a1f'), { cast: false });
    s.position.y = y;
    return s;
  };
  if (f === 'apple') {
    const body = mesh(new THREE.SphereGeometry(0.36, 16, 12), toon('#e8333c'));
    body.scale.y = 0.9;
    const leaf = mesh(new THREE.SphereGeometry(0.1, 8, 6), toon('#4fb548'), { cast: false });
    leaf.scale.set(1.6, 0.4, 0.8);
    leaf.position.set(0.12, 0.38, 0);
    g.add(body, stem(0.36), leaf);
  } else if (f === 'banana') {
    const body = mesh(new THREE.TorusGeometry(0.42, 0.11, 8, 16, Math.PI * 0.75), toon('#ffd84a'));
    body.rotation.z = Math.PI * 0.62;
    body.position.y = -0.25;
    g.add(body);
  } else if (f === 'orange') {
    const body = mesh(new THREE.SphereGeometry(0.36, 16, 12), toon('#ff9a1f'));
    const top = mesh(new THREE.SphereGeometry(0.07, 8, 6), toon('#3f9a3a'), { cast: false });
    top.position.y = 0.35;
    g.add(body, top);
  } else {
    const purple = toon('#7a3fd1');
    const rows = [3, 3, 2, 1];
    rows.forEach((n, row) => {
      for (let i = 0; i < n; i++) {
        const grape = mesh(new THREE.SphereGeometry(0.12, 10, 8), purple);
        grape.position.set((i - (n - 1) / 2) * 0.2, 0.25 - row * 0.19, (row % 2) * 0.06);
        g.add(grape);
      }
    });
    g.add(stem(0.42));
  }
  return g;
}

interface Flyer {
  g: THREE.Group;
  t: number;
  dur: number;
  x0: number;
  x1: number;
  z: number;
  h: number;
}

interface Player {
  r: Rower;
  answer: number | null;
  answeredAt: number;
  points: number;
  sign: THREE.Sprite | null;
  botAt: number;
}

class FruitFocusRun extends RowMinigame {
  protected readonly duration = ROUNDS * (WATCH + ANSWER + 4) + 4;
  private readonly players: Player[];
  private readonly flyers: Flyer[] = [];
  private schedule: { at: number; fruit: number }[] = [];
  private counts = [0, 0, 0, 0];
  private best = 0;
  private wave = 0;
  private phase: 'pause' | 'watch' | 'answer' | 'reveal' = 'pause';
  private phaseT = 0.2;
  private readonly legend = new THREE.Group();
  private readonly legendText: THREE.Sprite[] = [];
  private banner: THREE.Sprite | null = null;

  constructor(ctx: MinigameContext) {
    super(ctx, { spacing: SPACING });
    for (const r of this.row) {
      r.model.root.position.z = 4.5;
      r.model.faceYaw(Math.PI, true);
    }
    this.players = this.row.map((r) => ({ r, answer: null, answeredAt: 0, points: 0, sign: null, botAt: 0 }));
    // Legenda em cruz: a seta de cada fruta.
    FRUITS.forEach((f, i) => {
      const m = fruitModel(f);
      m.scale.setScalar(0.9);
      m.position.set(LEGEND[i]![0], LEGEND[i]![1], 0);
      const arrow = textSprite(['⬆', '➡', '⬇', '⬅'][i]!, { height: 0.35 });
      arrow.position.set(LEGEND[i]![0] * 0.45, LEGEND[i]![1] * 0.45, 0.3);
      this.legend.add(m, arrow);
    });
    this.legend.position.set(0, 4.4, -1);
    this.legend.visible = false;
    this.scene.add(this.legend);
    // Fruteira ao fundo, de onde saltam as frutas.
    for (const sx of [-1, 1]) {
      const crate = mesh(new THREE.BoxGeometry(1.6, 1, 1.6), surface('planks', '#b8743f'));
      crate.position.set(sx * 11, 0.5, -3);
      this.scene.add(crate);
    }
    this.camera.position.set(0, 7.5, Math.max(12.5, this.row.length * SPACING * 0.9 + 4));
    this.camera.lookAt(0, 2, -2);
  }

  scores(): MinigameScore[] {
    return this.players.map((p) => ({ id: p.r.seat.id, value: `${p.answer !== null && this.phase === 'answer' ? '✔ ' : ''}${p.points} pts` }));
  }

  winners(): string[] {
    const best = Math.max(...this.players.map((p) => p.points));
    if (best <= 0) return [];
    const top = this.players.filter((p) => p.points === best);
    return top.length === this.players.length ? [] : top.map((p) => p.r.seat.id);
  }

  override ranking(): string[][] {
    return rankBy(this.players.map((p) => p.r.seat.id), (id) => this.players.find((p) => p.r.seat.id === id)!.points);
  }

  private showBanner(text: string | null, color = '#ffffff'): void {
    if (this.banner) {
      this.scene.remove(this.banner);
      disposeObject(this.banner);
      this.banner = null;
    }
    if (!text) return;
    this.banner = textSprite(text, { height: 0.8, color, stroke: '#1d1433' });
    this.banner.position.set(0, 6.6, -1);
    this.scene.add(this.banner);
  }

  private setSign(p: Player, text: string | null, color = '#ffffff'): void {
    if (p.sign) {
      p.r.model.root.remove(p.sign);
      disposeObject(p.sign);
      p.sign = null;
    }
    if (!text) return;
    p.sign = textSprite(text, { height: 0.55, color, stroke: '#1d1433' });
    p.sign.position.y = 3.2;
    p.r.model.root.add(p.sign);
  }

  private startWave(): void {
    this.wave++;
    // Quantas de cada: há sempre uma que aparece mais (cada ronda mais renhido).
    const margin = this.wave === 1 ? 2 : 1;
    const base = 3 + this.wave;
    for (;;) {
      this.counts = FRUITS.map(() => base + this.ctx.rng.int(0, 3));
      this.best = this.ctx.rng.int(0, 3);
      const others = Math.max(...this.counts.filter((_, i) => i !== this.best));
      this.counts[this.best] = others + margin;
      if (this.counts.reduce((s, n) => s + n, 0) <= 32) break;
    }
    const all = this.ctx.rng.shuffle(this.counts.flatMap((n, fruit) => Array.from({ length: n }, () => fruit)));
    // Distribui-as no tempo, às vezes em molhos de 2-3 seguidas.
    this.schedule = [];
    const span = WATCH - 2.5;
    let t = 0.3;
    const step = span / all.length;
    for (let i = 0; i < all.length; i++) {
      this.schedule.push({ at: t, fruit: all[i]! });
      t += this.ctx.rng.next() < 0.3 ? step * 0.25 : step * (1 + this.ctx.rng.next() * 0.6);
      t = Math.min(t, span);
    }
    for (const p of this.players) {
      p.answer = null;
      this.setSign(p, null);
    }
    this.showBanner(`Ronda ${this.wave}/${ROUNDS}: conta as frutas!`, '#ffd23f');
    this.phase = 'watch';
    this.phaseT = 0;
  }

  private throwFruit(fruit: number): void {
    const g = fruitModel(FRUITS[fruit]!);
    const fromLeft = this.ctx.rng.next() < 0.5;
    const dur = 1.6 + this.ctx.rng.next() * 1.4 - this.wave * 0.15;
    const f: Flyer = { g, t: 0, dur, x0: fromLeft ? -11 : 11, x1: fromLeft ? 11 : -11, z: -4.5 + this.ctx.rng.next() * 4, h: 2 + this.ctx.rng.next() * 4 };
    g.position.set(f.x0, 1, f.z);
    this.scene.add(g);
    this.flyers.push(f);
    sound.play('whoosh', { vol: 0.15, pitch: 1.5 + this.ctx.rng.next() * 0.5 });
  }

  private answer(p: Player, i: number): void {
    if (p.answer !== null) return;
    p.answer = i;
    p.answeredAt = this.phaseT;
    this.setSign(p, '✔', '#4cd964');
    this.ctx.vibrate(p.r.seat.id, 30);
    sound.play('click', { vol: 0.4 });
  }

  private reveal(): void {
    // A legenda mostra quantas passaram de cada.
    for (const s of this.legendText) {
      this.legend.remove(s);
      disposeObject(s);
    }
    this.legendText.length = 0;
    FRUITS.forEach((_, i) => {
      const s = textSprite(`× ${this.counts[i]}`, { height: 0.45, color: i === this.best ? '#ffd23f' : '#ffffff', stroke: '#1d1433' });
      const [x, y] = LEGEND[i]!;
      s.position.set(x + (x < 0 ? -0.95 : 0.95), y, 0.3);
      this.legend.add(s);
      this.legendText.push(s);
    });
    const right = this.players.filter((p) => p.answer === this.best).sort((a, b) => a.answeredAt - b.answeredAt);
    right.forEach((p, k) => {
      const gain = Math.max(1, 3 - k);
      p.points += gain;
      this.float(`+${gain}`, p.r.x, 3.8, '#ffd23f', 0.6, 4.5);
      p.r.model.setAnim('cheer');
      this.ctx.vibrate(p.r.seat.id, 120);
    });
    for (const p of this.players) {
      if (p.answer === this.best) this.setSign(p, '✔', '#4cd964');
      else {
        this.setSign(p, '✖', '#ff3b5c');
        p.r.model.setAnim('sad');
      }
    }
    sound.play(right.length ? 'cheer' : 'aww', { vol: 0.6 });
    this.showBanner('A que apareceu mais foi…');
    this.phase = 'reveal';
    this.phaseT = 0;
  }

  protected step(dt: number): void {
    this.phaseT += dt;
    if (this.phase === 'pause') {
      if (this.phaseT >= 0.8) this.startWave();
      return;
    }
    if (this.phase === 'watch') {
      while (this.schedule.length && this.schedule[0]!.at <= this.phaseT) this.throwFruit(this.schedule.shift()!.fruit);
      if (this.phaseT >= WATCH && !this.flyers.length) {
        this.legend.visible = true;
        this.showBanner('Qual apareceu MAIS?');
        sound.play('bell');
        for (const p of this.players) {
          for (const k of KEYS) this.pressed(p.r, k);
          this.ctx.vibrate(p.r.seat.id, 60);
          p.botAt = 0.8 + this.ctx.rng.next() * 2.2 - this.ctx.botSkill * 0.6;
        }
        this.phase = 'answer';
        this.phaseT = 0;
      }
      return;
    }
    if (this.phase === 'answer') {
      for (const p of this.players) {
        if (p.answer !== null) continue;
        if (this.isBot(p.r)) {
          if (this.phaseT >= p.botAt) {
            const ok = this.ctx.rng.next() < 0.5 + this.ctx.botSkill * 0.4 - (this.wave - 1) * 0.05;
            this.answer(p, ok ? this.best : this.ctx.rng.pick([0, 1, 2, 3].filter((i) => i !== this.best)));
          }
          continue;
        }
        KEYS.forEach((k, i) => {
          if (this.pressed(p.r, k)) this.answer(p, i);
        });
      }
      if (this.phaseT >= ANSWER || this.players.every((p) => p.answer !== null)) this.reveal();
      return;
    }
    if (this.phaseT >= 3.5) {
      this.legend.visible = false;
      for (const s of this.legendText) {
        this.legend.remove(s);
        disposeObject(s);
      }
      this.legendText.length = 0;
      for (const p of this.players) {
        this.setSign(p, null);
        p.r.model.setAnim('idle');
      }
      if (this.wave >= ROUNDS) this.endGame();
      else this.startWave();
    }
  }

  protected override animate(dt: number, time: number): void {
    for (let i = this.flyers.length - 1; i >= 0; i--) {
      const f = this.flyers[i]!;
      f.t += dt;
      const s = f.t / f.dur;
      f.g.position.set(f.x0 + (f.x1 - f.x0) * s, 1 + 4 * f.h * s * (1 - s), f.z);
      f.g.rotation.z += dt * 4;
      if (s >= 1) {
        this.scene.remove(f.g);
        disposeObject(f.g);
        this.flyers.splice(i, 1);
      }
    }
    if (this.legend.visible) this.legend.position.y = 4.4 + Math.sin(time * 2) * 0.08;
  }
}

const description = () => 'Passam frutas a voar: conta-as! No fim, carrega na seta da fruta que apareceu MAIS vezes (a primeira seta conta). Quem acertar mais depressa ganha mais pontos.';

export const FruitFocus: MinigameDef = {
  id: 'fruta-certa',
  name: 'Fruta Certa',
  modes: ['ffa'],
  description,
  controls: '✚ Seta da fruta',
  stick: 'dpad',
  buttons: [],
  create: (ctx) => new FruitFocusRun(ctx),
};

export const FruitFocusDuel: MinigameDef = {
  ...FruitFocus,
  id: 'fruta-certa-duelo',
  duel: true,
};
