/**
 * «Escolhe a Porta» (todos contra todos, inspirado no Ghost in the Hall do Mario Party 7): em cada
 * sala há três portas e atrás de uma (mais tarde, duas) está um fantasma. Cada um escolhe a sua porta
 * em segredo com a cruz (◀ ▲ ▶). Às vezes uma porta abana antes: quase sempre é o fantasma… mas nem
 * sempre! Quem abrir a porta do fantasma sai. Ganha o último que sobrar.
 */
import { sound } from '../audio/Sound';
import * as THREE from 'three';
import type { ButtonId } from '@festa/shared';
import { disposeObject, mesh, textSprite, toon, toonUnique } from '../three/materials';
import { RowMinigame, type Rower } from './RowMinigame';
import type { MinigameContext, MinigameDef, MinigameScore } from './types';
import { surface } from '../three/surfaces';

const DOOR_X = [-3.4, 0, 3.4];
const KEYS: ButtonId[] = ['left', 'up', 'right'];
const WALL_Z = -3;
const SPACING = 1.9;
const PALETTES = [
  ['#c0392b', '#2f7dff', '#25c26b'],
  ['#8a5a2b', '#7a3fd1', '#ffb21e'],
  ['#2b8a8a', '#d1497a', '#5a6b7d'],
];

interface Door {
  pivot: THREE.Group;
  ghost: THREE.Group;
  ghostly: boolean;
}

interface Player {
  r: Rower;
  pick: number | null;
  sign: THREE.Sprite | null;
  botAt: number;
}

/** Fantasma de lençol: cabeça redonda, saia ondulada, olhos e boca. */
function ghostModel(): THREE.Group {
  const g = new THREE.Group();
  const sheet = toonUnique('#f4f1ff', { emissive: '#8a7aff', emissiveIntensity: 0.25 });
  const head = mesh(new THREE.SphereGeometry(0.75, 18, 14, 0, Math.PI * 2, 0, Math.PI / 2), sheet);
  head.position.y = 1.5;
  const body = mesh(new THREE.CylinderGeometry(0.75, 0.9, 1.5, 18, 1, true), sheet);
  body.position.y = 0.75;
  g.add(head, body);
  for (const sx of [-1, 1]) {
    const eye = mesh(new THREE.SphereGeometry(0.12, 8, 6), toon('#1b1033'), { cast: false });
    eye.scale.y = 1.5;
    eye.position.set(sx * 0.26, 1.6, 0.66);
    g.add(eye);
  }
  const mouth = mesh(new THREE.SphereGeometry(0.16, 10, 8), toon('#1b1033'), { cast: false });
  mouth.scale.set(1, 1.3, 0.5);
  mouth.position.set(0, 1.2, 0.72);
  g.add(mouth);
  return g;
}

class GhostHallRun extends RowMinigame {
  protected readonly duration = 80;
  private readonly players: Player[];
  private doors: Door[] = [];
  private readonly hall = new THREE.Group();
  private phase: 'choose' | 'walk' | 'open' | 'back' = 'back';
  private phaseT = 0.6;
  private room = 0;
  private rattle = -1;
  private timer: THREE.Sprite | null = null;
  private timerShown = -1;
  private banner: THREE.Sprite | null = null;

  constructor(ctx: MinigameContext) {
    super(ctx, { spacing: SPACING, ground: '#6b5a7a', floor: 'planks', decor: false });
    this.scene.background = new THREE.Color('#2a2140');
    this.scene.fog = new THREE.Fog('#2a2140', 18, 45);
    for (const r of this.row) {
      r.model.root.position.z = 3;
      r.model.faceYaw(Math.PI, true);
    }
    this.players = this.row.map((r) => ({ r, pick: null, sign: null, botAt: 0 }));
    this.scene.add(this.hall);
    const width = this.row.length * SPACING;
    this.camera.position.set(0, 4.6, Math.max(11, width * 0.8 + 4));
    this.camera.lookAt(0, 1.8, -1);
  }

  scores(): MinigameScore[] {
    return this.players.map((p) => ({ id: p.r.seat.id, value: p.r.alive ? `🚪 ${this.room}` : '👻' }));
  }

  winners(): string[] {
    return this.survivorsWin();
  }

  private showBanner(text: string | null, color = '#ffffff'): void {
    if (this.banner) {
      this.scene.remove(this.banner);
      disposeObject(this.banner);
      this.banner = null;
    }
    if (!text) return;
    this.banner = textSprite(text, { height: 0.7, color, stroke: '#1d1433' });
    this.banner.position.set(0, 5.6, WALL_Z);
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

  /** Sala nova: parede com três portas de cores novas; o(s) fantasma(s) escondem-se. */
  private buildRoom(): void {
    for (const c of [...this.hall.children]) {
      this.hall.remove(c);
      disposeObject(c);
    }
    this.room++;
    const colors = PALETTES[(this.room - 1) % PALETTES.length]!;
    const wall = mesh(new THREE.BoxGeometry(12, 5, 0.4), surface('brick', '#4a3f5c', { accent: '#6b6275' }), { receive: true });
    wall.position.set(0, 2.5, WALL_Z);
    this.hall.add(wall);
    const ghosts = this.room >= 4 ? 2 : 1;
    const ghostly = this.ctx.rng.shuffle([0, 1, 2]).slice(0, ghosts);
    this.doors = DOOR_X.map((x, i) => {
      // Vão escuro atrás da porta.
      const hole = mesh(new THREE.BoxGeometry(1.9, 3, 0.1), toon('#120c1f'), { cast: false });
      hole.position.set(x, 1.5, WALL_Z + 0.16);
      const frame = mesh(new THREE.BoxGeometry(2.2, 3.3, 0.3), surface('wood', '#2b2236', { along: 'y' }));
      frame.position.set(x, 1.65, WALL_Z + 0.1);
      const num = textSprite(['◀', '▲', '▶'][i]!, { height: 0.6, color: '#ffffff', stroke: '#1d1433', inWorld: true });
      num.position.set(x, 3.8, WALL_Z + 0.4);
      // A porta roda à volta da dobradiça (lado esquerdo).
      const pivot = new THREE.Group();
      pivot.position.set(x - 0.92, 0, WALL_Z + 0.32);
      // `local`: a porta abre, as tábuas vão com ela.
      const panel = mesh(new THREE.BoxGeometry(1.84, 2.95, 0.12), surface('planks', colors[i]!, { local: true, along: 'y' }));
      panel.position.set(0.92, 1.5, 0);
      const knob = mesh(new THREE.SphereGeometry(0.09, 10, 8), toon('#ffd23f'));
      knob.position.set(1.6, 1.4, 0.1);
      pivot.add(panel, knob);
      const ghost = ghostModel();
      ghost.position.set(x, 0, WALL_Z + 0.2);
      ghost.scale.setScalar(0.01);
      ghost.visible = false;
      this.hall.add(hole, frame, num, pivot, ghost);
      return { pivot, ghost, ghostly: ghostly.includes(i) };
    });
    // Pista: uma porta abana. Normalmente é a do fantasma… mas às vezes engana.
    const ghostDoors = this.doors.map((d, i) => (d.ghostly ? i : -1)).filter((i) => i >= 0);
    const safeDoors = this.doors.map((d, i) => (d.ghostly ? -1 : i)).filter((i) => i >= 0);
    this.rattle = this.ctx.rng.next() < 0.5 ? -1 : this.ctx.rng.next() < 0.7 ? this.ctx.rng.pick(ghostDoors) : this.ctx.rng.pick(safeDoors);
  }

  private get chooseTime(): number {
    return Math.max(3.5, 5.5 - this.room * 0.3);
  }

  private startChoose(): void {
    this.buildRoom();
    this.showBanner(`Sala ${this.room}${this.doors.filter((d) => d.ghostly).length > 1 ? ' — dois fantasmas!' : ''}`);
    for (const p of this.players) {
      p.pick = null;
      this.setSign(p, null);
      for (const k of KEYS) this.pressed(p.r, k);
      if (p.r.alive) {
        p.botAt = 0.8 + this.ctx.rng.next() * (this.chooseTime - 1.6);
        this.ctx.vibrate(p.r.seat.id, 50);
      }
    }
    this.timerShown = -1;
    this.phase = 'choose';
    this.phaseT = 0;
  }

  private choose(p: Player, i: number): void {
    if (p.pick !== null) return;
    p.pick = i;
    this.setSign(p, '✔', '#4cd964');
    sound.play('click', { vol: 0.5 });
    this.ctx.vibrate(p.r.seat.id, 25);
  }

  private botPick(p: Player): number {
    // Os melhores fogem mais vezes da porta que abanou.
    if (this.rattle >= 0 && this.ctx.rng.next() < 0.4 + this.ctx.botSkill * 0.5) return this.ctx.rng.pick([0, 1, 2].filter((i) => i !== this.rattle));
    return this.ctx.rng.int(0, 2);
  }

  private setTimer(n: number | null): void {
    if (this.timer) {
      this.scene.remove(this.timer);
      disposeObject(this.timer);
      this.timer = null;
    }
    if (n === null) return;
    this.timer = textSprite(`⏱ ${n}`, { height: 0.6, color: n <= 2 ? '#ff6b7a' : '#ffd23f', stroke: '#1d1433' });
    this.timer.position.set(0, 4.8, WALL_Z);
    this.scene.add(this.timer);
  }

  private openDoors(): void {
    const alive = this.players.filter((p) => p.r.alive);
    const caught = alive.filter((p) => this.doors[p.pick!]!.ghostly);
    for (const d of this.doors) d.ghost.visible = d.ghostly;
    sound.play('boom', { vol: 0.4, pitch: 1.5 });
    if (caught.length === alive.length) {
      // Toda a gente na porta errada: ninguém sai e repete-se.
      this.showBanner('Ufa! Assustaram toda a gente — outra vez!', '#ffd23f');
      for (const p of caught) p.r.model.setAnim('hurt');
      return;
    }
    if (caught.length) sound.play('aww', { vol: 0.6 });
    for (const p of alive) {
      if (caught.includes(p)) {
        this.knockOut(p.r);
        p.r.model.setAnim('fall');
        p.r.model.setFaded(true);
        this.setSign(p, '👻', '#ffffff');
        this.ctx.vibrate(p.r.seat.id, 400);
      } else {
        p.r.model.setAnim('cheer');
        this.setSign(p, null);
      }
    }
  }

  protected step(dt: number): void {
    this.phaseT += dt;
    if (this.phase === 'back') {
      if (this.phaseT >= 1.2) this.startChoose();
      return;
    }
    if (this.phase === 'choose') {
      const left = Math.ceil(this.chooseTime - this.phaseT);
      if (left !== this.timerShown) {
        this.timerShown = left;
        this.setTimer(left > 0 ? left : null);
        if (left > 0 && left <= 3) sound.play('tick', { vol: 0.4 });
      }
      for (const p of this.players) {
        if (!p.r.alive || p.pick !== null) continue;
        if (this.isBot(p.r)) {
          if (this.phaseT >= p.botAt) this.choose(p, this.botPick(p));
          continue;
        }
        KEYS.forEach((k, i) => {
          if (this.pressed(p.r, k)) this.choose(p, i);
        });
      }
      const alive = this.players.filter((p) => p.r.alive);
      if (this.phaseT >= this.chooseTime || alive.every((p) => p.pick !== null)) {
        // Quem não escolheu vai para uma porta ao calhas.
        for (const p of alive) if (p.pick === null) this.choose(p, this.ctx.rng.int(0, 2));
        for (const p of alive) {
          this.setSign(p, null);
          p.r.model.setAnim('walk');
        }
        this.setTimer(null);
        this.showBanner(null);
        sound.play('step');
        this.phase = 'walk';
        this.phaseT = 0;
      }
      return;
    }
    if (this.phase === 'walk') {
      if (this.phaseT >= 1.3) {
        for (const p of this.players) if (p.r.alive) p.r.model.setAnim('idle');
        this.openDoors();
        this.phase = 'open';
        this.phaseT = 0;
      }
      return;
    }
    // 'open'
    if (this.phaseT >= 2.2) {
      this.endIfDecided();
      if (this.ended) return;
      for (const p of this.players) if (p.r.alive) p.r.model.setAnim('walk');
      this.showBanner(null);
      this.phase = 'back';
      this.phaseT = 0;
    }
  }

  protected override animate(dt: number, time: number): void {
    // Onde cada um deve estar: na fila (a escolher) ou em frente à porta que escolheu.
    const atDoor = new Map<number, Player[]>();
    for (const p of this.players) if (p.r.alive && p.pick !== null && this.phase !== 'choose' && this.phase !== 'back') atDoor.set(p.pick, [...(atDoor.get(p.pick) ?? []), p]);
    for (const p of this.players) {
      if (!p.r.alive) continue;
      const root = p.r.model.root;
      let tx = p.r.x;
      let tz = 3;
      const group = p.pick !== null ? atDoor.get(p.pick) : undefined;
      if (group) {
        const k = group.indexOf(p);
        tx = DOOR_X[p.pick!]! + (k - (group.length - 1) / 2) * 0.55;
        tz = WALL_Z + 1.3 + (k % 2) * 0.5;
      }
      // Vários à mesma porta: os nomes sobem em escada (senão ficavam todos colados num só).
      if (p.r.label) p.r.label.position.y = 2.6 + (group ? (group.indexOf(p) % 3) * 0.5 : 0);
      const dx = tx - root.position.x;
      const dz = tz - root.position.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.05) {
        const s = Math.min(d, dt * 6);
        root.position.x += (dx / d) * s;
        root.position.z += (dz / d) * s;
        p.r.model.faceYaw(this.phase === 'back' && d > 0.3 ? Math.atan2(dx, dz) : Math.PI);
      } else if (this.phase === 'back' && p.r.model.anim === 'walk') {
        p.r.model.setAnim('idle');
        p.r.model.faceYaw(Math.PI);
      }
    }
    this.doors.forEach((door, i) => {
      const open = this.phase === 'open';
      const target = open ? -Math.PI * 0.62 : 0;
      door.pivot.rotation.y += (target - door.pivot.rotation.y) * Math.min(1, dt * 7);
      if (!open && this.phase === 'choose' && i === this.rattle && this.phaseT < 2.2) door.pivot.rotation.y = Math.sin(time * 40) * 0.05 * Math.max(0, Math.sin(this.phaseT * 3));
      if (door.ghost.visible) {
        const s = door.ghost.scale.x + (1 - door.ghost.scale.x) * Math.min(1, dt * 8);
        door.ghost.scale.setScalar(s);
        door.ghost.position.z = WALL_Z + 0.2 + s * 0.9;
        door.ghost.position.y = 0.2 + Math.sin(time * 4 + i) * 0.15;
      }
    });
  }

  override dispose(): void {
    this.scene.fog = null;
    super.dispose();
  }
}

export const GhostHall: MinigameDef = {
  id: 'escolhe-porta',
  name: 'Escolhe a Porta',
  modes: ['ffa'],
  description: () => 'Três portas em cada sala e atrás de uma está um fantasma! Escolhe a tua em segredo com ◀ ▲ ▶. Se uma porta abanar, cuidado… quase sempre é o fantasma. Quem o encontrar sai.',
  controls: '✚ ◀ ▲ ▶ escolher a porta',
  stick: 'dpad',
  buttons: [],
  create: (ctx) => new GhostHallRun(ctx),
};
