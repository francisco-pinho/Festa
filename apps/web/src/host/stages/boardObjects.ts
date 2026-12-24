/**
 * Objetos interativos dos tabuleiros (comuns a todos os mapas):
 * cancelas e estantes secretas dos portões com alavanca, as próprias alavancas,
 * portagens, canhões (ou géiseres) e o banco. O cofre tem um placar de chão ao lado e as
 * portagens um no telhado, com o valor.
 *
 * As regras estão em `@festa/game`; isto só desenha e anima.
 */
import * as THREE from 'three';
import { getSpace, tollKey, type Board, type Gate, type Space } from '@festa/game';
import { TextPlate } from '../three/materials';
import { damp } from '../three/tweens';
import { model, prop } from '../three/props';

/** Altura (no banco) de onde saem e onde entram as moedas. */
const BANK_TOP = 2.2;

/** Direção da casa `a` para a `b` (no plano) e a perpendicular à direita. */
function frame(a: Space, b: Space): { dir: THREE.Vector2; perp: THREE.Vector2 } {
  const dir = new THREE.Vector2(b.x - a.x, b.z - a.z).normalize();
  return { dir, perp: new THREE.Vector2(-dir.y, dir.x) };
}

interface Barrier {
  gate: Gate;
  /** Braço da cancela (roda em z) ou estante (desliza em x). */
  moving: THREE.Object3D;
  kind: 'arm' | 'bookcase';
  target: number;
}

function distToSegment(px: number, pz: number, a: Space, b: Space): number {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const l2 = dx * dx + dz * dz;
  const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - a.x) * dx + (pz - a.z) * dz) / l2));
  return Math.hypot(px - (a.x + t * dx), pz - (a.z + t * dz));
}

/** Estante com livros (a da passagem secreta e as da biblioteca do castelo). Virada para +Z. */
export function bookcase(): THREE.Group {
  return model('tabuleiro', 'estante');
}

export class BoardObjects {
  readonly group = new THREE.Group();
  private readonly barriers: Barrier[] = [];
  private readonly levers = new Map<number, { stick: THREE.Object3D; target: number }>();
  private readonly tolls = new Map<string, { arm: THREE.Object3D; target: number; plate: TextPlate; cost: number }>();
  private readonly cannons = new Map<number, { obj: THREE.Object3D; kick: number; jet: THREE.Object3D | null }>();
  private bank: THREE.Group | null = null;
  private bankPlate: TextPlate | null = null;
  private bankBoard: THREE.Object3D | null = null;
  private bankAt = new THREE.Vector3();

  constructor(private readonly board: Board) {
    for (const gate of board.gates.filter((g) => g.lever)) this.buildBarrier(gate);
    for (const lever of board.levers) this.buildLever(lever.spaceId);
    for (const toll of board.tolls) this.buildToll(toll.from, toll.to, toll.cost, tollKey(toll));
    for (const c of board.cannons) this.buildCannon(c.spaceId, c.targets);
    const bank = board.spaces.find((s) => s.type === 'bank');
    if (bank) this.buildBank(bank);
  }

  // ── Construção ──────────────────────────────────────────

  /** Distância livre de um ponto a todos os caminhos do mapa. */
  private clearance(x: number, z: number): number {
    let best = Infinity;
    for (const s of this.board.spaces)
      for (const n of s.next) {
        if (this.board.tunnels.some((t) => t.from === s.id && t.to === n)) continue;
        best = Math.min(best, distToSegment(x, z, s, getSpace(this.board, n)));
      }
    return best;
  }

  /**
   * Ponto ao lado da casa (perpendicular ao caminho). Prefere o lado de lá do caminho (longe da
   * câmara, que olha de +Z para −Z), para não tapar o tabuleiro; só usa o lado de cá se do outro
   * lado não houver espaço livre.
   */
  private beside(s: Space, dist: number): { pos: THREE.Vector2; out: THREE.Vector2 } {
    const n = getSpace(this.board, s.next[0] ?? s.id);
    const dir = n === s ? new THREE.Vector2(1, 0) : new THREE.Vector2(n.x - s.x, n.z - s.z).normalize();
    let best = { pos: new THREE.Vector2(), out: new THREE.Vector2(), score: -Infinity };
    for (const sign of [1, -1]) {
      const out = new THREE.Vector2(-dir.y * sign, dir.x * sign);
      const pos = new THREE.Vector2(s.x + out.x * dist, s.z + out.y * dist);
      const clear = this.clearance(pos.x, pos.y);
      const score = Math.min(clear, 2) + (out.y <= 0.05 && clear >= 1 ? 3 : 0);
      if (score > best.score) best = { pos, out, score };
    }
    return best;
  }

  private buildBarrier(gate: Gate): void {
    const a = getSpace(this.board, gate.from);
    const b = getSpace(this.board, gate.to);
    const y = a.y ?? 0;
    const isTunnel = this.board.tunnels.some((t) => t.from === gate.from && t.to === gate.to);
    if (isTunnel) {
      // Estante que desliza e mostra uma porta escura (passagem secreta).
      const g = new THREE.Group();
      const hole = model('tabuleiro', 'passagem');
      const shelf = bookcase();
      g.add(hole, shelf);
      // Ao lado da casa, virada para ela.
      const { pos, out } = this.beside(a, 2.2);
      g.position.set(pos.x, y, pos.y);
      g.rotation.y = Math.atan2(-out.x, -out.y);
      this.group.add(g);
      this.barriers.push({ gate, moving: shelf, kind: 'bookcase', target: 0 });
      return;
    }
    const { dir } = frame(a, b);
    const g = new THREE.Group();
    g.position.set(a.x + dir.x * 1.8, y, a.z + dir.y * 1.8);
    g.rotation.y = Math.atan2(dir.x, dir.y); // x local atravessa o caminho
    // Postes de cada lado e braço às riscas que sobe quando abre.
    const gate3d = model('tabuleiro', 'cancela');
    const pivot = gate3d.getObjectByName('braco')!;
    g.add(gate3d);
    this.group.add(g);
    this.barriers.push({ gate, moving: pivot, kind: 'arm', target: 0 });
  }

  private buildLever(spaceId: number): void {
    const s = getSpace(this.board, spaceId);
    const { pos, out } = this.beside(s, 2.15);
    const g = new THREE.Group();
    g.position.set(pos.x, s.y ?? 0, pos.y);
    g.rotation.y = Math.atan2(out.x, out.y);
    // Alavanca do pack (KayKit Platformer): o manípulo é um nó à parte, com o eixo na base.
    const lever = prop('kaykit-platformer/lever_floor_base_red', { height: 1.6 });
    const handle = lever?.getObjectByName('lever_floor_red');
    if (!lever || !handle) return;
    handle.rotation.x = -0.6;
    g.add(lever);
    this.group.add(g);
    this.levers.set(spaceId, { stick: handle, target: -0.6 });
  }

  private buildToll(from: number, to: number, cost: number, key: string): void {
    const a = getSpace(this.board, from);
    const b = getSpace(this.board, to);
    const { dir, perp } = frame(a, b);
    const y = a.y ?? 0;
    const at = new THREE.Vector3(a.x + dir.x * 1.9, y, a.z + dir.y * 1.9);
    const booth = model('tabuleiro', 'portagem');
    const side = this.clearance(at.x + perp.x * 1.9, at.z + perp.y * 1.9) >= this.clearance(at.x - perp.x * 1.9, at.z - perp.y * 1.9) ? 1 : -1;
    booth.position.set(at.x + perp.x * 1.9 * side, y, at.z + perp.y * 1.9 * side);
    this.group.add(booth);
    const g = model('tabuleiro', 'cancela_portagem');
    g.position.copy(at);
    g.rotation.y = Math.atan2(dir.x, dir.y);
    const pivot = g.getObjectByName('braco')!;
    this.group.add(g);
    // Placar no telhado da cabine (que está sempre virada para a câmara), sem as pernas.
    const { root, plate } = this.buildBoard();
    root.getObjectByName('pernas')!.visible = false;
    root.scale.setScalar(0.85);
    root.position.y = 1.45;
    booth.add(root);
    this.tolls.set(key, { arm: pivot, target: 0, plate, cost });
    this.setTollOwner(key, null);
  }

  private buildCannon(spaceId: number, targets: number[]): void {
    const s = getSpace(this.board, spaceId);
    const tx = targets.reduce((a, t) => a + getSpace(this.board, t).x, 0) / targets.length;
    const tz = targets.reduce((a, t) => a + getSpace(this.board, t).z, 0) / targets.length;
    const aim = Math.atan2(tx - s.x, tz - s.z);
    const { pos } = this.beside(s, 2.6);
    const g = new THREE.Group();
    g.position.set(pos.x, s.y ?? 0, pos.y);
    let jet: THREE.Object3D | null = null;
    if (this.board.theme === 'volcano') {
      // Géiser: boca de rocha com brilho e um jato que sobe quando dispara.
      const geyser = model('tabuleiro', 'geiser');
      jet = geyser.getObjectByName('jato')!;
      jet.scale.y = 0.01;
      g.add(geyser);
    } else {
      // Canhão pirata do pack; no parque, o feito no Blender às riscas.
      const cannon = this.board.theme === 'park' ? model('tabuleiro', 'canhao_parque') : prop('kenney-pirate/cannon', { width: 2.2 }) ?? new THREE.Group();
      cannon.rotation.y = aim;
      g.add(cannon);
    }
    this.group.add(g);
    this.cannons.set(spaceId, { obj: g, kick: 0, jet });
  }

  private buildBank(s: Space): void {
    const { pos, out } = this.beside(s, 3.3);
    const g = new THREE.Group();
    g.position.set(pos.x, s.y ?? 0, pos.y);
    g.rotation.y = Math.atan2(-out.x, -out.y);
    g.scale.setScalar(0.85);
    // Edifício (a base desce abaixo do chão: num declive não fica nenhum canto no ar).
    g.add(model('tabuleiro', 'banco'));
    // Moeda do pack (KayKit Board Game), de pé na fachada: deitada, roda para ficar virada para a frente.
    const coin = prop('kaykit-boardgame/coin_gold', { width: 0.9 }) ?? new THREE.Group();
    coin.rotation.x = Math.PI / 2;
    coin.position.set(0, 2.45, 1.3); // à frente do frontão (z 1.28)
    g.add(coin);
    this.group.add(g);
    this.bank = g;
    this.bankAt.set(g.position.x, (s.y ?? 0) + BANK_TOP, g.position.z);
    const { root, plate } = this.buildBoard();
    this.group.add(root);
    this.bankBoard = root;
    this.bankPlate = plate;
    this.setBank(0);
  }

  /** Placar com o texto por pintar. */
  private buildBoard(): { root: THREE.Object3D; plate: TextPlate } {
    const root = model('tabuleiro', 'placar');
    const plate = new TextPlate(1.68, 0.96, { bg: '#1b2452' });
    // Encostada ao painel do modelo, com a mesma inclinação (ver 'placar' em blender/modelos/tabuleiro.py).
    plate.mesh.rotation.x = -0.3;
    plate.mesh.position.set(0, 1.05, 0).addScaledVector(new THREE.Vector3(0, Math.sin(0.3), Math.cos(0.3)), 0.06);
    root.add(plate.mesh);
    return { root, plate };
  }

  /**
   * Põe o placar do cofre ao lado ou à frente dele (nunca atrás, que a câmara não o via), sempre
   * virado para a câmara, no sítio mais longe dos caminhos e sem cenário (`scenery`) nem outros objetos.
   */
  placeBankBoard(scenery: THREE.Box3[]): void {
    const { bank, bankBoard } = this;
    if (!bank || !bankBoard) return;
    const box = new THREE.Box3();
    let best = -Infinity;
    for (const deg of [0, 180, 30, 150, 60, 120, 90]) {
      const a = THREE.MathUtils.degToRad(deg);
      const x = bank.position.x + Math.cos(a) * 2.7;
      const z = bank.position.z + Math.sin(a) * 2.7;
      const y = bank.position.y;
      box.min.set(x - 1.05, y + 0.3, z - 0.4);
      box.max.set(x + 1.05, y + 1.7, z + 0.4);
      const taken = scenery.some((b) => b.intersectsBox(box)) || this.group.children.some((o) => o !== bankBoard && o !== bank && Math.hypot(o.position.x - x, o.position.z - z) < 1.9);
      // Folga do meio e das duas pontas (o placar tem 2,1 m de largo).
      const score = Math.min(this.clearance(x - 1, z), this.clearance(x, z), this.clearance(x + 1, z), 2) - (taken ? 1.5 : 0);
      if (score <= best + 0.05) continue;
      best = score;
      bankBoard.position.set(x, y, z);
    }
  }

  /**
   * Sinais de madeira ao lado do caminho, com a seta no sentido em que se anda: um em cada saída dos
   * cruzamentos e, no resto, de 11 em 11 m. Só onde há chão à altura do caminho e nada de `scenery`
   * (nem outros objetos) no sítio; onde não couber, não há sinal.
   */
  placeSigns(scenery: THREE.Object3D): void {
    scenery.updateMatrixWorld(true);
    const grounds: THREE.Mesh[] = [];
    const blocks: THREE.Box3[] = [];
    scenery.traverseVisible((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || (o as THREE.InstancedMesh).isInstancedMesh) return;
      const box = new THREE.Box3().setFromObject(m);
      if (box.max.x - box.min.x > 14 || box.max.z - box.min.z > 14) grounds.push(m);
      else if (box.max.y - box.min.y > 0.5) blocks.push(box);
    });
    const ray = new THREE.Raycaster();
    const down = new THREE.Vector3(0, -1, 0);
    const box = new THREE.Box3();
    const others = [...this.group.children];
    const signs: THREE.Vector3[] = [];

    /** Sítio livre ao lado do troço `a → b`: primeiro o lado de lá (como em `beside`), a meio e depois mais perto das pontas. */
    const findSpot = (a: Space, b: Space, perp: THREE.Vector2, gap: number): THREE.Vector3 | null => {
      const far = perp.y <= 0 ? 1 : -1;
      for (const t of [0.5, 0.7, 0.3, 0.1])
        for (const side of [far, -far]) {
          const x = a.x + (b.x - a.x) * t + perp.x * 2.1 * side;
          const z = a.z + (b.z - a.z) * t + perp.y * 2.1 * side;
          const y = THREE.MathUtils.lerp(a.y ?? 0, b.y ?? 0, t);
          if (this.clearance(x, z) < 2.05) continue; // mais perto de outro caminho, parecia ser desse
          if (signs.some((s) => Math.hypot(s.x - x, s.z - z) < gap)) continue;
          if (others.some((o) => Math.hypot(o.position.x - x, o.position.z - z) < (o === this.bank ? 3 : 2))) continue;
          box.min.set(x - 0.7, y + 0.1, z - 0.7);
          box.max.set(x + 0.7, y + 1.9, z + 0.7);
          if (blocks.some((k) => k.intersectsBox(box))) continue;
          ray.set(new THREE.Vector3(x, y + 6, z), down);
          const hit = ray.intersectObjects(grounds, false)[0]?.point;
          if (hit && hit.y > y - 0.45 && hit.y < y + 0.7) return hit;
        }
      return null;
    };

    const edges = this.board.spaces.flatMap((s) =>
      s.next.filter((n) => !this.board.tunnels.some((t) => t.from === s.id && t.to === n)).map((n) => ({ a: s, b: getSpace(this.board, n), fork: s.next.length > 1 })),
    );
    for (const { a, b, fork } of [...edges.filter((e) => e.fork), ...edges.filter((e) => !e.fork)]) {
      const { dir, perp } = frame(a, b);
      const at = findSpot(a, b, perp, fork ? 2 : 11);
      if (!at) continue;
      signs.push(at);
      // Virado para a câmara do mapa (+z) e um pouco para quem vem a andar, que senão o via de lado.
      const face = perp.clone().multiplyScalar(perp.y >= 0 ? 1 : -1);
      const front = face.multiplyScalar(Math.cos(0.35)).addScaledVector(dir, -Math.sin(0.35));
      const sign = model('tabuleiro', 'sinal');
      sign.position.copy(at);
      sign.rotation.y = Math.atan2(front.x, front.y);
      if (front.y * dir.x - front.x * dir.y < 0) sign.scale.x = -1; // a seta do modelo aponta para +x
      this.group.add(sign);
    }
  }

  /** Sítio do objeto que pertence a esta casa (alavanca, canhão, banco ou cancela), se houver. */
  objectAt(spaceId: number): THREE.Vector3 | null {
    let o: THREE.Object3D | null | undefined =
      this.levers.get(spaceId)?.stick ??
      this.cannons.get(spaceId)?.obj ??
      (getSpace(this.board, spaceId).type === 'bank' ? this.bank : null) ??
      this.barriers.find((b) => b.gate.from === spaceId)?.moving;
    while (o && o.parent !== this.group) o = o.parent;
    return o?.position ?? null;
  }

  /** Assenta no terreno do Blender o que está ao lado das casas (o chão aí pode ser mais baixo ou mais alto). */
  seat(ground: THREE.Mesh): void {
    const ray = new THREE.Raycaster();
    const down = new THREE.Vector3(0, -1, 0);
    for (const o of this.group.children) {
      const p = o.position;
      const ys = [[0, 0], [0.9, 0], [-0.9, 0], [0, 0.9], [0, -0.9]].flatMap(([dx, dz]) => {
        ray.set(new THREE.Vector3(p.x + dx!, p.y + 20, p.z + dz!), down);
        const y = ray.intersectObject(ground, false)[0]?.point.y;
        return y !== undefined && Math.abs(y - p.y) < 2 ? [y] : [];
      });
      if (ys.length) p.y = ys.reduce((a, y) => a + y, 0) / ys.length;
    }
    if (!this.bank) return;
    this.bankAt.y = this.bank.position.y + BANK_TOP;
  }

  // ── Estado ──────────────────────────────────────────────

  setFlags(flags: Record<string, boolean>): void {
    for (const b of this.barriers) {
      const open = (flags[b.gate.flag] ?? false) === b.gate.openWhen;
      b.target = b.kind === 'arm' ? (open ? 1.35 : 0) : open ? 2.3 : 0;
    }
    for (const lever of this.board.levers) {
      const l = this.levers.get(lever.spaceId);
      if (l) l.target = flags[lever.flag] ? 0.6 : -0.6;
    }
  }

  /** Mostra quanto está no cofre. */
  setBank(amount: number): void {
    this.bankPlate?.paint([{ text: this.board.bankName ?? 'Banco', size: 0.45 }, { text: `${amount} 🪙`, color: '#ffd23f' }]);
  }

  bankPosition(): THREE.Vector3 {
    return this.bankAt.clone();
  }

  /** Quem é o dono da portagem (recebe a próxima). */
  setTollOwner(key: string, owner: string | null): void {
    const t = this.tolls.get(key);
    if (!t) return;
    t.plate.paint([{ text: owner ? `Dono: ${owner}` : 'Portagem', size: 0.45 }, { text: `${t.cost} 🪙`, color: '#ffd23f' }]);
  }

  /** Levanta a cancela da portagem por uns segundos. */
  openToll(key: string): void {
    const t = this.tolls.get(key);
    if (!t) return;
    t.target = 1.35;
    window.setTimeout(() => (t.target = 0), 2500);
  }

  /** Onde entra quem vai ser disparado (boca do canhão / do géiser). */
  cannonPosition(spaceId: number): THREE.Vector3 | null {
    const c = this.cannons.get(spaceId);
    return c ? c.obj.position.clone().setY(c.obj.position.y + (c.jet ? 0.3 : 0.9)) : null;
  }

  /** Coice do canhão / jato do géiser. */
  fire(spaceId: number): void {
    const c = this.cannons.get(spaceId);
    if (c) c.kick = 1;
  }

  update(dt: number): void {
    for (const b of this.barriers) {
      if (b.kind === 'arm') b.moving.rotation.z += (b.target - b.moving.rotation.z) * damp(4, dt);
      else b.moving.position.x += (b.target - b.moving.position.x) * damp(2.5, dt);
    }
    for (const l of this.levers.values()) l.stick.rotation.x += (l.target - l.stick.rotation.x) * damp(8, dt);
    for (const t of this.tolls.values()) t.arm.rotation.z += (-t.target - t.arm.rotation.z) * damp(5, dt);
    for (const c of this.cannons.values()) {
      if (c.kick <= 0) continue;
      c.kick = Math.max(0, c.kick - dt * 1.2);
      if (c.jet) {
        const h = Math.sin(c.kick * Math.PI) * 14;
        c.jet.scale.y = Math.max(0.01, h);
        c.jet.position.y = 0.3 + h / 2;
      } else {
        c.obj.scale.setScalar(1 + Math.sin(c.kick * Math.PI) * 0.18);
      }
    }
  }
}
