/**
 * «Carros de Choque» (todos contra todos / equipas, inspirado no Bumper Balloon Cars do Mario Party 2):
 * cada um conduz um carrinho de choque com três balões atrás. Bate nos outros com força para lhes
 * rebentar um balão (o turbo Ⓐ ajuda); quem bate devagar só ressalta. Sem balões, está fora.
 * Ganha o último com balões (se o tempo acabar, quem tiver mais).
 */
import { sound } from '../audio/Sound';
import * as THREE from 'three';
import { getCharacter } from '@festa/game';
import { disposeObject, mesh, toon, toonUnique } from '../three/materials';
import { ArenaMinigame, TEAM_COLORS, type Actor } from './ArenaMinigame';
import type { MinigameContext, MinigameDef, MinigameScore } from './types';
import { themeScenery } from './scenery';
import { rankBy } from './rank';
import { surface } from '../three/surfaces';

const HX = 9;
const HZ = 6;
const BALLOONS = 3;
/** Velocidade de aproximação mínima para rebentar um balão. */
const POP_SPEED = 5.5;
const SAFE = 1;

interface Car {
  a: Actor;
  balloons: THREE.Mesh[];
  safe: number;
}

function carModel(color: string): { car: THREE.Group; balloons: THREE.Mesh[] } {
  const car = new THREE.Group();
  const body = mesh(new THREE.BoxGeometry(1.4, 0.45, 1.8), toon(color));
  body.position.y = 0.4;
  const seatBack = mesh(new THREE.BoxGeometry(1.1, 0.6, 0.2), toon(color));
  seatBack.position.set(0, 0.85, -0.7);
  const bumper = mesh(new THREE.TorusGeometry(1.0, 0.16, 8, 24), toon('#2b2733'));
  bumper.rotation.x = Math.PI / 2;
  bumper.scale.set(0.82, 1.05, 1);
  bumper.position.y = 0.25;
  const pole = mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.4, 6), toon('#c0c8d0'), { cast: false });
  pole.position.set(0, 1.4, -0.8);
  car.add(body, seatBack, bumper, pole);
  const balloons: THREE.Mesh[] = [];
  for (let i = 0; i < BALLOONS; i++) {
    const b = mesh(new THREE.SphereGeometry(0.28, 12, 10), toonUnique(color, { emissive: color, emissiveIntensity: 0.15 }));
    b.scale.y = 1.2;
    b.position.set((i - 1) * 0.42, 2.15 + (i === 1 ? 0.25 : 0), -0.8);
    car.add(b);
    balloons.push(b);
  }
  return { car, balloons };
}

class BumperCarsRun extends ArenaMinigame {
  protected readonly duration = 50;
  private readonly cars: Car[] = [];
  private readonly pops: { m: THREE.Mesh; t: number }[] = [];
  private hidden = false;

  constructor(ctx: MinigameContext) {
    super(ctx);
    // Pista retangular com borracha à volta.
    const floor = mesh(new THREE.BoxGeometry(HX * 2 + 1, 1, HZ * 2 + 1), surface('tread', '#5a6478'), { receive: true, cast: false });
    floor.position.y = -0.5;
    this.scene.add(floor);
    for (let x = -HX + 1; x < HX; x += 2) {
      const stripe = mesh(new THREE.BoxGeometry(0.08, 0.02, HZ * 2), toon('#6b7590'), { cast: false });
      stripe.position.set(x, 0.01, 0);
      this.scene.add(stripe);
    }
    const rail = surface('rubber', '#ffd23f');
    for (const [w, d, x, z] of [
      [HX * 2 + 1.4, 0.4, 0, HZ + 0.5],
      [HX * 2 + 1.4, 0.4, 0, -HZ - 0.5],
      [0.4, HZ * 2 + 1, HX + 0.5, 0],
      [0.4, HZ * 2 + 1, -HX - 0.5, 0],
    ] as const) {
      const r = mesh(new THREE.BoxGeometry(w, 0.6, d), rail);
      r.position.set(x, 0.3, z);
      this.scene.add(r);
    }
    themeScenery(this.scene, ctx.rng, ctx.theme, HX + 3);
    this.spawnActors(5, () => ({ radius: 0.95, speed: 7.5, mass: 1.4 }));
    for (const a of this.actors) {
      const color = a.seat.team && ctx.mode !== 'ffa' ? TEAM_COLORS[a.seat.team] : getCharacter(a.seat.characterId).color;
      const { car, balloons } = carModel(color);
      a.model.root.add(car);
      a.model.setAnim('sit');
      this.cars.push({ a, balloons, safe: 0 });
    }
    // Carros: escorregam (pouca aderência) e o turbo é mais forte.
    this.grip = 2.6;
    this.dashBoost = 1.9;
    this.dashLength = 0.35;
    this.dashCooldownTime = 1.4;
    this.camera.position.set(0, 19, 15);
    this.camera.lookAt(0, 0, 0.5);
  }

  private car(a: Actor): Car {
    return this.cars.find((c) => c.a === a)!;
  }

  private left(a: Actor): number {
    return this.car(a).balloons.filter((b) => b.visible).length;
  }

  private teamScore(id: string): number {
    const a = this.actor(id)!;
    if (this.ctx.mode === 'ffa') return this.left(a) * 100 + (this.outTimes.get(id) ?? 99);
    const mates = this.actors.filter((o) => o.seat.team === a.seat.team);
    return mates.reduce((s, o) => s + this.left(o), 0) / mates.length;
  }

  scores(): MinigameScore[] {
    return this.actors.map((a) => {
      const n = this.left(a);
      return { id: a.seat.id, value: n ? `🎈 ${n}` : '💥' };
    });
  }

  winners(): string[] {
    const ids = this.actors.map((a) => a.seat.id);
    const best = Math.max(...ids.map((id) => this.teamScore(id)));
    const top = ids.filter((id) => this.teamScore(id) === best);
    return top.length === ids.length ? [] : top;
  }

  override ranking(): string[][] {
    return rankBy(this.actors.map((a) => a.seat.id), (id) => this.teamScore(id));
  }

  protected override constrain(a: Actor): void {
    const lx = HX - a.radius;
    const lz = HZ - a.radius;
    // Ressalta na borracha.
    if (Math.abs(a.pos.x) > lx) {
      a.pos.x = Math.sign(a.pos.x) * lx;
      a.vel.x *= -0.6;
    }
    if (Math.abs(a.pos.z) > lz) {
      a.pos.z = Math.sign(a.pos.z) * lz;
      a.vel.z *= -0.6;
    }
  }

  protected override move(a: Actor, dt: number): void {
    super.move(a, dt);
    // Sentados no carro: nada de correr/andar.
    if (a.stunned <= 0 && a.model.anim !== 'sit') a.model.setAnim('sit');
  }

  private pop(victim: Actor): void {
    const c = this.car(victim);
    const b = c.balloons.find((x) => x.visible);
    if (!b) return;
    b.visible = false;
    c.safe = SAFE;
    const world = b.getWorldPosition(new THREE.Vector3());
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.35, 16), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide }));
    ring.position.copy(world);
    this.scene.add(ring);
    this.pops.push({ m: ring, t: 0 });
    sound.play('pop', { vol: 0.7 });
    this.ctx.vibrate(victim.seat.id, 250);
    victim.model.flash('#ffffff');
    if (this.left(victim) === 0) {
      victim.alive = false;
      this.outTimes.set(victim.seat.id, this.elapsed);
      victim.vel.set(0, 0, 0);
      victim.model.setFaded(true);
      victim.model.setAnim('sad');
      sound.play('aww', { vol: 0.5 });
      const alive = this.actors.filter((x) => x.alive);
      const sides = new Set(alive.map((x) => this.teamOf(x)));
      if (sides.size <= 1) this.endGame();
    }
  }

  protected override onBump(a: Actor, b: Actor, nx: number, nz: number): void {
    // Velocidade de cada um na direção do outro.
    const va = a.vel.x * nx + a.vel.z * nz;
    const vb = -(b.vel.x * nx + b.vel.z * nz);
    const approach = va + vb;
    if (approach > 0.5) {
      const imp = approach * 0.9;
      a.vel.x -= nx * imp;
      a.vel.z -= nz * imp;
      b.vel.x += nx * imp;
      b.vel.z += nz * imp;
      sound.play('bounce', { vol: Math.min(0.8, approach / 10) });
    }
    if (approach < POP_SPEED) return;
    if (this.ctx.mode !== 'ffa' && a.seat.team === b.seat.team) return;
    // Quem vinha mais depressa contra o outro é quem bate.
    const [hitter, victim] = va >= vb ? [a, b] : [b, a];
    if (this.car(victim).safe > 0 || Math.abs(va - vb) < 1) return;
    hitter.model.flash('#ffd23f', 0.15);
    this.pop(victim);
  }

  protected step(dt: number): void {
    for (const c of this.cars) c.safe = Math.max(0, c.safe - dt);
  }

  /** Bots: vão contra o rival mais próximo (os melhores apontam para onde ele vai) e usam o turbo perto. */
  protected think(a: Actor): void {
    const pad = this.ctx.botPad(a.seat.id);
    const foes = this.actors.filter((o) => o !== a && o.alive && (this.ctx.mode === 'ffa' || o.seat.team !== a.seat.team));
    const foe = foes.sort((p, q) => Math.hypot(p.pos.x - a.pos.x, p.pos.z - a.pos.z) - Math.hypot(q.pos.x - a.pos.x, q.pos.z - a.pos.z))[0];
    if (!foe) return;
    // Acabou de levar? Afasta-se um bocado.
    if (this.car(a).safe > 0.4) {
      this.steer(a, a.pos.x * 2 - foe.pos.x, a.pos.z * 2 - foe.pos.z);
      return;
    }
    const lead = 0.15 + this.ctx.botSkill * 0.35;
    this.steer(a, foe.pos.x + foe.vel.x * lead, foe.pos.z + foe.vel.z * lead);
    const d = Math.hypot(foe.pos.x - a.pos.x, foe.pos.z - a.pos.z);
    if (d < 4 && d > 1.5 && this.ctx.rng.next() < 0.03 + this.ctx.botSkill * 0.05) pad.press('a');
  }

  override hideCharacters(): void {
    super.hideCharacters();
    this.hidden = true;
  }

  override update(dt: number, time: number): void {
    super.update(dt, time);
    for (const c of this.cars) {
      // Os balões abanam; o carro pisca enquanto está protegido.
      c.balloons.forEach((b, i) => (b.position.x = (i - 1) * 0.42 + Math.sin(time * 3 + i) * 0.05));
      if (c.a.alive && !this.hidden) c.a.model.root.visible = c.safe <= 0 || Math.sin(time * 30) > -0.4;
    }
    for (let i = this.pops.length - 1; i >= 0; i--) {
      const p = this.pops[i]!;
      p.t += dt;
      p.m.scale.setScalar(1 + p.t * 8);
      p.m.lookAt(this.camera.position);
      (p.m.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.9 - p.t * 3);
      if (p.t > 0.3) {
        this.scene.remove(p.m);
        disposeObject(p.m);
        this.pops.splice(i, 1);
      }
    }
  }
}

export const BumperCars: MinigameDef = {
  id: 'carros-choque',
  rounds: 2,
  name: 'Carros de Choque',
  modes: ['ffa', 'teams'],
  description: () => 'Carrinhos de choque com três balões! Bate nos outros com força para lhes rebentar um balão — Ⓐ dá turbo. Quem fica sem balões sai. Ganha o último com balões.',
  controls: '🕹️ Conduzir · Ⓐ Turbo',
  stick: true,
  buttons: [{ id: 'a', label: 'Turbo' }],
  create: (ctx) => new BumperCarsRun(ctx),
};
