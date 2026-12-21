/**
 * «Bolos em Série» (equipas, inspirado no Cake Factory do Mario Party 2): cada equipa tem uma
 * passadeira de bolos. Cada jogador tem um posto com uma cobertura (natas, morango, chocolate, vela,
 * confeitos): carrega em Ⓐ quando o bolo estiver mesmo debaixo do teu bico. Certinho vale 2, um
 * pouco ao lado vale 1 (e fica borrado). A passadeira vai cada vez mais depressa.
 * Ganha a equipa com mais pontos (por jogador, para ser justo).
 */
import { sound } from '../audio/Sound';
import * as THREE from 'three';
import { disposeObject, mesh, toon } from '../three/materials';
import { RowMinigame, type Rower } from './RowMinigame';
import { TEAM_COLORS } from './ArenaMinigame';
import type { MinigameContext, MinigameDef, MinigameScore } from './types';
import { surface } from '../three/surfaces';

type Topping = 'cream' | 'strawberry' | 'chocolate' | 'candle' | 'sprinkles';
const TOPPINGS: Topping[] = ['cream', 'strawberry', 'chocolate', 'candle', 'sprinkles'];
const HALF = 7;
const PERFECT = 0.3;
const OK = 0.7;
const BELT_Y = 0.9;
/** Os bolos nascem dentro do forno e somem dentro da embaladora (escondidos pelas caixas). */
const START_X = -HALF - 1.6;
const END_X = HALF + 1.6;

interface Station {
  r: Rower;
  x: number;
  topping: Topping;
  nozzle: THREE.Mesh;
  points: number;
  cooldown: number;
  botFor: Cake | null;
  botAt: number;
}

interface Cake {
  g: THREE.Group;
  x: number;
  /** Postos que já puseram a sua cobertura. */
  done: Set<Station>;
}

interface Belt {
  team: 'blue' | 'red';
  z: number;
  stations: Station[];
  cakes: Cake[];
  rollers: THREE.Mesh[];
  next: number;
}

/** Caixa no topo da passadeira, com a boca virada para ela: forno (entrada) ou embaladora (saída). */
function beltMachine(x: number, z: number, side: 1 | -1, oven: boolean): THREE.Group {
  const g = new THREE.Group();
  const body = mesh(new THREE.BoxGeometry(2.2, 2.4, 1.9), oven ? surface('brick', '#b5523b') : surface('paint', '#d9a35f'), { receive: true });
  body.position.y = 1.2;
  // Boca: buraco escuro (com brasa no forno) à altura da passadeira, virado para ela.
  const mouth = mesh(new THREE.PlaneGeometry(1.4, 0.95), new THREE.MeshBasicMaterial({ color: oven ? '#ff8a2a' : '#2a1e14' }), { cast: false });
  mouth.position.set(side * 1.101, BELT_Y + 0.45, 0);
  mouth.rotation.y = side * Math.PI / 2;
  const frame = mesh(new THREE.BoxGeometry(0.12, 1.15, 1.65), surface('metal', '#9aa3ad'), { cast: false });
  frame.position.set(side * 1.08, BELT_Y + 0.45, 0);
  const inner = mesh(new THREE.PlaneGeometry(1.25, 0.8), new THREE.MeshBasicMaterial({ color: oven ? '#5a1a08' : '#120c08' }), { cast: false });
  inner.position.set(side * 1.13, BELT_Y + 0.45, 0);
  inner.rotation.y = side * Math.PI / 2;
  g.add(body, frame, mouth, inner);
  if (oven) {
    const chimney = mesh(new THREE.CylinderGeometry(0.22, 0.26, 1.1, 10), surface('metal', '#5b5f66'));
    chimney.position.set(-0.5, 2.95, -0.3);
    g.add(chimney);
  } else {
    // Fita por cima, como uma caixa de bolos.
    const ribbon = mesh(new THREE.BoxGeometry(2.24, 0.06, 0.25), toon('#e8333c'), { cast: false });
    ribbon.position.y = 2.42;
    const ribbon2 = mesh(new THREE.BoxGeometry(0.25, 0.06, 1.94), toon('#e8333c'), { cast: false });
    ribbon2.position.y = 2.42;
    g.add(ribbon, ribbon2);
  }
  g.position.set(x, 0, z);
  return g;
}

function toppingModel(t: Topping, messy: boolean, rng: () => number): THREE.Group {
  const g = new THREE.Group();
  const jitter = () => (messy ? (rng() - 0.5) * 0.35 : 0);
  if (t === 'cream') {
    const m = mesh(new THREE.CylinderGeometry(0.5, 0.55, 0.12, 16), toon('#fffaf0'));
    m.position.set(jitter(), 0.06, jitter());
    g.add(m);
  } else if (t === 'chocolate') {
    const m = mesh(new THREE.CylinderGeometry(0.46, 0.5, 0.06, 16), toon('#6b3a1f'));
    m.position.set(jitter(), 0.15, jitter());
    g.add(m);
  } else if (t === 'strawberry') {
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const m = mesh(new THREE.ConeGeometry(0.09, 0.16, 8), toon('#e8333c'));
      m.rotation.x = Math.PI;
      m.position.set(Math.cos(a) * 0.28 + jitter(), 0.25, Math.sin(a) * 0.28 + jitter());
      g.add(m);
    }
  } else if (t === 'candle') {
    const c = mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.35, 8), toon('#7fb8ff'));
    c.position.set(jitter(), 0.35, jitter());
    const flame = mesh(new THREE.ConeGeometry(0.05, 0.12, 6), toon('#ffb21e'), { cast: false });
    flame.position.set(c.position.x, 0.58, c.position.z);
    g.add(c, flame);
  } else {
    const colors = ['#ff3b5c', '#2f7dff', '#ffd23f', '#25c26b'];
    for (let i = 0; i < 10; i++) {
      const m = mesh(new THREE.BoxGeometry(0.06, 0.03, 0.03), toon(colors[i % 4]!), { cast: false });
      m.position.set((rng() - 0.5) * 0.7 + jitter(), 0.2, (rng() - 0.5) * 0.7);
      m.rotation.y = rng() * Math.PI;
      g.add(m);
    }
  }
  return g;
}

class CakeFactoryRun extends RowMinigame {
  protected readonly duration = 45;
  private readonly belts: Belt[] = [];
  private speed = 2;

  constructor(ctx: MinigameContext) {
    super(ctx, { spacing: 2 });
    (['blue', 'red'] as const).forEach((team, ti) => {
      const z = ti === 0 ? -3.2 : 1.6;
      const members = this.row.filter((r) => r.seat.team === team);
      // Passadeira: base escura, rolos e uma faixa da cor da equipa.
      const base = mesh(new THREE.BoxGeometry(HALF * 2 + 1, BELT_Y, 1.3), surface('rubber', '#3a3a4a'), { receive: true });
      base.position.set(0, BELT_Y / 2, z);
      const stripe = mesh(new THREE.BoxGeometry(HALF * 2 + 1, 0.06, 0.12), toon(TEAM_COLORS[team]), { cast: false });
      stripe.position.set(0, BELT_Y + 0.01, z + 0.66);
      this.scene.add(base, stripe);
      const rollers: THREE.Mesh[] = [];
      for (let x = -HALF; x <= HALF; x += 0.7) {
        const roller = mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.2, 8), toon('#8a8a99'), { cast: false });
        roller.rotation.x = Math.PI / 2;
        roller.position.set(x, BELT_Y + 0.02, z);
        this.scene.add(roller);
        rollers.push(roller);
      }
      const stations = members.map((r, i) => {
        const x = -HALF + ((i + 1) * HALF * 2) / (members.length + 1);
        // Cada um atrás do seu posto (do lado de lá da passadeira), virado para a câmara.
        r.model.root.position.set(x, 0, z - 1.6); // longe da passadeira: perto, os braços entravam nos bolos
        r.model.faceYaw(0, true);
        const topping = TOPPINGS[i % TOPPINGS.length]!;
        const arm = mesh(new THREE.BoxGeometry(0.15, 0.15, 1.2), surface('metal', '#c0c8d0', { along: 'z' }), { cast: false });
        arm.position.set(x, BELT_Y + 1.6, z - 0.6);
        const nozzle = mesh(new THREE.ConeGeometry(0.22, 0.4, 10), surface('metal', '#c0c8d0'));
        nozzle.rotation.x = Math.PI;
        nozzle.position.set(x, BELT_Y + 1.35, z);
        const sample = toppingModel(topping, false, () => ctx.rng.next());
        sample.scale.setScalar(0.6);
        sample.position.set(x, BELT_Y + 1.75, z);
        // Marca no chão da passadeira: é aqui que tem de estar o bolo.
        const mark = mesh(new THREE.BoxGeometry(0.06, 0.02, 1.25), toon('#ffd23f'), { cast: false });
        mark.position.set(x, BELT_Y + 0.03, z);
        this.scene.add(arm, nozzle, sample, mark);
        return { r, x, topping, nozzle, points: 0, cooldown: 0, botFor: null, botAt: 0 } as Station;
      });
      this.scene.add(beltMachine(-HALF - 1.6, z, 1, true), beltMachine(HALF + 1.6, z, -1, false));
      this.belts.push({ team, z, stations, cakes: [], rollers, next: 0.3 + ti * 0.1 });
    });
    this.camera.position.set(0, 10, 13);
    this.camera.lookAt(0, 0.8, -0.9);
  }

  private teamPoints(team: 'blue' | 'red'): number {
    const st = this.belts.find((b) => b.team === team)!.stations;
    return st.length ? st.reduce((s, x) => s + x.points, 0) / st.length : 0;
  }

  private station(id: string): Station | undefined {
    for (const b of this.belts) for (const s of b.stations) if (s.r.seat.id === id) return s;
    return undefined;
  }

  scores(): MinigameScore[] {
    return this.row.map((r) => ({ id: r.seat.id, value: `🎂 ${this.station(r.seat.id)?.points ?? 0}` }));
  }

  winners(): string[] {
    const blue = this.teamPoints('blue');
    const red = this.teamPoints('red');
    if (Math.abs(blue - red) < 1e-6) return [];
    const team = blue > red ? 'blue' : 'red';
    return this.row.filter((r) => r.seat.team === team).map((r) => r.seat.id);
  }

  private spawnCake(b: Belt): void {
    const g = new THREE.Group();
    const sponge = mesh(new THREE.CylinderGeometry(0.55, 0.58, 0.4, 18), toon('#f2c98a'));
    sponge.position.y = -0.2;
    const plate = mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.04, 18), toon('#f4f1ea'), { cast: false });
    plate.position.y = -0.4;
    g.add(sponge, plate);
    g.position.set(START_X, BELT_Y + 0.44, b.z);
    this.scene.add(g);
    b.cakes.push({ g, x: START_X, done: new Set() });
  }

  private squirt(b: Belt, s: Station): void {
    if (s.cooldown > 0) return;
    s.cooldown = 0.35;
    s.r.model.setAnim('throw');
    const cake = b.cakes.filter((c) => !c.done.has(s)).sort((p, q) => Math.abs(p.x - s.x) - Math.abs(q.x - s.x))[0];
    const off = cake ? Math.abs(cake.x - s.x) : Infinity;
    if (!cake || off > OK) {
      sound.play('splash', { vol: 0.2, pitch: 1.8 });
      this.float('✖', s.x, BELT_Y + 2.2, '#ff3b5c', 0.4, b.z);
      return;
    }
    const perfect = off <= PERFECT;
    cake.done.add(s);
    const t = toppingModel(s.topping, !perfect, () => this.ctx.rng.next());
    cake.g.add(t);
    s.points += perfect ? 2 : 1;
    this.float(perfect ? '+2' : '+1', s.x, BELT_Y + 2.2, perfect ? '#4cd964' : '#ffd23f', 0.45, b.z);
    sound.play('pop', { vol: 0.4, pitch: perfect ? 1.3 : 0.9 });
    this.ctx.vibrate(s.r.seat.id, perfect ? 40 : 20);
  }

  protected step(dt: number): void {
    const pace = Math.min(1, this.elapsed / this.duration);
    this.speed = 2 + pace * 2.2;
    for (const b of this.belts) {
      b.next -= dt;
      if (b.next <= 0) {
        this.spawnCake(b);
        // Mesmo ritmo nas duas passadeiras (é justo).
        b.next = 1.9 - pace * 0.6;
      }
      for (let i = b.cakes.length - 1; i >= 0; i--) {
        const c = b.cakes[i]!;
        c.x += this.speed * dt;
        c.g.position.x = c.x;
        if (c.x > END_X) {
          if (c.done.size === b.stations.length && b.stations.length) this.float('🎉', HALF, BELT_Y + 1.8, '#ffd23f', 0.6, b.z);
          this.scene.remove(c.g);
          disposeObject(c.g);
          b.cakes.splice(i, 1);
        }
      }
      for (const s of b.stations) {
        s.cooldown -= dt;
        if (s.cooldown <= 0 && s.r.model.anim === 'throw') s.r.model.setAnim('idle');
        if (this.isBot(s.r)) {
          // Bot: escolhe o próximo bolo e carrega quando ele (mais ou menos) chega ao bico.
          const next = b.cakes.filter((c) => !c.done.has(s) && c.x < s.x + OK).sort((p, q) => q.x - p.x)[0];
          if (next && s.botFor !== next) {
            s.botFor = next;
            s.botAt = (this.ctx.rng.next() * 2 - 1) * (0.08 + (1 - this.ctx.botSkill) * 0.55);
          }
          if (next && next.x >= s.x + s.botAt) {
            this.squirt(b, s);
            s.botFor = null;
          }
          continue;
        }
        if (this.pressed(s.r, 'a')) this.squirt(b, s);
      }
    }
  }

  protected override animate(dt: number): void {
    for (const b of this.belts) for (const r of b.rollers) r.rotation.y += this.speed * dt * 4;
  }
}

export const CakeFactory: MinigameDef = {
  id: 'bolos-serie',
  name: 'Bolos em Série',
  modes: ['teams'],
  description: () => 'Fábrica de bolos! Cada um tem um posto com uma cobertura: carrega em Ⓐ quando o bolo estiver mesmo debaixo do teu bico (na marca amarela). Certinho vale 2, um pouco ao lado vale 1. Ganha a equipa com mais pontos.',
  controls: 'Ⓐ Pôr a cobertura',
  stick: false,
  buttons: [{ id: 'a', label: 'Cobertura' }],
  create: (ctx) => new CakeFactoryRun(ctx),
};
