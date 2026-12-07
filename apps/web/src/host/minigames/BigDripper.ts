/**
 * «Gotas no Balde» (todos contra todos / equipas, inspirado no Big Dripper do Mario Party 7):
 * os canos do teto estão a pingar. Primeiro a gota cresce na ponta do cano (é o aviso); depois cai.
 * Põe o balde (por cima da cabeça) debaixo dela para a apanhar; as gotas grandes valem 3.
 * Quanto mais água no balde, mais pesado e mais devagar se anda. Ganha quem juntar mais água.
 */
import { sound } from '../audio/Sound';
import * as THREE from 'three';
import { disposeObject, mesh, toon, toonUnique } from '../three/materials';
import { ArenaMinigame, type Actor } from './ArenaMinigame';
import type { MinigameContext, MinigameDef, MinigameScore } from './types';
import { themeScenery, themeSlab } from './scenery';
import { rankBy } from './rank';
import { surface } from '../three/surfaces';

const HX = 8;
const HZ = 5.5;
const PIPE_Y = 8;
const BUCKET_Y = 2.75;
const CATCH_R = 0.85;
const GRAVITY = 18;
const SPEED = 7;
const FULL = 30;

interface Drop {
  outlet: THREE.Vector3;
  big: boolean;
  m: THREE.Mesh;
  /** Tempo que ainda falta a crescer na ponta do cano (> 0 = a crescer). */
  form: number;
  formTotal: number;
  y: number;
  vy: number;
}

interface Bucket {
  g: THREE.Group;
  water: THREE.Mesh;
}

function bucketModel(): Bucket {
  const g = new THREE.Group();
  const side = mesh(new THREE.CylinderGeometry(0.42, 0.32, 0.5, 16, 1, true), toonUnique('#9aa6b2', { side: THREE.DoubleSide }));
  side.position.y = 0.25;
  const bottom = mesh(new THREE.CircleGeometry(0.32, 16), toon('#7a8693'), { cast: false });
  bottom.rotation.x = -Math.PI / 2;
  bottom.position.y = 0.01;
  const rim = mesh(new THREE.TorusGeometry(0.42, 0.03, 6, 20), toon('#7a8693'), { cast: false });
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.5;
  const water = mesh(new THREE.CircleGeometry(0.4, 16), toonUnique('#3fa7ff', { emissive: '#1d6b8a', emissiveIntensity: 0.3 }), { cast: false });
  water.rotation.x = -Math.PI / 2;
  water.visible = false;
  g.add(side, bottom, rim, water);
  return { g, water };
}

class BigDripperRun extends ArenaMinigame {
  protected readonly duration = 35;
  private readonly outlets: THREE.Vector3[] = [];
  private readonly drops: Drop[] = [];
  private readonly buckets = new Map<Actor, Bucket>();
  private readonly collected = new Map<string, number>();
  private readonly ripples: { m: THREE.Mesh; t: number }[] = [];
  private readonly dropGeo = new THREE.SphereGeometry(0.2, 12, 10);
  private readonly dropMat = toonUnique('#6cc4ff', { transparent: true, opacity: 0.9, emissive: '#3fa7ff', emissiveIntensity: 0.3 });
  private next = 0.3;
  private readonly head = new THREE.Vector3();

  constructor(ctx: MinigameContext) {
    super(ctx);
    const floorGeo = new THREE.BoxGeometry(HX * 2 + 1.2, 1, HZ * 2 + 1.2);
    const floor = mesh(floorGeo, themeSlab(ctx.theme, floorGeo), { receive: true, cast: false });
    floor.position.y = -0.5;
    this.scene.add(floor);
    themeScenery(this.scene, ctx.rng, ctx.theme, HX + 2.5);
    // Canos ao comprido, com bicas viradas para baixo.
    const pipeMat = surface('metal', '#7d8a96');
    for (const z of [-3.6, 0, 3.6]) {
      const pipe = mesh(new THREE.CylinderGeometry(0.14, 0.14, HX * 2 + 2, 10), pipeMat, { cast: false });
      pipe.rotation.z = Math.PI / 2;
      pipe.position.set(0, PIPE_Y + 0.25, z);
      this.scene.add(pipe);
      for (const x of [-6, -2, 2, 6]) {
        const spout = mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.35, 8), pipeMat, { cast: false });
        spout.position.set(x, PIPE_Y + 0.05, z);
        this.scene.add(spout);
        this.outlets.push(new THREE.Vector3(x, PIPE_Y - 0.15, z));
      }
    }
    for (const sx of [-1, 1]) {
      const post = mesh(new THREE.CylinderGeometry(0.18, 0.18, PIPE_Y + 0.4, 10), pipeMat);
      post.position.set(sx * (HX + 1), (PIPE_Y + 0.4) / 2, 0);
      const beam = mesh(new THREE.BoxGeometry(0.25, 0.25, 8), pipeMat, { cast: false });
      beam.position.set(sx * (HX + 1), PIPE_Y + 0.25, 0);
      this.scene.add(post, beam);
    }
    this.spawnActors(4, () => ({ speed: SPEED }));
    for (const a of this.actors) {
      const b = bucketModel();
      this.scene.add(b.g);
      this.buckets.set(a, b);
      this.collected.set(a.seat.id, 0);
    }
    this.camera.position.set(0, 17, 15.5);
    this.camera.lookAt(0, 1, 0.5);
  }

  private teamWater(id: string): number {
    if (this.ctx.mode === 'ffa') return this.collected.get(id) ?? 0;
    const team = this.actor(id)?.seat.team;
    const mates = this.actors.filter((a) => a.seat.team === team);
    return mates.reduce((s, a) => s + (this.collected.get(a.seat.id) ?? 0), 0) / mates.length;
  }

  scores(): MinigameScore[] {
    return this.actors.map((a) => ({ id: a.seat.id, value: `💧 ${this.collected.get(a.seat.id) ?? 0}` }));
  }

  winners(): string[] {
    const ids = this.actors.map((a) => a.seat.id);
    const best = Math.max(...ids.map((id) => this.teamWater(id)));
    if (best <= 0) return [];
    const top = ids.filter((id) => this.teamWater(id) === best);
    return top.length === ids.length ? [] : top;
  }

  override ranking(): string[][] {
    return rankBy(this.actors.map((a) => a.seat.id), (id) => this.teamWater(id));
  }

  protected override constrain(a: Actor): void {
    a.pos.x = Math.max(-HX + a.radius, Math.min(HX - a.radius, a.pos.x));
    a.pos.z = Math.max(-HZ + a.radius, Math.min(HZ - a.radius, a.pos.z));
  }

  private spawn(): void {
    const busy = new Set(this.drops.filter((d) => d.form > 0).map((d) => d.outlet));
    const free = this.outlets.filter((o) => !busy.has(o));
    if (!free.length) return;
    const pace = Math.min(1, this.elapsed / this.duration);
    const big = this.ctx.rng.next() < 0.2;
    const formTotal = (big ? 1.5 : 1.1) - pace * 0.35;
    const m = new THREE.Mesh(this.dropGeo, this.dropMat);
    const outlet = this.ctx.rng.pick(free);
    m.position.copy(outlet);
    m.scale.setScalar(0.01);
    this.scene.add(m);
    this.drops.push({ outlet, big, m, form: formTotal, formTotal, y: outlet.y, vy: 0 });
    this.next = (0.55 - pace * 0.25) * (0.6 + this.ctx.rng.next() * 0.8);
  }

  private removeDrop(d: Drop): void {
    this.drops.splice(this.drops.indexOf(d), 1);
    this.scene.remove(d.m);
  }

  private ripple(x: number, y: number, z: number): void {
    const geo = new THREE.RingGeometry(0.15, 0.3, 20);
    geo.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: '#bfe6ff', transparent: true, opacity: 0.8, depthWrite: false }));
    m.position.set(x, y, z);
    this.scene.add(m);
    this.ripples.push({ m, t: 0 });
  }

  protected step(dt: number): void {
    this.next -= dt;
    if (this.next <= 0) this.spawn();
    for (const d of [...this.drops]) {
      const size = d.big ? 1.7 : 1;
      if (d.form > 0) {
        d.form -= dt;
        const k = 1 - Math.max(0, d.form) / d.formTotal;
        // Cresce a tremer na ponta do cano (é o aviso).
        d.m.scale.set(size * k * (1 + Math.sin(this.elapsed * 30) * 0.05), size * k * 1.2, size * k);
        d.m.position.y = d.outlet.y - 0.2 * k * size;
        if (d.form <= 0) {
          d.y = d.m.position.y;
          sound.play('pop', { vol: 0.2, pitch: d.big ? 0.7 : 1.3 });
        }
        continue;
      }
      d.vy -= GRAVITY * dt;
      d.y += d.vy * dt;
      d.m.position.y = d.y;
      d.m.scale.set(size * 0.85, size * 1.35, size * 0.85);
      if (d.y <= BUCKET_Y) {
        const who = this.actors
          .filter((a) => Math.hypot(a.pos.x - d.outlet.x, a.pos.z - d.outlet.z) < CATCH_R)
          .sort((p, q) => Math.hypot(p.pos.x - d.outlet.x, p.pos.z - d.outlet.z) - Math.hypot(q.pos.x - d.outlet.x, q.pos.z - d.outlet.z))[0];
        if (who && d.y > BUCKET_Y - 0.6) {
          const id = who.seat.id;
          this.collected.set(id, (this.collected.get(id) ?? 0) + (d.big ? 3 : 1));
          who.speed = SPEED - Math.min(2.6, (this.collected.get(id) ?? 0) * 0.08);
          this.ripple(d.outlet.x, BUCKET_Y + 0.05, d.outlet.z);
          this.ctx.vibrate(id, d.big ? 80 : 25);
          sound.play('splash', { vol: d.big ? 0.5 : 0.25, pitch: 1.6 });
          this.removeDrop(d);
          continue;
        }
      }
      if (d.y <= 0.05) {
        this.ripple(d.outlet.x, 0.05, d.outlet.z);
        this.removeDrop(d);
      }
    }
  }

  /** Bots: vão para a gota que dá para apanhar a tempo (as grandes valem mais). */
  protected think(a: Actor): void {
    let best: Drop | null = null;
    let bestScore = -Infinity;
    for (const d of this.drops) {
      const fall = d.form > 0 ? Math.sqrt((2 * (PIPE_Y - BUCKET_Y)) / GRAVITY) : Math.max(0, (d.y - BUCKET_Y) / Math.max(1, -d.vy));
      const eta = Math.max(0, d.form) + fall;
      const dist = Math.hypot(d.outlet.x - a.pos.x, d.outlet.z - a.pos.z);
      if (dist / (a.speed * 0.85) > eta + 0.05) continue;
      // Gotas que outro já está mesmo debaixo valem menos.
      const taken = this.actors.some((o) => o !== a && Math.hypot(o.pos.x - d.outlet.x, o.pos.z - d.outlet.z) < dist - 0.5);
      const score = (d.big ? 3 : 1) * 2 - dist * 0.35 - eta * 0.4 - (taken ? 2 : 0);
      if (score > bestScore) {
        bestScore = score;
        best = d;
      }
    }
    if (best) this.steer(a, best.outlet.x, best.outlet.z);
    else this.steer(a, a.pos.x * 0.9, a.pos.z * 0.9, 0.4);
  }

  override update(dt: number, time: number): void {
    super.update(dt, time);
    for (const [a, b] of this.buckets) {
      a.model.headPosition(this.head);
      b.g.position.set(a.pos.x, Math.max(BUCKET_Y - 0.15, this.head.y + 0.35), a.pos.z);
      b.g.rotation.z = Math.sin(time * 9 + a.pos.x) * 0.05 * Math.min(1, Math.hypot(a.vel.x, a.vel.z) / 4);
      const fill = Math.min(1, (this.collected.get(a.seat.id) ?? 0) / FULL);
      b.water.visible = fill > 0;
      b.water.position.y = 0.05 + fill * 0.42;
      b.water.scale.setScalar(0.8 + fill * 0.22);
    }
    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const s = this.ripples[i]!;
      s.t += dt;
      const k = s.t / 0.4;
      s.m.scale.setScalar(1 + k * 2);
      (s.m.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.8 * (1 - k));
      if (k >= 1) {
        this.scene.remove(s.m);
        disposeObject(s.m);
        this.ripples.splice(i, 1);
      }
    }
  }

  override hideCharacters(): void {
    super.hideCharacters();
    for (const b of this.buckets.values()) b.g.visible = false;
  }

  override dispose(): void {
    this.dropGeo.dispose();
    this.dropMat.dispose();
    super.dispose();
  }
}

export const BigDripper: MinigameDef = {
  id: 'gotas-balde',
  rounds: 2,
  name: 'Gotas no Balde',
  modes: ['ffa', 'teams'],
  description: () => 'Os canos estão a pingar! A gota cresce na ponta do cano antes de cair: põe-te debaixo para a apanhar no balde. As grandes valem 3. Balde cheio pesa: andas mais devagar.',
  controls: '🕹️ Correr · Ⓐ Arranque',
  stick: true,
  buttons: [{ id: 'a', label: 'Arranque' }],
  create: (ctx) => new BigDripperRun(ctx),
};
