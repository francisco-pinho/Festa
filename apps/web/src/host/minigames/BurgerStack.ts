/**
 * «Hamburguer Alto» (todos contra todos / equipas, inspirado na Hamburguesería de altura do Jamboree):
 * por cima do teu prato, o próximo ingrediente anda de um lado para o outro. Carrega em Ⓐ para o
 * largar: se cair em cima da pilha, fica (mesmo torto, e a pilha fica torta); se falhar, cai ao chão.
 * Quanto mais alto, mais depressa anda. Ganha o hambúrguer mais alto.
 */
import { sound } from '../audio/Sound';
import * as THREE from 'three';
import { disposeObject, mesh, toon } from '../three/materials';
import { RowMinigame, type Rower } from './RowMinigame';
import type { MinigameContext, MinigameDef, MinigameScore } from './types';
import { rankBy } from './rank';
import { surface } from '../three/surfaces';

type Kind = 'patty' | 'cheese' | 'lettuce' | 'tomato' | 'onion';
const KINDS: Kind[] = ['patty', 'cheese', 'lettuce', 'tomato', 'patty', 'onion'];
const R = 0.5;
const SPACING = 2.6;
const TABLE_Y = 1;
const SWING = 0.95;
const FALL = 9;

const THICK: Record<Kind, number> = { patty: 0.17, cheese: 0.06, lettuce: 0.07, tomato: 0.08, onion: 0.07 };

function ingredient(kind: Kind): THREE.Group {
  const g = new THREE.Group();
  const h = THICK[kind];
  let m: THREE.Mesh;
  if (kind === 'cheese') {
    m = mesh(new THREE.BoxGeometry(R * 1.6, h, R * 1.6), toon('#ffd23f'));
    m.rotation.y = Math.PI / 4;
  } else if (kind === 'lettuce') m = mesh(new THREE.CylinderGeometry(R * 1.15, R * 1.1, h, 10), toon('#4fb548'));
  else if (kind === 'tomato') m = mesh(new THREE.CylinderGeometry(R * 0.9, R * 0.9, h, 16), toon('#e8333c'));
  else if (kind === 'onion') m = mesh(new THREE.TorusGeometry(R * 0.75, h / 2, 6, 18), toon('#f0e6ff'));
  else m = mesh(new THREE.CylinderGeometry(R * 1.02, R * 1.02, h, 16), toon('#6b3a1f'));
  if (kind === 'onion') m.rotation.x = Math.PI / 2;
  m.position.y = h / 2;
  g.add(m);
  return g;
}

interface Layer {
  g: THREE.Group;
  x: number;
  h: number;
}

interface Cook {
  r: Rower;
  layers: Layer[];
  /** Altura do topo da pilha (em cima do pão de baixo). */
  top: number;
  /** Posição x do topo da pilha (relativa ao prato). */
  topX: number;
  hold: THREE.Group | null;
  holdKind: Kind;
  phase: number;
  speed: number;
  drop: { g: THREE.Group; x: number; y: number; kind: Kind } | null;
  wait: number;
  next: number;
  botAim: number;
}

class BurgerStackRun extends RowMinigame {
  protected readonly duration = 40;
  private readonly cooks: Cook[];
  private readonly falling: { g: THREE.Group; v: THREE.Vector3; spin: number; life: number }[] = [];
  private camY = 2.5;

  constructor(ctx: MinigameContext) {
    super(ctx, { spacing: SPACING });
    this.cooks = this.row.map((r) => {
      r.model.root.position.z = -1.1;
      // Mesa com prato e o pão de baixo.
      const table = mesh(new THREE.BoxGeometry(1.8, TABLE_Y, 1.2), surface('wood', '#b8743f'), { receive: true });
      table.position.set(r.x, TABLE_Y / 2, 0.4);
      const plate = mesh(new THREE.CylinderGeometry(R * 1.5, R * 1.3, 0.06, 20), toon('#f4f1ea'));
      plate.position.set(r.x, TABLE_Y + 0.03, 0.4);
      const bun = mesh(new THREE.CylinderGeometry(R * 1.05, R, 0.18, 18), toon('#d9933f'));
      bun.position.set(r.x, TABLE_Y + 0.15, 0.4);
      this.scene.add(table, plate, bun);
      const c: Cook = { r, layers: [], top: TABLE_Y + 0.24, topX: 0, hold: null, holdKind: 'patty', phase: ctx.rng.next() * 6, speed: 2.2, drop: null, wait: 0, next: 0, botAim: 0 };
      this.newIngredient(c);
      return c;
    });
    this.placeCamera(1);
  }

  private placeCamera(k: number): void {
    const width = this.row.length * SPACING;
    const tallest = Math.max(...this.cooks.map((c) => c.top));
    this.camY += (Math.max(2.5, tallest + 0.5) - this.camY) * k;
    this.camera.position.set(0, this.camY + 2.5, Math.max(9.5, width * 0.95));
    this.camera.lookAt(0, this.camY, 0);
  }

  private score(id: string): number {
    const c = this.cooks.find((x) => x.r.seat.id === id)!;
    if (this.ctx.mode === 'ffa') return c.layers.length;
    const mates = this.cooks.filter((x) => x.r.seat.team === c.r.seat.team);
    return mates.reduce((s, x) => s + x.layers.length, 0) / mates.length;
  }

  scores(): MinigameScore[] {
    return this.cooks.map((c) => ({ id: c.r.seat.id, value: `🍔 ${c.layers.length}` }));
  }

  winners(): string[] {
    const ids = this.cooks.map((c) => c.r.seat.id);
    const best = Math.max(...ids.map((id) => this.score(id)));
    if (best <= 0) return [];
    const top = ids.filter((id) => Math.abs(this.score(id) - best) < 1e-6);
    return top.length === ids.length ? [] : top;
  }

  override ranking(): string[][] {
    return rankBy(this.cooks.map((c) => c.r.seat.id), (id) => this.score(id));
  }

  private newIngredient(c: Cook): void {
    c.holdKind = KINDS[(c.layers.length + this.ctx.rng.int(0, 1)) % KINDS.length]!;
    c.hold = ingredient(c.holdKind);
    this.scene.add(c.hold);
    // Cada camada a mais faz o ingrediente andar mais depressa.
    c.speed = 2.2 + c.layers.length * 0.12;
    c.botAim = (this.ctx.rng.next() * 2 - 1) * (0.05 + (1 - this.ctx.botSkill) * 0.7);
  }

  private holdX(c: Cook): number {
    return Math.sin(c.phase) * SWING;
  }

  private release(c: Cook): void {
    if (!c.hold || c.drop) return;
    c.drop = { g: c.hold, x: this.holdX(c), y: c.top + 1.3, kind: c.holdKind };
    c.hold = null;
    sound.play('whoosh', { vol: 0.2, pitch: 1.6 });
  }

  private land(c: Cook): void {
    const d = c.drop!;
    c.drop = null;
    const off = d.x - c.topX;
    if (Math.abs(off) <= R * 1.15) {
      d.g.position.set(c.r.x + d.x, c.top, 0.4);
      c.layers.push({ g: d.g, x: d.x, h: THICK[d.kind] });
      c.top += THICK[d.kind];
      // A pilha vai ficando torta (o topo segue o ingrediente, devagarinho).
      c.topX += off * 0.6;
      const perfect = Math.abs(off) < 0.12;
      if (perfect) this.float('Perfeito!', c.r.x, c.top + 0.8, '#4cd964', 0.45, 0.6);
      sound.play('pop', { vol: 0.4, pitch: 0.8 + Math.min(1, c.layers.length * 0.03) });
      this.ctx.vibrate(c.r.seat.id, perfect ? 40 : 20);
    } else {
      // Falhou a pilha: escorrega para o lado e cai ao chão.
      this.falling.push({ g: d.g, v: new THREE.Vector3(Math.sign(off) * 2.5, 1.5, 1.2), spin: Math.sign(off) * 6, life: 1.5 });
      d.g.position.set(c.r.x + d.x, c.top, 0.4);
      sound.play('aww', { vol: 0.25 });
      this.ctx.vibrate(c.r.seat.id, 150);
    }
    c.wait = 0.35;
  }

  protected step(dt: number): void {
    for (const c of this.cooks) {
      if (c.hold) {
        const before = this.holdX(c);
        c.phase += c.speed * dt;
        if (this.isBot(c.r)) {
          // Bot: larga quando o ingrediente passa por cima do topo (com erro conforme a dificuldade).
          const aim = c.topX + c.botAim;
          const now = this.holdX(c);
          if ((before - aim) * (now - aim) <= 0) this.release(c);
        } else if (this.pressed(c.r, 'a')) this.release(c);
      } else if (!c.drop) {
        c.wait -= dt;
        this.pressed(c.r, 'a');
        if (c.wait <= 0) this.newIngredient(c);
      }
      if (c.drop) {
        c.drop.y -= FALL * dt;
        c.drop.g.position.set(c.r.x + c.drop.x, c.drop.y, 0.4);
        if (c.drop.y <= c.top) this.land(c);
      }
    }
  }

  protected override animate(dt: number, time: number): void {
    for (const c of this.cooks) {
      if (c.hold) c.hold.position.set(c.r.x + this.holdX(c), c.top + 1.3 + Math.sin(time * 6) * 0.03, 0.4);
      // A pilha alta abana um bocadinho.
      const sway = Math.sin(time * 2 + c.r.x) * Math.min(0.06, c.layers.length * 0.002);
      c.layers.forEach((l, i) => (l.g.position.x = c.r.x + l.x + sway * i * 0.2));
    }
    for (let i = this.falling.length - 1; i >= 0; i--) {
      const f = this.falling[i]!;
      f.life -= dt;
      f.v.y -= 14 * dt;
      f.g.position.addScaledVector(f.v, dt);
      f.g.rotation.z += f.spin * dt;
      if (f.life <= 0 || f.g.position.y < -0.5) {
        this.scene.remove(f.g);
        disposeObject(f.g);
        this.falling.splice(i, 1);
      }
    }
    this.placeCamera(Math.min(1, dt * 2));
  }
}

export const BurgerStack: MinigameDef = {
  id: 'hamburguer-alto',
  name: 'Hamburguer Alto',
  modes: ['ffa', 'teams'],
  description: () => 'Faz o hambúrguer mais alto! O ingrediente anda de um lado para o outro por cima do prato: carrega em Ⓐ para o largar em cima da pilha. Se falhares, cai ao chão. Quanto mais alto, mais depressa anda.',
  controls: 'Ⓐ Largar o ingrediente',
  stick: false,
  buttons: [{ id: 'a', label: 'Largar' }],
  create: (ctx) => new BurgerStackRun(ctx),
};
