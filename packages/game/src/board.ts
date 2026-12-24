/**
 * Tabuleiros: grafo dirigido de casas. Cada casa conhece as seguintes (`next`);
 * mais do que uma = cruzamento onde o jogador escolhe o caminho.
 *
 * Extras por mapa:
 *  - **Túneis/metro**: ligações especiais entre duas casas longe uma da outra
 *    (contam como 1 passo; podem custar moedas).
 *  - **Portões**: ligações que só estão abertas conforme um "interruptor" do
 *    mapa (maré alta/baixa, semáforo verde/vermelho…), mudado pela mecânica do mapa.
 *  - **Lojas**: casas onde se compram itens ao passar.
 *  - **Alavancas**: casas que, ao passar, deixam puxar uma alavanca que abre um
 *    caminho e fecha outro (interruptor do mapa controlado pelos jogadores).
 *  - **Portagens**: caminhos pagos; o dinheiro vai para quem pagou antes (que
 *    passa a ser o "dono" até alguém pagar a seguir).
 *  - **Canhões**: casas que disparam quem lá para para outra zona do mapa.
 *  - **Banco**: quem passa deposita moedas; quem lá para leva o cofre todo.
 *  - **Eventos por zona**: a casa "?" faz coisas diferentes conforme a zona.
 */
import { boardFromLayout } from './layout';
import { LAYOUTS } from './maps';
import { createRng, type Rng } from './rng';

export type SpaceType =
  | 'start'
  | 'blue'
  | 'red'
  | 'lucky'
  | 'unlucky'
  | 'event'
  | 'shop'
  | 'item'
  | 'vs'
  | 'villain'
  | 'bank'
  | 'cannon'
  | 'lever';

export type ShopKind = 'geral' | 'barata' | 'luxo' | 'ultimo';

export interface Space {
  id: number;
  type: SpaceType;
  /** Posição no plano (unidades 3D; y é para cima). */
  x: number;
  z: number;
  next: number[];
  /** Pode receber a estrela. */
  starCandidate: boolean;
  /** Zona do mapa (para o cenário: 'bridge', 'beach', 'avenue'…). */
  zone?: string;
  /** Loja nesta casa. */
  shopId?: string;
  /** Altura (andares do castelo, rampas). Por omissão 0. */
  y?: number;
}

export interface ShopDef {
  id: string;
  name: string;
  kind: ShopKind;
  spaceId: number;
}

export interface Tunnel {
  from: number;
  to: number;
  kind: 'cave' | 'metro' | 'cart' | 'elevator' | 'coaster';
  /** Moedas para usar. */
  cost: number;
  name: string;
}

export interface Gate {
  from: number;
  to: number;
  /** Interruptor do mapa que controla este portão. */
  flag: string;
  /** Aberto quando o interruptor tem este valor. */
  openWhen: boolean;
  name: string;
  /** Controlado por uma alavanca dos jogadores (e não pela mecânica do mapa). */
  lever?: boolean;
}

/** Alavanca numa casa: quem passa pode trocar o interruptor `flag`. */
export interface Lever {
  spaceId: number;
  flag: string;
  name: string;
  /** O que acontece quando o interruptor fica true / false (para mostrar no ecrã). */
  onText: string;
  offText: string;
}

/** Caminho pago (a ligação `from → to`). */
export interface Toll {
  from: number;
  to: number;
  cost: number;
  name: string;
}

/** Canhão: dispara quem para em `spaceId` para uma das casas `targets`. */
export interface Cannon {
  spaceId: number;
  targets: number[];
  name: string;
}

export type BoardMechanic = 'tide' | 'traffic' | 'eruption' | 'doors' | 'wheel';
export type EventKind = 'tornado' | 'taxi' | 'minecart' | 'ghost' | 'chest' | 'rockfall';

export interface Board {
  id: string;
  name: string;
  description: string;
  theme: 'island' | 'city' | 'volcano' | 'castle' | 'park';
  spaces: Space[];
  startId: number;
  shops: ShopDef[];
  tunnels: Tunnel[];
  gates: Gate[];
  mechanic: BoardMechanic | null;
  /** Valores iniciais dos interruptores. */
  initialFlags: Record<string, boolean>;
  /** O que faz a casa de evento neste mapa. */
  eventKind: EventKind;
  /** Casas da roda gigante, pela ordem em que giram (só no parque). */
  wheel?: number[];
  levers: Lever[];
  tolls: Toll[];
  cannons: Cannon[];
  /** Nome do banco (se o mapa tiver casas de banco). */
  bankName?: string;
  /** A casa "?" desta zona faz este evento em vez do `eventKind` do mapa. */
  zoneEvents: Record<string, EventKind>;
  /** Planaltos (ilhotas sobre rochas) que o cenário desenha por baixo das casas: centro, raio e altura. */
  plateaus?: { x: number; z: number; r: number; y: number }[];
  /** Montanhas em cone (centro, raio da base e altura) onde os caminhos sobem: o cenário desenha-as. */
  mountains?: { x: number; z: number; r: number; h: number }[];
  /** Cenário feito no Blender (.glb, em apps/web/public): substitui o cenário feito em código. */
  scenery?: string;
}

export function getSpace(board: Board, id: number): Space {
  const s = board.spaces[id];
  if (!s) throw new Error(`Casa inexistente: ${id}`);
  return s;
}

export function tunnelBetween(board: Board, from: number, to: number): Tunnel | undefined {
  return board.tunnels.find((t) => t.from === from && t.to === to);
}

export function tollBetween(board: Board, from: number, to: number): Toll | undefined {
  return board.tolls.find((t) => t.from === from && t.to === to);
}

export function leverAt(board: Board, spaceId: number): Lever | undefined {
  return board.levers.find((l) => l.spaceId === spaceId);
}

export function cannonAt(board: Board, spaceId: number): Cannon | undefined {
  return board.cannons.find((c) => c.spaceId === spaceId);
}

/** Que evento faz a casa "?" nesta casa (zona primeiro, depois o mapa). */
export function eventKindAt(board: Board, spaceId: number): EventKind {
  return board.zoneEvents[getSpace(board, spaceId).zone ?? ''] ?? board.eventKind;
}

/** Casas seguintes a que se pode ir agora (portões fechados ficam de fora). */
export function openNext(board: Board, flags: Record<string, boolean>, spaceId: number): number[] {
  const s = getSpace(board, spaceId);
  const open = s.next.filter((to) => {
    const gate = board.gates.find((g) => g.from === spaceId && g.to === to);
    return !gate || (flags[gate.flag] ?? false) === gate.openWhen;
  });
  return open.length ? open : s.next.slice(0, 1); // nunca fica preso
}

/** Casas anteriores (para recuar). */
export function previousOf(board: Board, spaceId: number): number[] {
  return board.spaces.filter((s) => s.next.includes(spaceId) && !tunnelBetween(board, s.id, spaceId)).map((s) => s.id);
}

/**
 * Distância (nº de passos) de cada casa até `target`, seguindo o sentido do
 * tabuleiro. Com `flags`, ignora portões fechados.
 */
export function distancesTo(board: Board, target: number, flags?: Record<string, boolean>): Map<number, number> {
  const reverse = new Map<number, number[]>();
  for (const s of board.spaces) {
    const nexts = flags ? openNext(board, flags, s.id) : s.next;
    for (const n of nexts) {
      if (!reverse.has(n)) reverse.set(n, []);
      reverse.get(n)!.push(s.id);
    }
  }
  const dist = new Map<number, number>([[target, 0]]);
  const queue = [target];
  while (queue.length) {
    const cur = queue.shift()!;
    for (const prev of reverse.get(cur) ?? []) {
      if (dist.has(prev)) continue;
      dist.set(prev, dist.get(cur)! + 1);
      queue.push(prev);
    }
  }
  return dist;
}

/** Casas onde se pode parar a andar `steps` casas a partir de `from` (várias, se houver mais cruzamentos pelo caminho). */
export function landingsFrom(board: Board, flags: Record<string, boolean>, from: number, steps: number): number[] {
  let at = new Set([from]);
  for (let i = 0; i < steps; i++) at = new Set([...at].flatMap((id) => openNext(board, flags, id)));
  return [...at];
}

// ── Construtor de mapas ───────────────────────────────────

type Point = { x: number; z: number };

/** Reamostra uma curva em `count` pontos igualmente espaçados (sem as pontas, se `includeEnds` = false). */
function resample(curve: (t: number) => Point, count: number, includeEnds: boolean): Point[] {
  const N = 800;
  const samples: Point[] = [];
  for (let i = 0; i <= N; i++) samples.push(curve(i / N));
  const cumulative = [0];
  for (let i = 1; i < samples.length; i++) {
    const a = samples[i - 1]!;
    const b = samples[i]!;
    cumulative.push(cumulative[i - 1]! + Math.hypot(b.x - a.x, b.z - a.z));
  }
  const total = cumulative[cumulative.length - 1]!;
  const segments = includeEnds ? count - 1 : count + 1;
  const first = includeEnds ? 0 : 1;
  const out: Point[] = [];
  for (let k = first; k < first + count; k++) {
    const target = (k / segments) * total;
    let i = cumulative.findIndex((c) => c >= target);
    if (i <= 0) i = 1;
    const c0 = cumulative[i - 1]!;
    const c1 = cumulative[i]!;
    const f = c1 === c0 ? 0 : (target - c0) / (c1 - c0);
    const a = samples[i - 1]!;
    const b = samples[i]!;
    out.push({ x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f });
  }
  return out;
}

const bezier =
  (p0: Point, c: Point, p1: Point) =>
  (t: number): Point => ({
    x: (1 - t) ** 2 * p0.x + 2 * (1 - t) * t * c.x + t ** 2 * p1.x,
    z: (1 - t) ** 2 * p0.z + 2 * (1 - t) * t * c.z + t ** 2 * p1.z,
  });

const line =
  (p0: Point, p1: Point) =>
  (t: number): Point => ({ x: p0.x + (p1.x - p0.x) * t, z: p0.z + (p1.z - p0.z) * t });

/** Distância habitual entre casas seguidas. */
const STEP = 3.6;

/** Curva suave (Catmull-Rom) que passa por todos os pontos. */
const spline =
  (pts: Point[]) =>
  (t: number): Point => {
    const k = Math.min(pts.length - 2, Math.floor(t * (pts.length - 1)));
    const u = t * (pts.length - 1) - k;
    const p1 = pts[k]!;
    const p2 = pts[k + 1]!;
    const p0 = pts[k - 1] ?? p1;
    const p3 = pts[k + 2] ?? p2;
    const at = (a: number, b: number, c: number, d: number) => 0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u * u * u);
    return { x: at(p0.x, p1.x, p2.x, p3.x), z: at(p0.z, p1.z, p2.z, p3.z) };
  };

class BoardBuilder {
  readonly spaces: Space[] = [];

  /** Acrescenta casas nas posições dadas, ligadas em fila. Devolve os ids. */
  addChain(points: Point[], zone?: string): number[] {
    const ids = points.map((p) => {
      const id = this.spaces.length;
      this.spaces.push({ id, type: 'blue', x: p.x, z: p.z, next: [], starCandidate: false, zone });
      return id;
    });
    for (let i = 0; i < ids.length - 1; i++) this.link(ids[i]!, ids[i + 1]!);
    return ids;
  }

  /** Ramo entre duas casas existentes, seguindo uma curva com `count` casas pelo meio. */
  addBranch(from: number, to: number, count: number, control: Point | null, zone?: string): number[] {
    const a = this.spaces[from]!;
    const b = this.spaces[to]!;
    const curve = control ? bezier(a, control, b) : line(a, b);
    const ids = this.addChain(resample(curve, count, false), zone);
    this.link(from, ids[0]!);
    this.link(ids[ids.length - 1]!, to);
    return ids;
  }

  /** Uma casa sozinha (um nó onde os caminhos se encontram). */
  node(x: number, z: number, zone?: string, y?: number): number {
    const id = this.addChain([{ x, z }], zone)[0]!;
    if (y) this.spaces[id]!.y = y;
    return id;
  }

  /**
   * Caminho de `from` a `to` a passar por `via` (curva suave, ou a direito com `straight`). Põe as
   * casas que couberem, a ~`STEP` m umas das outras, e sobe ou desce por igual entre as duas pontas.
   */
  trail(from: number, via: [x: number, z: number][], to: number, zone?: string, opts: { straight?: boolean; count?: number } = {}): number[] {
    const a = this.spaces[from]!;
    const b = this.spaces[to]!;
    const curve = opts.straight ? line(a, b) : spline([a, ...via.map(([x, z]) => ({ x, z })), b]);
    let len = 0;
    for (let i = 1, prev = curve(0); i <= 400; i++) {
      const p = curve(i / 400);
      len += Math.hypot(p.x - prev.x, p.z - prev.z);
      prev = p;
    }
    const count = opts.count ?? Math.max(1, Math.round(len / STEP) - 1);
    const ids = this.addChain(resample(curve, count, false), zone);
    const y0 = a.y ?? 0;
    const y1 = b.y ?? 0;
    if (y0 || y1) ids.forEach((id, i) => (this.spaces[id]!.y = y0 + ((y1 - y0) * (i + 1)) / (count + 1)));
    this.link(from, ids[0]!);
    this.link(ids[ids.length - 1]!, to);
    return ids;
  }

  link(from: number, to: number): void {
    const s = this.spaces[from]!;
    if (!s.next.includes(to)) s.next.push(to);
  }

  set(id: number, type: SpaceType): void {
    this.spaces[id]!.type = type;
  }
}

/**
 * Preenche os tipos das casas com uma distribuição fixa (semente), sem tocar
 * nas que já têm tipo especial. Garante casas azuis à volta da partida.
 */
function fillTypes(spaces: Space[], startId: number, seed: number, weights: [SpaceType, number][], zoneWeights: Record<string, [SpaceType, number][]> = {}): void {
  const rng = createRng(seed);
  const pick = (w: [SpaceType, number][]) => {
    const total = w.reduce((a, [, n]) => a + n, 0);
    let r = rng.next() * total;
    for (const [t, n] of w) {
      r -= n;
      if (r <= 0) return t;
    }
    return w[0]![0];
  };
  for (const s of spaces) {
    if (s.id === startId) {
      s.type = 'start';
      continue;
    }
    if (s.type !== 'blue') continue; // já tem tipo especial
    const near = Math.abs(s.id - startId) <= 2;
    s.type = near ? 'blue' : pick(zoneWeights[s.zone ?? ''] ?? weights);
  }
}

/** Zonas atrás de portões: a estrela nunca vai para lá (podia ficar inacessível). */
const GATED_ZONES = new Set(['bridge', 'avenue', 'plaza', 'crater', 'stairs', 'wheel', 'jungle', 'alley', 'lavaBridge', 'maze']);

function markStarCandidates(spaces: Space[], every = 3, minId = 5): void {
  for (const s of spaces) {
    if (s.type === 'blue' && s.id >= minId && s.id % every === 0 && !GATED_ZONES.has(s.zone ?? '')) s.starCandidate = true;
  }
}

// ── Mapa 1: Ilha do Coqueiro (colar de ilhotas) ───────────

/**
 * Ilha com ilhotas em cima de rochas, como num colar: a rota principal passa por quatro ilhotas e,
 * em cada uma, divide-se em dois caminhos à volta (um curto e um longo, com coisas diferentes) que
 * se voltam a juntar do outro lado. Entre ilhotas: o cais do navio (a este) e o carreiro na encosta
 * do vulcão (a norte). Atalhos: ponte sobre a baía a sul (só com maré baixa), túnel da gruta do
 * navio para oeste (só com maré alta) e trilho da selva da aldeia ao topo do vulcão (alavanca).
 * A maré muda a cada 3 rondas.
 */
export function createIslandBoard(): Board {
  const b = new BoardBuilder();
  const UP = 1.2; // altura das ilhotas
  const PI = Math.PI;
  const plateaus: { x: number; z: number; r: number; y: number }[] = [];
  const one = (x: number, z: number, zone?: string, y?: number): number => {
    const id = b.addChain([{ x, z }], zone)[0]!;
    if (y) b.spaces[id]!.y = y;
    return id;
  };
  /** Pontos ao longo de um arco de círculo (ângulos em rad: 0 = este, π/2 = sul), sem as pontas. */
  const arcPts = (cx: number, cz: number, r: number, a0: number, a1: number, n: number): Point[] =>
    resample((t) => ({ x: cx + Math.cos(a0 + (a1 - a0) * t) * r, z: cz + Math.sin(a0 + (a1 - a0) * t) * r }), n, false);
  /** Casas em fila de `from` até `to`. */
  const run = (from: number, pts: Point[], to: number, zone?: string, y?: number): number[] => {
    const ids = b.addChain(pts, zone);
    if (y) for (const id of ids) b.spaces[id]!.y = y;
    b.link(from, ids[0]!);
    b.link(ids[ids.length - 1]!, to);
    return ids;
  };
  /** Ilhota em cima de rochas: entra-se num ponto do círculo, sai-se noutro, com dois caminhos à volta. */
  const islet = (cx: number, cz: number, r: number, aIn: number, aOut: number, nA: number, nB: number, zone: string) => {
    plateaus.push({ x: cx, z: cz, r: r + 2.2, y: UP });
    const entry = one(cx + Math.cos(aIn) * r, cz + Math.sin(aIn) * r, zone, UP);
    const exit = one(cx + Math.cos(aOut) * r, cz + Math.sin(aOut) * r, zone, UP);
    const sideA = run(entry, arcPts(cx, cz, r, aIn, aOut, nA), exit, zone, UP);
    const sideB = run(entry, arcPts(cx, cz, r, aIn, aOut + (aOut > aIn ? -PI * 2 : PI * 2), nB), exit, zone, UP);
    return { entry, exit, sideA, sideB };
  };

  // Aldeia (sul, ao meio): entra-se a oeste, sai-se a este; a partida fica no caminho de baixo.
  const village = islet(0, 18, 8, PI, 0, 6, 5, 'village');
  // Doca (sudeste): caminho curto por dentro, longo à volta do farol.
  const dock = islet(30, 22, 6, PI, PI * 1.5, 2, 6, 'beach');
  // Gruta (oeste): entra-se por cima, sai-se por baixo.
  const cave = islet(-40, 2, 7, -PI / 2, PI / 2, 5, 5, 'cave');
  // Praia das conchas (sudoeste).
  const shell = islet(-22, 26, 6, PI, 0, 4, 4, 'beach');

  // Rota principal: aldeia → doca → cais do navio → encosta do vulcão → gruta → praia das conchas → aldeia.
  run(village.exit, resample(line({ x: 8, z: 18 }, { x: 24, z: 22 }), 4, false), dock.entry);
  const shipEnd = one(34, -16, 'ship');
  const ship = run(dock.exit, resample(bezier({ x: 30, z: 16 }, { x: 44, z: 0 }, { x: 34, z: -16 }), 8, false), shipEnd, 'ship');
  const volcano = run(shipEnd, resample((t) => {
    // Arco pela encosta norte e, no fim, desce até à entrada da gruta.
    const arc = (k: number) => { const a = -(0.12 + k * (PI - 0.24)); return { x: Math.cos(a) * 34, z: -14 + Math.sin(a) * 24 }; };
    if (t < 0.88) return arc(t / 0.88);
    const e = arc(1);
    const k = (t - 0.88) / 0.12;
    return { x: e.x + (-40 - e.x) * k, z: e.z + (-5 - e.z) * k };
  }, 19, false), cave.entry, 'volcano');
  run(cave.exit, resample(line({ x: -40, z: 9 }, { x: -28, z: 26 }), 5, false), shell.entry);
  run(shell.exit, resample(line({ x: -16, z: 26 }, { x: -8, z: 18 }), 2, false), village.entry);

  const startId = village.sideA[2]!;

  // Ponte sobre a baía (maré baixa): da praia das conchas à doca, por fora da aldeia.
  const bridgeFrom = shell.exit;
  const bridge = b.addBranch(bridgeFrom, dock.entry, 10, { x: 4, z: 46 }, 'bridge');
  // Túnel da gruta (maré alta): do fim do cais do navio diretamente para a gruta, por dentro do vulcão.
  const caveFrom = shipEnd;
  const caveTo = cave.entry;
  b.link(caveFrom, caveTo);
  // Montanha do Coqueiro, ao meio da ilha: caminhos que sobem às voltas até ao cume e descem
  // para a encosta do vulcão (a norte ou a oeste). As casas ficam à altura da encosta.
  const M = { x: 0, z: -12, r: 15, h: 9 };
  const heightAt = (x: number, z: number) => Math.max(0, M.h * (1 - Math.hypot(x - M.x, z - M.z) / M.r));
  const onSlope = (ids: number[]) => {
    for (const id of ids) {
      const sp = b.spaces[id]!;
      sp.y = Math.max(sp.y ?? 0, heightAt(sp.x, sp.z));
    }
    return ids;
  };
  /** Espiral à volta da montanha: começa no ângulo `a0` e raio `r0`, dá `turns` voltas e acaba no raio `r1`. */
  const spiral = (a0: number, r0: number, r1: number, turns: number, n: number): Point[] =>
    resample((t) => {
      const a = a0 + t * turns * Math.PI * 2;
      const rr = r0 + (r1 - r0) * t;
      return { x: M.x + Math.cos(a) * rr, z: M.z + Math.sin(a) * rr };
    }, n, false);
  const summit = one(M.x, M.z, 'mountain');
  b.spaces[summit]!.y = M.h;
  /** Distância e ângulo de uma casa ao centro da montanha. */
  const polar = (id: number) => {
    const sp = b.spaces[id]!;
    return { r: Math.hypot(sp.x - M.x, sp.z - M.z), a: Math.atan2(sp.z - M.z, sp.x - M.x) };
  };
  // Trilho da selva (portão com alavanca na aldeia): sobe da aldeia pela encosta oeste, em meia volta.
  const jungleFrom = village.sideB[2]!;
  const jp = polar(jungleFrom);
  const jungle = onSlope(run(jungleFrom, spiral(jp.a, jp.r - 3, 1.5, 0.4, 11), summit, 'jungle'));
  // Subida do cais do navio, pela encosta este e sul (sempre aberta).
  const shipClimbFrom = ship[3]!;
  const sp0 = polar(shipClimbFrom);
  onSlope(run(shipClimbFrom, spiral(sp0.a, sp0.r - 3, 1.5, 0.24, 13), summit, 'mountain'));
  // Do cume desce-se para norte, até ao meio da encosta do vulcão.
  onSlope(run(summit, resample(line(M, b.spaces[volcano[8]!]!), 6, false), volcano[8]!, 'mountain'));
  const jungleLever = village.entry;
  b.set(jungleLever, 'lever');
  // Canhão pirata na praia das conchas: dispara para o norte.
  const cannon = shell.sideB[2]!;
  b.set(cannon, 'cannon');
  // Cofre do pirata na aldeia.
  b.set(village.sideB[4]!, 'bank');
  // Baús do tesouro (casas "?" fixas nas praias e na selva)
  for (const id of [dock.sideB[3]!, shell.sideA[2]!, jungle[2]!, jungle[5]!]) b.set(id, 'event');

  const shopBeach = dock.sideB[1]!;
  const shopCave = cave.sideB[2]!;
  const shopShip = ship[5]!;
  b.set(shopBeach, 'shop');
  b.set(shopCave, 'shop');
  b.set(shopShip, 'shop');
  b.spaces[shopBeach]!.shopId = 'praia';
  b.spaces[shopCave]!.shopId = 'gruta';
  b.spaces[shopShip]!.shopId = 'navio';

  // Casas especiais fixas
  for (const id of [village.exit, volcano[10]!, cave.sideA[2]!]) b.set(id, 'vs');
  for (const id of [volcano[6]!, bridge[5]!, ship[2]!]) b.set(id, 'villain');
  for (const id of [village.sideA[5]!, volcano[14]!, cave.sideB[1]!, bridge[2]!, dock.sideA[0]!, jungle[4]!]) b.set(id, 'item');

  fillTypes(b.spaces, startId, 20261111, [
    ['blue', 58],
    ['red', 16],
    ['lucky', 10],
    ['unlucky', 7],
    ['event', 9],
  ], {
    bridge: [['lucky', 35], ['red', 25], ['event', 15], ['blue', 25]],
  });
  markStarCandidates(b.spaces, 2);

  return {
    id: 'ilha',
    name: 'Ilha do Coqueiro',
    description: 'Colar de ilhotas: em cada uma escolhes o caminho à volta. Maré baixa abre a ponte da baía; maré alta abre o túnel da gruta (muda a cada 3 rondas). Puxa a alavanca da aldeia para abrir a selva até ao vulcão, e cuidado com o canhão da praia!',
    theme: 'island',
    spaces: b.spaces,
    startId,
    shops: [
      { id: 'praia', name: 'Quiosque da Praia', kind: 'geral', spaceId: shopBeach },
      { id: 'gruta', name: 'Bazar da Gruta', kind: 'luxo', spaceId: shopCave },
      { id: 'navio', name: 'Taberna do Navio', kind: 'barata', spaceId: shopShip },
    ],
    tunnels: [{ from: caveFrom, to: caveTo, kind: 'cave', cost: 0, name: 'Túnel da Gruta' }],
    gates: [
      { from: bridgeFrom, to: bridge[0]!, flag: 'highTide', openWhen: false, name: 'Ponte' },
      { from: caveFrom, to: caveTo, flag: 'highTide', openWhen: true, name: 'Gruta' },
      { from: jungleFrom, to: jungle[0]!, flag: 'jungle', openWhen: true, name: 'Portão da Selva', lever: true },
    ],
    levers: [{ spaceId: jungleLever, flag: 'jungle', name: 'Alavanca da Selva', onText: 'O portão da selva abriu!', offText: 'O portão da selva fechou!' }],
    tolls: [],
    cannons: [{ spaceId: cannon, targets: [volcano[4]!, volcano[15]!, jungle[6]!, ship[6]!], name: 'Canhão Pirata' }],
    bankName: 'Cofre do Pirata',
    zoneEvents: { beach: 'chest', jungle: 'chest' },
    mechanic: 'tide',
    initialFlags: { highTide: false, jungle: false },
    eventKind: 'tornado',
    plateaus,
    mountains: [M],
  };
}

// ── Mapa 2: Cidade Néon ───────────────────────────────────

/**
 * Cidade em quarteirões: a volta por fora faz degraus (avança e recua a cada quarteirão) e, ao meio,
 * há uma rotunda onde se encontram as quatro avenidas. Entra-se na rotunda por norte ou por oeste
 * (semáforos que alternam a cada ronda) e sai-se por sul ou por este (com portagem). Dois becos em
 * obras cortam caminho, o metro liga 3 estações (3 moedas) e há quatro lojas.
 */
export function createCityBoard(): Board {
  const b = new BoardBuilder();
  // Cantos da volta por fora, no sentido em que se anda. Entre cantos, ruas a direito.
  const corner = (x: number, z: number) => b.node(x, z);
  const street = (from: number, to: number, zone?: string) => b.trail(from, [], to, zone, { straight: true });
  const start = corner(-38, -12);
  const c1 = corner(-20, -12);
  const c2 = corner(-20, -27);
  const topMid = corner(0, -27);
  const c3 = corner(17, -27);
  const alleyNEFrom = corner(17, -15);
  const c4 = corner(38, -15);
  const rightMid = corner(38, 0);
  const c5 = corner(38, 12);
  const c6 = corner(24, 12);
  const c7 = corner(24, 26);
  const bottomMid = corner(0, 26);
  const c8 = corner(-17, 26);
  const alleySWFrom = corner(-17, 14);
  const c9 = corner(-38, 14);
  const leftMid = corner(-38, 0);
  const north = [...street(start, c1), ...street(c1, c2), ...street(c2, topMid)];
  const northEast = [...street(topMid, c3), ...street(c3, alleyNEFrom), ...street(alleyNEFrom, c4)];
  const east = [...street(c4, rightMid), ...street(rightMid, c5), ...street(c5, c6)];
  const south = [...street(c6, c7), ...street(c7, bottomMid), ...street(bottomMid, c8)];
  const west = [...street(c8, alleySWFrom), ...street(alleySWFrom, c9), ...street(c9, leftMid), ...street(leftMid, start)];

  // Rotunda (12 casas, sempre no mesmo sentido: norte → este → sul → oeste).
  const round = b.addChain(around(0, 0, 7.4, 12, -Math.PI / 2), 'plaza');
  b.link(round[11]!, round[0]!);
  const [rN, rE, rS, rW] = [round[0]!, round[3]!, round[6]!, round[9]!];
  const nsTop = street(topMid, rN, 'avenue');
  const nsBottom = street(rS, bottomMid, 'avenue');
  const ewLeft = street(leftMid, rW, 'avenue');
  const ewRight = street(rE, rightMid, 'avenue');

  // Becos com obras: uma alavanca abre um e fecha o outro. Vão dar às avenidas, a meio.
  const near = (ids: number[], x: number, z: number) => closestTo(b, ids, x, z);
  const alleySW = street(alleySWFrom, near(ewLeft, -17, 0), 'alley');
  const alleyNE = street(alleyNEFrom, near(ewRight, 17, 0), 'alley');
  const levers = [near(south, 14, 26), near(north, -20, -20)];
  for (const id of levers) b.set(id, 'lever');
  b.set(near(south, -8, 26), 'bank');

  // Metro: 3 estações longe umas das outras
  const stations = [near(north, -13, -27), near(south, 24, 19), near(west, -31, 14)];
  for (let i = 0; i < stations.length; i++) b.link(stations[i]!, stations[(i + 1) % stations.length]!);

  // Lojas
  const shops: ShopDef[] = [
    { id: 'mercado', name: 'Mercado Central', kind: 'geral', spaceId: near(northEast, 9, -27) },
    { id: 'tudo1', name: 'Loja dos 300', kind: 'barata', spaceId: near(west, -24, 14) },
    { id: 'luxo', name: 'Boutique Néon', kind: 'luxo', spaceId: near(east, 38, -8) },
    { id: 'ultimo', name: 'Cantinho do Último', kind: 'ultimo', spaceId: near(west, -38, -6) },
  ];
  for (const s of shops) {
    b.set(s.spaceId, 'shop');
    b.spaces[s.spaceId]!.shopId = s.id;
  }
  for (const id of [rS, near(northEast, 24, -15)]) b.set(id, 'vs');
  for (const id of [nsBottom[2]!, near(west, -38, 8), near(east, 31, 12)]) b.set(id, 'villain');
  for (const id of [c2, c5, ewLeft[1]!, ewRight[5]!, round[1]!]) b.set(id, 'item');

  fillTypes(b.spaces, start, 1010101, [
    ['blue', 56],
    ['red', 17],
    ['lucky', 10],
    ['unlucky', 7],
    ['event', 10],
  ]);
  markStarCandidates(b.spaces, 2);
  for (const id of stations) b.spaces[id]!.zone = 'metro';

  return {
    id: 'cidade',
    name: 'Cidade Néon',
    description: 'Quarteirões à volta de uma rotunda. Os semáforos mudam a cada ronda, o metro liga 3 estações (3 moedas), as alavancas trocam os becos em obras e a avenida este tem portagem.',
    theme: 'city',
    spaces: b.spaces,
    startId: start,
    shops,
    tunnels: stations.map((from, i) => ({
      from,
      to: stations[(i + 1) % stations.length]!,
      kind: 'metro' as const,
      cost: 3,
      name: `Metro → Estação ${['Norte', 'Este', 'Oeste'][(i + 1) % 3]}`,
    })),
    gates: [
      { from: topMid, to: nsTop[0]!, flag: 'greenNS', openWhen: true, name: 'Semáforo da Avenida Norte' },
      { from: leftMid, to: ewLeft[0]!, flag: 'greenNS', openWhen: false, name: 'Semáforo da Avenida Oeste' },
      { from: alleySWFrom, to: alleySW[0]!, flag: 'alleySW', openWhen: true, name: 'Obras do Beco Sul', lever: true },
      { from: alleyNEFrom, to: alleyNE[0]!, flag: 'alleySW', openWhen: false, name: 'Obras do Beco Norte', lever: true },
    ],
    levers: levers.map((spaceId) => ({ spaceId, flag: 'alleySW', name: 'Alavanca das Obras', onText: 'Abriu o Beco Sul · fechou o Norte', offText: 'Abriu o Beco Norte · fechou o Sul' })),
    tolls: [{ from: rE, to: ewRight[0]!, cost: 3, name: 'Portagem da Avenida Este' }],
    cannons: [],
    bankName: 'Banco Néon',
    zoneEvents: {},
    mechanic: 'traffic',
    initialFlags: { greenNS: true, alleySW: true },
    eventKind: 'taxi',
  };
}

// ── Utilidades de geometria ───────────────────────────────

/** `n` pontos à volta de um círculo, a começar no ângulo `a0` (0 = este, π/2 = sul). */
function around(cx: number, cz: number, r: number, n: number, a0: number): Point[] {
  return Array.from({ length: n }, (_, i) => {
    const a = a0 + (i / n) * Math.PI * 2;
    return { x: cx + Math.cos(a) * r, z: cz + Math.sin(a) * r };
  });
}

/** A casa de `ids` mais perto do ponto (x, z). */
function closestTo(b: BoardBuilder, ids: number[], x: number, z: number): number {
  const d = (id: number) => Math.hypot(b.spaces[id]!.x - x, b.spaces[id]!.z - z);
  return ids.reduce((best, id) => (d(id) < d(best) ? id : best));
}

// ── Mapa 3: Mina do Vulcão ────────────────────────────────

/**
 * Ferradura à volta do vulcão: a oeste o carreiro do acampamento, a norte três caminhos paralelos
 * (a ponte de lava rente ao vulcão, o desfiladeiro e, por fora, a galeria da mina com portagem) e a
 * este o campo dos géiseres, com dois caminhos à volta. À frente, o atalho da cratera corta tudo pelo
 * sopé do vulcão (fecha durante as erupções, a cada 3 rondas). Duas linhas de vagonetas (2 moedas).
 */
export function createVolcanoBoard(): Board {
  const b = new BoardBuilder();
  const start = b.node(8, 32);
  const craterFrom = b.node(-27, 26);
  const northFrom = b.node(-31, -18);
  const northTo = b.node(25, -25);
  const fieldFrom = b.node(36, -14);
  const fieldTo = b.node(36, 14);

  const front = b.trail(start, [[-6, 29], [-17, 32]], craterFrom);
  const camp = b.trail(craterFrom, [[-39, 20], [-34, 9], [-43, -1], [-41, -13]], northFrom);
  // Três caminhos para norte
  const gorge = b.trail(northFrom, [[-25, -29], [-10, -26], [3, -33], [15, -31]], northTo);
  const mine = b.trail(northFrom, [[-44, -25], [-34, -41], [-16, -38], [-2, -46], [17, -44], [30, -36]], northTo, 'mine');
  const lava = b.trail(northFrom, [[-20, -16], [0, -20], [14, -20]], northTo, 'lavaBridge');
  b.trail(northTo, [[32, -21]], fieldFrom);
  // Campo dos géiseres: por dentro é curto, por fora é comprido
  const inner = b.trail(fieldFrom, [[29, -6], [27, 2], [31, 10]], fieldTo);
  const outer = b.trail(fieldFrom, [[46, -11], [49, 2], [45, 14]], fieldTo);
  const back = b.trail(fieldTo, [[35, 24], [24, 27]], start);
  const near = (ids: number[], x: number, z: number) => closestTo(b, ids, x, z);
  // Sopé do vulcão
  const crater = b.trail(craterFrom, [[-20, 16], [-10, 17], [0, 20], [11, 18], [20, 14]], near(inner, 30, 9), 'crater');

  const lavaLever = near(camp, -43, -8);
  b.set(lavaLever, 'lever');
  // Géiser: atira quem lá cai para o outro lado do vulcão
  const geyser = near(outer, 49, 2);
  b.set(geyser, 'cannon');
  // Vagonetas
  const carts: [number, number][] = [
    [near(camp, -37, 8), near(gorge, -9, -26)],
    [near(mine, 20, -43), near(outer, 49, -3)],
  ];
  for (const [f, t] of carts) b.link(f, t);
  for (const [f] of carts) b.spaces[f]!.zone = 'cartStop';

  const shops: ShopDef[] = [
    { id: 'ferreiro', name: 'Ferreiro da Mina', kind: 'geral', spaceId: near(camp, -38, 18) },
    { id: 'joias', name: 'Joalharia das Gemas', kind: 'luxo', spaceId: near(mine, -2, -46) },
    { id: 'geiseres', name: 'Banca dos Géiseres', kind: 'barata', spaceId: near(inner, 28, -3) },
  ];
  for (const s of shops) {
    b.set(s.spaceId, 'shop');
    b.spaces[s.spaceId]!.shopId = s.id;
  }
  for (const id of [near(crater, 0, 20), northTo]) b.set(id, 'vs');
  for (const id of [near(gorge, -22, -30), near(mine, -33, -41), near(outer, 45, 14)]) b.set(id, 'villain');
  for (const id of [near(front, -3, 30), near(outer, 44, -12), near(crater, 11, 18), near(mine, 17, -44), near(gorge, 10, -33), near(lava, 0, -20)]) b.set(id, 'item');
  fillTypes(b.spaces, start, 3030303, [
    ['blue', 55],
    ['red', 18],
    ['lucky', 10],
    ['unlucky', 7],
    ['event', 10],
  ], { crater: [['red', 35], ['lucky', 30], ['blue', 35]], mine: [['lucky', 30], ['blue', 40], ['event', 15], ['red', 15]] });
  markStarCandidates(b.spaces, 2);

  return {
    id: 'vulcao',
    name: 'Mina do Vulcão',
    description: 'A cada 3 rondas o vulcão entra em erupção: fecha o atalho da cratera e queima moedas. A norte há três caminhos: desfiladeiro, ponte de lava com alavanca e mina com portagem. Vagonetas por 2 moedas e um géiser que te atira longe.',
    theme: 'volcano',
    spaces: b.spaces,
    startId: start,
    shops,
    tunnels: carts.map(([from, to], i) => ({ from, to, kind: 'cart' as const, cost: 2, name: `Vagoneta ${i + 1}` })),
    gates: [
      { from: craterFrom, to: crater[0]!, flag: 'erupting', openWhen: false, name: 'Cratera' },
      { from: northFrom, to: lava[0]!, flag: 'lavaBridge', openWhen: true, name: 'Ponte de Lava', lever: true },
    ],
    levers: [{ spaceId: lavaLever, flag: 'lavaBridge', name: 'Alavanca da Ponte', onText: 'A ponte de lava baixou!', offText: 'A ponte de lava subiu!' }],
    tolls: [{ from: northFrom, to: mine[0]!, cost: 2, name: 'Entrada da Mina' }],
    cannons: [{ spaceId: geyser, targets: [near(camp, -42, -2), near(gorge, 3, -33), front[1]!, near(mine, -16, -38)], name: 'Géiser' }],
    zoneEvents: { crater: 'rockfall', mine: 'chest' },
    mechanic: 'eruption',
    initialFlags: { erupting: false, lavaBridge: false },
    eventKind: 'minecart',
  };
}

// ── Mapa 4: Castelo Assombrado ────────────────────────────

/**
 * Três andares a alturas diferentes, com as escadarias alinhadas ao meio. O pátio tem um caminho à
 * volta e um claustro que o corta; o salão é um «8» (biblioteca de um lado, banquete do outro); na
 * torre sobe-se à volta do trono, por um lado curto ou por outro comprido, e só se sai de elevador.
 * Elevadores ligam os andares sempre; as portas das escadarias alternam a cada ronda. O fantasma
 * troca 30 moedas por uma estrela (ou rouba moedas).
 */
export function createCastleBoard(): Board {
  const b = new BoardBuilder();
  const Y1 = 3.5;
  const Y2 = 7;
  // Pátio
  const start = b.node(0, 37, 'floor0');
  const courtWest = b.node(-25, 30, 'floor0');
  const courtEast = b.node(25, 30, 'floor0');
  const courtTop = b.node(0, 14, 'floor0');
  const frontW = b.trail(start, [[-13, 37]], courtWest, 'floor0');
  const westUp = b.trail(courtWest, [[-31, 22], [-18, 16], [-9, 19]], courtTop, 'floor0');
  const eastDown = b.trail(courtTop, [[9, 19], [18, 16], [29, 21]], courtEast, 'floor0');
  const cloister = b.trail(courtWest, [[-12, 27], [0, 28.5], [12, 27]], courtEast, 'floor0');
  const frontE = b.trail(courtEast, [[13, 37]], start, 'floor0');
  // Salão em «8»
  const hallFront = b.node(0, 3, 'floor1', Y1);
  const hallBack = b.node(0, -14, 'floor1', Y1);
  const library = b.trail(hallFront, [[-11, 4], [-21, 0], [-21, -11], [-11, -15]], hallBack, 'floor1');
  const banquet = b.trail(hallFront, [[11, 4], [21, 0], [21, -11], [11, -15]], hallBack, 'floor1');
  const aisle = b.trail(hallBack, [], hallFront, 'floor1');
  // Torre: dois caminhos à volta do trono, até ao elevador
  const towerIn = b.node(0, -25, 'floor2', Y2);
  const towerOut = b.node(14, -38, 'floor2', Y2);
  const towerShort = b.trail(towerIn, [[8, -25], [14, -30]], towerOut, 'floor2');
  const towerLong = b.trail(towerIn, [[-9, -25], [-16, -31], [-12, -40], [0, -42]], towerOut, 'floor2');

  // Escadarias entre andares, com portas
  const stairs0 = b.trail(courtTop, [], hallFront, 'stairs', { count: 2 });
  const stairs1 = b.trail(hallBack, [], towerIn, 'stairs', { count: 2 });

  const near = (ids: number[], x: number, z: number) => closestTo(b, ids, x, z);
  // Elevadores (sempre disponíveis)
  const elevators: [number, number][] = [
    [near(eastDown, 28, 21), near(banquet, 22, -5)],
    [near(library, -22, -5), near(towerLong, -15, -32)],
    [towerOut, near(frontE, 14, 36)],
  ];
  for (const [f, t] of elevators) b.link(f, t);
  // Passagem secreta atrás da estante: do pátio direto à torre (abre com a alavanca do pátio)
  const secret: [number, number] = [near(westUp, -28, 23), near(towerLong, -9, -41)];
  b.link(secret[0], secret[1]);
  const secretLever = near(frontW, -13, 37);
  b.set(secretLever, 'lever');
  // Canhão nas ameias da torre: dispara para o pátio
  const towerCannon = near(towerShort, 12, -27);
  b.set(towerCannon, 'cannon');
  b.set(near(library, -11, 4), 'bank');

  const shops: ShopDef[] = [
    { id: 'taberna', name: 'Taberna do Pátio', kind: 'geral', spaceId: near(eastDown, 18, 16) },
    { id: 'arca', name: 'Arca do Tesouro', kind: 'luxo', spaceId: near(towerLong, 1, -42) },
    { id: 'alquimista', name: 'Alquimista', kind: 'barata', spaceId: near(library, -11, -15) },
  ];
  for (const s of shops) {
    b.set(s.spaceId, 'shop');
    b.spaces[s.spaceId]!.shopId = s.id;
  }
  b.set(aisle[1]!, 'vs');
  for (const id of [near(cloister, 0, 28), near(towerLong, -8, -25), near(banquet, 11, -15)]) b.set(id, 'villain');
  for (const id of [near(westUp, -18, 16), near(cloister, 12, 27), near(banquet, 14, 4), near(library, -20, 1), towerShort[0]!]) b.set(id, 'item');
  fillTypes(b.spaces, start, 4040404, [
    ['blue', 52],
    ['red', 18],
    ['lucky', 9],
    ['unlucky', 8],
    ['event', 13],
  ]);
  markStarCandidates(b.spaces, 2);
  // Com a porta da torre fechada só se lá chega de elevador, a meio do caminho comprido: nada de estrelas antes disso.
  for (const id of [...towerShort, ...towerLong.slice(0, towerLong.indexOf(elevators[1]![1]))]) b.spaces[id]!.starCandidate = false;

  return {
    id: 'castelo',
    name: 'Castelo Assombrado',
    description: 'Pátio, salão e torre: as portas das escadarias mudam a cada ronda e os elevadores estão sempre abertos. Um castiçal abre uma passagem secreta até à torre, e o fantasma troca 30 moedas por uma estrela!',
    theme: 'castle',
    spaces: b.spaces,
    startId: start,
    shops,
    tunnels: [
      ...elevators.map(([from, to], i) => ({ from, to, kind: 'elevator' as const, cost: 0, name: `Elevador ${i + 1}` })),
      { from: secret[0], to: secret[1], kind: 'cave' as const, cost: 0, name: 'Passagem Secreta' },
    ],
    gates: [
      { from: courtTop, to: stairs0[0]!, flag: 'doorsA', openWhen: true, name: 'Porta da escadaria do salão' },
      { from: hallBack, to: stairs1[0]!, flag: 'doorsA', openWhen: false, name: 'Porta da escadaria da torre' },
      { from: secret[0], to: secret[1], flag: 'secret', openWhen: true, name: 'Estante Secreta', lever: true },
    ],
    levers: [{ spaceId: secretLever, flag: 'secret', name: 'Castiçal Misterioso', onText: 'A estante abriu uma passagem secreta!', offText: 'A passagem secreta fechou-se…' }],
    tolls: [],
    cannons: [{ spaceId: towerCannon, targets: [frontW[2]!, near(westUp, -9, 19), near(eastDown, 9, 19), cloister[2]!], name: 'Canhão da Torre' }],
    bankName: 'Cofre do Rei',
    zoneEvents: { floor0: 'chest' },
    mechanic: 'doors',
    initialFlags: { doorsA: true, secret: false },
    eventKind: 'ghost',
  };
}

// ── Mapa 5: Parque de Diversões ───────────────────────────

/**
 * Trevo de quatro folhas: uma praça pequena à volta do carrossel e, em cada canto, uma zona do parque
 * onde se entra e de onde se volta à praça mais à frente. Circo e avenida dos doces estão sempre
 * abertos; o labirinto abre com a alavanca; a roda gigante paga bilhete (e as suas 8 casas giram no
 * início de cada ronda). A montanha-russa vai do circo à roda (5 moedas).
 */
export function createParkBoard(): Board {
  const b = new BoardBuilder();
  // Praça: 16 casas à volta do carrossel (da frente para oeste, norte, este e outra vez para a frente).
  const hub = b.addChain(around(0, 0, 10.5, 16, Math.PI / 2));
  b.link(hub[15]!, hub[0]!);
  const start = hub[0]!;
  // As quatro folhas: sai-se de uma casa da praça e volta-se umas casas à frente.
  const maze = b.trail(hub[1]!, [[-9, 23], [-21, 28], [-36, 27], [-40, 17], [-31, 12], [-27, 19], [-18, 18], [-19, 7]], hub[4]!, 'maze');
  const circus = b.trail(hub[5]!, [[-20, -4], [-34, -5], [-41, -14], [-35, -25], [-22, -27], [-11, -20]], hub[7]!);
  // Roda gigante: 8 casas num arco aberto para a praça.
  const wheel = b.addChain(resample((t) => around(25, -19, 8.4, 1, Math.PI * (1.02 + 1.4 * t))[0]!, 8, true), 'wheel');
  const toWheel = b.trail(hub[9]!, [[8, -16]], wheel[0]!);
  const fromWheel = b.trail(wheel[7]!, [[22, -6]], hub[11]!);
  const midway = b.trail(hub[13]!, [[19, 9], [27, 3], [38, 5], [42, 15], [36, 25], [22, 27], [10, 20]], hub[15]!, 'midway');

  const near = (ids: number[], x: number, z: number) => closestTo(b, ids, x, z);
  const mazeLever = near(midway, 10, 20);
  b.set(mazeLever, 'lever');
  // Canhão humano do circo
  const humanCannon = near(circus, -41, -14);
  b.set(humanCannon, 'cannon');
  b.set(hub[8]!, 'bank');
  // Montanha-russa
  const coaster: [number, number] = [near(circus, -24, -27), fromWheel[0]!];
  b.link(coaster[0], coaster[1]);

  const shops: ShopDef[] = [
    { id: 'doces', name: 'Banca de Doces', kind: 'geral', spaceId: near(midway, 28, 3) },
    { id: 'feira', name: 'Feira dos Achados', kind: 'barata', spaceId: near(circus, -27, -4) },
    { id: 'premios', name: 'Loja de Prémios', kind: 'luxo', spaceId: near(midway, 29, 27) },
  ];
  for (const s of shops) {
    b.set(s.spaceId, 'shop');
    b.spaces[s.spaceId]!.shopId = s.id;
  }
  for (const id of [hub[12]!, near(circus, -34, -25)]) b.set(id, 'vs');
  for (const id of [near(midway, 42, 13), near(circus, -13, -22), maze[6]!]) b.set(id, 'villain');
  for (const id of [hub[3]!, wheel[3]!, maze[3]!, near(maze, -19, 10), near(midway, 17, 25), near(circus, -38, -20)]) b.set(id, 'item');
  fillTypes(b.spaces, start, 5050505, [
    ['blue', 56],
    ['red', 16],
    ['lucky', 11],
    ['unlucky', 7],
    ['event', 10],
  ], { wheel: [['lucky', 40], ['blue', 40], ['red', 20]] });
  markStarCandidates(b.spaces, 2);

  return {
    id: 'parque',
    name: 'Parque de Diversões',
    description: 'Da praça do carrossel parte-se para quatro zonas: circo, doces, labirinto (abre com a alavanca) e roda gigante, que gira a cada ronda e muda de sítio quem lá está. A montanha-russa é um atalho por 5 moedas e há um canhão humano!',
    theme: 'park',
    spaces: b.spaces,
    startId: start,
    shops,
    tunnels: [{ from: coaster[0], to: coaster[1], kind: 'coaster', cost: 5, name: 'Montanha-russa' }],
    gates: [{ from: hub[1]!, to: maze[0]!, flag: 'maze', openWhen: true, name: 'Labirinto dos Espelhos', lever: true }],
    levers: [{ spaceId: mazeLever, flag: 'maze', name: 'Alavanca do Labirinto', onText: 'O labirinto dos espelhos abriu!', offText: 'O labirinto dos espelhos fechou!' }],
    tolls: [{ from: hub[9]!, to: toWheel[0]!, cost: 2, name: 'Bilhete da Roda' }],
    cannons: [{ spaceId: humanCannon, targets: [near(midway, 36, 25), hub[2]!, hub[10]!, maze[4]!], name: 'Canhão Humano' }],
    bankName: 'Bilheteira',
    zoneEvents: { midway: 'chest' },
    mechanic: 'wheel',
    initialFlags: { maze: false },
    eventKind: 'tornado',
    wheel,
  };
}

/** Usa o mapa do Blender, se houver (maps/index.ts); senão, o desenhado aqui no código. */
const orBlender = (id: string, make: () => Board) => (): Board => (LAYOUTS[id] ? boardFromLayout(LAYOUTS[id]) : make());

export const BOARDS: { id: string; create: () => Board }[] = [
  { id: 'ilha', create: orBlender('ilha', createIslandBoard) },
  { id: 'cidade', create: orBlender('cidade', createCityBoard) },
  { id: 'vulcao', create: orBlender('vulcao', createVolcanoBoard) },
  { id: 'castelo', create: orBlender('castelo', createCastleBoard) },
  { id: 'parque', create: orBlender('parque', createParkBoard) },
];

export function createBoard(id: string): Board {
  return (BOARDS.find((b) => b.id === id) ?? BOARDS[0]!).create();
}

export type { Rng };
