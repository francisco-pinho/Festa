/**
 * «Rei da Coroa» (todos contra todos / equipas, inspirado no Crown Capture do Pummel Party):
 * há uma coroa no meio da arena. Quem lhe tocar fica com ela; para a roubar, dá um arranque (Ⓐ)
 * contra quem a tem (fica tonto um bocadinho). Com a coroa anda-se mais devagar.
 * Ganha quem ficar mais tempo com a coroa (em equipas, soma-se o tempo da equipa).
 */
import { sound } from '../audio/Sound';
import * as THREE from 'three';
import { mesh, toon, toonUnique } from '../three/materials';
import { ArenaMinigame, type Actor } from './ArenaMinigame';
import type { MinigameContext, MinigameDef, MinigameScore } from './types';
import { themeScenery, themeSlab } from './scenery';
import { rankBy } from './rank';
import { surface } from '../three/surfaces';

const R = 9;
const SPEED = 7;
const KING_SPEED = 5.9;
/** Depois de um roubo, a coroa não pode ser roubada outra vez durante este tempo. */
const SAFE = 1;

function crownModel(): THREE.Group {
  const g = new THREE.Group();
  const gold = toonUnique('#ffd23f', { side: THREE.DoubleSide, emissive: '#7a5200', emissiveIntensity: 0.25 });
  const band = mesh(new THREE.CylinderGeometry(0.34, 0.3, 0.26, 20, 1, true), gold);
  g.add(band);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const tip = mesh(new THREE.ConeGeometry(0.08, 0.26, 6), gold);
    tip.position.set(Math.cos(a) * 0.31, 0.24, Math.sin(a) * 0.31);
    const gem = mesh(new THREE.SphereGeometry(0.05, 8, 6), toon(i % 2 ? '#2f7dff' : '#ff3b5c'), { cast: false });
    gem.position.set(Math.cos(a) * 0.33, 0, Math.sin(a) * 0.33);
    g.add(tip, gem);
  }
  return g;
}

class CrownCaptureRun extends ArenaMinigame {
  protected readonly duration = 40;
  private readonly crown = crownModel();
  private readonly pedestal: THREE.Mesh;
  private king: Actor | null = null;
  private safe = 0;
  private readonly held = new Map<string, number>();
  private readonly head = new THREE.Vector3();

  constructor(ctx: MinigameContext) {
    super(ctx);
    const floorGeo = new THREE.CylinderGeometry(R + 0.6, R + 1.2, 1, 48);
    const floor = mesh(floorGeo, themeSlab(ctx.theme, floorGeo), { receive: true, cast: false });
    floor.position.y = -0.5;
    this.scene.add(floor);
    const rim = mesh(new THREE.TorusGeometry(R + 0.4, 0.2, 8, 64), surface('metal', '#c9a24a', { metal: 0.8 }), { cast: false });
    rim.rotation.x = Math.PI / 2;
    this.scene.add(rim);
    this.pedestal = mesh(new THREE.CylinderGeometry(0.55, 0.7, 0.4, 20), surface('stone', '#8a6bd1'));
    this.pedestal.position.y = 0.2;
    this.scene.add(this.pedestal);
    themeScenery(this.scene, ctx.rng, ctx.theme, R + 1.5);
    this.crown.position.set(0, 1.1, 0);
    this.scene.add(this.crown);
    this.spawnActors(6, () => ({ speed: SPEED }));
    for (const a of this.actors) this.held.set(a.seat.id, 0);
    this.dashBoost = 2.6;
    this.dashCooldownTime = 1.2;
    this.camera.position.set(0, 19, 16);
    this.camera.lookAt(0, 0, 0.5);
  }

  private points(id: string): number {
    if (this.ctx.mode === 'ffa') return this.held.get(id) ?? 0;
    const team = this.actor(id)?.seat.team;
    const mates = this.actors.filter((a) => a.seat.team === team);
    return mates.reduce((s, a) => s + (this.held.get(a.seat.id) ?? 0), 0) / mates.length;
  }

  scores(): MinigameScore[] {
    return this.actors.map((a) => ({ id: a.seat.id, value: `${a === this.king ? '👑' : '⏱'} ${Math.floor(this.held.get(a.seat.id) ?? 0)}s` }));
  }

  winners(): string[] {
    const ids = this.actors.map((a) => a.seat.id);
    const best = Math.max(...ids.map((id) => this.points(id)));
    if (best <= 0) return [];
    const top = ids.filter((id) => this.points(id) >= best - 1e-6);
    return top.length === ids.length ? [] : top;
  }

  override ranking(): string[][] {
    return rankBy(this.actors.map((a) => a.seat.id), (id) => this.points(id));
  }

  protected override constrain(a: Actor): void {
    const d = Math.hypot(a.pos.x, a.pos.z);
    if (d > R - a.radius) a.pos.multiplyScalar((R - a.radius) / d);
  }

  private giveCrown(a: Actor): void {
    this.king = a;
    this.safe = SAFE;
    for (const o of this.actors) o.speed = o === a ? KING_SPEED : SPEED;
    a.model.setAnim('cheer');
    this.ctx.vibrate(a.seat.id, 120);
    sound.play('coinBig', { vol: 0.6 });
  }

  protected override onBump(a: Actor, b: Actor, nx: number, nz: number): void {
    if (!this.king || this.safe > 0) return;
    const pairs: [Actor, Actor, number][] = [
      [a, b, 1],
      [b, a, -1],
    ];
    for (const [thief, king, s] of pairs) {
      if (king !== this.king || thief.dashTime <= 0 || thief.stunned > 0) continue;
      if (this.ctx.mode !== 'ffa' && thief.seat.team === king.seat.team) continue;
      king.stunned = 0.8;
      king.vel.set(nx * s * 7, 0, nz * s * 7);
      king.model.flash('#ffffff');
      this.ctx.vibrate(king.seat.id, 250);
      sound.play('punch', { vol: 0.6 });
      this.giveCrown(thief);
      return;
    }
  }

  protected step(dt: number): void {
    this.safe = Math.max(0, this.safe - dt);
    if (!this.king) {
      for (const a of this.actors) {
        if (Math.hypot(a.pos.x, a.pos.z) < 1.1) {
          this.giveCrown(a);
          break;
        }
      }
      return;
    }
    this.held.set(this.king.seat.id, (this.held.get(this.king.seat.id) ?? 0) + dt);
  }

  /** Bots: sem coroa, correm para quem a tem e dão um arranque quando estão perto; com ela, fogem. */
  protected think(a: Actor): void {
    const pad = this.ctx.botPad(a.seat.id);
    if (!this.king) {
      this.steer(a, 0, 0);
      return;
    }
    if (a === this.king) {
      let fx = 0;
      let fz = 0;
      for (const o of this.actors) {
        if (o === a || (this.ctx.mode !== 'ffa' && o.seat.team === a.seat.team)) continue;
        const dx = a.pos.x - o.pos.x;
        const dz = a.pos.z - o.pos.z;
        const d = Math.max(0.5, Math.hypot(dx, dz));
        fx += dx / (d * d);
        fz += dz / (d * d);
      }
      // Longe da beira: a fuga curva ao longo dela em vez de ficar encostado.
      const r = Math.hypot(a.pos.x, a.pos.z);
      if (r > R - 3) {
        fx -= (a.pos.x / r) * (r - (R - 3)) * 0.4;
        fz -= (a.pos.z / r) * (r - (R - 3)) * 0.4;
        fx += (-a.pos.z / r) * 0.15;
        fz += (a.pos.x / r) * 0.15;
      }
      const len = Math.hypot(fx, fz) || 1;
      pad.stick.x = fx / len;
      pad.stick.y = fz / len;
      return;
    }
    if (this.ctx.mode !== 'ffa' && this.king.seat.team === a.seat.team) {
      // Colega com a coroa: põe-se entre ele e o adversário mais próximo.
      const foe = this.actors.filter((o) => o.seat.team !== a.seat.team).sort((p, q) => Math.hypot(p.pos.x - this.king!.pos.x, p.pos.z - this.king!.pos.z) - Math.hypot(q.pos.x - this.king!.pos.x, q.pos.z - this.king!.pos.z))[0];
      if (foe) this.steer(a, (foe.pos.x + this.king.pos.x) / 2, (foe.pos.z + this.king.pos.z) / 2);
      return;
    }
    const k = this.king;
    const lead = 0.2 + this.ctx.botSkill * 0.3;
    this.steer(a, k.pos.x + k.vel.x * lead, k.pos.z + k.vel.z * lead);
    const d = Math.hypot(k.pos.x - a.pos.x, k.pos.z - a.pos.z);
    if (d < 2.6 && this.safe <= 0 && this.ctx.rng.next() < 0.05 + this.ctx.botSkill * 0.1) pad.press('a');
  }

  override update(dt: number, time: number): void {
    super.update(dt, time);
    if (this.king) {
      this.king.model.headPosition(this.head);
      this.crown.position.set(this.head.x, this.head.y + 0.45, this.head.z);
      this.crown.rotation.y = this.king.facing;
      this.crown.visible = true;
    } else {
      this.crown.position.y = 1.1 + Math.sin(time * 3) * 0.12;
      this.crown.rotation.y += dt * 1.5;
    }
  }
}

export const CrownCapture: MinigameDef = {
  id: 'rei-coroa',
  rounds: 2,
  name: 'Rei da Coroa',
  modes: ['ffa', 'teams'],
  description: (mode) =>
    mode === 'ffa'
      ? 'Apanha a coroa e foge com ela! Para a roubar, dá um arranque com Ⓐ contra quem a tem. Ganha quem ficar mais tempo com a coroa.'
      : 'Apanha a coroa e protege-a! Para a roubar, dá um arranque com Ⓐ contra quem a tem. Ganha a equipa que ficar mais tempo com ela.',
  controls: '🕹️ Correr · Ⓐ Arranque (roubar)',
  stick: true,
  buttons: [{ id: 'a', label: 'Arranque' }],
  create: (ctx) => new CrownCaptureRun(ctx),
};
