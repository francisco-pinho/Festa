/**
 * «Corrida da Bandeira» (duelo, inspirado no Flag Footrace do Wii Party): corrida até à bandeira.
 * Para correr, carrega em Ⓐ e Ⓑ alternados (Ⓐ, Ⓑ, Ⓐ, Ⓑ…): carregar duas vezes no mesmo faz
 * tropeçar. Há barreiras no caminho: salta-as com ⬆ (quem lhes bater cai). Quem chegar primeiro
 * à bandeira ganha.
 */
import { sound } from '../audio/Sound';
import * as THREE from 'three';
import { mesh, toon } from '../three/materials';
import { DuelMinigame, type Duelist } from './DuelMinigame';
import type { MinigameContext, MinigameDef, MinigameScore } from './types';
import { surface } from '../three/surfaces';

const START = -14;
const FINISH = 14;
const HURDLES = [-7, 0, 7];
const LANE_Z = [-1.3, 1.3];
const VMAX = 6.5;
const STEP = 0.75;
const JUMP = 0.55;
const JUMP_H = 1;

interface Runner {
  d: Duelist;
  z: number;
  x: number;
  v: number;
  last: 'a' | 'b' | null;
  air: number;
  trip: number;
  /** Barreiras já passadas (por índice). */
  passed: number;
  botNext: number;
  botJumped: number;
}

class FlagRaceRun extends DuelMinigame {
  protected readonly duration = 30;
  private readonly runners: Runner[] = [];
  private winner: Duelist | null = null;

  constructor(ctx: MinigameContext) {
    super(ctx, { ground: '#44903a', scenery: { radius: 17, count: 34 } });
    // Pista: duas faixas vermelhas com linhas brancas, partida e meta.
    for (const z of LANE_Z) {
      const lane = mesh(new THREE.BoxGeometry(FINISH - START + 4, 0.04, 2.2), surface('tartan', '#c8503a'), { cast: false, receive: true });
      lane.position.set((START + FINISH) / 2, 0.02, z);
      this.scene.add(lane);
      for (const x of HURDLES) {
        const bar = mesh(new THREE.BoxGeometry(0.1, 0.12, 1.8), toon('#ffffff'));
        bar.position.set(x, 0.55, z);
        this.scene.add(bar);
        for (const sz of [-0.85, 0.85]) {
          const leg = mesh(new THREE.BoxGeometry(0.08, 0.55, 0.08), toon('#2b2236'));
          leg.position.set(x, 0.28, z + sz);
          this.scene.add(leg);
        }
      }
    }
    for (const z of [-2.45, 0, 2.45]) {
      const line = mesh(new THREE.BoxGeometry(FINISH - START + 4, 0.05, 0.08), toon('#ffffff'), { cast: false });
      line.position.set((START + FINISH) / 2, 0.03, z);
      this.scene.add(line);
    }
    for (const x of [START, FINISH]) {
      const mark = mesh(new THREE.BoxGeometry(0.25, 0.05, 4.9), toon(x === FINISH ? '#1b1033' : '#ffffff'), { cast: false });
      mark.position.set(x, 0.04, 0);
      this.scene.add(mark);
    }
    // Bandeira na meta.
    const pole = mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.2, 8), toon('#e8e8e8'));
    pole.position.set(FINISH + 0.8, 1.6, 0);
    const cloth = mesh(new THREE.BoxGeometry(0.05, 0.8, 1.2), toon('#ffd23f'), { cast: false });
    cloth.position.set(FINISH + 0.8, 2.75, 0.6);
    this.scene.add(pole, cloth);
    this.duelists.forEach((d, i) => {
      const z = LANE_Z[i]!;
      d.model.root.position.set(START, 0, z);
      d.model.faceYaw(Math.PI / 2, true);
      this.runners.push({ d, z, x: START, v: 0, last: null, air: 0, trip: 0, passed: 0, botNext: 0.3, botJumped: -1 });
    });
    this.camera.position.set(START + 4, 7.5, 11); // alta o bastante para as duas pistas não ficarem uma atrás da outra
    this.camera.lookAt(START + 4, 0.8, 0);
  }

  scores(): MinigameScore[] {
    return this.runners.map((r) => ({ id: r.d.seat.id, value: `🏃 ${Math.max(0, Math.round(((r.x - START) / (FINISH - START)) * 100))}%` }));
  }

  winners(): string[] {
    if (this.winner) return [this.winner.seat.id];
    const [a, b] = this.runners as [Runner, Runner];
    if (Math.abs(a.x - b.x) < 0.05) return [];
    return [(a.x > b.x ? a : b).d.seat.id];
  }

  override start(): void {
    for (const r of this.runners) this.ctx.pad(r.d.seat.id).consumePress('up');
    super.start();
  }

  private stride(r: Runner, k: 'a' | 'b'): void {
    if (r.trip > 0) return;
    if (r.last === k) {
      // Dois iguais seguidos: tropeça e perde o balanço.
      r.v *= 0.3;
      r.trip = 0.35;
      r.d.model.setAnim('dizzy');
      this.ctx.vibrate(r.d.seat.id, 120);
      sound.play('block', { vol: 0.35 });
      r.last = null;
      return;
    }
    r.last = k;
    r.v = Math.min(VMAX, r.v + STEP);
    sound.play('step', { vol: 0.25 });
  }

  private jump(r: Runner): void {
    if (r.air > 0 || r.trip > 0) return;
    r.air = JUMP;
    r.d.model.setAnim('jump');
    sound.play('whoosh', { vol: 0.3, pitch: 1.3 });
  }

  protected step(dt: number): void {
    const skill = this.ctx.botSkill;
    for (const r of this.runners) {
      const pad = this.ctx.pad(r.d.seat.id);
      if (this.isBot(r.d)) {
        r.botNext -= dt;
        if (r.botNext <= 0) {
          r.botNext = 1 / (6 + skill * 4) + this.ctx.rng.next() * 0.04;
          const slip = this.ctx.rng.next() < 0.015 + (1 - skill) * 0.03;
          const want = r.last === 'a' ? 'b' : 'a';
          this.stride(r, slip ? (r.last ?? 'a') : want);
        }
        // Salta quando a barreira está a ≈ meio salto (com erro nos níveis fracos).
        const next = HURDLES[r.passed];
        if (next !== undefined && r.botJumped !== r.passed && r.v > 0.5) {
          const eta = (next - r.x) / r.v;
          const at = JUMP * 0.5 + (this.ctx.rng.next() - 0.5) * (0.06 + (1 - skill) * 0.25);
          if (eta <= at) {
            r.botJumped = r.passed;
            if (this.ctx.rng.next() > 0.04 + (1 - skill) * 0.12) this.jump(r);
          }
        }
      } else {
        if (pad.consumePress('a')) this.stride(r, 'a');
        if (pad.consumePress('b')) this.stride(r, 'b');
        if (pad.consumePress('up')) this.jump(r);
      }
      r.trip = Math.max(0, r.trip - dt);
      r.air = Math.max(0, r.air - dt);
      // Abranda sozinho se não se carregar.
      r.v = Math.max(0, r.v - r.v * 1.6 * dt);
      const before = r.x;
      r.x = Math.min(FINISH + 1, r.x + r.v * dt);
      const hurdle = HURDLES[r.passed];
      if (hurdle !== undefined && before < hurdle && r.x >= hurdle) {
        r.passed++;
        if (r.air <= 0) {
          // Bateu na barreira: cai e fica parado um bocado.
          r.x = hurdle - 0.05;
          r.v = 0;
          r.trip = 0.9;
          r.d.model.setAnim('fall');
          this.ctx.vibrate(r.d.seat.id, 300);
          sound.play('hit', { vol: 0.6 });
        }
      }
      r.d.model.root.position.set(r.x, r.air > 0 ? Math.sin((1 - r.air / JUMP) * Math.PI) * JUMP_H : 0, r.z);
      if (r.trip <= 0 && r.air <= 0) r.d.model.setAnim(r.v > 4 ? 'run' : r.v > 0.6 ? 'walk' : 'idle');
      if (r.x >= FINISH && !this.winner) {
        this.winner = r.d;
        sound.play('cheer');
        this.float('Bandeira!', FINISH, 3.4, '#ffd23f', 0.9);
        this.endGame();
      }
    }
  }

  override update(dt: number, time: number): void {
    super.update(dt, time);
    // A câmara acompanha a corrida.
    const lead = Math.max(...this.runners.map((r) => r.x));
    const cx = Math.max(START + 4, Math.min(FINISH - 3, lead - 1));
    this.camera.position.x += (cx - this.camera.position.x) * Math.min(1, dt * 3);
    this.camera.lookAt(this.camera.position.x, 0.8, 0);
  }
}

export const FlagRace: MinigameDef = {
  id: 'corrida-bandeira',
  name: 'Corrida da Bandeira',
  modes: ['ffa'],
  duel: true,
  description: () => 'Corre até à bandeira! Carrega em A e B alternados (A, B, A, B…) — dois iguais seguidos fazem tropeçar. Salta as barreiras com ⬆. Quem chegar primeiro ganha.',
  controls: 'Ⓐ Ⓑ alternados · ⬆ Saltar',
  stick: 'dpad',
  buttons: [
    { id: 'a', label: 'A' },
    { id: 'b', label: 'B' },
  ],
  create: (ctx) => new FlagRaceRun(ctx),
};
