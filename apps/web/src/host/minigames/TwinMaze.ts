/**
 * «Labirinto a Dois» (equipas): cada equipa leva a sua bola por um labirinto até à estrela, mas o
 * comando está repartido: uns só mexem para os lados (◀ ▶) e os outros só para cima e para baixo
 * (▲ ▼). Têm de se entender! O labirinto é igual para as duas equipas. A primeira a chegar ganha
 * (se o tempo acabar, ganha a que estiver mais perto da saída).
 */
import { sound } from '../audio/Sound';
import * as THREE from 'three';
import { mesh, textSprite, toonUnique } from '../three/materials';
import { RowMinigame, type Rower } from './RowMinigame';
import { TEAM_COLORS } from './ArenaMinigame';
import type { MinigameContext, MinigameDef, MinigameScore } from './types';
import { surface } from '../three/surfaces';

const W = 7;
const H = 7;
const C = 1.4;
const WALL = 0.16;
const BALL_R = 0.3;
const SPEED = 3.6;
const OFFSET_X = 5.6;

type Team = 'blue' | 'red';

interface Maze {
  /** Paredes de cada casa: [norte, este, sul, oeste]. */
  walls: boolean[][];
}

interface Racer {
  team: Team;
  origin: THREE.Vector3;
  ball: THREE.Mesh;
  x: number;
  z: number;
  /** Quem mexe em cada eixo. */
  horiz: Rower[];
  vert: Rower[];
}

/** Labirinto perfeito (um só caminho entre duas casas), feito com «backtracking». */
function makeMaze(rng: () => number): Maze {
  const walls = Array.from({ length: W * H }, () => [true, true, true, true]);
  const seen = new Set<number>([0]);
  const stack = [0];
  const DX = [0, 1, 0, -1];
  const DZ = [-1, 0, 1, 0];
  while (stack.length) {
    const cur = stack[stack.length - 1]!;
    const cx = cur % W;
    const cz = Math.floor(cur / W);
    const opts = [0, 1, 2, 3].filter((d) => {
      const nx = cx + DX[d]!;
      const nz = cz + DZ[d]!;
      return nx >= 0 && nx < W && nz >= 0 && nz < H && !seen.has(nz * W + nx);
    });
    if (!opts.length) {
      stack.pop();
      continue;
    }
    const d = opts[Math.floor(rng() * opts.length)]!;
    const next = (cz + DZ[d]!) * W + cx + DX[d]!;
    walls[cur]![d] = false;
    walls[next]![(d + 2) % 4] = false;
    seen.add(next);
    stack.push(next);
  }
  return { walls };
}

class TwinMazeRun extends RowMinigame {
  protected readonly duration = 60;
  private readonly maze: Maze;
  private readonly racers: Racer[] = [];
  private readonly dist: number[];
  private winner: Team | null = null;
  private readonly star: THREE.Group[] = [];

  constructor(ctx: MinigameContext) {
    super(ctx, { spacing: 1.6, decor: false });
    this.maze = makeMaze(() => ctx.rng.next());
    this.dist = this.distances();
    (['blue', 'red'] as const).forEach((team, ti) => {
      const origin = new THREE.Vector3((ti === 0 ? -1 : 1) * OFFSET_X - (W * C) / 2, 0, -(H * C) / 2 - 1);
      this.buildMaze(origin, team);
      const ball = mesh(new THREE.SphereGeometry(BALL_R, 16, 12), toonUnique(TEAM_COLORS[team], { emissive: TEAM_COLORS[team], emissiveIntensity: 0.25 }));
      this.scene.add(ball);
      const members = this.row.filter((r) => r.seat.team === team);
      // Repartir os eixos: pares mexem para os lados, ímpares para cima/baixo (sozinho mexe nos dois).
      const horiz = members.length > 1 ? members.filter((_, i) => i % 2 === 0) : members;
      const vert = members.length > 1 ? members.filter((_, i) => i % 2 === 1) : members;
      // A equipa fica à frente do seu labirinto, virada para a câmara.
      members.forEach((r, i) => {
        r.model.root.position.set(origin.x + (W * C) / 2 + (i - (members.length - 1) / 2) * 1.5, 0, origin.z + H * C + 1.6);
        r.model.faceYaw(0, true);
        const tag = textSprite(horiz.includes(r) && vert.includes(r) ? '✚' : horiz.includes(r) ? '◀▶' : '▲▼', { height: 0.4, color: '#ffd23f', stroke: '#1d1433' });
        tag.position.y = 3.1;
        r.model.root.add(tag);
      });
      this.racers.push({ team, origin, ball, x: C / 2, z: C / 2, horiz, vert });
    });
    this.camera.position.set(0, 17, 12.5);
    this.camera.lookAt(0, 0, 0.6);
  }

  /** Distância (em casas) de cada casa até à saída (canto oposto). */
  private distances(): number[] {
    const exit = W * H - 1;
    const d = Array<number>(W * H).fill(Infinity);
    d[exit] = 0;
    const queue = [exit];
    const DX = [0, 1, 0, -1];
    const DZ = [-1, 0, 1, 0];
    while (queue.length) {
      const cur = queue.shift()!;
      for (let k = 0; k < 4; k++) {
        if (this.maze.walls[cur]![k]) continue;
        const next = cur + DZ[k]! * W + DX[k]!;
        if (d[next]! > d[cur]! + 1) {
          d[next] = d[cur]! + 1;
          queue.push(next);
        }
      }
    }
    return d;
  }

  private buildMaze(o: THREE.Vector3, team: Team): void {
    const floor = mesh(new THREE.BoxGeometry(W * C + 0.6, 0.3, H * C + 0.6), surface('stone', '#e8dcc0'), { receive: true, cast: false });
    floor.position.set(o.x + (W * C) / 2, -0.15, o.z + (H * C) / 2);
    this.scene.add(floor);
    const mat = surface('brick', team === 'blue' ? '#3a5a9a' : '#9a3a4a');
    const wallH = 0.7;
    for (let i = 0; i < W * H; i++) {
      const cx = i % W;
      const cz = Math.floor(i / W);
      const [n, e, s, w] = this.maze.walls[i]!;
      // Cada parede só uma vez: norte e oeste de todas, sul e este só na borda.
      if (n) this.addWall(o.x + (cx + 0.5) * C, o.z + cz * C, C + WALL, WALL, wallH, mat);
      if (w) this.addWall(o.x + cx * C, o.z + (cz + 0.5) * C, WALL, C + WALL, wallH, mat);
      if (s && cz === H - 1) this.addWall(o.x + (cx + 0.5) * C, o.z + (cz + 1) * C, C + WALL, WALL, wallH, mat);
      if (e && cx === W - 1) this.addWall(o.x + (cx + 1) * C, o.z + (cz + 0.5) * C, WALL, C + WALL, wallH, mat);
    }
    // Estrela na saída.
    const star = new THREE.Group();
    const s = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const a = Math.PI / 2 + (i / 10) * Math.PI * 2;
      const r = i % 2 ? 0.18 : 0.42;
      if (i === 0) s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    s.closePath();
    const m = mesh(new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: false }), toonUnique('#ffd23f', { emissive: '#ffb21e', emissiveIntensity: 0.4 }));
    star.add(m);
    star.position.set(o.x + (W - 0.5) * C, 0.7, o.z + (H - 0.5) * C);
    this.scene.add(star);
    this.star.push(star);
  }

  private addWall(x: number, z: number, w: number, d: number, h: number, mat: THREE.Material): void {
    const m = mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, h / 2, z);
    this.scene.add(m);
  }

  private cellOf(r: Racer): number {
    const cx = Math.min(W - 1, Math.max(0, Math.floor(r.x / C)));
    const cz = Math.min(H - 1, Math.max(0, Math.floor(r.z / C)));
    return cz * W + cx;
  }

  /** Casas que faltam até à saída (com a fração da casa atual, para desempatar). */
  private remaining(r: Racer): number {
    return this.dist[this.cellOf(r)]!;
  }

  scores(): MinigameScore[] {
    return this.row.map((row) => {
      const r = this.racers.find((x) => x.team === row.seat.team)!;
      return { id: row.seat.id, value: r && this.winner === r.team ? '⭐ chegou!' : `🧭 faltam ${this.remaining(r)}` };
    });
  }

  winners(): string[] {
    let team = this.winner;
    if (!team) {
      const [b, r] = this.racers as [Racer, Racer];
      const db = this.remaining(b);
      const dr = this.remaining(r);
      if (db === dr) return [];
      team = db < dr ? 'blue' : 'red';
    }
    return this.row.filter((r) => r.seat.team === team).map((r) => r.seat.id);
  }

  /** Bot: segue o caminho mais curto e só mexe no seu eixo (com hesitações conforme a dificuldade). */
  private botAxis(r: Racer, axis: 'x' | 'z'): number {
    const cur = this.cellOf(r);
    const cx = cur % W;
    const cz = Math.floor(cur / W);
    let best = cur;
    const DX = [0, 1, 0, -1];
    const DZ = [-1, 0, 1, 0];
    for (let k = 0; k < 4; k++) {
      if (this.maze.walls[cur]![k]) continue;
      const next = cur + DZ[k]! * W + DX[k]!;
      if (this.dist[next]! < this.dist[best]!) best = next;
    }
    const tx = ((best % W) + 0.5) * C;
    const tz = (Math.floor(best / W) + 0.5) * C;
    // Primeiro centra-se na casa atual no eixo que não é o do movimento.
    const moveX = best % W !== cx;
    const moveZ = Math.floor(best / W) !== cz;
    const want = axis === 'x' ? (moveX ? tx - r.x : (cx + 0.5) * C - r.x) : moveZ ? tz - r.z : (cz + 0.5) * C - r.z;
    const sloppy = this.ctx.rng.next() < (1 - this.ctx.botSkill) * 0.08;
    return sloppy ? 0 : Math.max(-1, Math.min(1, want * 3));
  }

  private axisInput(r: Racer, axis: 'x' | 'z'): number {
    const who = axis === 'x' ? r.horiz : r.vert;
    if (!who.length) return 0;
    let sum = 0;
    for (const m of who) {
      if (this.isBot(m)) sum += this.botAxis(r, axis);
      else {
        const pad = this.ctx.pad(m.seat.id);
        sum += axis === 'x' ? pad.stick.x : pad.stick.y;
      }
    }
    return Math.max(-1, Math.min(1, sum / who.length));
  }

  /** Mexe num eixo, a parar nas paredes da casa atual. */
  private slide(r: Racer, axis: 'x' | 'z', delta: number): void {
    if (!delta) return;
    const cell = this.cellOf(r);
    const cx = cell % W;
    const cz = Math.floor(cell / W);
    const [n, e, s, w] = this.maze.walls[cell]!;
    if (axis === 'x') {
      let x = r.x + delta;
      const minX = cx * C + BALL_R + WALL / 2;
      const maxX = (cx + 1) * C - BALL_R - WALL / 2;
      if (w && x < minX) x = minX;
      if (e && x > maxX) x = maxX;
      // Fora do meio do corredor? Não passa para a casa ao lado (bate na esquina).
      const off = Math.abs(r.z - (cz + 0.5) * C);
      if (off > C / 2 - BALL_R - WALL / 2 && (x < cx * C || x > (cx + 1) * C)) x = Math.min(Math.max(x, cx * C + 0.01), (cx + 1) * C - 0.01);
      r.x = Math.min(W * C - BALL_R, Math.max(BALL_R, x));
    } else {
      let z = r.z + delta;
      const minZ = cz * C + BALL_R + WALL / 2;
      const maxZ = (cz + 1) * C - BALL_R - WALL / 2;
      if (n && z < minZ) z = minZ;
      if (s && z > maxZ) z = maxZ;
      const off = Math.abs(r.x - (cx + 0.5) * C);
      if (off > C / 2 - BALL_R - WALL / 2 && (z < cz * C || z > (cz + 1) * C)) z = Math.min(Math.max(z, cz * C + 0.01), (cz + 1) * C - 0.01);
      r.z = Math.min(H * C - BALL_R, Math.max(BALL_R, z));
    }
  }

  protected step(dt: number): void {
    for (const r of this.racers) {
      const ix = this.axisInput(r, 'x');
      const iz = this.axisInput(r, 'z');
      // Ajuda: ao andar num eixo, a bola vai-se centrando no corredor do outro.
      const cell = this.cellOf(r);
      if (Math.abs(ix) > 0.2 && Math.abs(iz) < 0.2) r.z += (((Math.floor(cell / W) + 0.5) * C - r.z) * Math.min(1, dt * 6));
      if (Math.abs(iz) > 0.2 && Math.abs(ix) < 0.2) r.x += (((cell % W) + 0.5) * C - r.x) * Math.min(1, dt * 6);
      this.slide(r, 'x', ix * SPEED * dt);
      this.slide(r, 'z', iz * SPEED * dt);
      if (this.cellOf(r) === W * H - 1 && !this.winner) {
        this.winner = r.team;
        sound.play('cheer');
        this.float('⭐', r.origin.x + (W - 0.5) * C, 2, '#ffd23f', 1.2, r.origin.z + (H - 0.5) * C);
        for (const m of [...r.horiz, ...r.vert]) this.ctx.vibrate(m.seat.id, 200);
        this.endGame();
      }
    }
  }

  protected override animate(_dt: number, time: number): void {
    for (const r of this.racers) {
      const prev = r.ball.position.clone();
      r.ball.position.set(r.origin.x + r.x, BALL_R, r.origin.z + r.z);
      // A bola rola.
      const dx = r.ball.position.x - prev.x;
      const dz = r.ball.position.z - prev.z;
      r.ball.rotation.z -= dx / BALL_R;
      r.ball.rotation.x += dz / BALL_R;
    }
    for (const s of this.star) s.rotation.y = time * 2;
  }
}

export const TwinMaze: MinigameDef = {
  id: 'labirinto-dois',
  name: 'Labirinto a Dois',
  modes: ['teams'],
  description: () => 'Levem a bola da equipa até à estrela! O comando está repartido: uns só mexem para os lados (◀ ▶), os outros só para cima e para baixo (▲ ▼) — está por cima da cabeça de cada um. Primeira equipa a chegar ganha.',
  controls: '🕹️ O teu eixo (◀ ▶ ou ▲ ▼)',
  stick: true,
  buttons: [],
  create: (ctx) => new TwinMazeRun(ctx),
};
