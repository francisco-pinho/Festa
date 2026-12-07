/**
 * «Foge do Choque» (duelo, inspirado no Motor Rooter do Mario Party 3): os dois andam à volta de
 * um poste elétrico no meio de um cercado. O poste carrega (brilha) e dispara faíscas que ressaltam
 * na cerca — cada vez mais e mais depressa. Quem levar com uma perde um coração (❤); dá para
 * empurrar o outro com um arranque (Ⓐ). Ganha quem ficar com corações.
 */
import { sound } from '../audio/Sound';
import * as THREE from 'three';
import { disposeObject, mesh, textSprite, toon, toonUnique } from '../three/materials';
import { ArenaMinigame, type Actor } from './ArenaMinigame';
import type { MinigameContext, MinigameDef, MinigameScore } from './types';
import { themeScenery, themeSlab } from './scenery';
import { surface } from '../three/surfaces';

const R = 7.5;
const POLE_R = 0.7;
const LIVES = 3;
const SAFE = 1.5;
const SPARK_R = 0.35;
const MAX_SPARKS = 7;

interface Spark {
  m: THREE.Group;
  x: number;
  z: number;
  vx: number;
  vz: number;
  life: number;
}

function sparkModel(): THREE.Group {
  const g = new THREE.Group();
  const core = mesh(new THREE.SphereGeometry(SPARK_R, 12, 10), toonUnique('#fff7a0', { emissive: '#ffd23f', emissiveIntensity: 1 }), { cast: false });
  g.add(core);
  // Raios em ziguezague à volta.
  for (let i = 0; i < 3; i++) {
    const bolt = mesh(new THREE.BoxGeometry(1.1, 0.06, 0.06), toonUnique('#7fe3ff', { emissive: '#3fa7ff', emissiveIntensity: 1 }), { cast: false });
    bolt.rotation.set(i * 1.1, i * 0.7, i * 0.9);
    g.add(bolt);
  }
  return g;
}

class ShockDodgeRun extends ArenaMinigame {
  protected duration = 60;
  /** Empate no fim do tempo: morte súbita (um coração cada, faíscas mais seguidas). */
  private overtime = false;
  private readonly sparks: Spark[] = [];
  private readonly lives = new Map<string, number>();
  private readonly safe = new Map<string, number>();
  private readonly glow: THREE.MeshToonMaterial;
  private charge = 0;
  private next = 1.5;
  private loser: Actor | null = null;

  constructor(ctx: MinigameContext) {
    super(ctx);
    const floorGeo = new THREE.CylinderGeometry(R + 0.5, R + 1, 1, 48);
    const floor = mesh(floorGeo, themeSlab(ctx.theme, floorGeo), { receive: true, cast: false });
    floor.position.y = -0.5;
    this.scene.add(floor);
    // Cerca elétrica: postes e dois cabos amarelos.
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2;
      const post = mesh(new THREE.CylinderGeometry(0.08, 0.1, 1, 6), surface('metal', '#5a5f6b', { along: 'y' }));
      post.position.set(Math.cos(a) * (R + 0.2), 0.5, Math.sin(a) * (R + 0.2));
      this.scene.add(post);
    }
    for (const y of [0.45, 0.85]) {
      const wire = mesh(new THREE.TorusGeometry(R + 0.2, 0.035, 6, 64), toon('#ffd23f'), { cast: false });
      wire.rotation.x = Math.PI / 2;
      wire.position.y = y;
      this.scene.add(wire);
    }
    // Poste no meio, com uma bola que brilha quando vai disparar.
    const pole = mesh(new THREE.CylinderGeometry(0.25, POLE_R, 3, 12), surface('metal', '#6b7280', { along: 'y' }));
    pole.position.y = 1.5;
    this.glow = toonUnique('#7fe3ff', { emissive: '#3fa7ff', emissiveIntensity: 0.2 });
    const ball = mesh(new THREE.SphereGeometry(0.55, 16, 12), this.glow);
    ball.position.y = 3.3;
    for (const s of [-1, 1]) {
      const arm = mesh(new THREE.BoxGeometry(1.6, 0.12, 0.12), surface('metal', '#6b7280'));
      arm.position.y = 2.6;
      arm.rotation.y = s > 0 ? 0 : Math.PI / 2;
      this.scene.add(arm);
    }
    this.scene.add(pole, ball);
    themeScenery(this.scene, ctx.rng, ctx.theme, R + 1.5);
    this.spawnActors(4.5);
    for (const a of this.actors) this.lives.set(a.seat.id, LIVES);
    this.dashBoost = 2.6;
    this.dashCooldownTime = 1.1;
    this.camera.position.set(0, 15.5, 13.5);
    this.camera.lookAt(0, 0.5, 0.5);
  }

  scores(): MinigameScore[] {
    return this.actors.map((a) => {
      const n = this.lives.get(a.seat.id) ?? 0;
      return { id: a.seat.id, value: n > 0 ? '❤'.repeat(n) : '💀' };
    });
  }

  winners(): string[] {
    if (this.loser) return this.actors.filter((a) => a !== this.loser).map((a) => a.seat.id);
    const [a, b] = this.actors;
    if (!a || !b) return [];
    const la = this.lives.get(a.seat.id)!;
    const lb = this.lives.get(b.seat.id)!;
    return la === lb ? [] : [(la > lb ? a : b).seat.id];
  }

  protected override constrain(a: Actor): void {
    const d = Math.hypot(a.pos.x, a.pos.z);
    if (d > R - a.radius) a.pos.multiplyScalar((R - a.radius) / d);
    // Não se passa por dentro do poste.
    const min = POLE_R + a.radius;
    if (d < min && d > 1e-4) a.pos.multiplyScalar(min / d);
  }

  protected override onBump(a: Actor, b: Actor, nx: number, nz: number): void {
    // Um arranque contra o outro empurra-o com força.
    if (a.dashTime > 0) {
      b.vel.set(nx * 11, 0, nz * 11);
      b.stunned = Math.max(b.stunned, 0.35);
    }
    if (b.dashTime > 0) {
      a.vel.set(-nx * 11, 0, -nz * 11);
      a.stunned = Math.max(a.stunned, 0.35);
    }
    if (a.dashTime > 0 || b.dashTime > 0) sound.play('bounce', { vol: 0.5 });
  }

  private pace(): number {
    return this.overtime ? 1.4 : Math.min(1, this.elapsed / this.duration);
  }

  private fire(): void {
    const pace = this.pace();
    // Metade das vezes aponta (mais ou menos) a um dos dois.
    let ang = this.ctx.rng.next() * Math.PI * 2;
    if (this.ctx.rng.next() < 0.5) {
      const t = this.ctx.rng.pick(this.actors);
      ang = Math.atan2(t.pos.z, t.pos.x) + (this.ctx.rng.next() - 0.5) * 0.8;
    }
    const speed = 4.2 + pace * 3.5;
    const m = sparkModel();
    const x = Math.cos(ang) * (POLE_R + 0.4);
    const z = Math.sin(ang) * (POLE_R + 0.4);
    m.position.set(x, 0.6, z);
    this.scene.add(m);
    this.sparks.push({ m, x, z, vx: Math.cos(ang) * speed, vz: Math.sin(ang) * speed, life: 8 + pace * 4 });
    sound.play('whoosh', { vol: 0.5, pitch: 1.8 });
  }

  private shock(a: Actor): void {
    const id = a.seat.id;
    const left = (this.lives.get(id) ?? 0) - 1;
    this.lives.set(id, left);
    this.safe.set(id, SAFE);
    a.stunned = 0.6;
    a.model.flash('#7fe3ff', 0.5);
    this.ctx.vibrate(id, 350);
    sound.play('hit', { vol: 0.8 });
    if (left <= 0 && !this.loser) {
      this.loser = a;
      a.model.setAnim('fall');
      sound.play('lose', { vol: 0.6 });
      this.endGame();
    }
  }

  protected override endGame(): void {
    super.endGame();
    const won = new Set(this.winners());
    for (const a of this.actors) a.model.setAnim(won.size === 0 ? 'idle' : won.has(a.seat.id) ? 'cheer' : 'sad');
  }

  protected step(dt: number): void {
    if (!this.overtime && this.elapsed >= this.duration && !this.winners().length) {
      this.overtime = true;
      this.duration += 30;
      for (const a of this.actors) this.lives.set(a.seat.id, 1);
      const sign = textSprite('Morte súbita!', { height: 1.2, color: '#ffd23f', stroke: '#1d1433' });
      sign.position.set(0, 4, 0);
      this.scene.add(sign);
    }
    const pace = this.pace();
    this.next -= dt;
    // O poste carrega durante 0,7 s antes de disparar (é o aviso).
    this.charge = this.next < 0.7 ? 1 - this.next / 0.7 : 0;
    if (this.next <= 0) {
      if (this.sparks.length < MAX_SPARKS + (this.overtime ? 3 : 0)) this.fire();
      this.next = (2.3 - pace * 1.1) * (0.8 + this.ctx.rng.next() * 0.4);
    }
    for (const [id, t] of this.safe) this.safe.set(id, Math.max(0, t - dt));
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i]!;
      s.x += s.vx * dt;
      s.z += s.vz * dt;
      const d = Math.hypot(s.x, s.z);
      // Ressalta na cerca e no poste.
      if (d > R - SPARK_R || d < POLE_R + SPARK_R) {
        const nx = s.x / d;
        const nz = s.z / d;
        const dot = s.vx * nx + s.vz * nz;
        if ((d > R - SPARK_R && dot > 0) || (d < POLE_R + SPARK_R && dot < 0)) {
          s.vx -= 2 * dot * nx;
          s.vz -= 2 * dot * nz;
          sound.play('tick', { vol: 0.2, pitch: 2 });
        }
      }
      s.m.position.set(s.x, 0.6 + Math.sin(this.elapsed * 12 + i) * 0.1, s.z);
      s.m.rotation.y += dt * 9;
      s.life -= dt;
      if (s.life < 1) s.m.scale.setScalar(Math.max(0.01, s.life));
      if (s.life <= 0) {
        this.scene.remove(s.m);
        disposeObject(s.m);
        this.sparks.splice(i, 1);
        continue;
      }
      for (const a of this.actors) {
        if ((this.safe.get(a.seat.id) ?? 0) > 0 || this.ended) continue;
        if (Math.hypot(a.pos.x - s.x, a.pos.z - s.z) < a.radius + SPARK_R - 0.05) this.shock(a);
      }
    }
  }

  /** Bots: fogem das faíscas que vêm na sua direção (os melhores veem mais longe) e empurram o outro. */
  protected think(a: Actor): void {
    const pad = this.ctx.botPad(a.seat.id);
    const look = 0.4 + this.ctx.botSkill * 0.6;
    let fx = 0;
    let fz = 0;
    let danger = false;
    for (const s of this.sparks) {
      const px = s.x + s.vx * look;
      const pz = s.z + s.vz * look;
      for (const [sx, sz] of [
        [s.x, s.z],
        [px, pz],
      ] as const) {
        const dx = a.pos.x - sx;
        const dz = a.pos.z - sz;
        const d = Math.hypot(dx, dz) || 0.01;
        if (d < 2.6) {
          danger ||= d < 1.4;
          fx += (dx / d) * (2.6 - d);
          fz += (dz / d) * (2.6 - d);
        }
      }
    }
    // Fica a meio caminho entre o poste e a cerca.
    const r = Math.hypot(a.pos.x, a.pos.z) || 0.01;
    const want = (R + POLE_R) / 2;
    fx += (a.pos.x / r) * (want - r) * 0.25;
    fz += (a.pos.z / r) * (want - r) * 0.25;
    const other = this.actors.find((o) => o !== a);
    if (other && !danger) {
      const d = Math.hypot(other.pos.x - a.pos.x, other.pos.z - a.pos.z);
      if (d < 3 && this.ctx.rng.next() < 0.02 + this.ctx.botSkill * 0.03) {
        fx += other.pos.x - a.pos.x;
        fz += other.pos.z - a.pos.z;
        pad.press('a');
      }
    }
    const len = Math.hypot(fx, fz);
    pad.stick.x = len > 0.05 ? fx / Math.max(1, len) : 0;
    pad.stick.y = len > 0.05 ? fz / Math.max(1, len) : 0;
    if (danger && this.ctx.rng.next() < 0.08 + this.ctx.botSkill * 0.12) pad.press('a');
  }

  override update(dt: number, time: number): void {
    super.update(dt, time);
    this.glow.emissiveIntensity = 0.2 + this.charge * 1.3 + (this.charge > 0 ? Math.sin(time * 40) * 0.2 : 0);
    // A piscar enquanto está protegido depois de um choque.
    for (const a of this.actors) {
      const t = this.safe.get(a.seat.id) ?? 0;
      a.model.root.visible = t <= 0 || this.ended || Math.sin(time * 30) > -0.3;
    }
  }
}

export const ShockDodge: MinigameDef = {
  id: 'foge-choque',
  name: 'Foge do Choque',
  modes: ['ffa'],
  duel: true,
  description: () => 'O poste elétrico dispara faíscas que ressaltam na cerca! Foge delas: cada choque tira um coração. Ⓐ dá um arranque — também serve para empurrar o outro. Empate no fim: morte súbita!',
  controls: '🕹️ Correr · Ⓐ Arranque',
  stick: true,
  buttons: [{ id: 'a', label: 'Arranque' }],
  create: (ctx) => new ShockDodgeRun(ctx),
};
