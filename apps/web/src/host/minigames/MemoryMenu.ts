/**
 * «Ementa de Memória» (todos contra todos, inspirado no Memory Menu do Pummel Party): o cozinheiro
 * põe um pedido no balcão (hambúrgueres, pizzas, gelados e donuts, misturados) só por uns segundos.
 * Depois cada um monta o seu tabuleiro: ◀▶ escolhe a comida, ▲▼ muda a quantidade, Ⓐ serve.
 * +1 ponto por cada comida com a quantidade certa e +2 se acertar o pedido todo. Três pedidos.
 */
import { sound } from '../audio/Sound';
import * as THREE from 'three';
import type { ButtonId } from '@festa/shared';
import { CharacterModel } from '../three/CharacterModel';
import { NARRATOR } from '../three/characterAssets';
import { disposeObject, mesh, textSprite, toon } from '../three/materials';
import { RowMinigame, type Rower } from './RowMinigame';
import type { MinigameContext, MinigameDef, MinigameScore } from './types';
import { rankBy } from './rank';
import { surface } from '../three/surfaces';

type Food = 'burger' | 'pizza' | 'icecream' | 'donut';
const FOODS: Food[] = ['burger', 'pizza', 'icecream', 'donut'];
const ORDERS = 3;
const MAX = 4;
const SPACING = 2.6;
const COL = 0.6;
const TRAY_Y = 3.3;

/** Comida de desenho animado com cerca de 1 m de largura, assente em y = 0. */
function foodModel(f: Food): THREE.Group {
  const g = new THREE.Group();
  if (f === 'burger') {
    const bottom = mesh(new THREE.CylinderGeometry(0.5, 0.45, 0.18, 16), toon('#d9933f'));
    bottom.position.y = 0.09;
    const patty = mesh(new THREE.CylinderGeometry(0.53, 0.53, 0.15, 16), toon('#6b3a1f'));
    patty.position.y = 0.26;
    const cheese = mesh(new THREE.BoxGeometry(0.8, 0.05, 0.8), toon('#ffd23f'));
    cheese.position.y = 0.35;
    cheese.rotation.y = Math.PI / 4;
    const lettuce = mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.05, 16), toon('#4fb548'));
    lettuce.position.y = 0.39;
    const top = mesh(new THREE.SphereGeometry(0.5, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), toon('#e0a04a'));
    top.scale.y = 0.65;
    top.position.y = 0.41;
    g.add(bottom, patty, cheese, lettuce, top);
  } else if (f === 'pizza') {
    const slice = mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.1, 12, 1, false, -Math.PI / 6, Math.PI / 3), toon('#ffcf5a'));
    slice.position.set(0, 0.05, -0.4);
    const crust = mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.76, 8), toon('#c98a3a'));
    crust.rotation.z = Math.PI / 2;
    crust.position.set(0, 0.1, 0.28);
    g.add(slice, crust);
    for (const [x, z] of [[0, 0.05], [-0.12, -0.2], [0.13, -0.15]] as const) {
      const pep = mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.03, 10), toon('#d6452f'), { cast: false });
      pep.position.set(x, 0.12, z);
      g.add(pep);
    }
  } else if (f === 'icecream') {
    const cone = mesh(new THREE.ConeGeometry(0.24, 0.65, 12), toon('#e0a860'));
    cone.rotation.x = Math.PI;
    cone.position.y = 0.33;
    const scoop = mesh(new THREE.SphereGeometry(0.29, 14, 10), toon('#ff9ecb'));
    scoop.position.y = 0.72;
    const cherry = mesh(new THREE.SphereGeometry(0.07, 8, 6), toon('#e8333c'));
    cherry.position.y = 1.02;
    g.add(cone, scoop, cherry);
  } else {
    const dough = mesh(new THREE.TorusGeometry(0.32, 0.15, 10, 20), toon('#c98a4a'));
    dough.rotation.x = Math.PI / 2;
    dough.position.y = 0.15;
    const glaze = mesh(new THREE.TorusGeometry(0.32, 0.12, 10, 20), toon('#5ab4ff'));
    glaze.rotation.x = Math.PI / 2;
    glaze.position.y = 0.22;
    g.add(dough, glaze);
  }
  return g;
}

interface Player {
  r: Rower;
  counts: number[];
  col: number;
  served: boolean;
  points: number;
  tray: THREE.Group;
  nums: (THREE.Sprite | null)[];
  marks: THREE.Sprite[];
  cursor: THREE.Mesh;
  botAt: number;
}

class MemoryMenuRun extends RowMinigame {
  protected readonly duration = 75;
  private readonly chef: CharacterModel;
  private readonly players: Player[];
  private readonly shown: THREE.Group[] = [];
  private order: number[] = [0, 0, 0, 0];
  private orderNo = 0;
  private phase: 'pause' | 'show' | 'answer' | 'reveal' = 'pause';
  private phaseT = -0.5;
  private banner: THREE.Sprite | null = null;

  constructor(ctx: MinigameContext) {
    super(ctx, { spacing: SPACING });
    for (const r of this.row) r.model.root.position.z = 2.2;
    // Balcão do cozinheiro ao fundo.
    const counter = mesh(new THREE.BoxGeometry(8, 1, 1.6), surface('planks', '#b8743f', { along: 'y' }), { receive: true });
    counter.position.set(0, 0.5, -3);
    const top = mesh(new THREE.BoxGeometry(8.2, 0.1, 1.8), surface('tiles', '#f2efe6'), { receive: true });
    top.position.set(0, 1.05, -3);
    this.scene.add(counter, top);
    this.chef = new CharacterModel(NARRATOR);
    this.chef.root.position.set(0, 0, -4.6);
    this.chef.faceYaw(0, true);
    this.scene.add(this.chef.root);
    this.players = this.row.map((r) => {
      const tray = new THREE.Group();
      tray.position.set(r.x, TRAY_Y, 2.2);
      const board = mesh(new THREE.BoxGeometry(COL * 4 + 0.2, 0.06, 0.55), toon('#7a8a99'), { cast: false });
      board.position.y = -0.05;
      tray.add(board);
      FOODS.forEach((f, i) => {
        const m = foodModel(f);
        m.scale.setScalar(0.42);
        m.position.set((i - 1.5) * COL, 0, 0);
        tray.add(m);
      });
      const cursor = mesh(new THREE.BoxGeometry(COL * 0.85, 0.08, 0.08), toon('#ffd23f'), { cast: false });
      cursor.position.set(-1.5 * COL, -0.62, 0.3);
      tray.add(cursor);
      tray.visible = false;
      this.scene.add(tray);
      return { r, counts: [0, 0, 0, 0], col: 0, served: false, points: 0, tray, nums: [null, null, null, null], marks: [], cursor, botAt: 0 };
    });
    const width = this.row.length * SPACING;
    this.camera.position.set(0, 6.5, Math.max(11, width * 0.95));
    this.camera.lookAt(0, 2, -1);
  }

  scores(): MinigameScore[] {
    return this.players.map((p) => ({ id: p.r.seat.id, value: `${p.served && this.phase === 'answer' ? '✔ ' : ''}${p.points} pts` }));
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
    this.banner = textSprite(text, { height: 0.75, color, stroke: '#1d1433' });
    this.banner.position.set(0, 5.6, -3);
    this.scene.add(this.banner);
  }

  private clearShown(): void {
    for (const g of this.shown) {
      this.scene.remove(g);
      disposeObject(g);
    }
    this.shown.length = 0;
  }

  private newOrder(): void {
    this.orderNo++;
    const total = Math.min(10, 3 + this.orderNo * 2 + this.ctx.rng.int(0, 1));
    this.order = [0, 0, 0, 0];
    for (let i = 0; i < total; i++) {
      const options = FOODS.map((_, k) => k).filter((k) => this.order[k]! < MAX);
      this.order[this.ctx.rng.pick(options)]!++;
    }
    // Tudo misturado no balcão (lugares ao calhas), para custar a contar.
    const slots: [number, number][] = [];
    for (let x = 0; x < 6; x++) for (let z = 0; z < 2; z++) slots.push([-3.1 + x * 1.24, -3.4 + z * 0.8]);
    this.ctx.rng.shuffle(slots);
    let s = 0;
    this.order.forEach((n, k) => {
      for (let i = 0; i < n; i++) {
        const [x, z] = slots[s++]!;
        const m = foodModel(FOODS[k]!);
        m.scale.setScalar(0.85);
        m.position.set(x + (this.ctx.rng.next() - 0.5) * 0.2, 1.1, z);
        m.rotation.y = this.ctx.rng.next() * Math.PI * 2;
        this.scene.add(m);
        this.shown.push(m);
      }
    });
    for (const p of this.players) {
      p.counts = [0, 0, 0, 0];
      p.col = 0;
      p.served = false;
      p.tray.visible = false;
      for (const m of p.marks) {
        p.tray.remove(m);
        disposeObject(m);
      }
      p.marks = [];
      for (let i = 0; i < 4; i++) this.setNum(p, i);
    }
    this.chef.setAnim('talk');
    this.showBanner(`Pedido ${this.orderNo}/${ORDERS}: decora!`, '#ffd23f');
    sound.play('bell');
    this.phase = 'show';
    this.phaseT = 0;
  }

  private get showTime(): number {
    return Math.max(2.6, 4.2 - this.orderNo * 0.4);
  }

  private setNum(p: Player, i: number): void {
    const old = p.nums[i];
    if (old) {
      p.tray.remove(old);
      disposeObject(old);
    }
    const s = textSprite(String(p.counts[i]), { height: 0.36, color: p.served ? '#4cd964' : '#ffffff', stroke: '#1d1433' });
    s.position.set((i - 1.5) * COL, -0.32, 0.3);
    p.tray.add(s);
    p.nums[i] = s;
  }

  private startAnswer(): void {
    this.clearShown();
    this.chef.setAnim('idle');
    this.showBanner('Monta o tabuleiro!  ◀▶ comida · ▲▼ quantos · Ⓐ servir');
    for (const p of this.players) {
      p.tray.visible = true;
      for (const d of ['up', 'down', 'left', 'right', 'a'] as ButtonId[]) this.pressed(p.r, d);
      this.ctx.vibrate(p.r.seat.id, 60);
      p.botAt = 2 + this.ctx.rng.next() * 3.5 - this.ctx.botSkill;
    }
    this.phase = 'answer';
    this.phaseT = 0;
  }

  private serve(p: Player): void {
    if (p.served) return;
    p.served = true;
    p.r.model.setAnim('cheer');
    for (let i = 0; i < 4; i++) this.setNum(p, i);
    p.cursor.visible = false;
    this.ctx.vibrate(p.r.seat.id, 40);
    sound.play('pop', { vol: 0.5 });
  }

  private reveal(): void {
    for (const p of this.players) this.serve(p);
    // O pedido volta ao balcão, arrumado por comida, com a quantidade.
    this.order.forEach((n, k) => {
      const g = new THREE.Group();
      const m = foodModel(FOODS[k]!);
      m.scale.setScalar(0.9);
      g.add(m);
      const t = textSprite(`× ${n}`, { height: 0.55, color: '#ffffff', stroke: '#1d1433' });
      t.position.set(0, 1.4, 0.2);
      g.add(t);
      g.position.set((k - 1.5) * 1.9, 1.1, -3);
      this.scene.add(g);
      this.shown.push(g);
    });
    this.showBanner('O pedido era…');
    this.chef.setAnim('talk2');
    for (const p of this.players) {
      let right = 0;
      FOODS.forEach((_, i) => {
        const ok = p.counts[i] === this.order[i];
        if (ok) right++;
        const m = textSprite(ok ? '✔' : '✖', { height: 0.3, color: ok ? '#4cd964' : '#ff3b5c', stroke: '#1d1433' });
        m.position.set((i - 1.5) * COL, -0.65, 0.3);
        p.tray.add(m);
        p.marks.push(m);
      });
      const gain = right + (right === 4 ? 2 : 0);
      p.points += gain;
      if (gain) this.float(`+${gain}`, p.r.x, 4.4, right === 4 ? '#ffd23f' : '#4cd964', 0.6, 2.2);
      p.r.model.setAnim(right === 4 ? 'cheer' : right >= 2 ? 'idle' : 'sad');
      if (right === 4) this.ctx.vibrate(p.r.seat.id, 150);
    }
    sound.play(this.players.some((p) => p.counts.every((c, i) => c === this.order[i])) ? 'cheer' : 'aww', { vol: 0.6 });
    this.phase = 'reveal';
    this.phaseT = 0;
  }

  protected step(dt: number): void {
    this.phaseT += dt;
    if (this.phase === 'pause') {
      if (this.phaseT >= 0.6) this.newOrder();
      return;
    }
    if (this.phase === 'show') {
      if (this.phaseT >= this.showTime) this.startAnswer();
      return;
    }
    if (this.phase === 'reveal') {
      if (this.phaseT >= 3.2) {
        this.clearShown();
        for (const p of this.players) p.r.model.setAnim('idle');
        if (this.orderNo >= ORDERS) this.endGame();
        else this.newOrder();
      }
      return;
    }
    for (const p of this.players) {
      if (p.served) continue;
      if (this.isBot(p.r)) {
        if (this.phaseT >= p.botAt) {
          // Bot: lembra-se de cada comida com uma probabilidade que depende da dificuldade.
          const keep = 0.62 + this.ctx.botSkill * 0.33 - this.orderNo * 0.04;
          p.counts = this.order.map((n) => (this.ctx.rng.next() < keep ? n : Math.max(0, Math.min(MAX, n + (this.ctx.rng.next() < 0.5 ? -1 : 1)))));
          this.serve(p);
        }
        continue;
      }
      let changed = -1;
      if (this.pressed(p.r, 'left')) p.col = (p.col + 3) % 4;
      if (this.pressed(p.r, 'right')) p.col = (p.col + 1) % 4;
      if (this.pressed(p.r, 'up')) {
        p.counts[p.col] = Math.min(MAX, p.counts[p.col]! + 1);
        changed = p.col;
      }
      if (this.pressed(p.r, 'down')) {
        p.counts[p.col] = Math.max(0, p.counts[p.col]! - 1);
        changed = p.col;
      }
      if (changed >= 0) {
        this.setNum(p, changed);
        sound.play('tick', { vol: 0.3 });
      }
      p.cursor.position.x = (p.col - 1.5) * COL;
      if (this.pressed(p.r, 'a')) this.serve(p);
    }
    if (this.players.every((p) => p.served) || this.phaseT >= 12) this.reveal();
  }

  protected override animate(dt: number, time: number): void {
    this.chef.update(dt);
    for (const g of this.shown) g.position.y = 1.1 + Math.abs(Math.sin(time * 2 + g.position.x)) * 0.05;
  }

  override hideCharacters(): void {
    super.hideCharacters();
    for (const p of this.players) p.tray.visible = false;
  }

  override dispose(): void {
    this.chef.dispose();
    super.dispose();
  }
}

export const MemoryMenu: MinigameDef = {
  id: 'ementa-memoria',
  name: 'Ementa de Memória',
  modes: ['ffa'],
  description: () => 'O cozinheiro mostra o pedido por uns segundos: decora quantas comidas há de cada! Depois monta o tabuleiro: ◀▶ escolhe a comida, ▲▼ muda a quantidade, Ⓐ serve.',
  controls: '✚ ◀▶ comida · ▲▼ quantos · Ⓐ servir',
  stick: 'dpad',
  buttons: [{ id: 'a', label: 'Servir' }],
  create: (ctx) => new MemoryMenuRun(ctx),
};
