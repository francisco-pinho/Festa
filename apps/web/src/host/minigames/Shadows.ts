/**
 * «Sombras» (todos contra todos e duelo, inspirado nas Sombras superpuestas do Jamboree): no ecrã
 * aparece uma sombra feita de várias formas umas por cima das outras. Por baixo há quatro grupos
 * de formas, que aparecem também no telemóvel, pela mesma ordem: toca no que faz aquela sombra
 * (o primeiro toque conta).
 * Quem acertar ganha pontos (mais depressa, mais pontos). Quatro sombras.
 */
import { sound } from '../audio/Sound';
import * as THREE from 'three';
import type { ButtonId, PadShapes } from '@festa/shared';
import { disposeObject, mesh, textSprite, toon } from '../three/materials';
import { RowMinigame, type Rower } from './RowMinigame';
import type { MinigameContext, MinigameDef, MinigameScore } from './types';
import { rankBy } from './rank';
import { kit, model } from '../three/props';

type ShapeId = 'star' | 'heart' | 'circle' | 'triangle' | 'square' | 'diamond' | 'moon' | 'cross' | 'house' | 'drop';
const SHAPES: ShapeId[] = ['star', 'heart', 'circle', 'triangle', 'square', 'diamond', 'moon', 'cross', 'house', 'drop'];
const COLORS: Record<ShapeId, string> = {
  star: '#ffd23f',
  heart: '#ff3b5c',
  circle: '#2f7dff',
  triangle: '#25c26b',
  square: '#ff8a3a',
  diamond: '#3fd1d1',
  moon: '#c9b8ff',
  cross: '#e84393',
  house: '#a0703c',
  drop: '#5ab4ff',
};
/** Botão que cada opção envia do telemóvel, da esquerda para a direita. */
const KEYS: ButtonId[] = ['left', 'up', 'down', 'right'];
const ROUNDS = 4;
const ANSWER = 9;
const SCREEN_Y = 4.4;
const SCREEN_Z = -4;

/** Contorno de cada forma, com cerca de 1 m de largura, centrado na origem. */
function outline(id: ShapeId): THREE.Shape {
  const s = new THREE.Shape();
  const poly = (pts: [number, number][]) => {
    s.moveTo(pts[0]![0], pts[0]![1]);
    for (const [x, y] of pts.slice(1)) s.lineTo(x, y);
    s.closePath();
  };
  switch (id) {
    case 'star': {
      const pts: [number, number][] = [];
      for (let i = 0; i < 10; i++) {
        const a = Math.PI / 2 + (i / 10) * Math.PI * 2;
        const r = i % 2 ? 0.22 : 0.52;
        pts.push([Math.cos(a) * r, Math.sin(a) * r]);
      }
      poly(pts);
      break;
    }
    case 'heart':
      s.moveTo(0, -0.45);
      s.bezierCurveTo(-0.6, 0, -0.45, 0.5, 0, 0.22);
      s.bezierCurveTo(0.45, 0.5, 0.6, 0, 0, -0.45);
      break;
    case 'circle':
      s.absarc(0, 0, 0.45, 0, Math.PI * 2, false);
      break;
    case 'triangle':
      poly([
        [0, 0.5],
        [-0.5, -0.4],
        [0.5, -0.4],
      ]);
      break;
    case 'square':
      poly([
        [-0.4, -0.4],
        [0.4, -0.4],
        [0.4, 0.4],
        [-0.4, 0.4],
      ]);
      break;
    case 'diamond':
      poly([
        [0, 0.55],
        [-0.38, 0],
        [0, -0.55],
        [0.38, 0],
      ]);
      break;
    case 'moon':
      s.absarc(0, 0, 0.48, Math.PI * 0.35, Math.PI * 1.65, false);
      s.absarc(0.2, 0, 0.36, Math.PI * 1.55, Math.PI * 0.45, true);
      break;
    case 'cross':
      poly([
        [-0.15, 0.5],
        [0.15, 0.5],
        [0.15, 0.15],
        [0.5, 0.15],
        [0.5, -0.15],
        [0.15, -0.15],
        [0.15, -0.5],
        [-0.15, -0.5],
        [-0.15, -0.15],
        [-0.5, -0.15],
        [-0.5, 0.15],
        [-0.15, 0.15],
      ]);
      break;
    case 'house':
      poly([
        [-0.4, -0.45],
        [0.4, -0.45],
        [0.4, 0.1],
        [0, 0.5],
        [-0.4, 0.1],
      ]);
      break;
    default:
      s.moveTo(0, 0.55);
      s.bezierCurveTo(0.15, 0.25, 0.4, 0, 0.35, -0.2);
      s.absarc(0, -0.2, 0.35, 0, Math.PI, true);
      s.bezierCurveTo(-0.4, 0, -0.15, 0.25, 0, 0.55);
  }
  return s;
}

/** O mesmo contorno em SVG, para o telemóvel. */
function svgPath(id: ShapeId): string {
  return `M${outline(id).getPoints(12).map((p) => `${p.x.toFixed(2)} ${p.y.toFixed(2)}`).join('L')}Z`;
}

/** Forma em 3D (colorida) para as opções. */
function solid(id: ShapeId): THREE.Mesh {
  const geo = new THREE.ExtrudeGeometry(outline(id), { depth: 0.15, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2 });
  return mesh(geo, toon(COLORS[id]));
}

interface Piece {
  id: ShapeId;
  x: number;
  y: number;
  rot: number;
  scale: number;
}

interface Player {
  r: Rower;
  answer: number | null;
  at: number;
  points: number;
  sign: THREE.Sprite | null;
  botAt: number;
}

class ShadowsRun extends RowMinigame {
  protected readonly duration = ROUNDS * (ANSWER + 4.5) + 3;
  private readonly players: Player[];
  private readonly shadow = new THREE.Group();
  private readonly options = new THREE.Group();
  private pieces: Piece[] = [];
  private correct = 0;
  /** As opções desta ronda, como vão para o telemóvel (mesma ordem do ecrã). */
  private phone: PadShapes['options'] = [];
  private round = 0;
  private phase: 'pause' | 'answer' | 'reveal' = 'pause';
  private phaseT = 0.3;
  private banner: THREE.Sprite | null = null;
  private readonly black = new THREE.MeshBasicMaterial({ color: '#15101f' });

  constructor(ctx: MinigameContext) {
    super(ctx, { spacing: 2.1 });
    for (const r of this.row) {
      r.model.root.position.z = 4;
      r.model.faceYaw(Math.PI, true);
    }
    this.players = this.row.map((r) => ({ r, answer: null, at: 0, points: 0, sign: null, botAt: 0 }));
    // Tira do telemóvel as opções do treino.
    for (const r of this.row) ctx.showShapes(r.seat.id);
    // Ecrã branco iluminado por trás, numa moldura.
    const screen = model('sombras', 'ecra');
    screen.position.z = SCREEN_Z;
    this.scene.add(screen, this.shadow, this.options);
    this.camera.position.set(0, 5.5, Math.max(12, this.row.length * 2.1 * 0.85 + 4));
    this.camera.lookAt(0, 3.2, -2);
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
    this.banner = textSprite(text, { height: 0.6, color, stroke: '#1d1433' });
    this.banner.position.set(0, SCREEN_Y + 2.7, SCREEN_Z);
    this.scene.add(this.banner);
  }

  private setSign(p: Player, text: string | null, color = '#ffffff'): void {
    if (p.sign) {
      p.r.model.root.remove(p.sign);
      disposeObject(p.sign);
      p.sign = null;
    }
    if (!text) return;
    p.sign = textSprite(text, { height: 0.5, color, stroke: '#1d1433' });
    p.sign.position.y = 3.2;
    p.r.model.root.add(p.sign);
  }

  private clear(g: THREE.Group): void {
    for (const c of [...g.children]) {
      g.remove(c);
      disposeObject(c);
    }
  }

  private newRound(): void {
    this.round++;
    const count = this.round === 1 ? 2 : 3;
    const ids = this.ctx.rng.shuffle([...SHAPES]).slice(0, count);
    // Formas sobrepostas perto do meio do ecrã, cada uma com o seu tamanho e rotação.
    this.pieces = ids.map((id, i) => ({
      id,
      x: (i - (count - 1) / 2) * 0.75 + (this.ctx.rng.next() - 0.5) * 0.3,
      y: (this.ctx.rng.next() - 0.5) * 0.6,
      rot: (this.ctx.rng.next() - 0.5) * 1.2,
      scale: 1.3 + this.ctx.rng.next() * 0.6,
    }));
    this.clear(this.shadow);
    for (const p of this.pieces) {
      const m = new THREE.Mesh(new THREE.ShapeGeometry(outline(p.id)), this.black);
      m.position.set(p.x, SCREEN_Y + p.y, SCREEN_Z + 0.05 + this.pieces.indexOf(p) * 0.005);
      m.rotation.z = p.rot;
      m.scale.setScalar(p.scale);
      m.userData.id = p.id;
      this.shadow.add(m);
    }
    // Opções: a certa e três parecidas (uma forma trocada).
    this.correct = this.ctx.rng.int(0, 3);
    const used = new Set<string>([ids.slice().sort().join()]);
    const sets: ShapeId[][] = [];
    for (let k = 0; k < 4; k++) {
      if (k === this.correct) {
        sets.push(ids);
        continue;
      }
      for (;;) {
        const swap = this.ctx.rng.int(0, count - 1);
        const other = this.ctx.rng.pick(SHAPES.filter((s) => !ids.includes(s)));
        const set = ids.map((s, i) => (i === swap ? other : s));
        const key = set.slice().sort().join();
        if (used.has(key)) continue;
        used.add(key);
        sets.push(set);
        break;
      }
    }
    this.clear(this.options);
    sets.forEach((set, k) => {
      const cx = (k - 1.5) * 2.6;
      const board = model('sombras', 'placa');
      board.position.set(cx, 1.05, SCREEN_Z + 0.6);
      board.userData.option = k;
      this.options.add(board);
      set.forEach((id, i) => {
        const m = solid(id);
        m.scale.setScalar(0.62);
        m.position.set(cx + (i - (set.length - 1) / 2) * 0.72, 1.05, SCREEN_Z + 0.68);
        m.userData.option = k;
        this.options.add(m);
      });
    });
    this.phone = sets.map((set, k) => ({ id: KEYS[k]!, shapes: set.map((id) => ({ color: COLORS[id], d: svgPath(id) })) }));
    for (const p of this.players) {
      p.answer = null;
      this.setSign(p, null);
      for (const k of KEYS) this.pressed(p.r, k);
      p.botAt = 1.5 + this.ctx.rng.next() * 3.5 - this.ctx.botSkill * 1.2 + count * 0.4;
      this.ctx.showShapes(p.r.seat.id, { options: this.phone });
      this.ctx.vibrate(p.r.seat.id, 50);
    }
    this.showBanner(`Sombra ${this.round}/${ROUNDS}: que formas são?`, '#ffd23f');
    sound.play('bell');
    this.phase = 'answer';
    this.phaseT = 0;
  }

  private answer(p: Player, k: number): void {
    if (p.answer !== null) return;
    p.answer = k;
    p.at = this.phaseT;
    this.ctx.showShapes(p.r.seat.id, { options: this.phone, chosen: KEYS[k] });
    this.setSign(p, '✔', '#4cd964');
    this.ctx.vibrate(p.r.seat.id, 30);
    sound.play('click', { vol: 0.4 });
  }

  private reveal(): void {
    // A sombra ganha cor: vê-se de que formas era feita.
    for (const m of this.shadow.children as THREE.Mesh[]) m.material = toon(COLORS[m.userData.id as ShapeId]);
    const right = this.players.filter((p) => p.answer === this.correct).sort((a, b) => a.at - b.at);
    right.forEach((p, i) => {
      const gain = Math.max(1, 3 - i);
      p.points += gain;
      this.float(`+${gain}`, p.r.x, 3.8, '#ffd23f', 0.6, 4);
      p.r.model.setAnim('cheer');
      this.ctx.vibrate(p.r.seat.id, 120);
    });
    for (const p of this.players) {
      if (p.answer === this.correct) this.setSign(p, '✔', '#4cd964');
      else {
        this.setSign(p, '✖', '#ff3b5c');
        p.r.model.setAnim('sad');
      }
    }
    // Fica só o grupo certo.
    for (const o of this.options.children) o.visible = o.userData.option === this.correct;
    this.showBanner('Era este grupo!', '#4cd964');
    sound.play(right.length ? 'cheer' : 'aww', { vol: 0.6 });
    this.phase = 'reveal';
    this.phaseT = 0;
  }

  protected step(dt: number): void {
    this.phaseT += dt;
    if (this.phase === 'pause') {
      if (this.phaseT >= 0.6) this.newRound();
      return;
    }
    if (this.phase === 'answer') {
      for (const p of this.players) {
        if (p.answer !== null) continue;
        if (this.isBot(p.r)) {
          if (this.phaseT >= p.botAt) {
            const ok = this.ctx.rng.next() < 0.45 + this.ctx.botSkill * 0.45 - this.pieces.length * 0.04;
            this.answer(p, ok ? this.correct : this.ctx.rng.pick([0, 1, 2, 3].filter((k) => k !== this.correct)));
          }
          continue;
        }
        KEYS.forEach((key, k) => {
          if (this.pressed(p.r, key)) this.answer(p, k);
        });
      }
      if (this.phaseT >= ANSWER || this.players.every((p) => p.answer !== null)) this.reveal();
      return;
    }
    if (this.phaseT >= 3.2) {
      for (const p of this.players) {
        this.setSign(p, null);
        p.r.model.setAnim('idle');
      }
      if (this.round >= ROUNDS) this.endGame();
      else this.newRound();
    }
  }

  override dispose(): void {
    this.black.dispose();
    super.dispose();
  }
}

const description = () => 'No ecrã aparece uma sombra feita de várias formas umas por cima das outras. No telemóvel tens os mesmos grupos de formas, pela mesma ordem: toca no que faz aquela sombra (o primeiro toque conta). Quem acertar mais depressa ganha mais pontos.';

export const Shadows: MinigameDef = {
  id: 'sombras',
  name: 'Sombras',
  modes: ['ffa'],
  description,
  controls: 'Toca no grupo certo no telemóvel',
  stick: false,
  buttons: [],
  props: [kit('sombras')],
  create: (ctx) => new ShadowsRun(ctx),
};

export const ShadowsDuel: MinigameDef = {
  ...Shadows,
  id: 'sombras-duelo',
  duel: true,
};
