/**
 * Palco do tabuleiro: ilha, casas, estrela, personagens e dados.
 * Expõe operações animadas (async) que o Realizador encadeia.
 */
import { sound } from '../audio/Sound';
import * as THREE from 'three';
import { getCharacter, getSpace, type Board, type Space, type SpaceType, type TourView } from '@festa/game';
import type { Engine, Stage } from '../three/Engine';
import { CharacterModel, type CharacterAnim } from '../three/CharacterModel';
import { Dice } from '../three/Dice';
import { disposeObject, textSprite, toon, toonUnique } from '../three/materials';
import { damp, ease, lerp } from '../three/tweens';
import { starMesh } from './environment';
import { createBoardTheme, rideCurve, type BoardTheme } from './boardThemes';
import { CABLE_ABOVE, ELEVATOR_RISE, rideVehicle, type RideKind } from './rideVehicles';
import { BoardObjects } from './boardObjects';
import { PROPS, model as blenderModel, pickProp, prop } from '../three/props';
import { spaceIcons, spaceTile, START_SCALE, tileRadius, TILE_TOP } from './spaceTiles';

const HEAD_Y = 2.3;
/** Altura da estrela por cima da casa. */
const STAR_Y = 3.9;
/** Velocidade a correr no tabuleiro (unidades/s) e cadência do 'run' que lhe corresponde sem os pés deslizarem. */
const BOARD_RUN_SPEED = 6.5;
const BOARD_RUN_CADENCE = 1.3;

/** Estrela do pack (KayKit Platformer), centrada como a feita à mão; sem ela, a estrela em código. */
function boardStar(size: number): THREE.Object3D {
  const model = prop('kaykit-platformer/star_yellow', { height: size * 1.9 });
  if (!model) return starMesh(size);
  model.position.y = -size * 0.95;
  const g = new THREE.Group();
  g.add(model);
  return g;
}

export { SPACE_STYLE } from './spaceTiles';

export interface Seat3D {
  id: string;
  characterId: string;
}

/** Uma seta no chão de um cruzamento. */
interface JunctionArrow {
  spaceId: number;
  root: THREE.Group;
  body: THREE.MeshToonMaterial;
  rim: THREE.MeshBasicMaterial;
  label: THREE.Sprite;
  labelScale: THREE.Vector3;
  /** Casas onde se pode parar por este caminho, por cima da legenda. */
  lands: THREE.Sprite;
  landsScale: THREE.Vector3;
  /** Centro da seta (sem o vaivém) e direção do caminho. */
  base: THREE.Vector3;
  dir: THREE.Vector3;
  disabled: boolean;
}

const OUTLINE = '#0a0f2a';

/** Afasta ângulos (rad) que fiquem a menos de `min` uns dos outros, para as setas não se taparem. */
function spreadAngles(a: number[], min: number): void {
  for (let it = 0; it < 4; it++)
    for (let i = 0; i < a.length; i++)
      for (let j = i + 1; j < a.length; j++) {
        const d = Math.atan2(Math.sin(a[j]! - a[i]!), Math.cos(a[j]! - a[i]!));
        if (Math.abs(d) >= min) continue;
        const push = ((min - Math.abs(d)) / 2) * (d < 0 ? -1 : 1);
        a[i]! -= push;
        a[j]! += push;
      }
}

interface Floater {
  sprite: THREE.Sprite;
  life: number;
  vy: number;
}

export class BoardStage implements Stage {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.1, 500);
  readonly tokens = new Map<string, CharacterModel>();

  private readonly theme: BoardTheme;
  private readonly objects: BoardObjects;
  private readonly star = new THREE.Group();
  private readonly mapLabels = new THREE.Group();
  private readonly trapSprites = new Map<number, THREE.Object3D>();
  private readonly tiles = new Map<number, THREE.Group>();
  /** Casas assentes no terreno do Blender: normal do tampo e quanto subiram. */
  private readonly tilts = new Map<number, { n: THREE.Vector3; lift: number }>();
  private mapOpen = false;
  private afterMap: (() => void) | null = null;
  private followBeforeMap: CharacterModel | null = null;
  private starSpaceId = 0;
  private readonly starBeam: THREE.Mesh;
  private readonly dice: Dice[] = [];
  /** Ordem de jogo: os dados de cada um (todos ao mesmo tempo) e o número da soma. */
  private readonly orderRolls = new Map<string, { dice: Dice[]; label: THREE.Sprite | null }>();
  private readonly floaters: Floater[] = [];
  /** Setas e legendas do cruzamento. */
  private readonly arrows = new THREE.Group();
  private junction: { token: CharacterModel; arrows: JunctionArrow[]; sel: number } | null = null;
  private stepSprite: THREE.Sprite | null = null;

  private camPos = new THREE.Vector3(0, 60, 50);
  private camLook = new THREE.Vector3(0, 0, 0);
  private camTargetPos = new THREE.Vector3(0, 60, 50);
  private camTargetLook = new THREE.Vector3();
  private follow: CharacterModel | null = null;

  constructor(
    private readonly engine: Engine,
    readonly board: Board,
    seats: Seat3D[],
  ) {
    this.theme = createBoardTheme(board, this.scene);
    this.theme.setFlags(board.initialFlags);
    this.objects = new BoardObjects(board);
    this.objects.setFlags(board.initialFlags);
    this.scene.add(this.objects.group);
    this.declutter(this.theme.group);
    this.objects.placeBankBoard(this.occluderBoxes);
    this.buildSpaces();
    this.scene.add(this.mapLabels);

    this.star.add(boardStar(0.8));
    this.starBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.9, 1.2, 14, 20, 1, true),
      new THREE.MeshBasicMaterial({
        color: '#fff1a8',
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    this.starBeam.position.y = 6;
    this.star.add(this.starBeam);
    this.star.visible = false;
    this.scene.add(this.star, this.arrows);

    for (const seat of seats) {
      const model = new CharacterModel(getCharacter(seat.characterId));
      // No tabuleiro: contorno mais forte e anel no chão com a cor do jogador.
      model.setHighlight(getCharacter(seat.characterId).color, 0.6, true);
      this.tokens.set(seat.id, model);
      this.scene.add(model.root);
    }
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
  }

  // ── Câmara ──────────────────────────────────────────────

  overview(): void {
    if (this.deferWhileMap(() => this.overview())) return;
    const { minX, maxX, minZ, maxZ } = this.theme.bounds;
    this.frame((minX + maxX) / 2, (minZ + maxZ) / 2, maxX - minX, maxZ - minZ);
  }

  focus(seatId: string, close = false): void {
    if (this.deferWhileMap(() => this.focus(seatId, close))) return;
    this.endPersonalCam();
    this.closeUpOn = false;
    this.follow = this.tokens.get(seatId) ?? null;
    this.followDistance = close ? 0.65 : 1;
  }

  /** Grande plano da personagem (compras, estrelas): a câmara desce e aproxima-se. */
  closeUp(seatId: string): void {
    if (this.deferWhileMap(() => this.closeUp(seatId))) return;
    this.endPersonalCam();
    this.follow = this.tokens.get(seatId) ?? null;
    this.closeUpOn = true;
    this.faceCamera(seatId);
  }

  private closeUpOn = false;
  private camMode: 'roll' | 'walk' | null = null;
  private camYaw = 0;
  /** Personagens escondidas atrás de quem está a lançar (repostas no fim). */
  private readonly hiddenForRoll = new Set<string>();
  /** Altura do chão de quem está a lançar (o salto para bater nos dados não mexe no enquadramento). */
  private rollGroundY = 0;

  /**
   * Câmara pessoal de lançar os dados: já virada para o caminho (`towards`), baixa e perto. A personagem
   * fica de costas para o caminho, de frente para a câmara; antes de andar vira-se (`turnToWalk`)
   * e a câmara não tem de dar a volta. Quem estiver ali ao lado fica transparente.
   */
  rollView(seatId: string, towards?: { x: number; z: number }): void {
    if (this.deferWhileMap(() => this.rollView(seatId, towards))) return;
    const t = this.token(seatId);
    this.closeUpOn = false;
    this.follow = t;
    this.camYaw = towards ? Math.atan2(towards.x - t.root.position.x, towards.z - t.root.position.z) : t.root.rotation.y;
    t.faceYaw(this.camYaw + Math.PI);
    this.camMode = 'roll';
    this.rollGroundY = t.root.position.y;
    for (const [id, o] of this.tokens) {
      if (id === seatId || this.hiddenForRoll.has(id)) continue;
      if (o.root.position.distanceTo(t.root.position) < 3.2) {
        o.setFaded(true);
        this.hiddenForRoll.add(id);
      }
    }
  }

  /** Depois de lançar: a personagem vira-se para o caminho (a câmara fica onde está). */
  async turnToWalk(seatId: string): Promise<void> {
    if (this.camMode !== 'roll') return;
    this.token(seatId).faceYaw(this.camYaw);
    await this.engine.wait(0.45);
  }

  /** Câmara pessoal a seguir de perto enquanto anda as casas. */
  walkView(seatId: string): void {
    if (this.deferWhileMap(() => this.walkView(seatId))) return;
    const t = this.token(seatId);
    this.closeUpOn = false;
    if (this.camMode !== 'walk' && this.camMode !== 'roll') this.camYaw = t.root.rotation.y;
    this.follow = t;
    this.camMode = 'walk';
    this.unfadeOthers();
  }

  private unfadeOthers(): void {
    for (const id of this.hiddenForRoll) {
      this.tokens.get(id)?.setFaded(false);
      this.fadedNear.delete(id);
    }
    this.hiddenForRoll.clear();
  }

  private endPersonalCam(): void {
    this.camMode = null;
    this.unfadeOthers();
  }

  /** `cut`: a câmara salta logo para lá em vez de deslizar. */
  focusPoint(x: number, z: number, distance = 1, cut = false): void {
    if (this.deferWhileMap(() => this.focusPoint(x, z, distance, cut))) return;
    this.shots = null;
    this.endPersonalCam();
    this.closeUpOn = false;
    this.follow = null;
    this.camTargetLook.set(x, 0.8, z);
    this.camTargetPos.set(x, 12 * distance + 1, z + 14 * distance);
    if (cut) this.cutCamera();
  }

  private cutCamera(): void {
    this.camPos.copy(this.camTargetPos);
    this.camLook.copy(this.camTargetLook);
    this.occlusionTimer = 0;
  }

  /**
   * Apresentação do mapa: planos por mostrar, quanto dura cada um e o movimento do atual. A câmara está
   * em `look + offset`; por segundo, `offset` roda `spin` rad e encolhe `zoom`, e `look` anda `drift`.
   */
  private shots: {
    queue: TourView[];
    each: number;
    left: number;
    look: THREE.Vector3;
    offset: THREE.Vector3;
    spin: number;
    zoom: number;
    drift: THREE.Vector3;
    subject: THREE.Vector3 | null;
  } | null = null;
  /** Lado para onde vai o próximo plano (alterna). */
  private panSide = 1;

  /**
   * Mostra os planos um a seguir ao outro em `seconds`, com corte entre eles. Mapa todo: aproxima-se
   * devagar. Estrela, objetos, lojas e zonas redondas: roda à volta, sempre ao meio do ecrã. Casas e caminhos:
   * só desliza para o lado (num troço de casas, ao longo dele).
   */
  showcase(views: TourView[], seconds: number): void {
    this.endPersonalCam();
    this.closeUpOn = false;
    this.follow = null;
    this.shots = {
      queue: [...views],
      each: seconds / views.length,
      left: 0,
      look: new THREE.Vector3(),
      offset: new THREE.Vector3(),
      spin: 0,
      zoom: 0,
      drift: new THREE.Vector3(),
      subject: null,
    };
    this.nextShot();
  }

  private nextShot(): void {
    const shots = this.shots!;
    const view = shots.queue.shift();
    if (!view) return; // último plano: continua a mexer-se até à próxima fala
    shots.left += shots.each;
    shots.spin = shots.zoom = 0;
    shots.drift.set(0, 0, 0);
    shots.subject = null;
    if (view === 'map') {
      this.overview();
      this.shots = shots; // a vista geral acaba com os planos em curso
      shots.look.copy(this.camTargetLook);
      shots.offset.copy(this.camTargetPos).sub(shots.look);
      shots.zoom = 0.015;
      this.cutCamera();
      return;
    }
    const spaces = view.map((id) => getSpace(this.board, id));
    const points = spaces.map((s) => new THREE.Vector3(s.x, this.topY(s), s.z));
    const box = new THREE.Box3().setFromPoints(points);
    const look = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    const only = spaces.length === 1 ? spaces[0]! : null;
    if (only) look.copy(this.objects.objectAt(only.id) ?? look);
    const onStar = !!only && this.star.visible && only.id === this.starSpaceId;
    if (onStar) look.copy(this.star.position);
    look.y += onStar ? STAR_Y : 1;
    // Troço de casas: a câmara põe-se de lado para ele (do lado da frente) e desliza ao longo dele.
    const run = points[points.length - 1]!.clone().sub(points[0]!).setY(0);
    const isRun = spaces.length > 2 && run.length() > Math.min(size.x, size.z) * 1.5;
    if (run.x < 0) run.negate();
    const front = isRun ? Math.atan2(-run.z, run.x) : 0;
    const orbit = only ? onStar || ['lever', 'cannon', 'bank', 'shop'].includes(only.type) : spaces.length > 2 && !isRun;
    const half = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    const aspect = this.camera.aspect || 16 / 9;
    const fit = isRun ? run.length() / aspect : Math.max(size.x / aspect, size.z);
    const dist = Math.max(13, (fit / 2 + 3) / half);
    this.panSide = -this.panSide;
    const travel = orbit ? 0 : this.panSide * Math.min(0.06 * shots.each, 0.4) * dist;
    const turn = orbit ? this.panSide * THREE.MathUtils.degToRad(Math.min(5 * shots.each, 40)) : 0;
    // De frente, se nada tapar do princípio ao fim do movimento; senão, do primeiro lado livre.
    const solid: THREE.Object3D[] = [];
    this.theme.group.traverseVisible((o) => {
      if ((o as THREE.Mesh).isMesh && !(o as THREE.InstancedMesh).isInstancedMesh) solid.push(o);
    });
    const ray = new THREE.Raycaster();
    const from = look.clone().setY(look.y + (onStar ? 0 : 0.8));
    const offsetAt = (yaw: number) => new THREE.Vector3(Math.sin(yaw) * 0.76, 0.65, Math.cos(yaw) * 0.76).multiplyScalar(dist);
    const sideAt = (yaw: number) => new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
    const clear = (yaw: number) =>
      [-0.5, 0, 0.5].every((k) => {
        const to = offsetAt(yaw + turn * k).add(look).addScaledVector(sideAt(yaw), travel * k).sub(from);
        ray.far = to.length();
        ray.set(from, to.normalize());
        return ray.intersectObjects(solid, false).length === 0;
      });
    const yaw = [0, 40, -40, 80, -80, 130, -130, 180].map((a) => front + THREE.MathUtils.degToRad(a)).find(clear) ?? front;
    shots.subject = look.clone();
    shots.look.copy(look).addScaledVector(sideAt(yaw), -travel / 2);
    shots.offset.copy(offsetAt(yaw - turn / 2));
    shots.spin = turn / shots.each;
    shots.drift.copy(sideAt(yaw)).multiplyScalar(travel / shots.each);
    this.camTargetLook.copy(shots.look);
    this.camTargetPos.copy(shots.look).add(shots.offset);
    this.cutCamera();
  }

  private updateShots(dt: number): void {
    if (this.follow) this.shots = null;
    const shots = this.shots;
    if (!shots) return;
    shots.left -= dt;
    if (shots.left <= 0 && shots.queue.length) this.nextShot();
    shots.look.addScaledVector(shots.drift, dt);
    shots.offset.applyAxisAngle(THREE.Object3D.DEFAULT_UP, shots.spin * dt).multiplyScalar(1 - shots.zoom * dt);
    this.camTargetLook.copy(shots.look);
    this.camTargetPos.copy(shots.look).add(shots.offset);
    this.camPos.copy(this.camTargetPos);
    this.camLook.copy(this.camTargetLook);
  }

  private followDistance = 1;

  /** Ângulo (yaw) da câmara, para virar dados e setas para ela. */
  cameraYawTo(x: number, z: number): number {
    return Math.atan2(this.camera.position.x - x, this.camera.position.z - z);
  }

  // ── Personagens ─────────────────────────────────────────

  token(id: string): CharacterModel {
    const t = this.tokens.get(id);
    if (!t) throw new Error(`Sem personagem para ${id}`);
    return t;
  }

  /** Coloca as personagens nas casas, espalhadas quando partilham a mesma casa. */
  arrange(positions: Map<string, number>, instant = false): Promise<void> {
    const bySpace = new Map<number, string[]>();
    for (const [id, spaceId] of positions) {
      if (!bySpace.has(spaceId)) bySpace.set(spaceId, []);
      bySpace.get(spaceId)!.push(id);
    }
    const moves: Promise<void>[] = [];
    for (const [spaceId, ids] of bySpace) {
      const s = getSpace(this.board, spaceId);
      ids.forEach((id, i) => {
        const offset = s.type === 'start' ? this.startSlot(id) : ids.length === 1 ? { x: 0, z: 0 } : this.slotOffset(i, ids.length);
        const target = new THREE.Vector3(s.x + offset.x, this.topY(s, s.x + offset.x, s.z + offset.z), s.z + offset.z);
        const root = this.token(id).root;
        if (instant) {
          root.position.copy(target);
          this.token(id).faceYaw(0, true);
        } else if (root.position.distanceTo(target) > 0.01) {
          const from = root.position.clone();
          moves.push(this.engine.tween(0.3, (t) => root.position.lerpVectors(from, target, t)));
        }
      });
    }
    return Promise.all(moves).then(() => undefined);
  }

  /** Posições guardadas antes do destaque (para repor). */
  private readonly spotlit = new Map<string, THREE.Vector3>();

  /**
   * Destaca um jogador quando estão vários na mesma casa (ex.: a partida): ele vem para o
   * centro e os outros afastam-se para trás, em arco. `null` repõe toda a gente.
   */
  async spotlight(id: string | null, animate = true): Promise<void> {
    const dur = animate ? 0.35 : 0;
    const moves: Promise<void>[] = [];
    const moveTo = (tid: string, to: THREE.Vector3) => {
      const root = this.token(tid).root;
      const from = root.position.clone();
      if (dur) moves.push(this.engine.tween(dur, (k) => root.position.lerpVectors(from, to, k)));
      else root.position.copy(to);
    };
    // Repõe quem estava afastado.
    for (const [tid, pos] of this.spotlit) moveTo(tid, pos);
    this.spotlit.clear();
    if (!id) {
      await Promise.all(moves);
      return;
    }
    await Promise.all(moves);
    moves.length = 0;
    const me = this.token(id).root.position;
    const center = this.board.spaces.reduce((best, sp) => (Math.hypot(sp.x - me.x, sp.z - me.z) < Math.hypot(best.x - me.x, best.z - me.z) ? sp : best));
    const y = this.topY(center);
    const others = [...this.tokens.keys()].filter((tid) => tid !== id && Math.hypot(this.token(tid).root.position.x - center.x, this.token(tid).root.position.z - center.z) < 1.8);
    this.spotlit.set(id, me.clone());
    moveTo(id, new THREE.Vector3(center.x, y, center.z));
    others.forEach((tid, i) => {
      this.spotlit.set(tid, this.token(tid).root.position.clone());
      // Alternados à esquerda e à direita, um pouco para trás (nunca atrás do destacado).
      const side = i % 2 === 0 ? -1 : 1;
      const rank = Math.floor(i / 2);
      moveTo(tid, new THREE.Vector3(center.x + side * (2.3 + rank * 1.5), y, center.z - 0.5 - rank * 0.9));
    });
    this.follow = this.token(id);
    this.followDistance = 0.55;
    await Promise.all(moves);
  }

  /**
   * Lugar fixo de cada um na plataforma da partida: lado a lado virados para a câmara, num arco
   * leve (as pontas à frente). Fixo por jogador, para ninguém mudar de sítio quando outro sai.
   */
  private startSlot(id: string): { x: number; z: number } {
    const ids = [...this.tokens.keys()];
    const x = (ids.indexOf(id) - (ids.length - 1) / 2) * 0.95;
    return { x, z: 0.15 * x * x - 0.15 };
  }

  private slotOffset(i: number, n: number): { x: number; z: number } {
    const a = (i / n) * Math.PI * 2;
    const r = n <= 2 ? 0.6 : n <= 4 ? 0.85 : 1.05;
    return { x: Math.cos(a) * r, z: Math.sin(a) * r };
  }

  /**
   * Salta da posição atual para o centro de uma casa.
   * Com `walk`, corre em vez de saltar: velocidade constante entre casas seguidas,
   * só acelera no primeiro passo e trava no último (`walk.last`). A duração vem da distância.
   */
  async hop(id: string, spaceId: number, duration = 0.36, walk?: { last: boolean }): Promise<void> {
    sound.play('step', { pitch: 0.9 + Math.random() * 0.3 });
    const t = this.token(id);
    const s = getSpace(this.board, spaceId);
    const from = t.root.position.clone();
    const to = new THREE.Vector3(s.x, this.topY(s), s.z);
    t.faceTowards(s.x, s.z);
    // A correr (sem voltar a parar entre casas): só para se não houver outro passo logo a seguir.
    const first = t.anim !== 'run';
    const hopId = ((t.root.userData.hopId as number | undefined) ?? 0) + 1;
    t.root.userData.hopId = hopId;
    t.setAnim('run');
    if (walk) {
      t.setAnimSpeed(BOARD_RUN_CADENCE);
      // Arranque e travagem têm metade da velocidade média: dá-lhes mais tempo.
      const ends = (first ? 1 : 0) + (walk.last ? 1 : 0);
      duration = (Math.hypot(to.x - from.x, to.z - from.z) / BOARD_RUN_SPEED) * (1 + ends * 0.25);
      duration = Math.max(0.2, duration);
    }
    const scale = t.root.scale.y;
    const climb = Math.abs(to.y - from.y);
    const last = walk?.last ?? true;
    // Curvas com velocidade 1 nas pontas que continuam: sem paragens entre casas.
    const shape = (k: number): number =>
      !walk || (first && last) ? k * k * (3 - 2 * k) : first ? k * k * (2 - k) : last ? k * (1 + k - k * k) : k;
    await this.engine.tween(
      duration,
      (k) => {
        const e = shape(k);
        t.root.position.lerpVectors(from, to, e);
        // A andar: só sobe se a casa for noutro andar. Sem `walk`: saltinho baixo a meio.
        const arc = walk ? climb * 0.5 : 0.35 + climb * 0.4;
        t.root.position.y = lerp(from.y, to.y, e) + Math.sin(k * Math.PI) * arc;
      },
      ease.linear,
    );
    // Aterragem (ou fim da corrida): encolhe um pouco e volta, com pó nos pés.
    this.sparkle(to.clone().setY(to.y + 0.1), '#e8dcc0', last ? 4 : 2, last ? 1.3 : 0.8);
    if (last) void this.engine.tween(0.16, (k) => (t.root.scale.y = scale * (1 - Math.sin(k * Math.PI) * 0.12)));
    void this.engine.wait(0.18).then(() => {
      if (t.root.userData.hopId === hopId && t.anim === 'run') t.setAnim('idle');
    });
  }

  /** Faz a personagem virar-se para a câmara. */
  faceCamera(id: string): void {
    const t = this.token(id);
    t.faceYaw(this.cameraYawTo(t.root.position.x, t.root.position.z));
  }

  // ── Dados ───────────────────────────────────────────────

  /** Dados a girar por cima da cabeça. Com `append`, junta-os por cima dos que já lá estão. */
  spawnDice(id: string, count: number, append = false): void {
    if (!append) this.clearDice();
    const root = this.token(id).root;
    const yaw = this.cameraYawTo(root.position.x, root.position.z);
    const total = this.dice.length + count;
    // Lugar de cada dado numa fila centrada por cima da cabeça.
    const slot = (i: number) => {
      const side = (i - (total - 1) / 2) * 1.25;
      return new THREE.Vector3(root.position.x + Math.cos(yaw) * side, root.position.y + HEAD_Y + 0.6, root.position.z - Math.sin(yaw) * side);
    };
    // Ao juntar um dado (dados iguais), os que já lá estavam deslizam para o lado e o novo fica
    // na mesma fila (antes ia para cima e saía do ecrã).
    if (append)
      this.dice.forEach((d, i) => {
        const from = d.root.position.clone();
        const to = slot(i);
        void this.engine.tween(0.3, (k) => d.root.position.lerpVectors(from, to, k), ease.out);
      });
    for (let i = 0; i < count; i++) {
      const d = new Dice(0.95);
      d.root.position.copy(slot(this.dice.length));
      d.root.scale.setScalar(0.01);
      this.engine.tween(0.35, (k) => d.root.scale.setScalar(Math.max(0.01, k)), ease.backOut);
      this.dice.push(d);
      this.scene.add(d.root);
    }
  }

  /** A personagem salta, bate nos dados e os primeiros que ainda giram param nos valores dados. */
  hitDice(id: string, values: number[]): Promise<void> {
    return this.hitDiceOf(id, this.dice, values);
  }

  private async hitDiceOf(id: string, dice: Dice[], values: number[]): Promise<void> {
    sound.play('dice');
    const t = this.token(id);
    const base = t.root.position.y;
    t.setAnim('hit');
    await this.engine.tween(0.18, (k) => (t.root.position.y = base + k * 1.1), ease.out);
    // Cada dado vira a face para onde a câmara vai ficar (ângulo de lado e de cima).
    const cam = this.camTargetPos;
    // Só para os primeiros dados ainda a girar (um de cada vez, se vier só um valor).
    const pending = dice.filter((d) => d.value === null).slice(0, values.length);
    pending.forEach((d, i) => {
      const p = d.root.position;
      const yaw = Math.atan2(cam.x - p.x, cam.z - p.z);
      const pitch = Math.atan2(cam.y - p.y, Math.hypot(cam.x - p.x, cam.z - p.z));
      d.settle(values[i] ?? 1, yaw, Math.max(0, pitch));
    });
    for (const d of pending) {
      const y = d.root.position.y;
      this.engine.tween(0.25, (k) => (d.root.position.y = y + Math.sin(k * Math.PI) * 0.5), ease.out);
    }
    await this.engine.tween(0.25, (k) => (t.root.position.y = base + (1 - k) * 1.1), ease.in);
    t.setAnim('idle');
  }

  /** Junta os dados num número grande por cima da cabeça. */
  async collapseDice(id: string, total: number): Promise<void> {
    const root = this.token(id).root;
    const center = new THREE.Vector3(root.position.x, root.position.y + HEAD_Y + 0.6, root.position.z);
    const starts = this.dice.map((d) => d.root.position.clone());
    await this.engine.tween(0.35, (k) => {
      this.dice.forEach((d, i) => {
        d.root.position.lerpVectors(starts[i]!, center, k);
        d.root.scale.setScalar(1 - k * 0.99);
      });
    }, ease.in);
    this.clearDice();
    this.setStepCounter(id, total);
  }

  /** Ordem de jogo na plataforma da partida: `count` dados por cima da cabeça de cada um. */
  spawnOrderDice(ids: string[], count: number): void {
    this.clearOrderDice();
    ids.forEach((id, n) => {
      const p = this.token(id).root.position;
      // Vizinhos em alturas alternadas, para os dados não se tocarem.
      const y = p.y + HEAD_Y + 0.5 + (n % 2) * 0.75;
      const dice = Array.from({ length: count }, (_, i) => {
        const d = new Dice(0.6);
        d.root.position.set(p.x + (i - (count - 1) / 2) * 0.66, y, p.z);
        d.root.scale.setScalar(0.01);
        void this.engine.tween(0.35, (k) => d.root.scale.setScalar(Math.max(0.01, k)), ease.backOut);
        this.scene.add(d.root);
        return d;
      });
      this.orderRolls.set(id, { dice, label: null });
    });
  }

  hitOrderDice(id: string, values: number[]): Promise<void> {
    return this.hitDiceOf(id, this.orderRolls.get(id)?.dice ?? [], values);
  }

  /** Os dados de um jogador juntam-se e dão lugar ao número grande da soma. */
  async revealOrderTotal(id: string, total: number): Promise<void> {
    const roll = this.orderRolls.get(id);
    if (!roll || !roll.dice.length) return;
    const from = roll.dice.map((d) => d.root.position.clone());
    const to = from.reduce((a, v) => a.add(v), new THREE.Vector3()).divideScalar(from.length);
    await this.engine.tween(0.35, (k) => {
      roll.dice.forEach((d, i) => {
        d.root.position.lerpVectors(from[i]!, to, k);
        d.root.scale.setScalar(1 - k * 0.99);
      });
    }, ease.in);
    for (const d of roll.dice) this.scene.remove(d.root);
    roll.dice = [];
    roll.label = textSprite(String(total), { height: 1, color: '#ffffff', stroke: '#2f7dff', number: true });
    roll.label.position.copy(to);
    this.scene.add(roll.label);
  }

  clearOrderDice(): void {
    for (const roll of this.orderRolls.values()) {
      for (const d of roll.dice) this.scene.remove(d.root);
      if (roll.label) {
        this.scene.remove(roll.label);
        disposeObject(roll.label);
      }
    }
    this.orderRolls.clear();
  }

  clearDice(): void {
    for (const d of this.dice) this.scene.remove(d.root);
    this.dice.length = 0;
  }

  setStepCounter(id: string, value: number | null): void {
    if (this.stepSprite) {
      this.stepSprite.parent?.remove(this.stepSprite);
      disposeObject(this.stepSprite);
      this.stepSprite = null;
    }
    if (value === null) return;
    this.stepSprite = textSprite(String(value), { height: 1.3, color: '#ffffff', stroke: '#2f7dff', number: true });
    this.stepSprite.position.y = HEAD_Y + 0.7;
    this.token(id).root.add(this.stepSprite);
  }

  // ── Efeitos ─────────────────────────────────────────────

  floatText(id: string, text: string, color = '#ffffff', stroke = '#1b1033'): void {
    const root = this.token(id).root;
    const sprite = textSprite(text, { height: 0.9, color, stroke, number: true });
    sprite.position.set(root.position.x, root.position.y + HEAD_Y + 0.3, root.position.z);
    this.scene.add(sprite);
    this.floaters.push({ sprite, life: 1.4, vy: 1.4 });
  }

  // ── Estrela ─────────────────────────────────────────────

  async placeStar(spaceId: number, animate: boolean): Promise<void> {
    this.starSpaceId = spaceId;
    const s = getSpace(this.board, spaceId);
    const target = new THREE.Vector3(s.x, s.y ?? 0, s.z);
    if (!animate || !this.star.visible) {
      this.star.position.copy(target);
      this.star.visible = true;
      this.star.scale.setScalar(0.01);
      await this.engine.tween(0.6, (k) => this.star.scale.setScalar(Math.max(0.01, k)), ease.backOut);
      return;
    }
    const from = this.star.position.clone();
    await this.engine.tween(1.6, (k) => {
      this.star.position.lerpVectors(from, target, k);
      this.star.position.y = Math.sin(k * Math.PI) * 12;
    });
  }

  /** A estrela voa para a personagem, que festeja. */
  async collectStar(id: string): Promise<void> {
    const t = this.token(id);
    // Grande plano: a estrela sobe, gira cada vez mais depressa, desce até por cima da cabeça e explode em brilhos.
    this.closeUp(id);
    await this.engine.wait(0.5);
    sound.play('star');
    const icon = boardStar(0.9);
    const from = this.star.position.clone().add(new THREE.Vector3(0, STAR_Y, 0));
    // A estrela da casa «passa» para a que voa (não ficam duas, nem dentro da personagem).
    this.star.visible = false;
    const above = t.root.position.clone().add(new THREE.Vector3(0, HEAD_Y + 2.4, 0));
    const hands = t.root.position.clone().add(new THREE.Vector3(0, HEAD_Y + 1.2, 0));
    this.scene.add(icon);
    t.setAnim('cheer');
    await this.engine.tween(0.9, (k) => {
      icon.position.lerpVectors(from, above, k);
      icon.position.y += Math.sin(k * Math.PI) * 2;
      icon.rotation.y = k * Math.PI * 4;
    });
    await this.engine.tween(0.7, (k) => {
      icon.position.lerpVectors(above, hands, k * k);
      icon.rotation.y += 0.25 + k * 0.6;
      icon.scale.setScalar(1 + Math.sin(k * Math.PI) * 0.4);
    });
    sound.play('cheer', { vol: 0.7 });
    this.sparkle(hands, '#ffd23f', 28, 5);
    this.sparkle(hands, '#ffffff', 12, 3.5);
    this.ringFlash(t.root.position.clone(), '#ffd23f', 3.2);
    this.hopUp(id, 1.1);
    await this.engine.tween(0.35, (k) => icon.scale.setScalar(1.3 * (1 - k)));
    this.scene.remove(icon);
    disposeObject(icon);
    await this.engine.wait(1);
    t.setAnim('idle');
  }

  /** Item comprado: aparece por cima da cabeça, gira e entra na personagem (com brilhos). */
  async showPurchase(id: string, emoji: string, color = '#ff6fb5'): Promise<void> {
    const t = this.token(id);
    this.closeUp(id);
    await this.engine.wait(0.45);
    const sprite = textSprite(emoji, { height: 1.4 });
    const top = t.root.position.clone().add(new THREE.Vector3(0, HEAD_Y + 1.6, 0));
    sprite.position.copy(top);
    const base = sprite.scale.clone();
    sprite.scale.copy(base).multiplyScalar(0.01);
    this.scene.add(sprite);
    sound.play('coin', { pitch: 1.4 });
    this.react(id, 'cheer', 1.6);
    this.sparkle(top, color, 14, 3);
    await this.engine.tween(0.45, (k) => sprite.scale.copy(base).multiplyScalar(Math.max(0.01, ease.backOut(k))));
    await this.engine.tween(0.6, (k) => (sprite.position.y = top.y + Math.sin(k * Math.PI * 2) * 0.15));
    const into = t.root.position.clone().add(new THREE.Vector3(0, 1.2, 0));
    await this.engine.tween(0.35, (k) => {
      sprite.position.lerpVectors(top, into, k);
      sprite.scale.copy(base).multiplyScalar(1 - k * 0.9);
    });
    this.scene.remove(sprite);
    disposeObject(sprite);
    this.ringFlash(t.root.position.clone(), color);
    this.sparkle(into, color, 10, 2.5);
    this.hopUp(id, 0.5);
    await this.engine.wait(0.5);
  }

  // ── Efeitos (brilhos, anéis, saltos) ────────────────────

  private readonly fx: { obj: THREE.Object3D; vel: THREE.Vector3; life: number; max: number; ring?: number }[] = [];
  private readonly sparkGeo = new THREE.OctahedronGeometry(0.09, 0);

  /** Brilhos que saltam em todas as direções e caem. */
  sparkle(at: THREE.Vector3, color: string, count = 12, speed = 3.5): void {
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(this.sparkGeo, new THREE.MeshBasicMaterial({ color, transparent: true }));
      m.position.copy(at);
      const a = Math.random() * Math.PI * 2;
      const up = 0.4 + Math.random() * 0.9;
      const v = new THREE.Vector3(Math.cos(a), up, Math.sin(a)).normalize().multiplyScalar(speed * (0.5 + Math.random() * 0.6));
      this.scene.add(m);
      this.fx.push({ obj: m, vel: v, life: 0.9 + Math.random() * 0.4, max: 1.3 });
    }
  }

  /** Anel de luz que se abre no chão. */
  ringFlash(at: THREE.Vector3, color: string, size = 2.2): void {
    const geo = new THREE.RingGeometry(0.6, 0.8, 40);
    geo.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, depthWrite: false }));
    m.position.copy(at).setY(at.y + 0.08);
    this.scene.add(m);
    this.fx.push({ obj: m, vel: new THREE.Vector3(), life: 0.6, max: 0.6, ring: size });
  }

  /** Salto rápido no sítio (alegria). */
  hopUp(id: string, height = 0.5): void {
    // Não salta se estiver a andar (o salto estragava a posição do passo).
    if (!['idle', 'cheer', 'jump', 'hurt'].includes(this.token(id).anim)) return;
    const root = this.token(id).root;
    const base = root.position.y;
    void this.engine.tween(0.42, (k) => (root.position.y = base + Math.sin(k * Math.PI) * height));
  }

  /** Animação curta que volta ao repouso — só se a personagem estiver parada (não interrompe a andar). */
  react(id: string, anim: CharacterAnim, seconds: number): void {
    const t = this.token(id);
    if (t.anim !== 'idle' && t.anim !== 'cheer' && t.anim !== 'jump' && t.anim !== 'hurt') return;
    t.setAnim(anim);
    void this.engine.wait(seconds).then(() => {
      if (t.anim === anim) t.setAnim('idle');
    });
  }

  private updateFx(dt: number): void {
    for (let i = this.fx.length - 1; i >= 0; i--) {
      const f = this.fx[i]!;
      f.life -= dt;
      const mat = (f.obj as THREE.Mesh).material as THREE.MeshBasicMaterial;
      if (f.ring) {
        const k = 1 - f.life / f.max;
        f.obj.scale.setScalar(1 + k * f.ring);
        mat.opacity = 0.9 * (1 - k);
      } else {
        f.vel.y -= 9 * dt;
        f.obj.position.addScaledVector(f.vel, dt);
        f.obj.rotation.x += dt * 8;
        f.obj.rotation.y += dt * 6;
        mat.opacity = Math.min(1, f.life * 2);
      }
      if (f.life <= 0) {
        this.scene.remove(f.obj);
        mat.dispose();
        if (f.ring) (f.obj as THREE.Mesh).geometry.dispose();
        this.fx.splice(i, 1);
      }
    }
  }


  // ── Cruzamentos ─────────────────────────────────────────

  /**
   * Num cruzamento: uma seta grande no chão por cada caminho, aos pés de quem escolhe e na cor
   * dele. A câmara aproxima-se de cima para se verem todas. `selectJunction` realça uma.
   */
  showJunction(seatId: string, fromId: number, color: string, options: { spaceId: number; label: string; lands: SpaceType[]; disabled?: boolean }[]): void {
    for (const a of this.junction?.arrows ?? []) this.dropArrow(a);
    const from = getSpace(this.board, fromId);
    // À altura dos pés (o tampo da casa pode estar levantado pelo terreno).
    const y = this.token(seatId).root.position.y + 0.06;
    // Direção de cada ramo (a casa seguinte; nos túneis, a saída). Setas quase iguais afastam-se.
    const yaws = options.map((o) => {
      const to = getSpace(this.board, o.spaceId);
      return Math.atan2(to.x - from.x, to.z - from.z);
    });
    spreadAngles(yaws, 0.8);
    const r = 2.2; // a cauda começa logo à beira da casa
    const arrows = options.map((o, i): JunctionArrow => {
      const yaw = yaws[i]!;
      const dir = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
      const base = new THREE.Vector3(from.x + dir.x * r, y, from.z + dir.z * r);
      const body = toonUnique(o.disabled ? '#8a8fa3' : color, { emissive: color, emissiveIntensity: 0, transparent: true });
      const rim = new THREE.MeshBasicMaterial({ color: OUTLINE, transparent: true });
      // Seta do Blender (deitada, a apontar para +Z): corpo e contorno à volta.
      const root = blenderModel('tabuleiro', 'seta', { a: body, b: rim });
      root.position.copy(base);
      root.rotation.y = yaw;
      const label = textSprite(o.label, { height: 0.7 });
      label.position.copy(base).addScaledVector(dir, 2.1).setY(y + 0.9);
      const size = Math.min(1.1, 3.3 / o.lands.length);
      const lands = spaceIcons(o.lands, size);
      lands.position.copy(label.position);
      lands.center.y = -0.42 / size; // assenta por cima da legenda, no ecrã
      this.arrows.add(root, label, lands);
      return { spaceId: o.spaceId, root, body, rim, label, labelScale: label.scale.clone(), lands, landsScale: lands.scale.clone(), base, dir, disabled: !!o.disabled };
    });
    this.junction = { token: this.token(seatId), arrows, sel: -1 };
    this.focus(seatId);
    this.followDistance = 0.8;
  }

  /** Realça a seta de um caminho (cursor do comando ou do bot) e vira a personagem para lá. */
  selectJunction(spaceId: number): void {
    const j = this.junction;
    if (!j) return;
    j.sel = j.arrows.findIndex((a) => a.spaceId === spaceId);
    j.arrows.forEach((a, i) => {
      const on = i === j.sel;
      a.rim.color.set(on ? '#ffffff' : OUTLINE);
      a.body.opacity = on ? 1 : a.disabled ? 0.35 : 0.55;
      a.label.material.opacity = on ? 1 : 0.6;
      a.label.scale.copy(a.labelScale).multiplyScalar(on ? 1 : 0.7);
      a.lands.material.opacity = on ? 1 : 0.8;
      a.lands.scale.copy(a.landsScale).multiplyScalar(on ? 1 : 0.7);
      a.label.renderOrder = a.lands.renderOrder = on ? 2 : 1;
    });
    const a = j.arrows[j.sel];
    if (a) j.token.faceTowards(a.base.x + a.dir.x * 3, a.base.z + a.dir.z * 3);
  }

  /** Caminho cuja seta aponta mais perto de uma direção no ecrã (x→direita, y→baixo). */
  junctionTowards(x: number, y: number): number | undefined {
    const want = Math.atan2(y, x);
    let best: number | undefined;
    let bestDiff = Infinity;
    for (const a of this.junction?.arrows ?? []) {
      const p = this.engine.project(a.base);
      const q = this.engine.project(a.base.clone().add(a.dir));
      const d = Math.atan2(q.y - p.y, q.x - p.x) - want;
      const diff = Math.abs(Math.atan2(Math.sin(d), Math.cos(d)));
      if (diff < bestDiff) {
        bestDiff = diff;
        best = a.spaceId;
      }
    }
    return best;
  }

  /** Fecha o cruzamento: a seta escolhida dá um pulo e desaparece com as outras. */
  async clearJunction(): Promise<void> {
    const j = this.junction;
    this.junction = null;
    if (!j) return;
    const picked = j.arrows[j.sel];
    for (const a of j.arrows) if (a !== picked) this.dropArrow(a);
    if (!picked) return;
    const s0 = picked.root.scale.x;
    await this.engine.tween(0.3, (k) => {
      picked.root.scale.setScalar(s0 + k * 0.5);
      picked.body.opacity = picked.rim.opacity = picked.label.material.opacity = picked.lands.material.opacity = 1 - k;
    });
    this.dropArrow(picked);
  }

  private dropArrow(a: JunctionArrow): void {
    this.arrows.remove(a.root, a.label, a.lands);
    disposeObject(a.root);
    disposeObject(a.label);
    disposeObject(a.lands);
  }

  /** Animação das setas do cruzamento: a escolhida pulsa e avança um pouco, "por aqui". */
  private updateJunction(dt: number, time: number): void {
    const j = this.junction;
    if (!j) return;
    const pulse = Math.sin(time * 6);
    j.arrows.forEach((a, i) => {
      const on = i === j.sel;
      const s = on ? 1.2 + pulse * 0.06 : 0.85;
      a.root.scale.setScalar(lerp(a.root.scale.x, s, damp(12, dt)));
      const push = on ? 0.15 + pulse * 0.12 : 0;
      a.root.position.copy(a.base).addScaledVector(a.dir, push);
      a.body.emissiveIntensity = on ? 0.35 + pulse * 0.15 : 0;
    });
  }

  // ── Ciclo ───────────────────────────────────────────────

  update(dt: number, time: number): void {
    this.theme.update(dt, time);
    this.objects.update(dt);
    for (const l of this.mapLabels.children) l.position.y += Math.sin(time * 3 + l.id) * 0.004;
    for (const t of this.tokens.values()) t.update(dt);
    for (const d of this.dice) d.update(dt);
    for (const r of this.orderRolls.values()) for (const d of r.dice) d.update(dt);
    this.updateOcclusion(dt);

    if (this.star.visible) {
      const s = this.star.children[0]!;
      s.rotation.y += dt * 1.6;
      s.position.y = STAR_Y + Math.sin(time * 2) * 0.25;
      (this.starBeam.material as THREE.MeshBasicMaterial).opacity = 0.16 + Math.sin(time * 3) * 0.06;
    }
    this.updateJunction(dt, time);

    for (let i = this.floaters.length - 1; i >= 0; i--) {
      const f = this.floaters[i]!;
      f.life -= dt;
      f.sprite.position.y += f.vy * dt;
      (f.sprite.material as THREE.SpriteMaterial).opacity = Math.min(1, f.life * 2);
      if (f.life <= 0) {
        this.scene.remove(f.sprite);
        disposeObject(f.sprite);
        this.floaters.splice(i, 1);
      }
    }

    if (this.follow) {
      const p = this.follow.root.position;
      const d = this.followDistance;
      if (this.camMode) {
        // Câmara pessoal: atrás da personagem, a olhar para onde ela vai (o ângulo vira suavemente).
        // A lançar, o ângulo fica fixo no sentido do caminho (a personagem está de costas para ele).
        if (this.camMode === 'walk') {
          let dy = this.follow.root.rotation.y - this.camYaw;
          dy = Math.atan2(Math.sin(dy), Math.cos(dy));
          this.camYaw += dy * damp(2.2, dt);
        }
        const fx = Math.sin(this.camYaw);
        const fz = Math.cos(this.camYaw);
        if (this.camMode === 'roll') {
          // Lançar: do lado oposto ao caminho, à frente da cara da personagem, afastada o suficiente para caber o boneco inteiro
          // (dos pés à cabeça, também no salto) e todos os dados (até 3, lado a lado, com o ressalto).
          const g = this.rollGroundY;
          let top = g + HEAD_Y + 1.6;
          let half = 1.2;
          for (const die of this.dice) {
            const dp = die.root.position;
            top = Math.max(top, dp.y + 1.2);
            half = Math.max(half, Math.hypot(dp.x - p.x, dp.z - p.z) + 0.9);
          }
          const bottom = g - 0.15;
          const tanV = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
          const tanH = tanV * this.camera.aspect;
          const midY = (top + bottom) / 2;
          const dist = Math.max(5.2, (((top - bottom) / 2) / tanV) * 1.2, (half / tanH) * 1.25);
          this.camTargetPos.set(p.x - fx * dist + fz * 0.4, midY + dist * 0.12, p.z - fz * dist - fx * 0.4);
          this.camTargetLook.set(p.x, midY, p.z);
        } else {
          // Andar: segue de perto, um pouco mais alta para se ver o caminho.
          this.camTargetPos.set(p.x - fx * 6.2, p.y + 4.6, p.z - fz * 6.2);
          this.camTargetLook.set(p.x + fx * 2.5, p.y + 1, p.z + fz * 2.5);
        }
      } else if (this.closeUpOn) {
        // Grande plano: câmara baixa e perto, de frente para a personagem.
        this.camTargetLook.set(p.x, p.y + 1.5, p.z);
        this.camTargetPos.set(p.x + 0.6, p.y + 2.9, p.z + 5.4);
      } else {
        this.camTargetLook.set(p.x, p.y + 1.2, p.z);
        this.camTargetPos.set(p.x, p.y + 10.5 * d + 1.5, p.z + 13 * d);
      }
    }
    this.updateShots(dt);
    this.updateFx(dt);
    const k = damp(3.2, dt);
    this.camPos.lerp(this.camTargetPos, k);
    this.camLook.lerp(this.camTargetLook, k);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
  }

  dispose(): void {
    for (const t of this.tokens.values()) t.dispose();
    this.clearDice();
    disposeObject(this.scene);
  }

  // ── Mapa: vistas, interruptores, túneis, armadilhas ─────

  /** Enquadra a câmara para ver uma zona inteira (cx, cz, largura, profundidade). */
  private frame(cx: number, cz: number, w: number, d: number, tilt = 0.55): void {
    this.follow = null;
    this.shots = null;
    // Distância para caber a largura e a profundidade, conforme o formato do ecrã.
    const aspect = this.camera.aspect || 16 / 9;
    const half = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    const need = Math.max((d / 2 + 4) * 1.15, (w / 2 + 4) / aspect) / half;
    const h = need / Math.sqrt(1 + tilt * tilt);
    this.camTargetLook.set(cx, 0, cz);
    this.camTargetPos.set(cx, h, cz + h * tilt);
  }

  /** Com o mapa aberto, mudanças de câmara ficam para quando fechar. */
  private deferWhileMap(apply: () => void): boolean {
    if (!this.mapOpen) return false;
    this.afterMap = apply;
    return true;
  }

  /** Mudou a maré / o semáforo: atualiza o cenário. */
  setFlags(flags: Record<string, boolean>): void {
    this.theme.setFlags(flags);
    this.objects.setFlags(flags);
  }

  // ── Objetos interativos (alavancas, portagens, canhões, banco) ──

  /** A personagem puxa a alavanca e a câmara mostra o(s) portão(ões) a mudar. */
  async pullLever(id: string, spaceId: number, flags: Record<string, boolean>): Promise<void> {
    const t = this.token(id);
    t.setAnim('punchRight');
    sound.play('whoosh');
    await this.engine.wait(0.35);
    this.objects.setFlags(flags);
    sound.play('block');
    const levers = this.board.levers.filter((l) => l.spaceId === spaceId);
    const gates = this.board.gates.filter((g) => g.lever && levers.some((l) => l.flag === g.flag));
    await this.engine.wait(0.4);
    const pts = [getSpace(this.board, spaceId), ...gates.map((g) => getSpace(this.board, g.from))];
    const xs = pts.map((p) => p.x);
    const zs = pts.map((p) => p.z);
    this.follow = null;
    this.frame((Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...zs) + Math.max(...zs)) / 2, Math.max(...xs) - Math.min(...xs) + 8, Math.max(...zs) - Math.min(...zs) + 8);
    this.theme.setFlags(flags);
    await this.engine.wait(1.4);
    t.setAnim('idle');
  }

  /** Moeda que voa (KayKit Board Game). */
  private coin(): THREE.Object3D {
    return prop('kaykit-boardgame/coin_gold', { width: 0.56 }) ?? new THREE.Group();
  }

  setBank(amount: number): void {
    this.objects.setBank(amount);
  }

  /** Moedas a voar da personagem para o cofre (depósito) ou do cofre para a personagem. */
  async bankCoins(id: string, amount: number, toBank: boolean): Promise<void> {
    if (!amount) return;
    sound.play(toBank ? 'coinLose' : 'coin');
    const root = this.token(id).root.position;
    const bank = this.objects.bankPosition();
    const n = Math.min(14, amount);
    const flights: Promise<void>[] = [];
    for (let i = 0; i < n; i++) {
      const coin = this.coin();
      coin.rotation.x = Math.PI / 2;
      const a = new THREE.Vector3(root.x, root.y + 1.6, root.z);
      const [from, to] = toBank ? [a, bank] : [bank, a];
      this.scene.add(coin);
      flights.push(
        this.engine
          .tween(0.8, (k) => {
            const kk = Math.min(1, Math.max(0, k * 1.3 - (i / n) * 0.3));
            coin.position.lerpVectors(from, to, kk);
            coin.position.y += Math.sin(kk * Math.PI) * 3;
            coin.rotation.z = kk * 12;
          })
          .then(() => void this.scene.remove(coin)),
      );
    }
    await Promise.all(flights);
  }

  setTollOwner(key: string, ownerName: string | null): void {
    this.objects.setTollOwner(key, ownerName);
  }

  openToll(key: string): void {
    sound.play('coin');
    this.objects.openToll(key);
  }

  /** Canhão/géiser: dispara a personagem num arco alto até `toSpace`. */
  async launch(id: string, fromSpace: number, toSpace: number): Promise<void> {
    const t = this.token(id);
    // Primeiro salta para dentro do canhão (ou para cima do géiser).
    const mouth = this.objects.cannonPosition(fromSpace);
    if (mouth) {
      const p0 = t.root.position.clone();
      t.setAnim('jump');
      t.faceYaw(Math.atan2(mouth.x - p0.x, mouth.z - p0.z), true);
      await this.engine.tween(0.45, (k) => {
        t.root.position.lerpVectors(p0, mouth, k);
        t.root.position.y += Math.sin(k * Math.PI) * 1.6;
      });
      await this.engine.wait(0.25);
    }
    const from = t.root.position.clone();
    const to = getSpace(this.board, toSpace);
    const toPos = new THREE.Vector3(to.x, this.topY(to), to.z);
    this.objects.fire(fromSpace);
    sound.play('firework');
    this.floatTextAt(this.board.theme === 'volcano' ? '💨' : '💥', from.x, from.z);
    t.setAnim('jump');
    this.follow = t;
    this.followDistance = 1.8;
    const dist = from.distanceTo(toPos);
    const h = 10 + dist * 0.25;
    await this.engine.tween(Math.min(3, 1.2 + dist / 30), (k) => {
      t.root.position.lerpVectors(from, toPos, k);
      t.root.position.y += Math.sin(k * Math.PI) * h;
      t.root.rotation.x = k * Math.PI * 4;
    }, ease.inOut);
    t.root.rotation.x = 0;
    t.root.position.copy(toPos);
    sound.play('hit');
    t.setAnim('dizzy');
    this.followDistance = 1;
    await this.engine.wait(0.8);
    t.setAnim('idle');
  }

  /** Derrocada: pedras caem em cima da personagem. */
  async rockfall(id: string): Promise<void> {
    const t = this.token(id);
    const p = t.root.position.clone();
    const rocks: THREE.Object3D[] = [];
    for (let i = 0; i < 5; i++) {
      // Pedras do pack (KayKit Forest) quando o tema as tem; senão, a pedra do Blender.
      const pack = pickProp(PROPS.rocks, Math.random(), { height: 0.6 + Math.random() * 0.5 });
      const r = pack ?? blenderModel('extras', 'pedra_lava', { a: toon('#6b5a4a') });
      if (!pack) r.scale.setScalar(0.35 + Math.random() * 0.3);
      r.position.set(p.x + (Math.random() - 0.5) * 2, p.y + 10 + i * 1.5, p.z + (Math.random() - 0.5) * 2);
      this.scene.add(r);
      rocks.push(r);
    }
    const y0 = rocks.map((r) => r.position.y);
    sound.play('whoosh');
    await this.engine.tween(0.9, (k) => {
      rocks.forEach((r, i) => {
        r.position.y = Math.max(p.y + 0.3, y0[i]! - k * k * 18);
        r.rotation.x = k * 6 + i;
      });
    });
    sound.play('hit');
    t.setAnim('hurt');
    await this.engine.wait(0.7);
    await this.engine.tween(0.4, (k) => rocks.forEach((r) => r.scale.setScalar(Math.max(0.01, 1 - k))));
    for (const r of rocks) {
      this.scene.remove(r);
      disposeObject(r);
    }
  }

  /** Baú do tesouro que aparece à frente da personagem e se abre. */
  async openChest(id: string, result: string): Promise<void> {
    const t = this.token(id);
    const p = t.root.position.clone();
    const chest = prop('kaykit-dungeon/chest_gold', { width: 1.4 }) ?? new THREE.Group();
    const yaw = this.cameraYawTo(p.x, p.z);
    chest.position.set(p.x + Math.sin(yaw) * 1.6, p.y, p.z + Math.cos(yaw) * 1.6);
    chest.rotation.y = yaw;
    this.scene.add(chest);
    chest.scale.setScalar(0.01);
    await this.engine.tween(0.4, (k) => chest.scale.setScalar(Math.max(0.01, k)), ease.backOut);
    await this.engine.wait(0.3);
    sound.play('bell');
    await this.engine.tween(0.25, (k) => (chest.position.y = p.y + Math.sin(k * Math.PI) * 0.6));
    this.floatTextAt(result, chest.position.x, chest.position.z);
    await this.engine.wait(1);
    await this.engine.tween(0.3, (k) => chest.scale.setScalar(Math.max(0.01, 1 - k)));
    this.scene.remove(chest);
  }


  /** Efeito da roda gigante a girar (só no parque). */
  spinWheel(): void {
    this.theme.spinWheel?.();
  }

  /**
   * Vista do mapa inteiro: estrela, lojas, túneis e nomes dos jogadores.
   * `on = false` volta à câmara anterior.
   */
  showMap(on: boolean, players: { id: string; name: string }[] = []): void {
    for (const l of [...this.mapLabels.children]) {
      this.mapLabels.remove(l);
      disposeObject(l);
    }
    if (!on) {
      this.mapOpen = false;
      const pending = this.afterMap;
      this.afterMap = null;
      if (pending) pending();
      else if (this.followBeforeMap) this.follow = this.followBeforeMap;
      this.followBeforeMap = null;
      return;
    }
    this.followBeforeMap = this.follow;
    const { minX, maxX, minZ, maxZ } = this.theme.bounds;
    this.frame((minX + maxX) / 2, (minZ + maxZ) / 2, maxX - minX, maxZ - minZ, 0.35);
    this.mapOpen = true;
    const label = (text: string, x: number, z: number, y: number, h = 1.6, color = '#ffffff') => {
      const s = textSprite(text, { height: h, color });
      s.position.set(x, y, z);
      this.mapLabels.add(s);
    };
    const star = getSpace(this.board, this.starSpaceId);
    label('⭐', star.x, star.z, 7, 5, '#ffd23f');
    for (const shop of this.board.shops) {
      const s = getSpace(this.board, shop.spaceId);
      label(`🛒 ${shop.name}`, s.x, s.z, 6, 2.4, '#7dffe9');
    }
    for (const t of this.board.tunnels) {
      const s = getSpace(this.board, t.from);
      const icon = { metro: 'Ⓜ️', cave: '🕳️', cart: '🛤️', elevator: '🛗', coaster: '🎢' }[t.kind];
      label(icon, s.x, s.z, 5 + (s.y ?? 0), 2.6);
    }
    for (const l of this.board.levers) {
      const s = getSpace(this.board, l.spaceId);
      label('🎚️', s.x, s.z, 5 + (s.y ?? 0), 2.4);
    }
    for (const c of this.board.cannons) {
      const s = getSpace(this.board, c.spaceId);
      label(this.board.theme === 'volcano' ? '💨' : '💥', s.x, s.z, 5 + (s.y ?? 0), 2.4);
    }
    for (const t of this.board.tolls) {
      const s = getSpace(this.board, t.from);
      label(`💰${t.cost}`, s.x, s.z, 5 + (s.y ?? 0), 2);
    }
    for (const [i, p] of players.entries()) {
      const r = this.token(p.id).root.position;
      label(p.name, r.x, r.z, 5 + (i % 3) * 1.6, 2.3, '#ffffff');
    }
  }

  /**
   * Viagem por túnel/metro: a personagem mergulha na entrada e a câmara segue o percurso por
   * baixo do chão (rasto de terra na gruta, luzes do comboio no metro) até sair do outro lado.
   */
  async travelTunnel(id: string, toSpace: number, kind: 'cave' | 'metro' | 'cart' | 'elevator' | 'coaster'): Promise<void> {
    if (kind === 'cart' || kind === 'coaster' || kind === 'elevator') return this.ride(id, toSpace, kind);
    sound.play('whoosh');
    const t = this.token(id);
    const to = getSpace(this.board, toSpace);
    const from = t.root.position.clone();
    const toPos = new THREE.Vector3(to.x, this.topY(to), to.z);
    const metro = kind === 'metro';
    const color = metro ? '#7dffe9' : '#8a6a4a';
    t.faceYaw(Math.atan2(toPos.x - from.x, toPos.z - from.z), true);
    // Mergulha: salto pequeno e afunda a encolher.
    t.setAnim('jump');
    await this.engine.tween(0.5, (k) => {
      t.root.position.y = from.y + Math.sin(k * Math.PI) * 0.8 - k * k * 2.5;
      t.root.scale.setScalar(1 - k * 0.7);
    });
    this.ringFlash(from, color);
    this.sparkle(from.clone().setY(from.y + 0.3), color, 10, 2.5);
    t.root.visible = false;
    // Marcador que corre por baixo do chão (a câmara segue a personagem invisível).
    const marker = textSprite(metro ? '🚇' : '🕳️', { height: 1.3, inWorld: true });
    this.scene.add(marker);
    this.follow = t;
    this.followDistance = 1.4;
    const dist = from.distanceTo(toPos);
    let trail = 0;
    await this.engine.tween(Math.min(3.2, 1 + dist / 16), (k) => {
      const p = from.clone().lerp(toPos, k);
      t.root.position.copy(p).setY(p.y - 1);
      marker.position.copy(p).setY(p.y + 0.9 + Math.abs(Math.sin(k * Math.PI * 6)) * 0.25);
      // Rasto: anéis no chão de tantos em tantos metros.
      const d = k * dist;
      if (d - trail > 2.2) {
        trail = d;
        this.ringFlash(p, color, 1.2);
      }
    }, ease.inOut);
    this.scene.remove(marker);
    disposeObject(marker);
    // Sai do outro lado com um salto.
    t.root.visible = true;
    t.root.position.set(toPos.x, toPos.y - 2, toPos.z);
    this.ringFlash(toPos, color);
    this.sparkle(toPos.clone().setY(toPos.y + 0.3), color, 12, 3);
    sound.play('pop');
    await this.engine.tween(0.5, (k) => {
      t.root.position.y = toPos.y - 2 * (1 - k) + Math.sin(k * Math.PI) * 1.2;
      t.root.scale.setScalar(0.3 + k * 0.7);
    }, ease.out);
    t.root.position.copy(toPos);
    t.root.scale.setScalar(1);
    this.followDistance = 1;
    t.setAnim('idle');
  }

  /**
   * Viagem visível ao longo de uma curva: teleférico/elevador (castelo), vagoneta (vulcão) ou
   * montanha-russa (parque). O veículo aparece, a personagem salta lá para dentro, fecha-se a
   * porta/barra, vai (com a câmara atrás) e no fim salta para a casa de chegada.
   */
  private async ride(id: string, toSpace: number, kind: RideKind): Promise<void> {
    const t = this.token(id);
    const fromPos = t.root.position.clone();
    const to = getSpace(this.board, toSpace);
    const toPos = new THREE.Vector3(to.x, this.topY(to), to.z);
    const curve = rideCurve(fromPos, toPos, kind);
    const v = rideVehicle(kind);
    const lift = kind === 'elevator';
    const flatYaw = Math.atan2(toPos.x - fromPos.x, toPos.z - fromPos.z);
    const cableY = lift ? Math.max(fromPos.y, toPos.y) + ELEVATOR_RISE + CABLE_ABOVE : undefined;
    // O veículo vira-se para onde vai (o elevador fica sempre na horizontal).
    let yaw = flatYaw;
    const place = (p: THREE.Vector3, k: number) => {
      v.root.position.copy(p);
      if (lift) {
        v.root.rotation.set(0, flatYaw, v.root.rotation.z);
        return;
      }
      const dir = curve.getPointAt(Math.min(1, k + 0.01)).sub(curve.getPointAt(Math.max(0, k - 0.01)));
      if (dir.lengthSq() < 1e-8) return;
      yaw = Math.atan2(dir.x, dir.z);
      v.root.lookAt(p.clone().add(dir));
    };
    const seatAt = () => t.root.position.copy(v.root.position).setY(v.root.position.y + v.seat);
    place(fromPos, 0);
    v.setOpen(1);
    v.root.scale.setScalar(0.01);
    this.scene.add(v.root);
    this.follow = t;
    this.followDistance = kind === 'coaster' ? 1.7 : lift ? 1.6 : 1.3;
    sound.play('pop');
    this.ringFlash(fromPos, lift ? '#c9a227' : kind === 'cart' ? '#ffa53a' : '#ff3b5c');
    await this.engine.tween(0.35, (k) => v.root.scale.setScalar(Math.max(0.01, k)), ease.backOut);
    v.update(0, 0, cableY);
    // Salta para dentro e fecha-se.
    t.faceYaw(flatYaw, true);
    t.setAnim('jump');
    await this.engine.tween(0.35, (k) => (t.root.position.y = fromPos.y + Math.sin(k * Math.PI) * 0.9 + k * v.seat));
    seatAt();
    t.setAnim(kind === 'coaster' ? 'cheer' : 'idle');
    this.floatTextAt(kind === 'coaster' ? '🎢' : kind === 'cart' ? '🛤️' : '🛗', fromPos.x, fromPos.z);
    await this.engine.tween(0.3, (k) => v.setOpen(1 - k));
    sound.play(lift ? 'bell' : kind === 'cart' ? 'roll' : 'go');
    // A viagem: mais longa quanto maior o percurso; arranca e trava devagar.
    const len = curve.getLength();
    const duration = lift ? Math.min(7, Math.max(2.8, 1.4 + len / 10)) : Math.min(kind === 'coaster' ? 6 : 5, 1.4 + len / 12);
    let prevK = 0;
    let time = 0;
    let last = performance.now();
    let cheered = false;
    await this.engine.tween(duration, (k) => {
      const now = performance.now();
      const dt = Math.max(1e-3, (now - last) / 1000);
      last = now;
      time += dt;
      const speed = ((k - prevK) * len) / dt;
      prevK = k;
      const p = curve.getPointAt(k);
      place(p, k);
      v.update(time, speed, cableY);
      seatAt();
      if (!lift) t.faceYaw(yaw, true);
      // No ponto mais alto da montanha-russa, braços no ar e grito.
      if (kind === 'coaster' && !cheered && k > 0.45) {
        cheered = true;
        sound.play('cheer');
      }
    }, ease.inOut);
    place(toPos, 1);
    v.update(time, 0, cableY);
    seatAt();
    // Abre-se e salta para a casa.
    sound.play(lift ? 'bell' : 'step');
    await this.engine.tween(0.3, (k) => v.setOpen(k));
    t.setAnim('jump');
    await this.engine.tween(0.35, (k) => (t.root.position.y = toPos.y + v.seat * (1 - k) + Math.sin(k * Math.PI) * 0.9));
    t.root.position.copy(toPos);
    t.setAnim('idle');
    this.ringFlash(toPos, '#ffffff', 1.6);
    await this.engine.tween(0.3, (k) => v.root.scale.setScalar(Math.max(0.01, 1 - k)));
    this.scene.remove(v.root);
    disposeObject(v.root);
    this.followDistance = 1;
  }

  /** Armadilhas no tabuleiro (casa → dono). */
  setTraps(traps: Record<number, string>): void {
    for (const [id, sprite] of this.trapSprites) {
      if (!traps[id]) {
        sprite.removeFromParent();
        disposeObject(sprite);
        this.trapSprites.delete(id);
      }
    }
    for (const key of Object.keys(traps)) {
      const id = Number(key);
      if (this.trapSprites.has(id)) continue;
      const trap = blenderModel('tabuleiro', 'armadilha');
      // Presa à casa: inclina com ela.
      trap.position.set(0.55, 0.22, 0.55);
      trap.rotation.y = Math.random() * Math.PI * 2;
      this.tiles.get(id)!.add(trap);
      this.trapSprites.set(id, trap);
      // Aparece a saltar do chão.
      trap.scale.setScalar(0.01);
      void this.engine.tween(0.35, (k) => trap.scale.setScalar(Math.max(0.01, k)), ease.backOut);
    }
  }

  /** Moedas a saltar de (perda) ou para (ganho) uma personagem. */
  coinBurst(id: string, amount: number): void {
    if (amount) sound.play(amount > 0 ? 'coin' : 'coinLose');
    const root = this.token(id).root;
    if (amount) {
      const feet = root.position.clone();
      if (amount > 0) {
        // Ganhar: salto de alegria, anel dourado aos pés e brilhos.
        this.react(id, amount >= 5 ? 'cheer' : 'jump', 0.9);
        this.hopUp(id, amount >= 5 ? 0.7 : 0.4);
        this.ringFlash(feet, '#ffd23f');
        this.sparkle(feet.clone().setY(feet.y + 1.4), '#ffd23f', Math.min(18, 6 + amount));
      } else {
        // Perder: encolhe-se e as moedas saltam para o chão.
        this.react(id, 'hurt', 0.8);
        this.ringFlash(feet, '#ff5a5f');
      }
    }
    const n = Math.min(12, Math.abs(amount));
    const gain = amount > 0;
    for (let i = 0; i < n; i++) {
      const coin = this.coin();
      coin.rotation.x = Math.PI / 2;
      const a = (i / n) * Math.PI * 2;
      const far = new THREE.Vector3(root.position.x + Math.cos(a) * 2.2, root.position.y + 0.5, root.position.z + Math.sin(a) * 2.2);
      const near = new THREE.Vector3(root.position.x, root.position.y + 1.6, root.position.z);
      const [from, to] = gain ? [far, near] : [near, far];
      coin.position.copy(from);
      this.scene.add(coin);
      void this.engine
        .tween(0.55 + i * 0.03, (k) => {
          coin.position.lerpVectors(from, to, k);
          coin.position.y += Math.sin(k * Math.PI) * 2;
          coin.rotation.z = k * 10;
          coin.scale.setScalar(gain ? 1 - k * 0.5 : 1);
        })
        .then(async () => {
          if (!gain) {
            // A moeda perdida ressalta no chão e desaparece.
            const y0 = coin.position.y;
            await this.engine.tween(0.45, (k) => {
              coin.position.y = Math.max(root.position.y + 0.05, y0 - k * 1.2) + Math.abs(Math.sin(k * Math.PI * 2)) * 0.5 * (1 - k);
              coin.scale.setScalar(1 - k);
            });
          }
          this.scene.remove(coin);
        });
    }
  }

  private floatTextAt(text: string, x: number, z: number): void {
    const sprite = textSprite(text, { height: 1.2, number: true });
    sprite.position.set(x, 2.5, z);
    this.scene.add(sprite);
    this.floaters.push({ sprite, life: 1.2, vy: 1.2 });
  }


  // ── Construção do cenário ───────────────────────────────

  /**
   * Nada de decoração em cima das casas nem dos bonecos: cada modelo de cenário (árvores,
   * pedras, prédios, tendas…) cuja base fique a menos de 1,4 m do centro de uma casa é
   * empurrado para fora; se não couber, fica escondido. Terreno, água e caminhos não contam.
   */
  private declutter(root: THREE.Object3D): void {
    const CLEAR = 1.4;
    root.updateMatrixWorld(true);
    const all: THREE.Object3D[] = [];
    root.traverse((o) => {
      if (o !== root && (o.userData.prop || o.userData.deco)) all.push(o);
    });
    // Dentro de outro da lista = algum dos pais está na lista (sobe pelos pais em vez de procurar em todos).
    const inAll = new Set(all);
    const isInside = (o: THREE.Object3D) => {
      for (let p = o.parent; p && p !== root; p = p.parent) if (inAll.has(p)) return true;
      return false;
    };
    const targets = all.filter((o) => !isInside(o));
    const box = new THREE.Box3();
    const overlap = (): { push: THREE.Vector2; need: number } | null => {
      let best: { push: THREE.Vector2; need: number } | null = null;
      for (const s of this.board.spaces) {
        const sy = s.y ?? 0;
        if (box.max.y < sy + 0.3 || box.min.y > sy + 3) continue; // outro andar
        const dx = Math.max(box.min.x - s.x, 0, s.x - box.max.x);
        const dz = Math.max(box.min.z - s.z, 0, s.z - box.max.z);
        const d = Math.hypot(dx, dz);
        if (d >= CLEAR) continue;
        const need = CLEAR - d + 0.15;
        if (best && best.need >= need) continue;
        const cx = (box.min.x + box.max.x) / 2 - s.x;
        const cz = (box.min.z + box.max.z) / 2 - s.z;
        const push = new THREE.Vector2(cx, cz);
        if (push.lengthSq() < 1e-4) push.set(1, 0);
        best = { push: push.normalize(), need };
      }
      return best;
    };
    this.occluders = targets;
    let moved = 0;
    let hidden = 0;
    for (const o of targets) {
      box.setFromObject(o);
      if (box.isEmpty() || box.max.y - box.min.y < 0.4) continue;
      if (box.max.x - box.min.x > 14 || box.max.z - box.min.z > 14) continue; // montanhas, recintos…
      let hit = overlap();
      for (let i = 0; hit && i < 4; i++) {
        const wp = o.getWorldPosition(new THREE.Vector3());
        wp.x += hit.push.x * hit.need;
        wp.z += hit.push.y * hit.need;
        o.position.copy(o.parent!.worldToLocal(wp));
        o.updateMatrixWorld(true);
        box.setFromObject(o);
        hit = overlap();
        moved++;
      }
      if (hit) {
        o.visible = false;
        hidden++;
      }
    }
    if (import.meta.env.DEV && (moved || hidden)) console.info(`Cenário arrumado: ${moved} empurrões, ${hidden} escondidos`);
    root.updateMatrixWorld(true);
    this.occluderBoxes = this.occluders.map((o) => new THREE.Box3().setFromObject(o));
    // Encolhidas um pouco (as copas não são caixas cheias): feitas uma vez, não a cada verificação.
    this.occluderInner = this.occluderBoxes.map((b) => b.clone().expandByScalar(-0.25));
  }

  // ── Cenário à frente das personagens ───────────────────
  private occluders: THREE.Object3D[] = [];
  private occluderBoxes: THREE.Box3[] = [];
  private occluderInner: THREE.Box3[] = [];
  /** Opacidade atual de cada objeto do cenário que está (ou esteve) à frente de alguém. */
  private readonly fading = new Map<THREE.Object3D, number>();
  private occlusionTimer = 0;
  private occluding = new Set<THREE.Object3D>();

  /**
   * Árvores e adereços que ficam entre a câmara e uma personagem ficam transparentes
   * (e voltam ao normal quando deixam de tapar).
   */
  private updateOcclusion(dt: number): void {
    this.occlusionTimer -= dt;
    if (this.occlusionTimer <= 0) {
      this.occlusionTimer = 0.12;
      this.occluding = new Set();
      const ray = new THREE.Ray();
      const head = new THREE.Vector3();
      const hit = new THREE.Vector3();
      const watched = [...this.tokens.values()].filter((t) => t.root.visible).map((t) => t.root.position);
      if (this.shots?.subject) watched.push(this.shots.subject);
      for (const p of watched) {
        for (const h of [0.6, 1.6, 2.9]) { // pés, cabeça e dados por cima da cabeça
          head.copy(p).setY(p.y + h);
          const dist = this.camera.position.distanceTo(head);
          ray.origin.copy(this.camera.position);
          ray.direction.copy(head).sub(this.camera.position).normalize();
          this.occluderInner.forEach((b, i) => {
            const o = this.occluders[i]!;
            if (!o.visible || this.occluding.has(o)) return;
            if (ray.intersectBox(b, hit) && hit.distanceTo(this.camera.position) < dist - 0.6) this.occluding.add(o);
          });
        }
      }
      // Copas e adereços colados à própria câmara (ficavam a encher um canto do ecrã).
      this.occluderBoxes.forEach((box, i) => {
        const o = this.occluders[i]!;
        if (o.visible && box.distanceToPoint(this.camera.position) < 1.6) this.occluding.add(o);
      });
      for (const o of this.occluding) if (!this.fading.has(o)) this.fading.set(o, 1);
      this.fadeTokensNearCamera();
    }
    for (const [o, op] of this.fading) {
      const target = this.occluding.has(o) ? 0.28 : 1;
      const next = op + (target - op) * Math.min(1, dt * 8);
      const done = target === 1 && next > 0.98;
      this.setOpacity(o, done ? 1 : next);
      if (done) this.fading.delete(o);
      else this.fading.set(o, next);
    }
  }

  /** Outras personagens coladas à câmara ou entre ela e quem joga: ficam transparentes (a cabeça enchia o ecrã). */
  private readonly fadedNear = new Set<string>();
  private fadeTokensNearCamera(): void {
    const cam = this.camera.position;
    const f = this.follow;
    const target = f ? f.root.position.clone().setY(f.root.position.y + 1.2) : null;
    const ray = new THREE.Ray();
    const sphere = new THREE.Sphere(new THREE.Vector3(), 0.75);
    if (target) ray.set(cam, target.clone().sub(cam).normalize());
    const along = target ? cam.distanceTo(target) : 0;
    for (const [id, t] of this.tokens) {
      if (t === f || this.hiddenForRoll.has(id)) continue;
      sphere.center.copy(t.root.position).setY(t.root.position.y + 1);
      const near = sphere.center.distanceTo(cam) < 3.4;
      // Raio largo (1,5): na partida a fila de personagens tapa o fundo do ecrã sem tocar no raio estreito.
      const between = !!target && ray.distanceToPoint(sphere.center) < 1.5 && sphere.center.distanceTo(cam) < along - 0.5;
      const want = near || between;
      if (want === this.fadedNear.has(id)) continue;
      t.setFaded(want);
      if (want) this.fadedNear.add(id);
      else this.fadedNear.delete(id);
    }
  }

  private setOpacity(o: THREE.Object3D, opacity: number): void {
    o.traverse((c) => {
      const m = c as THREE.Mesh;
      if (!m.isMesh) return;
      // Material próprio (os materiais são partilhados entre adereços): guarda o original para repor.
      if (!m.userData.fadeOriginal) {
        if (opacity >= 1) return;
        m.userData.fadeOriginal = m.material;
        m.material = Array.isArray(m.material) ? m.material.map((x) => x.clone()) : m.material.clone();
      }
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      if (opacity >= 1) {
        for (const x of mats) x.dispose();
        m.material = m.userData.fadeOriginal as THREE.Material;
        delete m.userData.fadeOriginal;
        return;
      }
      for (const x of mats) {
        x.transparent = true;
        x.opacity = opacity;
        x.depthWrite = false;
      }
    });
  }

  private buildSpaces(): void {
    for (const s of this.board.spaces) {
      const tile = spaceTile(s.type);
      tile.position.set(s.x, s.y ?? 0, s.z);
      if (s.type === 'start') tile.scale.set(START_SCALE, 1, START_SCALE);
      this.scene.add(tile);
      this.tiles.set(s.id, tile);
    }
    if (!this.theme.ground) this.objects.placeSigns(this.theme.group);
    void this.theme.ground?.then((g) => {
      if (!g) return;
      this.seatSpaces(g);
      this.objects.placeSigns(g.parent!);
    });
  }

  /** Altura do tampo da casa `s` no ponto (x, z) (inclinado como o terreno). */
  private topY(s: Space, x = s.x, z = s.z): number {
    const t = this.tilts.get(s.id);
    const y = s.y ?? 0;
    if (!t) return y + TILE_TOP;
    return y + t.lift + (TILE_TOP - t.n.x * (x - s.x) - t.n.z * (z - s.z)) / t.n.y;
  }

  /**
   * Assenta as casas no terreno do Blender: cada uma fica com a inclinação do chão debaixo dela
   * (o plano que melhor passa pelos vértices) e sobe o que for preciso para nenhum bocado ficar
   * enterrado (onde o caminho muda de declive o chão dobra). Quem já lá está acompanha a casa.
   */
  private seatSpaces(ground: THREE.Mesh): void {
    const pos = ground.geometry.attributes.position!;
    ground.updateWorldMatrix(true, false);
    const verts = Array.from({ length: pos.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(ground.matrixWorld));
    const up = new THREE.Vector3(0, 1, 0);
    this.objects.seat(ground);
    for (const s of this.board.spaces) {
      if (s.zone === 'bridge') continue; // assenta nas tábuas, não na praia que está por baixo
      const reach = tileRadius(s.type) * 1.06; // borda de baixo do corpo
      const o = new THREE.Vector3(s.x, s.y ?? 0, s.z);
      // Só o chão à altura da casa (não o fundo do mar debaixo das pontes).
      const pts = verts.filter((v) => Math.abs(v.x - o.x) < reach && Math.abs(v.z - o.z) < reach && Math.hypot(v.x - o.x, v.z - o.z) < reach && Math.abs(v.y - o.y) < 1);
      if (pts.length < 4) continue;
      // Mínimos quadrados: plano y = a + b·x + c·z, com normal (−b, 1, −c).
      const m = pts.reduce((acc, v) => acc.add(v), new THREE.Vector3()).divideScalar(pts.length);
      let xx = 0;
      let zz = 0;
      let xz = 0;
      let xy = 0;
      let zy = 0;
      for (const v of pts) {
        const dx = v.x - m.x;
        const dy = v.y - m.y;
        const dz = v.z - m.z;
        xx += dx * dx;
        zz += dz * dz;
        xz += dx * dz;
        xy += dx * dy;
        zy += dz * dy;
      }
      const det = xx * zz - xz * xz;
      if (det < 1e-6) continue;
      const n = new THREE.Vector3(-(xy * zz - zy * xz) / det, 1, -(zy * xx - xy * xz) / det).normalize();
      const lift = Math.max(0, ...pts.map((v) => v.clone().sub(o).dot(n))) / n.y;
      const tile = this.tiles.get(s.id)!;
      tile.quaternion.setFromUnitVectors(up, n);
      tile.position.y = o.y + lift;
      this.tilts.set(s.id, { n, lift });
    }
    for (const t of this.tokens.values()) {
      const p = t.root.position;
      const s = this.board.spaces.find((sp) => Math.hypot(sp.x - p.x, sp.z - p.z) < tileRadius(sp.type));
      if (s) p.y = this.topY(s, p.x, p.z);
    }
  }
}
