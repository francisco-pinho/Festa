/**
 * «Labirinto a Dois» (equipas): cada equipa leva a sua bola por um labirinto até à estrela, mas o
 * comando está repartido: uns só mexem para os lados (◀ ▶) e os outros só para cima e para baixo
 * (▲ ▼). Têm de se entender! O labirinto é igual para as duas equipas. A primeira a chegar ganha
 * (se o tempo acabar, ganha a que estiver mais perto da saída). São 3 rondas, e em cada uma o
 * labirinto tem mais casas (7×7, 9×9, 11×11) no mesmo espaço.
 */
import { sound } from '../audio/Sound';
import * as THREE from 'three';
import { textSprite, toonUnique } from '../three/materials';
import { kit, model } from '../three/props';
import { RowMinigame, type Rower } from './RowMinigame';
import { TEAM_COLORS } from './ArenaMinigame';
import type { MinigameContext, MinigameDef, MinigameScore } from './types';
import { surface } from '../three/surfaces';

/** Casas por lado em cada ronda (os desempates usam a última). */
const SIZES = [7, 9, 11];
const C = 1.4;
/** Lado do chão (o modelo foi feito para 7 casas): os labirintos maiores encolhem para caber nele. */
const SIDE = 7 * C;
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
  /** Labirinto, bola e estrela, à escala da ronda (x e z da bola são locais a este grupo). */
  group: THREE.Group;
  ball: THREE.Object3D;
  x: number;
  z: number;
  /** Quem mexe em cada eixo. */
  horiz: Rower[];
  vert: Rower[];
}

/** Labirinto perfeito (um só caminho entre duas casas), feito com «backtracking». */
function makeMaze(n: number, rng: () => number): Maze {
  const walls = Array.from({ length: n * n }, () => [true, true, true, true]);
  const seen = new Set<number>([0]);
  const stack = [0];
  const DX = [0, 1, 0, -1];
  const DZ = [-1, 0, 1, 0];
  while (stack.length) {
    const cur = stack[stack.length - 1]!;
    const cx = cur % n;
    const cz = Math.floor(cur / n);
    const opts = [0, 1, 2, 3].filter((d) => {
      const nx = cx + DX[d]!;
      const nz = cz + DZ[d]!;
      return nx >= 0 && nx < n && nz >= 0 && nz < n && !seen.has(nz * n + nx);
    });
    if (!opts.length) {
      stack.pop();
      continue;
    }
    const d = opts[Math.floor(rng() * opts.length)]!;
    const next = (cz + DZ[d]!) * n + cx + DX[d]!;
    walls[cur]![d] = false;
    walls[next]![(d + 2) % 4] = false;
    seen.add(next);
    stack.push(next);
  }
  return { walls };
}

class TwinMazeRun extends RowMinigame {
  private readonly level = Math.min(SIZES.length, Math.max(1, this.ctx.round ?? 1)) - 1;
  /** Casas por lado nesta ronda. */
  private readonly n = SIZES[this.level]!;
  /** Mais tempo nas rondas com o labirinto maior. */
  protected readonly duration = 60 + this.level * 20;
  private readonly maze: Maze;
  private readonly racers: Racer[] = [];
  private readonly dist: number[];
  private winner: Team | null = null;
  private readonly star: THREE.Group[] = [];

  constructor(ctx: MinigameContext) {
    super(ctx, { spacing: 1.6, decor: false });
    this.maze = makeMaze(this.n, () => ctx.rng.next());
    this.dist = this.distances();
    (['blue', 'red'] as const).forEach((team, ti) => {
      const origin = new THREE.Vector3((ti === 0 ? -1 : 1) * OFFSET_X - SIDE / 2, 0, -SIDE / 2 - 1);
      const group = this.buildMaze(origin, team);
      const ball = model('labirinto', 'bola', { a: toonUnique(TEAM_COLORS[team], { emissive: TEAM_COLORS[team], emissiveIntensity: 0.25 }) });
      group.add(ball);
      const members = this.row.filter((r) => r.seat.team === team);
      // Repartir os eixos: pares mexem para os lados, ímpares para cima/baixo (sozinho mexe nos dois).
      const horiz = members.length > 1 ? members.filter((_, i) => i % 2 === 0) : members;
      const vert = members.length > 1 ? members.filter((_, i) => i % 2 === 1) : members;
      // A equipa fica à frente do seu labirinto, virada para a câmara.
      members.forEach((r, i) => {
        r.model.root.position.set(origin.x + SIDE / 2 + (i - (members.length - 1) / 2) * 1.5, 0, origin.z + SIDE + 1.6);
        r.model.faceYaw(0, true);
        const tag = textSprite(horiz.includes(r) && vert.includes(r) ? '✚' : horiz.includes(r) ? '◀▶' : '▲▼', { height: 0.4, color: '#ffd23f', stroke: '#1d1433' });
        tag.position.y = 3.1;
        r.model.root.add(tag);
      });
      this.racers.push({ team, group, ball, x: C / 2, z: C / 2, horiz, vert });
    });
    this.camera.position.set(0, 17, 12.5);
    this.camera.lookAt(0, 0, 0.6);
  }

  /** Distância (em casas) de cada casa até à saída (canto oposto). */
  private distances(): number[] {
    const exit = this.n * this.n - 1;
    const d = Array<number>(this.n * this.n).fill(Infinity);
    d[exit] = 0;
    const queue = [exit];
    const DX = [0, 1, 0, -1];
    const DZ = [-1, 0, 1, 0];
    while (queue.length) {
      const cur = queue.shift()!;
      for (let k = 0; k < 4; k++) {
        if (this.maze.walls[cur]![k]) continue;
        const next = cur + DZ[k]! * this.n + DX[k]!;
        if (d[next]! > d[cur]! + 1) {
          d[next] = d[cur]! + 1;
          queue.push(next);
        }
      }
    }
    return d;
  }

  private buildMaze(o: THREE.Vector3, team: Team): THREE.Group {
    const size = this.n;
    const floor = model('labirinto', 'chao');
    floor.position.set(o.x + SIDE / 2, 0, o.z + SIDE / 2);
    this.scene.add(floor);
    const group = new THREE.Group();
    group.position.copy(o);
    group.scale.setScalar(SIDE / (size * C));
    this.scene.add(group);
    const mat = surface('brick', team === 'blue' ? '#3a5a9a' : '#9a3a4a');
    for (let i = 0; i < size * size; i++) {
      const cx = i % size;
      const cz = Math.floor(i / size);
      const [n, e, s, w] = this.maze.walls[i]!;
      // Cada parede só uma vez: norte e oeste de todas, sul e este só na borda.
      if (n) this.addWall(group, (cx + 0.5) * C, cz * C, false, mat);
      if (w) this.addWall(group, cx * C, (cz + 0.5) * C, true, mat);
      if (s && cz === size - 1) this.addWall(group, (cx + 0.5) * C, (cz + 1) * C, false, mat);
      if (e && cx === size - 1) this.addWall(group, (cx + 1) * C, (cz + 0.5) * C, true, mat);
    }
    // Estrela na saída.
    const star = model('labirinto', 'estrela');
    star.position.set((size - 0.5) * C, 0.7, (size - 0.5) * C);
    group.add(star);
    this.star.push(star);
    return group;
  }

  /** Um troço de muro (ao longo de x, ou de z se `alongZ`), com o tijolo da equipa. */
  private addWall(group: THREE.Group, x: number, z: number, alongZ: boolean, mat: THREE.Material): void {
    const m = model('labirinto', 'muro', { a: mat });
    if (alongZ) m.rotation.y = Math.PI / 2;
    m.position.set(x, 0, z);
    group.add(m);
  }

  private cellOf(r: Racer): number {
    const cx = Math.min(this.n - 1, Math.max(0, Math.floor(r.x / C)));
    const cz = Math.min(this.n - 1, Math.max(0, Math.floor(r.z / C)));
    return cz * this.n + cx;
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
    const cx = cur % this.n;
    const cz = Math.floor(cur / this.n);
    let best = cur;
    const DX = [0, 1, 0, -1];
    const DZ = [-1, 0, 1, 0];
    for (let k = 0; k < 4; k++) {
      if (this.maze.walls[cur]![k]) continue;
      const next = cur + DZ[k]! * this.n + DX[k]!;
      if (this.dist[next]! < this.dist[best]!) best = next;
    }
    const tx = ((best % this.n) + 0.5) * C;
    const tz = (Math.floor(best / this.n) + 0.5) * C;
    // Primeiro centra-se na casa atual no eixo que não é o do movimento.
    const moveX = best % this.n !== cx;
    const moveZ = Math.floor(best / this.n) !== cz;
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
    const cx = cell % this.n;
    const cz = Math.floor(cell / this.n);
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
      r.x = Math.min(this.n * C - BALL_R, Math.max(BALL_R, x));
    } else {
      let z = r.z + delta;
      const minZ = cz * C + BALL_R + WALL / 2;
      const maxZ = (cz + 1) * C - BALL_R - WALL / 2;
      if (n && z < minZ) z = minZ;
      if (s && z > maxZ) z = maxZ;
      const off = Math.abs(r.x - (cx + 0.5) * C);
      if (off > C / 2 - BALL_R - WALL / 2 && (z < cz * C || z > (cz + 1) * C)) z = Math.min(Math.max(z, cz * C + 0.01), (cz + 1) * C - 0.01);
      r.z = Math.min(this.n * C - BALL_R, Math.max(BALL_R, z));
    }
  }

  protected step(dt: number): void {
    for (const r of this.racers) {
      const ix = this.axisInput(r, 'x');
      const iz = this.axisInput(r, 'z');
      // Ajuda: ao andar num eixo, a bola vai-se centrando no corredor do outro.
      const cell = this.cellOf(r);
      if (Math.abs(ix) > 0.2 && Math.abs(iz) < 0.2) r.z += (((Math.floor(cell / this.n) + 0.5) * C - r.z) * Math.min(1, dt * 6));
      if (Math.abs(iz) > 0.2 && Math.abs(ix) < 0.2) r.x += (((cell % this.n) + 0.5) * C - r.x) * Math.min(1, dt * 6);
      this.slide(r, 'x', ix * SPEED * dt);
      this.slide(r, 'z', iz * SPEED * dt);
      if (this.cellOf(r) === this.n * this.n - 1 && !this.winner) {
        this.winner = r.team;
        sound.play('cheer');
        const at = r.group.localToWorld(new THREE.Vector3((this.n - 0.5) * C, 0, (this.n - 0.5) * C));
        this.float('⭐', at.x, 2, '#ffd23f', 1.2, at.z);
        for (const m of [...r.horiz, ...r.vert]) this.ctx.vibrate(m.seat.id, 200);
        this.endGame();
      }
    }
  }

  protected override animate(_dt: number, time: number): void {
    for (const r of this.racers) {
      const prev = r.ball.position.clone();
      r.ball.position.set(r.x, BALL_R, r.z);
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
  rounds: 3,
  description: () => 'Levem a bola da equipa até à estrela! O comando está repartido: uns só mexem para os lados (◀ ▶), os outros só para cima e para baixo (▲ ▼) — está por cima da cabeça de cada um. A primeira equipa a chegar ganha a ronda, e em cada ronda o labirinto fica mais complicado.',
  controls: '🕹️ O teu eixo (◀ ▶ ou ▲ ▼)',
  stick: true,
  buttons: [],
  props: [kit('labirinto')],
  create: (ctx) => new TwinMazeRun(ctx),
};
