/**
 * Base dos minijogos «em fila»: todos lado a lado de frente para a câmara (saltar à corda,
 * memória, encher balões…). Trata do cenário, das personagens, de texto a flutuar,
 * das carregadelas e do fim do jogo (quem ganha festeja, quem perde fica triste).
 */
import * as THREE from 'three';
import { getCharacter } from '@festa/game';
import type { ButtonId } from '@festa/shared';
import { CharacterModel } from '../three/CharacterModel';
import type { SplitScreen, StageView } from '../three/Engine';
import { disposeObject, mesh, textSprite } from '../three/materials';
import { setupSky } from '../stages/environment';
import { TEAM_COLORS } from './ArenaMinigame';
import { ringDecor, teamRing } from './scenery';
import { surface, type SurfaceKind } from '../three/surfaces';
import type { MinigameContext, MinigameRun, MinigameScore, MinigameSeat } from './types';
import { rankSurvival, teamWinners } from './rank';

export interface Rower {
  seat: MinigameSeat;
  model: CharacterModel;
  /** Posição x na fila. */
  x: number;
  alive: boolean;
  /** Quando saiu (para desempatar: se ninguém sobrar, ganha o último a sair). */
  outAt?: number;
  /** Nome por cima da cabeça. */
  label?: THREE.Sprite;
}

/** A partir de tantos jogadores, o ecrã divide-se: metade da fila em cima, metade em baixo. */
const SPLIT_FROM = 7;
/** Parte direita do ecrã tapada pelo placar (só na metade de cima). */
const HUD_W = 0.18;

/** Como filmar cada metade da fila no ecrã dividido. */
export interface RowSplit {
  /** Pontos [y, z] que têm de caber na imagem, em toda a largura da meia fila. */
  points: [number, number][];
  /** Inclinação da câmara para baixo (radianos). */
  pitch: number;
  /** Câmara do lado -Z, a olhar para +Z. */
  back?: boolean;
  /** Espaço entre as duas metades da fila (para uma não aparecer na vista da outra). */
  gap?: number;
}

export abstract class RowMinigame implements MinigameRun {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(45, 16 / 9, 0.1, 300);
  readonly row: Rower[] = [];
  protected running = false;
  protected elapsed = 0;
  protected ended = false;
  protected abstract readonly duration: number;
  private readonly floaters: { sprite: THREE.Sprite; life: number }[] = [];
  /** Distância entre vizinhos na fila. */
  protected readonly spacing: number;
  /** Largura da fila toda (com o ecrã dividido inclui o espaço entre as metades). */
  protected readonly span: number;
  /** Ecrã dividido (`null` = vista única). */
  protected readonly rowSplit: RowSplit | null;
  /** O que é de todos e fica ao meio (ex.: o maestro): no ecrã dividido aparece nas duas metades. */
  protected readonly shared = new THREE.Group();
  /** Centro (x) e câmara de cada metade da fila. */
  private readonly halves: { x: number; camera: THREE.PerspectiveCamera }[] = [];

  constructor(
    protected readonly ctx: MinigameContext,
    opts: { ground?: string | null; floor?: SurfaceKind; spacing?: number; decor?: boolean; split?: RowSplit } = {},
  ) {
    setupSky(this.scene, { fog: [60, 170] });
    if (opts.ground !== null) {
      const ground = mesh(new THREE.CircleGeometry(70, 48), surface(opts.floor ?? 'grass', opts.ground ?? '#44903a'), { cast: false, receive: true });
      ground.rotation.x = -Math.PI / 2;
      this.scene.add(ground);
    }
    const spacing = (this.spacing = opts.spacing ?? 2.2);
    const n = ctx.seats.length;
    this.rowSplit = (n >= SPLIT_FROM && opts.split) || null;
    const cols = Math.ceil(n / 2);
    const gap = this.rowSplit?.gap ?? 12;
    this.span = this.rowSplit ? 2 * cols * spacing + gap : n * spacing;
    const center = (cols * spacing + gap) / 2;
    if (this.rowSplit) for (const x of [-center, center]) this.halves.push({ x, camera: new THREE.PerspectiveCamera(45, 32 / 9, 0.1, 300) });
    this.scene.add(this.shared);
    ctx.seats.forEach((seat, i) => {
      const model = new CharacterModel(getCharacter(seat.characterId));
      // Como no tabuleiro: contorno e anel no chão com a cor de cada jogador (em equipas, o anel é o da equipa).
      model.setHighlight(getCharacter(seat.characterId).color, 0.5, !(seat.team && this.ctx.mode !== 'ffa'));
      const x = !this.rowSplit
        ? (i - (n - 1) / 2) * spacing
        : i < cols
          ? -center + (i - (cols - 1) / 2) * spacing
          : center + (i - cols - (n - cols - 1) / 2) * spacing;
      model.root.position.set(x, 0, 0);
      model.faceYaw(0, true);
      const label = textSprite(seat.name, { height: 0.42, color: '#ffffff', stroke: '#1d1433' });
      label.position.y = 2.6;
      model.root.add(label);
      if (seat.team && ctx.mode !== 'ffa') {
        model.root.add(teamRing(TEAM_COLORS[seat.team], 0.7));
      }
      this.scene.add(model.root);
      this.row.push({ seat, model, x, alive: true, label });
    });
    if (opts.decor !== false) ringDecor(this.scene, ctx.rng, Math.max(10, this.span / 2 + 6), 26, { theme: ctx.theme });
    const width = n * spacing;
    this.camera.position.set(0, 4.2, Math.max(9, width * 0.95));
    this.camera.lookAt(0, 1.3, 0);
  }

  start(): void {
    this.running = true;
  }

  /**
   * Recua a câmara (sem mudar para onde olha) até a fila toda caber no ecrã: com 8 a 10
   * jogadores, as câmaras fixas dos minijogos deixavam as pontas de fora.
   */
  protected fitRow(target: THREE.Vector3, y = 1.2, z = 0): void {
    const half = ((this.row.length - 1) / 2) * this.spacing + 1;
    const off = this.camera.position.clone().sub(target);
    const p = new THREE.Vector3();
    this.camera.lookAt(target);
    for (let k = 0; k < 80; k++) {
      this.camera.updateMatrixWorld();
      const l = p.set(-half, y, z).project(this.camera).x;
      const r = p.set(half, y, z).project(this.camera).x;
      // abs: com a câmara virada para trás (pesca) a esquerda do mundo fica à direita do ecrã.
      if (Math.abs(l) < 0.92 && Math.abs(r) < 0.92) return;
      off.multiplyScalar(1.04);
      this.camera.position.copy(target).add(off);
      this.camera.lookAt(target);
    }
  }

  views(): SplitScreen | null {
    const split = this.rowSplit;
    if (!split) return null;
    const line = 0.004;
    const h = 0.5 - line / 2;
    const tan = Math.tan(THREE.MathUtils.degToRad(45 / 2));
    const tanX = (tan * this.camera.aspect) / h;
    const side = split.back ? -1 : 1;
    const [sin, cos] = [Math.sin(split.pitch), Math.cos(split.pitch)];
    const fwd = new THREE.Vector3(0, -sin, -cos * side);
    const up = new THREE.Vector3(0, cos, -sin * side);
    const halfW = (Math.ceil(this.row.length / 2) * this.spacing) / 2;
    // Limites de cada ponto no enquadramento, com a direção da câmara fixa: dão a distância certa sem tentativas.
    const bound = (t: number, height?: 1 | -1) =>
      Math.max(...split.points.map(([y, z]) => (height ? height * (y * up.y + z * up.z) : halfW) - t * (y * fwd.y + z * fwd.z)));
    const tanHud = tanX * (1 - 2 * HUD_W);
    const [top, bottom] = [bound(tan, 1), bound(tan, -1)];
    const [left, right] = [bound(tanX), bound(tanHud)];
    // As duas metades com o mesmo zoom (o da de cima, que tem o placar ao lado).
    const depth = Math.min(-(top + bottom) / (2 * tan), -(left + right) / (tanX + tanHud));
    const list = this.halves.map(({ x, camera }, i): StageView => {
      const shift = i ? 0 : (right - left + (tanHud - tanX) * depth) / 2;
      camera.position.copy(fwd).multiplyScalar(depth).addScaledVector(up, (top - bottom) / 2);
      camera.position.x = x + side * shift;
      camera.lookAt(camera.position.clone().add(fwd));
      const prepare = this.shared.children.length ? () => void (this.shared.position.x = x) : undefined;
      return { camera, x: 0, y: i * (h + line), w: 1, h, prepare };
    });
    return { list, cover: true };
  }

  get finished(): boolean {
    return this.ended;
  }

  timeLeft(): number {
    return Math.max(0, this.duration - this.elapsed);
  }

  abstract scores(): MinigameScore[];
  abstract winners(): string[];
  protected abstract step(dt: number, time: number): void;

  protected isBot(r: Rower): boolean {
    return this.ctx.isBot(r.seat.id);
  }

  protected pressed(r: Rower, button: ButtonId): boolean {
    return this.ctx.pad(r.seat.id).consumePress(button);
  }

  protected botPress(r: Rower, button: ButtonId): void {
    this.ctx.botPad(r.seat.id).press(button);
  }

  hideCharacters(): void {
    for (const r of this.row) r.model.root.visible = false;
    this.shared.position.x = 0;
  }

  /** Lugares por sobrevivência (os jogos com pontos substituem isto). */
  ranking(): string[][] {
    return rankSurvival(
      this.row.map((r) => r.seat.id),
      (id) => !!this.row.find((r) => r.seat.id === id)?.alive,
      (id) => this.row.find((r) => r.seat.id === id)?.outAt,
    );
  }

  /** Tira um jogador do jogo (guarda quando saiu). */
  protected knockOut(r: Rower): void {
    r.alive = false;
    r.outAt = this.elapsed;
  }

  /** Os vivos ganham (equipas: a que tem mais vivos em proporção). Ninguém vivo: o(s) último(s) a sair. */
  protected survivorsWin(): string[] {
    let alive = this.row.filter((r) => r.alive);
    if (!alive.length) {
      const last = Math.max(...this.row.map((r) => r.outAt ?? 0));
      alive = this.row.filter((r) => (r.outAt ?? 0) >= last - 0.05);
      if (alive.length === this.row.length) return [];
    }
    if (this.ctx.mode === 'ffa') return alive.length === this.row.length ? [] : alive.map((r) => r.seat.id);
    return teamWinners(this.ctx.seats, (id) => (alive.some((r) => r.seat.id === id) ? 1 : 0));
  }

  /** Acaba quando só resta um (ou uma equipa). */
  protected endIfDecided(): void {
    const alive = this.row.filter((r) => r.alive);
    const sides = new Set(alive.map((r) => (this.ctx.mode === 'ffa' ? r.seat.id : r.seat.team)));
    if (sides.size <= 1) this.endGame();
  }

  /** Texto que sobe e desaparece. */
  protected float(text: string, x: number, y: number, color = '#ffd23f', height = 0.7, z = 0.6): THREE.Sprite {
    const sprite = textSprite(text, { height, color, stroke: '#1d1433' });
    sprite.position.set(x, y, z);
    this.scene.add(sprite);
    this.floaters.push({ sprite, life: 1.2 });
    return sprite;
  }

  protected endGame(): void {
    if (this.ended) return;
    this.ended = true;
    this.running = false;
    const won = new Set(this.winners());
    for (const r of this.row) r.model.setAnim(won.size === 0 ? 'idle' : won.has(r.seat.id) ? 'cheer' : 'sad');
  }

  /** Chamado a cada imagem (mesmo antes de começar), para animações próprias. */
  protected animate(_dt: number, _time: number): void {}

  update(dt: number, time: number): void {
    if (this.running) {
      this.elapsed += dt;
      this.step(dt, time);
      if (this.elapsed >= this.duration) this.endGame();
    } else if (!this.ended) {
      for (const r of this.row) {
        this.pressed(r, 'a');
        this.pressed(r, 'b');
      }
    }
    this.animate(dt, time);
    for (let i = this.floaters.length - 1; i >= 0; i--) {
      const f = this.floaters[i]!;
      f.life -= dt;
      f.sprite.position.y += dt * 1.2;
      (f.sprite.material as THREE.SpriteMaterial).opacity = Math.min(1, f.life * 2);
      if (f.life <= 0) {
        this.scene.remove(f.sprite);
        disposeObject(f.sprite);
        this.floaters.splice(i, 1);
      }
    }
    for (const r of this.row) r.model.update(dt);
  }

  dispose(): void {
    for (const r of this.row) r.model.dispose();
    disposeObject(this.scene);
  }
}
