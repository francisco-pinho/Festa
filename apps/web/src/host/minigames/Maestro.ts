/**
 * «Diz o Maestro»: o maestro mostra uma sequência de setas, uma de cada vez. Depois toda a gente
 * a repete na cruz do comando: cada seta carregada acende uma bolinha branca no cartão do jogador.
 * No fim, as bolinhas viram certo ou cruz, e quem errou (ou não acabou a tempo) sai. Cada ronda
 * tem mais uma seta e passa mais depressa.
 */
import { sound } from '../audio/Sound';
import * as THREE from 'three';
import { getCharacter } from '@festa/game';
import type { ButtonId } from '@festa/shared';
import { CharacterModel } from '../three/CharacterModel';
import { NARRATOR } from '../three/characterAssets';
import { disposeObject, FONT, textSprite } from '../three/materials';
import { kit, model } from '../three/props';
import { RowMinigame, type Rower } from './RowMinigame';
import type { MinigameContext, MinigameDef, MinigameScore } from './types';

type Dir = 'up' | 'down' | 'left' | 'right';
const DIRS: Dir[] = ['up', 'down', 'left', 'right'];
const ARROW: Record<Dir, string> = { up: '⬆️', down: '⬇️', left: '⬅️', right: '➡️' };
const COLOR: Record<Dir, string> = { up: '#25c26b', down: '#ff3b5c', left: '#2f7dff', right: '#ffd23f' };

/** Segundos entre bolinhas ao mostrar os resultados. */
const REVEAL = 0.25;

type Mark = 'empty' | 'filled' | 'ok' | 'bad';

/** Cartão com o nome do jogador e uma bolinha por seta, na cor da personagem. */
class PlayerCard {
  readonly sprite: THREE.Sprite;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly tex: THREE.CanvasTexture;

  constructor(private readonly name: string, private readonly color: string) {
    const canvas = document.createElement('canvas');
    canvas.width = 430;
    canvas.height = 210;
    this.ctx = canvas.getContext('2d')!;
    this.tex = new THREE.CanvasTexture(canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.tex, depthTest: false, depthWrite: false, transparent: true }));
    this.sprite.scale.set(2.15, 1.05, 1);
    this.sprite.renderOrder = 10;
    this.paint([]);
  }

  paint(marks: Mark[]): void {
    const c = this.ctx;
    const { width: w, height: h } = c.canvas;
    c.clearRect(0, 0, w, h);
    c.beginPath();
    c.roundRect(6, 6, w - 12, h - 12, 36);
    c.fillStyle = this.color;
    c.fill();
    c.lineWidth = 10;
    c.strokeStyle = '#1d1433';
    c.stroke();

    c.font = `bold 66px ${FONT}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.lineJoin = 'round';
    c.lineWidth = 12;
    const nameY = marks.length ? 52 : h / 2;
    c.strokeText(this.name, w / 2, nameY, w - 50);
    c.fillStyle = '#ffffff';
    c.fillText(this.name, w / 2, nameY, w - 50);

    // Mais de 5 setas: duas filas.
    const perRow = marks.length > 5 ? Math.ceil(marks.length / 2) : marks.length;
    const pitch = Math.min(marks.length > 5 ? 54 : 78, (w - 40) / perRow);
    const rad = pitch * 0.43;
    marks.forEach((m, i) => {
      const line = Math.floor(i / perRow);
      const inRow = Math.min(perRow, marks.length - line * perRow);
      const x = w / 2 + ((i % perRow) - (inRow - 1) / 2) * pitch;
      const y = marks.length > 5 ? 113 + line * 54 : 140;
      c.beginPath();
      c.arc(x, y, rad, 0, Math.PI * 2);
      c.fillStyle = m === 'empty' ? 'rgba(29, 20, 51, 0.55)' : '#ffffff';
      c.fill();
      c.lineWidth = 4;
      c.strokeStyle = '#1d1433';
      c.stroke();
      if (m !== 'ok' && m !== 'bad') return;
      const k = rad * 0.5;
      c.beginPath();
      if (m === 'ok') {
        c.moveTo(x - k * 1.1, y);
        c.lineTo(x - k * 0.25, y + k * 0.85);
        c.lineTo(x + k * 1.15, y - k * 0.8);
      } else {
        c.moveTo(x - k, y - k);
        c.lineTo(x + k, y + k);
        c.moveTo(x + k, y - k);
        c.lineTo(x - k, y + k);
      }
      c.lineCap = 'round';
      c.lineWidth = rad * 0.42;
      c.strokeStyle = m === 'ok' ? '#0f9d45' : '#e5173f';
      c.stroke();
    });
    this.tex.needsUpdate = true;
  }
}

interface Player {
  r: Rower;
  /** Setas carregadas nesta ronda. */
  inputs: Dir[];
  marks: Mark[];
  card: PlayerCard;
  points: number;
  /** Bot: tempo até à próxima seta. */
  botWait: number;
}

class MaestroRun extends RowMinigame {
  protected readonly duration = 75;
  private readonly maestro: CharacterModel;
  private readonly players: Player[];
  private seq: Dir[] = [];
  private phase: 'show' | 'input' | 'reveal' | 'pause' = 'pause';
  private phaseT = 0;
  private shown = -1;
  /** Quantas bolinhas já mostraram o resultado. */
  private revealed = 0;
  private arrow: THREE.Sprite | null = null;
  /** Número do passo por baixo da seta («2/5»): mostra que é uma seta nova, mesmo repetida. */
  private stepLabel: THREE.Sprite | null = null;
  private arrowAge = 0;
  private arrowBase = new THREE.Vector3(1, 1, 1);
  private round = 0;

  constructor(ctx: MinigameContext) {
    super(ctx, { spacing: 2.3, split: { points: [[-1.3, 2.8], [2.9, 2.5], [4.4, -2.3]], pitch: 0.15 } });
    // Os jogadores ficam mais à frente; o maestro num estrado ao fundo.
    for (const r of this.row) r.model.root.position.z = 2.5;
    const podium = model('maestro', 'estrado');
    podium.position.set(0, 0, -3);
    this.shared.add(podium);
    this.maestro = new CharacterModel(NARRATOR);
    this.maestro.root.position.set(0, 0.7, -3);
    this.maestro.faceYaw(0, true);
    this.shared.add(this.maestro.root);
    // Ecrã dividido: mais pequeno, para as metades se poderem aproximar da fila.
    if (this.rowSplit) this.shared.scale.setScalar(0.75);
    this.players = this.row.map((r) => {
      // O cartão leva o nome e fica aos pés: por cima da cabeça taparia o maestro.
      if (r.label) {
        r.model.root.remove(r.label);
        disposeObject(r.label);
        r.label = undefined;
      }
      const card = new PlayerCard(r.seat.name, getCharacter(r.seat.characterId).color);
      card.sprite.position.y = -0.75;
      r.model.root.add(card.sprite);
      return { r, inputs: [], marks: [], card, points: 0, botWait: 0 };
    });
    this.camera.position.set(0, 5, Math.max(11, this.row.length * 2.3));
    this.camera.lookAt(0, 1.3, -0.5);
    this.phaseT = -1; // pequena pausa antes da primeira sequência
  }

  scores(): MinigameScore[] {
    return this.players.map((p) => ({ id: p.r.seat.id, value: p.r.alive ? `🎼 ${p.points}` : '✖' }));
  }

  winners(): string[] {
    const alive = this.players.filter((p) => p.r.alive);
    if (this.ctx.mode !== 'ffa') return this.survivorsWin();
    if (!alive.length || alive.length === this.players.length) {
      // Toda a gente fora (ou toda a gente dentro): ganha quem acertou mais sequências.
      const best = Math.max(...this.players.map((p) => p.points));
      const top = this.players.filter((p) => p.points === best);
      return best > 0 && top.length < this.players.length ? top.map((p) => p.r.seat.id) : [];
    }
    return alive.map((p) => p.r.seat.id);
  }

  private showArrow(d: Dir | null): void {
    for (const o of [this.arrow, this.stepLabel]) {
      if (!o) continue;
      this.shared.remove(o);
      disposeObject(o);
    }
    this.arrow = null;
    this.stepLabel = null;
    if (!d) return;
    this.arrow = textSprite(ARROW[d], { height: 2.4, color: COLOR[d] });
    this.arrow.position.set(0, 4.6, -3);
    this.arrowBase.copy(this.arrow.scale);
    this.arrow.scale.setScalar(0.01);
    this.arrowAge = 0;
    this.shared.add(this.arrow);
    this.stepLabel = textSprite(`${this.shown + 1}/${this.seq.length}`, { height: 0.6, color: '#ffffff', stroke: '#1d1433' });
    this.stepLabel.position.set(0, 3.1, -3);
    this.shared.add(this.stepLabel);
    this.maestro.setAnim(this.shown % 2 ? 'talk' : 'talk2');
    sound.play('beep', { pitch: 0.8 + DIRS.indexOf(d) * 0.15 });
  }

  private startRound(): void {
    this.round++;
    const len = 2 + this.round;
    this.seq = Array.from({ length: len }, () => DIRS[this.ctx.rng.int(0, 3)]!);
    this.shown = -1;
    this.phase = 'show';
    this.phaseT = 0;
    for (const p of this.players) {
      p.inputs = [];
      if (p.r.alive) p.r.model.setAnim('idle');
      p.marks = p.r.alive ? this.seq.map(() => 'empty') : [];
      p.card.paint(p.marks);
      p.card.sprite.material.opacity = p.r.alive ? 1 : 0.5;
    }
  }

  private get beat(): number {
    return Math.max(0.42, 0.85 - this.round * 0.06);
  }

  private isDone(p: Player): boolean {
    return !p.r.alive || p.inputs.length >= this.seq.length;
  }

  /** Só acende a bolinha: se está certa, vê-se no fim. */
  private input(p: Player, d: Dir): void {
    if (this.isDone(p)) return;
    p.marks[p.inputs.length] = 'filled';
    p.inputs.push(d);
    p.card.paint(p.marks);
    this.ctx.vibrate(p.r.seat.id, 15);
  }

  /** Mostra o resultado da bolinha `i` de um jogador; o primeiro erro tira-o do jogo. */
  private judge(p: Player, i: number): void {
    const ok = p.inputs[i] === this.seq[i];
    p.marks[i] = ok ? 'ok' : 'bad';
    p.card.paint(p.marks);
    if (ok || !p.r.alive) return;
    this.knockOut(p.r);
    p.r.model.setAnim('sad');
    this.ctx.vibrate(p.r.seat.id, 300);
    sound.play('lose', { vol: 0.5 });
  }

  private reward(p: Player): void {
    p.points++;
    p.r.model.setAnim('cheer');
    this.float('🎶', p.r.x, 3.4, '#4cd964', 0.8, 2.5);
  }

  /** O tempo do jogo acabou a meio de uma ronda: avalia já o que cada um carregou. */
  protected override endGame(): void {
    if (!this.ended && (this.phase === 'input' || this.phase === 'reveal')) {
      const from = this.phase === 'reveal' ? this.revealed : 0;
      // Já nos resultados, as setas por carregar também contam como erro.
      const to = this.phase === 'reveal' ? this.seq.length : -1;
      this.phase = 'pause';
      for (const p of this.players) {
        if (!p.marks.length) continue;
        for (let i = from; i < Math.max(to, p.inputs.length); i++) this.judge(p, i);
        if (p.r.alive && this.isDone(p)) this.reward(p);
      }
    }
    super.endGame();
  }

  protected step(dt: number): void {
    this.phaseT += dt;
    if (this.phase === 'pause') {
      if (this.phaseT >= 0.8) this.startRound();
      return;
    }
    if (this.phase === 'show') {
      const i = Math.floor(this.phaseT / this.beat);
      if (i !== this.shown) {
        this.shown = i;
        this.showArrow(this.seq[i] ?? null);
      }
      // Pequena pausa no fim de cada seta: duas setas iguais seguidas veem-se como duas.
      const on = this.phaseT % this.beat < this.beat * 0.78;
      if (this.arrow) this.arrow.visible = on;
      if (this.stepLabel) this.stepLabel.visible = on;
      if (i >= this.seq.length) {
        this.phase = 'input';
        this.phaseT = 0;
        this.maestro.setAnim('idle');
        for (const p of this.players) {
          if (p.r.alive) this.ctx.vibrate(p.r.seat.id, 60);
          p.botWait = 0.6 + this.ctx.rng.next() * 0.5;
        }
        // Descarta carregadelas feitas enquanto o maestro mostrava.
        for (const p of this.players) for (const d of DIRS) this.pressed(p.r, d as ButtonId);
      }
      return;
    }
    if (this.phase === 'reveal') {
      if (this.phaseT < (this.revealed + 1) * REVEAL) return;
      if (this.revealed < this.seq.length) {
        const i = this.revealed++;
        for (const p of this.players) if (p.marks.length) this.judge(p, i);
        sound.play('beep', { pitch: 0.9 + i * 0.06 });
        return;
      }
      for (const p of this.players) if (p.r.alive) this.reward(p);
      this.phase = 'pause';
      this.phaseT = -0.4; // tempo para ver os resultados
      this.endIfDecided();
      return;
    }
    // Repetir: cada um ao seu ritmo.
    for (const p of this.players) {
      if (this.isDone(p)) continue;
      if (this.isBot(p.r)) {
        p.botWait -= dt;
        if (p.botWait <= 0) {
          p.botWait = 0.35 + this.ctx.rng.next() * (0.6 - this.ctx.botSkill * 0.3);
          const ok = this.ctx.rng.next() < 0.86 + this.ctx.botSkill * 0.13 - this.round * 0.01;
          const want = this.seq[p.inputs.length]!;
          this.input(p, ok ? want : DIRS.find((d) => d !== want)!);
        }
        continue;
      }
      for (const d of DIRS) if (this.pressed(p.r, d as ButtonId)) this.input(p, d);
    }
    const limit = this.seq.length * 1.1 + 2.5;
    if (this.players.every((p) => this.isDone(p)) || this.phaseT > limit) {
      this.phase = 'reveal';
      this.phaseT = -0.3; // suspense
      this.revealed = 0;
    }
  }

  protected override animate(dt: number): void {
    this.maestro.update(dt);
    // Cada seta aparece com um «pop» (pequena → grande, com ressalto), mesmo que seja igual à anterior.
    if (this.arrow) {
      this.arrowAge += dt;
      const k = Math.min(1, this.arrowAge / 0.28);
      const c1 = 1.70158;
      const pop = 1 + (c1 + 1) * (k - 1) ** 3 + c1 * (k - 1) ** 2;
      this.arrow.scale.copy(this.arrowBase).multiplyScalar(Math.max(0.01, pop));
    }
  }

  override dispose(): void {
    this.maestro.dispose();
    super.dispose();
  }
}

export const Maestro: MinigameDef = {
  id: 'maestro',
  rounds: 1,
  name: 'Diz o Maestro',
  modes: ['ffa', 'teams'],
  description: () => 'O maestro mostra uma sequência de setas. Depois repete-a na cruz do comando, sem errar! Cada ronda tem mais uma seta.',
  controls: '✚ Repetir as setas',
  stick: 'dpad',
  buttons: [],
  props: [kit('maestro')],
  create: (ctx) => new MaestroRun(ctx),
};
