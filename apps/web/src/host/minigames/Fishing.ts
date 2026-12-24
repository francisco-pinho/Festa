/**
 * «Pesca de Baús» (todos contra todos / equipas): no pontão, Ⓐ lança a linha. Quando a boia
 * AFUNDA (aparece «!»), Ⓐ depressa para puxar: sai um baú (5), um peixe grande (3), um peixe (2)…
 * ou uma bota velha (0). Se puxares antes de tempo, o peixe foge e tens de esperar.
 * A partir da 2.ª ronda há toques falsos na boia para enganar! Ganha quem tiver mais pontos.
 */
import { sound } from '../audio/Sound';
import * as THREE from 'three';
import { disposeObject, mesh, textSprite } from '../three/materials';
import { kit, model, pickProp } from '../three/props';
import { Water } from '../stages/environment';
import { RowMinigame, type Rower } from './RowMinigame';
import type { MinigameContext, MinigameDef, MinigameScore } from './types';
import { rankBy, teamWinners } from './rank';
import { GroundSpots, themeFloor, themeProps, themeRim } from './scenery';

const PRIZES = [
  { emoji: '🧰', name: 'Baú!', points: 5, chance: 0.18 },
  { emoji: '🐟', name: 'Peixe grande', points: 3, chance: 0.3 },
  { emoji: '🐠', name: 'Peixe', points: 2, chance: 0.32 },
  { emoji: '🥾', name: 'Bota velha…', points: 0, chance: 0.2 },
];

interface Angler {
  r: Rower;
  state: 'idle' | 'casting' | 'waiting' | 'bite' | 'spooked';
  t: number;
  /** Quando morde (s desde que a boia caiu à água). */
  biteAt: number;
  /** Toques falsos (s) antes da mordidela a sério. */
  fakes: number[];
  points: number;
  bobber: THREE.Object3D;
  line: THREE.Line;
  tip: THREE.Vector3;
  home: THREE.Vector3;
  mark: THREE.Sprite | null;
  botReact: number;
}

/** Onde caem as boias (à frente do pontão, do lado da câmara). */
const CAST_Z = -3.6;

class FishingRun extends RowMinigame {
  protected readonly duration = 32;
  private readonly water = new Water(200);
  private readonly anglers: Angler[] = [];
  private readonly window: number;
  private readonly round: number;

  constructor(ctx: MinigameContext) {
    super(ctx, { spacing: 2.6, ground: null, decor: false, split: { points: [[-1, -4.7], [3.2, 1]], pitch: 0.2, back: true, gap: 14 } });
    this.round = Math.max(1, ctx.round ?? 1);
    this.window = Math.max(0.38, 0.65 - (this.round - 1) * 0.1);
    this.water.mesh.position.y = -0.6;
    this.scene.add(this.water.mesh);
    const width = this.span + 2;
    // Pontão de madeira com estacas
    const parts = Math.round(width / 2); // troços de 2 m
    for (let i = 0; i < parts; i++) {
      const deck = model('pesca', 'pontao');
      deck.scale.x = width / (parts * 2);
      deck.position.set(((i + 0.5) / parts - 0.5) * width, -0.15, 1.2);
      this.scene.add(deck);
    }
    for (const sx of [-1, 1])
      for (const z of [-0.3, 2.7]) {
        const post = model('pesca', 'estaca');
        post.position.set((sx * width) / 2, -0.9, z);
        this.scene.add(post);
      }
    this.buildShore(width);
    for (const r of this.row) {
      r.model.root.position.set(r.x, 0, 1);
      r.model.faceYaw(Math.PI, true);
      r.model.setAnim('sit');
      r.model.restAnim = 'sit';
      // Cana de pesca
      const rod = model('pesca', 'cana');
      rod.position.set(r.x + 0.35, 1.4, -0.1);
      rod.rotation.x = -0.9;
      this.scene.add(rod);
      const tip = new THREE.Vector3(r.x + 0.35, 1.4 + Math.cos(0.9) * 1.3, -0.1 - Math.sin(0.9) * 1.3);
      const bobber = model('pesca', 'boia');
      const home = new THREE.Vector3(r.x + 0.35, 0.6, -1);
      bobber.position.copy(home);
      this.scene.add(bobber);
      const geo = new THREE.BufferGeometry().setFromPoints([tip, home]);
      const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.7 }));
      this.scene.add(line);
      this.anglers.push({ r, state: 'idle', t: 0, biteAt: 0, fakes: [], points: 0, bobber, line, tip, home, mark: null, botReact: 0 });
    }
    // Câmara do lado da água, de frente para os pescadores (vê-se a cara, as boias e o «❗»).
    this.camera.position.set(0, 3.4, -10.5);
    this.fitRow(new THREE.Vector3(0, 0.6, -1.5), 1.2);
    // As boias caem mais perto da câmara do que a fila: também têm de caber (a das pontas saía do ecrã).
    this.fitRow(new THREE.Vector3(0, 0.6, -1.5), -0.5, CAST_Z - 0.5);
  }

  /** Terra atrás do pontão (a câmara está em -Z): areia/rocha à beira da água, chão do mapa e cenário. */
  private buildShore(width: number): void {
    const land = (z0: number, wave: number, top: number, mat: THREE.Material) => {
      const shape = new THREE.Shape();
      shape.moveTo(130, 110);
      shape.lineTo(-130, 110);
      for (let x = -130; x <= 130; x++) shape.lineTo(x, z0 + (Math.sin(x * 0.23) + Math.sin(x * 0.61 + 1)) * wave);
      const geo = new THREE.ExtrudeGeometry(shape, { depth: 1.5, bevelEnabled: false });
      geo.rotateX(Math.PI / 2); // deitada: o y da forma passa a z e a espessura vai para baixo
      const m = mesh(geo, mat, { cast: false, receive: true });
      m.position.y = top;
      this.scene.add(m);
    };
    // A beira fica sempre debaixo do fim do pontão (z = 2.8), que assenta na terra.
    land(2.2, 0.2, -0.25, themeRim(this.ctx.theme));
    land(5.2, 0.4, -0.12, themeFloor(this.ctx.theme));

    const rng = this.ctx.rng;
    const theme = themeProps(this.ctx.theme);
    const spots = new GroundSpots();
    const half = width / 2 + 24;
    const line = (keys: readonly string[], gap: number, z: number, depth: number, h: [number, number]) => {
      for (let x0 = -half; x0 < half; x0 += gap) {
        const o = pickProp(keys, rng.next(), { height: h[0] + rng.next() * (h[1] - h[0]) });
        if (!o) continue;
        const x = x0 + rng.next() * gap * 0.6;
        const oz = z + rng.next() * depth;
        if (!spots.claim(o, x, oz)) continue;
        o.position.set(x, -0.12, oz);
        o.rotation.y = Math.PI + (rng.next() - 0.5) * 0.6; // virado para a câmara
        this.scene.add(o);
      }
    };
    line(theme.small, 2.6, 6.5, 2.5, [0.6, 1.3]);
    line(theme.tall, 4, 12, 4, [4, 6.5]);
    line(theme.tall, 4.5, 20, 6, [7, 11]);
  }

  scores(): MinigameScore[] {
    return this.anglers.map((a) => ({ id: a.r.seat.id, value: `🎣 ${a.points} pts` }));
  }

  override ranking(): string[][] {
    return rankBy(this.anglers.map((a) => a.r.seat.id), (id) => this.anglers.find((a) => a.r.seat.id === id)!.points);
  }

  winners(): string[] {
    if (this.ctx.mode === 'ffa') {
      const best = Math.max(...this.anglers.map((a) => a.points));
      const top = this.anglers.filter((a) => a.points === best);
      return best === 0 || (top.length === this.anglers.length && this.anglers.length > 1) ? [] : top.map((a) => a.r.seat.id);
    }
    return teamWinners(this.ctx.seats, (id) => this.anglers.find((a) => a.r.seat.id === id)?.points ?? 0);
  }

  private setMark(a: Angler, text: string | null, color = '#ffd23f'): void {
    if (a.mark) {
      this.scene.remove(a.mark);
      disposeObject(a.mark);
      a.mark = null;
    }
    if (!text) return;
    a.mark = textSprite(text, { height: 0.8, color, stroke: '#1d1433' });
    a.mark.position.set(a.bobber.position.x, 1.8, a.bobber.position.z);
    this.scene.add(a.mark);
  }

  private cast(a: Angler): void {
    a.state = 'casting';
    a.t = 0;
    a.biteAt = 1.4 + this.ctx.rng.next() * 3.6;
    a.fakes = [];
    if (this.round >= 2) {
      const n = Math.floor(this.ctx.rng.next() * (this.round + 1));
      for (let i = 0; i < n; i++) a.fakes.push(0.5 + this.ctx.rng.next() * (a.biteAt - 0.8));
    }
    a.botReact = 0;
    sound.play('whoosh', { vol: 0.4 });
  }

  private pull(a: Angler): void {
    if (a.state === 'bite') {
      let roll = this.ctx.rng.next();
      const prize = PRIZES.find((p) => (roll -= p.chance) < 0) ?? PRIZES[2]!;
      a.points += prize.points;
      this.float(`${prize.emoji} ${prize.name}${prize.points ? ` +${prize.points}` : ''}`, a.bobber.position.x, 2.4, prize.points >= 5 ? '#ffd23f' : prize.points ? '#ffffff' : '#b9a9e8', 0.55, a.bobber.position.z + 1);
      sound.play(prize.points >= 5 ? 'win' : prize.points ? 'coin' : 'aww', { vol: 0.6 });
      this.ctx.vibrate(a.r.seat.id, prize.points >= 5 ? 200 : 60);
      a.r.model.setAnim(prize.points ? 'cheer' : 'sad');
      setTimeout(() => a.r.model.setAnim('sit'), 900);
      a.state = 'idle';
      a.t = 0;
      this.setMark(a, null);
    } else if (a.state === 'waiting') {
      // Cedo demais: o peixe foge e é preciso esperar um bocadinho.
      a.state = 'spooked';
      a.t = 0;
      this.setMark(a, '💨', '#ffffff');
      this.float('Cedo demais!', a.bobber.position.x, 2.2, '#ff6b7a', 0.45, a.bobber.position.z + 1);
      this.ctx.vibrate(a.r.seat.id, 90);
      sound.play('splash', { vol: 0.3 });
    }
  }

  protected step(dt: number, time: number): void {
    for (const a of this.anglers) {
      a.t += dt;
      const human = !this.isBot(a.r);
      const pressed = human ? this.pressed(a.r, 'a') : false;
      switch (a.state) {
        case 'idle':
          a.bobber.position.lerp(a.home, Math.min(1, dt * 8));
          if (pressed || (!human && a.t > 0.4 + this.ctx.rng.next() * 0.3)) this.cast(a);
          break;
        case 'casting': {
          // A boia voa até à água.
          const k = Math.min(1, a.t / 0.5);
          const to = new THREE.Vector3(a.home.x, -0.5, CAST_Z - (a.r.x % 2) * 0.5);
          a.bobber.position.lerpVectors(a.home, to, k);
          a.bobber.position.y += Math.sin(k * Math.PI) * 1.5;
          if (k >= 1) {
            a.state = 'waiting';
            a.t = 0;
            sound.play('splash', { vol: 0.2, pitch: 1.5 });
          }
          break;
        }
        case 'waiting': {
          // Boia a boiar, com toques falsos de vez em quando.
          const fake = a.fakes.some((f) => a.t > f && a.t < f + 0.18);
          a.bobber.position.y = -0.5 + Math.sin(time * 2 + a.r.x) * 0.04 - (fake ? 0.12 : 0);
          if (!human && fake && this.ctx.rng.next() < (1 - this.ctx.botSkill) * 0.08) this.pull(a);
          else if (pressed) this.pull(a);
          else if (a.t >= a.biteAt) {
            a.state = 'bite';
            a.t = 0;
            this.setMark(a, '❗', '#ff3b5c');
            sound.play('beep', { vol: 0.5 });
            if (human) this.ctx.vibrate(a.r.seat.id, 50);
            a.botReact = 0.18 + (1 - this.ctx.botSkill) * 0.45 * this.ctx.rng.next() + this.ctx.rng.next() * 0.12;
          }
          break;
        }
        case 'bite':
          a.bobber.position.y = -0.85 + Math.sin(time * 30) * 0.05;
          if (pressed || (!human && a.t >= a.botReact)) this.pull(a);
          else if (a.t > this.window) {
            a.state = 'idle';
            a.t = 0;
            this.setMark(a, null);
            this.float('Fugiu!', a.bobber.position.x, 2, '#b9a9e8', 0.45, a.bobber.position.z + 1);
          }
          break;
        case 'spooked':
          a.bobber.position.y = -0.5;
          if (a.t > 1.2) {
            a.state = 'idle';
            a.t = 0;
            this.setMark(a, null);
          }
          break;
      }
      // Linha da ponta da cana até à boia
      const pos = a.line.geometry.attributes.position as THREE.BufferAttribute;
      pos.setXYZ(1, a.bobber.position.x, a.bobber.position.y + 0.1, a.bobber.position.z);
      pos.needsUpdate = true;
      if (a.mark) a.mark.position.set(a.bobber.position.x, 1.6 + Math.sin(time * 10) * 0.1, a.bobber.position.z);
    }
  }

  protected override animate(_dt: number, time: number): void {
    this.water.update(time);
  }

  override endGame(): void {
    for (const a of this.anglers) {
      this.setMark(a, null);
      a.r.model.restAnim = 'idle';
    }
    super.endGame();
  }
}

export const Fishing: MinigameDef = {
  id: 'pesca',
  rounds: 2,
  name: 'Pesca de Baús',
  modes: ['ffa', 'teams'],
  description: () =>
    'Ⓐ lança a linha. Quando a boia afundar e aparecer ❗, Ⓐ depressa! Baú = 5, peixe grande = 3, peixe = 2, bota = 0. Puxar antes do tempo assusta o peixe!',
  controls: 'Ⓐ Lançar / Puxar',
  stick: false,
  buttons: [{ id: 'a', label: 'Lançar/Puxar' }],
  props: [kit('pesca')],
  create: (ctx) => new FishingRun(ctx),
};
