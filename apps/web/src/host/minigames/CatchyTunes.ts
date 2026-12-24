/**
 * «Notas que Caem» (todos contra todos / equipas, inspirado no Catchy Tunes do Mario Party 7):
 * caem notas de música do céu em cima do palco; a sombra mostra onde vão cair. Apanha as douradas
 * (+1) e as grandes verdes (+3); foge das notas desafinadas (roxas): tiram 2 pontos e deixam-te tonto.
 * Ⓐ dá um arranque. Ganha quem tiver mais pontos (em equipas, soma-se a equipa).
 */
import { sound } from '../audio/Sound';
import * as THREE from 'three';
import { disposeObject, mesh } from '../three/materials';
import { kit, model } from '../three/props';
import { ArenaMinigame, type Actor } from './ArenaMinigame';
import type { MinigameContext, MinigameDef, MinigameScore } from './types';
import { themeScenery } from './scenery';
import { rankBy } from './rank';
import { slab, surface } from '../three/surfaces';

const R = 8.5;
const START_Y = 16;
/** Altura a que se apanha a nota (à altura das mãos/cabeça). */
const CATCH_Y = 2.2;
const CATCH_R = 1;
/** Notas da escala (para o «bip» de cada nota apanhada soar a música). */
const SCALE = [1, 1.122, 1.26, 1.335, 1.498, 1.682, 1.888, 2];

type Kind = 'good' | 'big' | 'bad';
const VALUE: Record<Kind, number> = { good: 1, big: 3, bad: -2 };

interface Note {
  kind: Kind;
  g: THREE.Group;
  shadow: THREE.Mesh;
  x: number;
  z: number;
  y: number;
  vy: number;
}

/** Colcheia: cabeça oval, haste e bandeirinha (a má tem espinhos). Modelos de blender/modelos/notas.py. */
function noteModel(kind: Kind): THREE.Group {
  const g = model('notas', kind === 'good' ? 'nota_boa' : kind === 'big' ? 'nota_grande' : 'nota_ma');
  if (kind === 'big') g.scale.setScalar(1.5);
  return g;
}

class CatchyTunesRun extends ArenaMinigame {
  protected readonly duration = 35;
  private readonly notes: Note[] = [];
  private readonly points = new Map<string, number>();
  private next = 0.6;
  private readonly shadowGeo = new THREE.CircleGeometry(0.75, 24);

  constructor(ctx: MinigameContext) {
    super(ctx);
    // Palco redondo branco com teclas de piano à volta.
    const stageGeo = new THREE.CylinderGeometry(R + 0.4, R + 0.8, 1, 48);
    const stage = mesh(stageGeo, slab(stageGeo, surface('planks', '#f4f1ea', { detail: 0.7 }), surface('paint', '#f4f1ea')), { receive: true, cast: false });
    stage.position.y = -0.5;
    this.scene.add(stage);
    // 56 teclas em círculo (raio R + 1.2), num só modelo.
    this.scene.add(model('notas', 'teclado'));
    themeScenery(this.scene, ctx.rng, ctx.theme, R + 2.5);
    this.spawnActors(5);
    for (const a of this.actors) this.points.set(a.seat.id, 0);
    this.camera.position.set(0, 18, 16);
    this.camera.lookAt(0, 0.5, 0.5);
  }

  private teamPoints(id: string): number {
    if (this.ctx.mode === 'ffa') return this.points.get(id) ?? 0;
    const team = this.actor(id)?.seat.team;
    const mates = this.actors.filter((a) => a.seat.team === team);
    return mates.reduce((s, a) => s + (this.points.get(a.seat.id) ?? 0), 0) / mates.length;
  }

  scores(): MinigameScore[] {
    return this.actors.map((a) => ({ id: a.seat.id, value: `🎵 ${this.points.get(a.seat.id) ?? 0}` }));
  }

  winners(): string[] {
    const ids = this.actors.map((a) => a.seat.id);
    const best = Math.max(...ids.map((id) => this.teamPoints(id)));
    if (best <= 0) return [];
    const top = ids.filter((id) => this.teamPoints(id) === best);
    return top.length === ids.length ? [] : top;
  }

  override ranking(): string[][] {
    return rankBy(this.actors.map((a) => a.seat.id), (id) => this.teamPoints(id));
  }

  protected override constrain(a: Actor): void {
    const d = Math.hypot(a.pos.x, a.pos.z);
    if (d > R - a.radius) a.pos.multiplyScalar((R - a.radius) / d);
  }

  private spawn(): void {
    const pace = Math.min(1, this.elapsed / this.duration);
    const roll = this.ctx.rng.next();
    const kind: Kind = roll < 0.12 ? 'big' : roll < 0.38 + pace * 0.12 ? 'bad' : 'good';
    const ang = this.ctx.rng.next() * Math.PI * 2;
    const d = Math.sqrt(this.ctx.rng.next()) * (R - 1);
    const x = Math.cos(ang) * d;
    const z = Math.sin(ang) * d;
    const g = noteModel(kind);
    g.position.set(x, START_Y, z);
    const shadow = new THREE.Mesh(this.shadowGeo, new THREE.MeshBasicMaterial({ color: kind === 'bad' ? '#5b1a3a' : '#1b1033', transparent: true, opacity: 0.15, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.set(x, 0.03, z);
    this.scene.add(g, shadow);
    this.notes.push({ kind, g, shadow, x, z, y: START_Y, vy: -(5 + pace * 3) });
    this.next = (0.5 - pace * 0.2) * (0.6 + this.ctx.rng.next() * 0.8);
  }

  private remove(n: Note): void {
    this.notes.splice(this.notes.indexOf(n), 1);
    this.scene.remove(n.g, n.shadow);
    disposeObject(n.g);
    (n.shadow.material as THREE.Material).dispose();
  }

  private collect(a: Actor, n: Note): void {
    const id = a.seat.id;
    this.points.set(id, Math.max(0, (this.points.get(id) ?? 0) + VALUE[n.kind]));
    if (n.kind === 'bad') {
      a.stunned = 1;
      a.model.flash('#a040ff');
      this.ctx.vibrate(id, 300);
      sound.play('hit', { vol: 0.6 });
    } else {
      a.model.setAnim('catch');
      this.ctx.vibrate(id, n.kind === 'big' ? 120 : 30);
      sound.play('beep', { pitch: this.ctx.rng.pick(SCALE) * (n.kind === 'big' ? 0.5 : 1), vol: 0.5 });
    }
    this.remove(n);
  }

  protected step(dt: number): void {
    this.next -= dt;
    if (this.next <= 0) this.spawn();
    for (const n of [...this.notes]) {
      n.y += n.vy * dt;
      n.g.position.y = n.y;
      n.g.rotation.y += dt * 2;
      const k = 1 - Math.max(0, n.y) / START_Y;
      (n.shadow.material as THREE.MeshBasicMaterial).opacity = 0.15 + k * 0.45;
      n.shadow.scale.setScalar(0.5 + k * 0.6);
      if (n.y <= CATCH_Y && n.y > 0) {
        const who = this.actors
          .filter((a) => a.alive && a.stunned <= 0 && Math.hypot(a.pos.x - n.x, a.pos.z - n.z) < CATCH_R)
          .sort((p, q) => Math.hypot(p.pos.x - n.x, p.pos.z - n.z) - Math.hypot(q.pos.x - n.x, q.pos.z - n.z))[0];
        if (who) {
          this.collect(who, n);
          continue;
        }
      }
      if (n.y <= 0) this.remove(n);
    }
  }

  /** Bots: vão à nota boa que dá para apanhar a tempo (as grandes valem mais) e fogem das más. */
  protected think(a: Actor): void {
    let best: Note | null = null;
    let bestScore = -Infinity;
    for (const n of this.notes) {
      if (n.kind === 'bad') continue;
      const eta = (n.y - CATCH_Y * 0.5) / -n.vy;
      const dist = Math.hypot(n.x - a.pos.x, n.z - a.pos.z);
      if (dist / (a.speed * 0.85) > eta + 0.1) continue;
      const score = VALUE[n.kind] * 2 - dist * 0.3 - eta * 0.5;
      if (score > bestScore) {
        bestScore = score;
        best = n;
      }
    }
    const pad = this.ctx.botPad(a.seat.id);
    if (best) this.steer(a, best.x, best.z);
    else {
      pad.stick.x = -a.pos.x * 0.08;
      pad.stick.y = -a.pos.z * 0.08;
    }
    // Nota má prestes a cair aqui perto: desvia-se (os melhores reparam mais vezes).
    for (const n of this.notes) {
      if (n.kind !== 'bad' || n.y > 6) continue;
      const dx = a.pos.x - n.x;
      const dz = a.pos.z - n.z;
      const d = Math.hypot(dx, dz);
      if (d < 1.6 && this.ctx.rng.next() < 0.4 + this.ctx.botSkill * 0.6) {
        pad.stick.x = dx / (d || 1);
        pad.stick.y = dz / (d || 1);
      }
    }
    if (best && Math.hypot(best.x - a.pos.x, best.z - a.pos.z) > 3 && this.ctx.rng.next() < 0.03 * (0.5 + this.ctx.botSkill)) pad.press('a');
  }

  override dispose(): void {
    this.shadowGeo.dispose();
    super.dispose();
  }
}

export const CatchyTunes: MinigameDef = {
  id: 'notas-caem',
  rounds: 2,
  name: 'Notas que Caem',
  modes: ['ffa', 'teams'],
  description: () => 'Caem notas de música no palco! Apanha as douradas (+1) e as grandes verdes (+3). Foge das roxas desafinadas: tiram 2 pontos e deixam-te tonto.',
  controls: '🕹️ Correr · Ⓐ Arranque',
  stick: true,
  buttons: [{ id: 'a', label: 'Arranque' }],
  props: [kit('notas')],
  create: (ctx) => new CatchyTunesRun(ctx),
};
