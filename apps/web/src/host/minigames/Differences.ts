/**
 * «Diferenças» (todos contra todos, inspirado nas Diferencias encubiertas do Jamboree): duas
 * prateleiras com brinquedos, quase iguais. Na da direita há diferenças: a maioria são gémeos quase
 * idênticos (só muda um pormenor), mais uma cor parecida e um tamanho ou um brinquedo que falta.
 * Cada um tem uma moldura da sua cor: mexe-a com a cruz e carrega em Ⓐ em
 * cima de uma diferença. Quem a encontrar primeiro ganha 1 ponto; errar bloqueia-te um bocadinho.
 */
import { sound } from '../audio/Sound';
import * as THREE from 'three';
import type { ButtonId } from '@festa/shared';
import { getCharacter } from '@festa/game';
import { textSprite, toon } from '../three/materials';
import { RowMinigame, type Rower } from './RowMinigame';
import type { MinigameContext, MinigameDef, MinigameScore } from './types';
import { rankBy } from './rank';
import { kit, model } from '../three/props';

const COLS = 4;
const ROWS = 3;
const CELL_X = 1.3;
const CELL_Y = 1.2;
const PANEL_X = 3.2;
const PANEL_Y = 3.4;
const PANEL_Z = -3.5;
const DIFFS = 5;
const LOCK = 1.3;

/** Modelos de blender/modelos/diferencas.py; cada um tem um gémeo quase igual, `<nome>_b`. */
const TOYS = [
  'bola', 'cubo', 'cone', 'lata', 'anel', 'pato', 'joia', 'cogumelo', 'foguetao', 'peixe', 'caneca', 'urso', 'gelado', 'carro', 'estrela', 'cato', 'robo', 'boneco',
] as const;
type Toy = (typeof TOYS)[number];
/** Pares de cores parecidas: a diferença de cor troca uma pela outra. */
const COLOR_PAIRS = [
  ['#ff3b5c', '#ff7ab8'],
  ['#2f7dff', '#35c4f0'],
  ['#ffd23f', '#ff8a3a'],
  ['#25c26b', '#a8dc3a'],
  ['#a040ff', '#e35ad8'],
] as const;
const PALETTE = COLOR_PAIRS.flat();
const similar = (c: string): string => {
  const [a, b] = COLOR_PAIRS.find((p) => (p as readonly string[]).includes(c))!;
  return c === a ? b : a;
};

interface Item {
  toy: Toy;
  twin: boolean;
  color: string;
  size: number;
  present: boolean;
}

/** A cor do brinquedo vai no slot a. */
function toyModel(it: Item): THREE.Object3D {
  if (!it.present) return new THREE.Group();
  const g = model('diferencas', it.twin ? `${it.toy}_b` : it.toy, { a: toon(it.color) });
  g.scale.setScalar(it.size);
  return g;
}

interface Player {
  r: Rower;
  col: number;
  row: number;
  points: number;
  lock: number;
  cursor: THREE.Group;
  color: string;
  botWait: number;
  botTarget: [number, number] | null;
}

class DifferencesRun extends RowMinigame {
  protected readonly duration = 40;
  private readonly players: Player[];
  /** Índices das casas com diferença e se já foi encontrada. */
  private readonly diffs = new Map<number, boolean>();
  private hidden = false;

  constructor(ctx: MinigameContext) {
    super(ctx, { spacing: 1.8 });
    for (const r of this.row) {
      r.model.root.position.z = 3.2;
      r.model.faceYaw(Math.PI, true);
    }
    // As duas prateleiras.
    const left: Item[] = ctx.rng
      .shuffle([...TOYS])
      .slice(0, COLS * ROWS)
      .map((toy) => ({ toy, twin: ctx.rng.next() < 0.5, color: ctx.rng.pick(PALETTE), size: 1, present: true }));
    const right = left.map((it) => ({ ...it }));
    const cells = ctx.rng.shuffle(left.map((_, i) => i)).slice(0, DIFFS);
    cells.forEach((i, k) => {
      const it = right[i]!;
      if (k < 3) it.twin = !it.twin;
      else if (k === 3) it.color = similar(it.color);
      else if (ctx.rng.next() < 0.5) it.size = 1.25;
      else it.present = false;
      this.diffs.set(i, false);
    });
    for (const [side, items] of [
      [-1, left],
      [1, right],
    ] as const) {
      const cx = side * PANEL_X;
      // Estante com COLS × ROWS casas (fundo, prateleiras e laterais).
      const shelf = model('diferencas', 'estante');
      shelf.position.set(cx, PANEL_Y, PANEL_Z - 0.3);
      this.scene.add(shelf);
      items.forEach((it, i) => {
        const t = toyModel(it);
        const p = this.cellPos(side, i);
        t.position.set(p.x, p.y - CELL_Y / 2 + 0.38 + (it.size - 1) * 0.32, PANEL_Z);
        this.scene.add(t);
      });
    }
    const legs = model('diferencas', 'travessa');
    legs.position.set(0, PANEL_Y - (ROWS * CELL_Y) / 2 - 0.3, PANEL_Z - 0.3);
    this.scene.add(legs);
    const tagL = textSprite('Original', { height: 0.45, color: '#ffffff', stroke: '#1d1433' });
    tagL.position.set(-PANEL_X, PANEL_Y + (ROWS * CELL_Y) / 2 + 0.6, PANEL_Z);
    const tagR = textSprite(`Encontra ${DIFFS} diferenças!`, { height: 0.45, color: '#ffd23f', stroke: '#1d1433' });
    tagR.position.set(PANEL_X, PANEL_Y + (ROWS * CELL_Y) / 2 + 0.6, PANEL_Z);
    this.scene.add(tagL, tagR);
    // Uma moldura por jogador, com a cor e a inicial dele.
    this.players = this.row.map((r, i) => {
      const color = getCharacter(r.seat.characterId).color;
      // Quatro tamanhos de moldura (moldura_0 … moldura_3), para não ficarem por cima umas das outras.
      const cursor = model('diferencas', `moldura_${i % 4}`, { a: toon(color) });
      const inset = 0.04 + (i % 4) * 0.07;
      const w = CELL_X - inset * 2;
      const h = CELL_Y - inset * 2;
      const initial = textSprite(r.seat.name.slice(0, 1).toUpperCase(), { height: 0.28, color, stroke: '#1d1433' });
      initial.position.set(-w / 2 + 0.15 + (i % 3) * 0.25, h / 2 - 0.14, 0.05);
      cursor.add(initial);
      this.scene.add(cursor);
      return { r, col: i % COLS, row: 1, points: 0, lock: 0, cursor, color, botWait: 1.5 + ctx.rng.next() * 2, botTarget: null };
    });
    this.camera.position.set(0, 4.6, Math.max(11.5, this.row.length * 1.8 * 0.8 + 4));
    this.camera.lookAt(0, PANEL_Y - 0.4, PANEL_Z + 1);
  }

  private cellPos(side: -1 | 1, i: number): THREE.Vector2 {
    const c = i % COLS;
    const r = Math.floor(i / COLS);
    return new THREE.Vector2(side * PANEL_X + (c - (COLS - 1) / 2) * CELL_X, PANEL_Y + ((ROWS - 1) / 2 - r) * CELL_Y);
  }

  scores(): MinigameScore[] {
    return this.players.map((p) => ({ id: p.r.seat.id, value: `🔍 ${p.points}` }));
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

  override start(): void {
    for (const p of this.players) for (const k of ['up', 'down', 'left', 'right'] as ButtonId[]) this.pressed(p.r, k);
    super.start();
  }

  private pick(p: Player): void {
    const i = p.row * COLS + p.col;
    const found = this.diffs.get(i);
    if (found === false) {
      this.diffs.set(i, true);
      p.points++;
      p.r.model.setAnim('cheer');
      this.ctx.vibrate(p.r.seat.id, 120);
      sound.play('coin', { vol: 0.6 });
      // Círculo da cor de quem encontrou, nas duas prateleiras.
      for (const side of [-1, 1] as const) {
        const pos = this.cellPos(side, i);
        const ring = model('diferencas', 'circulo', { a: toon(p.color) });
        ring.position.set(pos.x, pos.y, PANEL_Z + 0.45);
        this.scene.add(ring);
      }
      this.float('+1', this.cellPos(1, i).x, this.cellPos(1, i).y + 0.6, '#ffd23f', 0.5, PANEL_Z + 0.6);
      if ([...this.diffs.values()].every(Boolean)) this.endGame();
      return;
    }
    if (found === true) return;
    p.lock = LOCK;
    p.r.model.setAnim('sad');
    this.ctx.vibrate(p.r.seat.id, 200);
    sound.play('block', { vol: 0.4 });
  }

  private moveCursor(p: Player, k: ButtonId): void {
    if (k === 'left') p.col = Math.max(0, p.col - 1);
    if (k === 'right') p.col = Math.min(COLS - 1, p.col + 1);
    if (k === 'up') p.row = Math.max(0, p.row - 1);
    if (k === 'down') p.row = Math.min(ROWS - 1, p.row + 1);
  }

  protected step(dt: number): void {
    for (const p of this.players) {
      if (p.lock > 0) {
        p.lock -= dt;
        for (const k of ['a', 'up', 'down', 'left', 'right'] as ButtonId[]) this.pressed(p.r, k);
        if (p.lock <= 0) p.r.model.setAnim('idle');
        continue;
      }
      if (this.isBot(p.r)) {
        p.botWait -= dt;
        if (p.botWait > 0) continue;
        if (!p.botTarget) {
          // Bot: «vê» uma diferença por encontrar (os melhores mais vezes); senão tenta ao calhas.
          const open = [...this.diffs].filter(([, f]) => !f).map(([i]) => i);
          const sees = open.length && this.ctx.rng.next() < 0.25 + this.ctx.botSkill * 0.4;
          const i = sees ? this.ctx.rng.pick(open) : this.ctx.rng.int(0, COLS * ROWS - 1);
          p.botTarget = [i % COLS, Math.floor(i / COLS)];
        }
        const [tc, tr] = p.botTarget;
        if (p.col !== tc) this.moveCursor(p, p.col < tc ? 'right' : 'left');
        else if (p.row !== tr) this.moveCursor(p, p.row < tr ? 'down' : 'up');
        else {
          this.pick(p);
          p.botTarget = null;
          p.botWait = 1.6 + this.ctx.rng.next() * 2.5 - this.ctx.botSkill * 1.1;
          continue;
        }
        p.botWait = 0.18;
        continue;
      }
      for (const k of ['up', 'down', 'left', 'right'] as ButtonId[]) if (this.pressed(p.r, k)) this.moveCursor(p, k);
      if (this.pressed(p.r, 'a')) this.pick(p);
    }
  }

  protected override animate(dt: number, time: number): void {
    for (const p of this.players) {
      const pos = this.cellPos(1, p.row * COLS + p.col);
      p.cursor.position.x += (pos.x - p.cursor.position.x) * Math.min(1, dt * 18);
      p.cursor.position.y += (pos.y - p.cursor.position.y) * Math.min(1, dt * 18);
      p.cursor.position.z = PANEL_Z + 0.5;
      p.cursor.visible = !this.hidden && (p.lock <= 0 || Math.sin(time * 20) > 0);
    }
  }

  override hideCharacters(): void {
    super.hideCharacters();
    this.hidden = true;
  }
}

export const Differences: MinigameDef = {
  id: 'diferencas',
  rounds: 2,
  name: 'Diferenças',
  modes: ['ffa'],
  description: () => `Duas prateleiras quase iguais: na da direita há ${DIFFS} diferenças! Mexe a tua moldura com a cruz e carrega em Ⓐ em cima de uma diferença. Quem a encontrar primeiro ganha o ponto; se errares, ficas bloqueado um bocadinho.`,
  controls: '✚ Mexer a moldura · Ⓐ É aqui!',
  stick: 'dpad',
  buttons: [{ id: 'a', label: 'É aqui!' }],
  props: [kit('diferencas')],
  create: (ctx) => new DifferencesRun(ctx),
};
