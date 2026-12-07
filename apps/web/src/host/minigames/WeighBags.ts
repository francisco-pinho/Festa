/**
 * «Pesa os Sacos» (duelo, inspirado no Weight for It do Mario Party 7): aparece um peso-alvo e cada
 * um enche o seu saco de areia: cada Ⓐ é uma pazada de 1 kg. A balança só mostra o peso até aos
 * 10 kg — depois tens de contar de cabeça! Carrega em Ⓑ quando achares que chegaste ao alvo.
 * Ganha quem ficar mais perto. Melhor de 3.
 */
import { sound } from '../audio/Sound';
import * as THREE from 'three';
import { disposeObject, mesh, textSprite, toon } from '../three/materials';
import { DuelMinigame, type Duelist } from './DuelMinigame';
import type { MinigameContext, MinigameDef, MinigameScore } from './types';
import { surface } from '../three/surfaces';

/** Até quantos kg a balança mostra o peso. */
const SHOWN = 10;
const MAX = 60;
const FILL_TIME = 15;

interface Filler {
  d: Duelist;
  kg: number;
  locked: boolean;
  sack: THREE.Mesh;
  dial: THREE.Sprite | null;
  dialText: string;
  scaleX: number;
  botGoal: number;
  botNext: number;
}

class WeighBagsRun extends DuelMinigame {
  protected readonly duration = FILL_TIME + 5;
  private readonly fillers: Filler[] = [];
  private readonly target: number;
  private revealed = false;
  private revealT = 0;
  private readonly sand: { m: THREE.Mesh; vy: number }[] = [];
  private readonly grainGeo = new THREE.BoxGeometry(0.08, 0.08, 0.08);
  private readonly grainMat = toon('#e8c88a');

  constructor(ctx: MinigameContext) {
    super(ctx, { ground: '#8fd16a', spacing: 3.4, faceCamera: true, scenery: { radius: 9, count: 26 } });
    this.target = ctx.rng.int(16, 32);
    const sign = textSprite(`Alvo: ${this.target} kg`, { height: 0.9, color: '#ffd23f', stroke: '#1d1433' });
    sign.position.set(0, 4.6, 0);
    this.scene.add(sign);
    for (const d of this.duelists) {
      const x = d.side * 1.5;
      // Balança: base, coluna e prato.
      const base = mesh(new THREE.BoxGeometry(1.3, 0.25, 1.1), surface('tread', '#5a6b7d', { scale: 0.5 }));
      base.position.set(x, 0.125, 0.4);
      const column = mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.8, 8), surface('metal', '#9aa6b2', { along: 'y' }));
      column.position.set(x, 0.65, 0.4);
      const plate = mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.08, 20), surface('metal', '#c0c8d0', { local: true }));
      plate.position.set(x, 1.08, 0.4);
      const sack = mesh(new THREE.SphereGeometry(0.5, 14, 10), surface('fabric', '#c9a26b', { local: true, scale: 0.6 }));
      sack.position.set(x, 1.12, 0.4);
      sack.scale.set(0.5, 0.1, 0.5);
      const tie = mesh(new THREE.CylinderGeometry(0.06, 0.12, 0.18, 8), toon('#8a6a3a'));
      tie.position.y = 0.95;
      sack.add(tie);
      this.scene.add(base, column, plate, sack);
      d.model.root.position.x = d.side * 3.2;
      d.model.faceYaw(-d.side * 0.6, true);
      const f: Filler = { d, kg: 0, locked: false, sack, dial: null, dialText: '', scaleX: x, botGoal: 0, botNext: 0.5 };
      // Bots: quanto acham que é o alvo (os fracos contam pior).
      const err = Math.round((ctx.rng.next() + ctx.rng.next() - 1) * (0.6 + (1 - ctx.botSkill) * 4));
      f.botGoal = this.target + err;
      this.fillers.push(f);
      this.setDial(f, '0 kg');
    }
    this.camera.position.set(0, 4.8, 11);
    this.camera.lookAt(0, 1.6, 0);
  }

  scores(): MinigameScore[] {
    return this.fillers.map((f) => ({
      id: f.d.seat.id,
      value: this.revealed ? `${f.kg} kg (${f.kg === this.target ? 'certo!' : `${f.kg > this.target ? '+' : ''}${f.kg - this.target}`})` : f.locked ? '✔ pronto' : '…',
    }));
  }

  winners(): string[] {
    const [a, b] = this.fillers as [Filler, Filler];
    const da = Math.abs(a.kg - this.target);
    const db = Math.abs(b.kg - this.target);
    if (da === db) return [];
    return [(da < db ? a : b).d.seat.id];
  }

  private setDial(f: Filler, text: string, color = '#ffffff'): void {
    if (f.dialText === text) return;
    if (f.dial) {
      this.scene.remove(f.dial);
      disposeObject(f.dial);
    }
    f.dialText = text;
    f.dial = textSprite(text, { height: 0.55, color, stroke: '#1d1433' });
    f.dial.position.set(f.scaleX, 2.9, 0.4);
    this.scene.add(f.dial);
  }

  private shovel(f: Filler): void {
    if (f.locked || f.kg >= MAX) return;
    f.kg++;
    f.d.model.setAnim('throw');
    this.setDial(f, f.kg <= SHOWN ? `${f.kg} kg` : '?? kg', f.kg <= SHOWN ? '#ffffff' : '#ffd23f');
    // O saco cresce (mas não dá para medir a olho com precisão).
    const k = Math.min(1, f.kg / 40);
    f.sack.scale.set(0.5 + k * 0.6, 0.1 + k * 1.1, 0.5 + k * 0.6);
    f.sack.position.y = 1.12 + f.sack.scale.y * 0.45;
    for (let i = 0; i < 3; i++) {
      const g = new THREE.Mesh(this.grainGeo, this.grainMat);
      g.position.set(f.scaleX + (Math.random() - 0.5) * 0.3, 2.4 + Math.random() * 0.3, 0.4 + (Math.random() - 0.5) * 0.3);
      this.scene.add(g);
      this.sand.push({ m: g, vy: -1 });
    }
    sound.play('tick', { vol: 0.3, pitch: 0.7 + Math.random() * 0.2 });
    this.ctx.vibrate(f.d.seat.id, 12);
  }

  private lock(f: Filler): void {
    if (f.locked) return;
    f.locked = true;
    f.d.model.setAnim('idle');
    this.setDial(f, '✔', '#4cd964');
    sound.play('click', { vol: 0.5 });
    this.ctx.vibrate(f.d.seat.id, 40);
  }

  private reveal(): void {
    this.revealed = true;
    for (const f of this.fillers) {
      const diff = f.kg - this.target;
      this.setDial(f, `${f.kg} kg`, diff === 0 ? '#4cd964' : '#ffffff');
      this.float(diff === 0 ? 'Certinho!' : `${diff > 0 ? '+' : ''}${diff}`, f.scaleX, 3.6, diff === 0 ? '#4cd964' : '#ffd23f', 0.6);
    }
    sound.play('bell');
  }

  protected step(dt: number): void {
    if (this.revealed) {
      this.revealT += dt;
      if (this.revealT >= 2.5) this.endGame();
      return;
    }
    for (const f of this.fillers) {
      if (f.locked) continue;
      if (this.isBot(f.d)) {
        f.botNext -= dt;
        if (f.botNext <= 0) {
          f.botNext = 1 / (5 + this.ctx.botSkill * 3) + this.ctx.rng.next() * 0.05;
          if (f.kg < f.botGoal) this.shovel(f);
          else this.lock(f);
        }
        continue;
      }
      if (this.pressed(f.d, 'a')) this.shovel(f);
      if (this.pressed(f.d, 'b')) this.lock(f);
    }
    if (this.elapsed >= FILL_TIME) for (const f of this.fillers) this.lock(f);
    if (this.fillers.every((f) => f.locked)) this.reveal();
  }

  override update(dt: number, time: number): void {
    super.update(dt, time);
    for (let i = this.sand.length - 1; i >= 0; i--) {
      const s = this.sand[i]!;
      s.vy -= 14 * dt;
      s.m.position.y += s.vy * dt;
      if (s.m.position.y < 1.4) {
        this.scene.remove(s.m);
        this.sand.splice(i, 1);
      }
    }
  }

  override dispose(): void {
    this.grainGeo.dispose();
    super.dispose();
  }
}

export const WeighBags: MinigameDef = {
  id: 'pesa-sacos',
  name: 'Pesa os Sacos',
  modes: ['ffa'],
  duel: true,
  rounds: 3,
  description: () => 'Enche o saco até ao peso-alvo: cada Ⓐ é 1 kg de areia. A balança só mostra o peso até aos 10 kg — depois conta de cabeça! Ⓑ quando estiveres pronto. Ganha quem ficar mais perto.',
  controls: 'Ⓐ Pazada (1 kg) · Ⓑ Pronto',
  stick: false,
  buttons: [
    { id: 'a', label: 'Pazada' },
    { id: 'b', label: 'Pronto' },
  ],
  create: (ctx) => new WeighBagsRun(ctx),
};
