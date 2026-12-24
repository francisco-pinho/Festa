/**
 * Palco de "apresentação": uma pequena ilha com personagens alinhadas.
 * Usado no lobby, na escolha de personagens e no pódio final.
 */
import * as THREE from 'three';
import { createRng, getCharacter } from '@festa/game';
import { sound } from '../audio/Sound';
import type { Stage } from '../three/Engine';
import { CharacterModel, type CharacterAnim } from '../three/CharacterModel';
import { Dice } from '../three/Dice';
import { disposeObject, textSprite } from '../three/materials';
// `model` sozinho chocava com as variáveis `model` (CharacterModel) deste ficheiro.
import { PROPS, model as blenderModel, pickProp } from '../three/props';
import { damp, ease } from '../three/tweens';
import { Clouds, Water, setupSky } from './environment';
import { ROOM_SEATS, buildLivingRoom, type LivingRoom } from './livingRoom';

interface Slot {
  model: CharacterModel;
  label: THREE.Sprite | null;
  labelLift?: number;
  /** Nome por baixo dos pés (ecrã da ordem de jogo). */
  name?: THREE.Sprite;
  /** Na sala: o que faz quando está parado (sentado, aos dardos, à lareira…); «idle» passa a isto. */
  rest?: CharacterAnim;
  /** Última animação pedida (para não a recomeçar a cada atualização) e quando volta ao descanso. */
  asked?: CharacterAnim;
  backAt?: number;
  /** Na sala: próximo olhar para o lado (quando começa, para onde e quanto dura). */
  glance?: { at: number; yaw: number; len: number };
}

/** Ordem de jogo: os dados de cada um e o salto para lhes bater (segundos desde o salto; null parado). */
interface Roll {
  dice: Dice[];
  jump: number | null;
  baseY: number;
  /** Os dados a juntarem-se ao centro (segundos desde o início, de onde partiram e para onde vão). */
  merge: { t: number; total: number; from: THREE.Vector3[]; to: THREE.Vector3 } | null;
  /** Número grande da soma que fica no lugar dos dados, a crescer com ressalto. */
  number: { sprite: THREE.Sprite; base: THREE.Vector3; t: number } | null;
}

const JUMP_TIME = 0.45;
const MERGE_TIME = 0.3;
const POP_TIME = 0.4;

interface Confetti {
  mesh: THREE.InstancedMesh;
  velocities: THREE.Vector3[];
  spins: THREE.Vector3[];
  positions: THREE.Vector3[];
  rotations: THREE.Euler[];
}

export class ShowcaseStage implements Stage {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 400);
  private readonly water = new Water(300);
  private readonly clouds = new Clouds(createRng(3), 10, 70);
  private readonly slots = new Map<string, Slot>();
  private readonly rolls = new Map<string, Roll>();
  private readonly podium = new THREE.Group();
  private confetti: Confetti | null = null;
  private orbit = 0;
  private orbitSpeed = 0.08;
  private camTarget = new THREE.Vector3(0, 1.5, 0);
  private camDistance = 15;
  private camHeight = 5;

  /** Câmara a voar para um sítio (ex.: a televisão da sala); null = vista normal. */
  private fly: { pos: THREE.Vector3; look: THREE.Vector3 } | null = null;
  private readonly camPos = new THREE.Vector3();
  private readonly camLook = new THREE.Vector3();
  private camReady = false;

  /** Leva a câmara até `pos` a olhar para `look` (a andar pela sala). */
  flyTo(pos: THREE.Vector3, look: THREE.Vector3): void {
    this.fly = { pos: pos.clone(), look: look.clone() };
  }

  /** Volta à vista normal (também a andar). */
  flyHome(): void {
    this.fly = null;
  }

  /** Sala de estar (ecrã inicial) em vez da ilha. */
  private readonly room: LivingRoom | null = null;

  /** Televisão da sala (null fora da sala). */
  get tv(): LivingRoom['tv'] | null {
    return this.room?.tv ?? null;
  }

  get qr(): LivingRoom['qr'] | null {
    return this.room?.qr ?? null;
  }

  constructor(opts: { room?: boolean } = {}) {
    if (opts.room) {
      this.room = buildLivingRoom(this.scene);
      this.scene.add(this.podium);
      return;
    }
    setupSky(this.scene, { fog: [60, 160] });
    this.scene.add(this.water.mesh, this.clouds.group, this.podium);

    // Ilha: areia com o topo em y 0 e relva com o topo em y 0,15 (blender/modelos/resultados.py).
    this.scene.add(blenderModel('resultados', 'ilha'));

    const rng = createRng(11);
    for (let i = 0; i < 9; i++) {
      const a = Math.PI * 0.95 + (i / 8) * Math.PI * 1.1;
      // Palmeiras do pack Pirate da Kenney (carregadas com a sala, ROOM_PROPS).
      const tree = pickProp(PROPS.palms, rng.next(), { height: 4.5 + rng.next() * 2 });
      if (!tree) continue;
      tree.position.set(Math.cos(a) * (10 + rng.next() * 2.5), 0.1, Math.sin(a) * (9 + rng.next() * 2));
      this.scene.add(tree);
    }
  }

  /** Mostra personagens em arco, viradas para a câmara. */
  setLineup(entries: { key: string; characterId: string; label?: string; labelColor?: string; name?: string; seat?: number }[]): void {
    for (const key of [...this.slots.keys()]) if (!entries.some((e) => e.key === key)) this.remove(key);
    const n = entries.length;
    const spread = Math.min(1.25, 0.15 + n * 0.11);
    entries.forEach((e, i) => {
      let slot = this.slots.get(e.key);
      if (!slot || slot.model.def.id !== e.characterId) {
        if (slot) this.remove(e.key);
        const model = new CharacterModel(getCharacter(e.characterId));
        this.scene.add(model.root);
        slot = { model, label: null };
        this.slots.set(e.key, slot);
        model.root.scale.setScalar(0.01);
      }
      const seat = this.room ? ROOM_SEATS[e.seat ?? i] : undefined;
      if (seat) {
        // Sala de estar: cada um no seu lugar e a fazer alguma coisa (sofá, cadeirões, chão, dardos,
        // lareira, petiscos).
        slot.model.root.position.set(seat.x, seat.y ?? 0.02, seat.z);
        slot.model.faceYaw(seat.yaw, true);
        slot.model.steadyHead = true;
        if (slot.rest !== seat.anim) {
          slot.rest = seat.anim;
          slot.model.restAnim = seat.anim;
          if (!slot.asked || slot.asked === 'idle') slot.model.setAnim(seat.anim);
        }
      } else {
        const a = n === 1 ? 0 : -spread / 2 + (i / (n - 1)) * spread;
        const r = 8.5;
        slot.model.root.position.set(Math.sin(a) * r, 0.1, -Math.cos(a) * r + 6);
        slot.model.faceYaw(-a * 0.6, true);
      }
      // Nomes em duas alturas alternadas, para não se sobreporem quando há muitas personagens.
      // Na sala cada um tem o seu lugar: o nome fica logo acima da cabeça (mais baixo se sentado).
      slot.labelLift = seat ? (seat.anim === 'sit' ? -0.75 : -0.45) : n > 5 && i % 2 === 1 ? 0.6 : 0;
      this.setLabel(e.key, e.label ?? null, e.labelColor);
      this.setName(e.key, e.name ?? null);
    });
  }

  /** Nome por baixo dos pés; vizinhos em alturas alternadas (como os rótulos) para não se sobreporem. */
  private setName(key: string, text: string | null): void {
    const slot = this.slots.get(key);
    if (!slot) return;
    if (slot.name) {
      slot.model.root.remove(slot.name);
      disposeObject(slot.name);
      slot.name = undefined;
    }
    if (!text) return;
    slot.name = textSprite(text, { height: 0.42 });
    slot.name.position.y = slot.name.userData.baseY = -0.3 - (slot.labelLift ? 0.5 : 0);
    slot.model.root.add(slot.name);
  }

  /** Levanta a personagem (salto para bater nos dados); o nome fica no chão. */
  private liftSlot(slot: Slot, baseY: number, h: number): void {
    slot.model.root.position.y = baseY + h;
    if (slot.name) slot.name.position.y = (slot.name.userData.baseY as number) - h;
  }

  setLabel(key: string, text: string | null, color = '#ffffff'): void {
    const slot = this.slots.get(key);
    if (!slot) return;
    if (slot.label) {
      slot.model.root.remove(slot.label);
      disposeObject(slot.label);
      slot.label = null;
    }
    if (!text) return;
    slot.label = textSprite(text, { height: this.room ? 0.38 : 0.55, color });
    slot.label.position.y = 2.9 + (slot.labelLift ?? 0);
    slot.model.root.add(slot.label);
  }

  /** Onde está a personagem (para a estrela descer até ela). */
  positionOf(key: string): THREE.Vector3 | null {
    return this.slots.get(key)?.model.root.position.clone() ?? null;
  }

  setAnim(key: string, anim: CharacterAnim): void {
    const slot = this.slots.get(key);
    if (!slot) return;
    if (!slot.rest) {
      slot.model.setAnim(anim);
      return;
    }
    // Na sala: não recomeça a mesma animação a cada atualização do ecrã.
    if (slot.asked === anim) return;
    slot.asked = anim;
    if (anim === 'idle') {
      slot.backAt = undefined;
      slot.model.setAnim(slot.rest);
    } else if (anim === 'cheer') {
      // Pronto: festeja um bocadinho e volta ao que estava a fazer.
      slot.model.setAnim('cheer');
      slot.backAt = this.clock + 2;
    } else slot.model.setAnim(anim);
  }

  setFaded(key: string, faded: boolean): void {
    this.slots.get(key)?.model.setFaded(faded);
  }

  /** Ordem de jogo (todos ao mesmo tempo): `count` dados a girar por cima da cabeça. */
  spawnDice(key: string, count: number): void {
    const slot = this.slots.get(key);
    if (!slot) return;
    this.clearDice(key);
    const p = slot.model.root.position;
    // Vizinhos em alturas alternadas (como os nomes), para os dados não se sobreporem.
    const y = p.y + 3.25 + (slot.labelLift ?? 0) * 1.5;
    const dice = Array.from({ length: count }, (_, i) => {
      const d = new Dice(0.62);
      d.root.position.set(p.x + (i - (count - 1) / 2) * 0.72, y, p.z);
      this.scene.add(d.root);
      return d;
    });
    this.rolls.set(key, { dice, jump: null, baseY: p.y, merge: null, number: null });
  }

  /** Salta e bate nos dados: os primeiros que ainda giram param nos valores dados, virados para a câmara. */
  hitDice(key: string, values: number[]): void {
    const slot = this.slots.get(key);
    const roll = this.rolls.get(key);
    if (!slot || !roll) return;
    sound.play('dice');
    slot.model.setAnim('hit');
    roll.jump = 0;
    const cam = this.camera.position;
    roll.dice
      .filter((d) => d.value === null)
      .slice(0, values.length)
      .forEach((d, i) => {
        const p = d.root.position;
        const flat = Math.hypot(cam.x - p.x, cam.z - p.z);
        d.settle(values[i] ?? 1, Math.atan2(cam.x - p.x, cam.z - p.z), Math.max(0, Math.atan2(cam.y - p.y, flat)));
      });
  }

  /** Os dados juntam-se ao centro, encolhem e dão lugar ao número grande da soma. */
  revealTotal(key: string, total: number): void {
    const roll = this.rolls.get(key);
    if (!roll || roll.merge || !roll.dice.length) return;
    const from = roll.dice.map((d) => d.root.position.clone());
    const to = from.reduce((a, p) => a.add(p), new THREE.Vector3()).divideScalar(from.length);
    roll.merge = { t: 0, total, from, to };
  }

  private dropDice(roll: Roll): void {
    for (const d of roll.dice) {
      this.scene.remove(d.root);
      d.dispose();
    }
    roll.dice = [];
  }

  clearDice(key: string): void {
    const roll = this.rolls.get(key);
    if (!roll) return;
    this.dropDice(roll);
    if (roll.number) {
      this.scene.remove(roll.number.sprite);
      disposeObject(roll.number.sprite);
    }
    const slot = this.slots.get(key);
    if (slot && roll.jump !== null) this.liftSlot(slot, roll.baseY, 0);
    this.rolls.delete(key);
  }

  view(opts: { distance?: number; height?: number; orbitSpeed?: number; target?: THREE.Vector3 }): void {
    if (opts.distance !== undefined) this.camDistance = opts.distance;
    if (opts.height !== undefined) this.camHeight = opts.height;
    if (opts.orbitSpeed !== undefined) this.orbitSpeed = opts.orbitSpeed;
    if (opts.target) this.camTarget.copy(opts.target);
  }

  /** Pódio: 1.º ao centro, 2.º à esquerda, 3.º à direita; os restantes atrás. */
  showPodium(ranked: { key: string; characterId: string; rank: number; name: string }[]): void {
    this.setLineup([]);
    disposeObject(this.podium);
    this.podium.clear();
    // Degraus podio_1..3 (2,4 × 2,4, com as alturas daqui) do Blender.
    const places = [
      { x: 0, h: 2.4 },
      { x: -2.6, h: 1.6 },
      { x: 2.6, h: 1.0 },
    ];
    for (const [i, p] of places.entries()) {
      const block = blenderModel('resultados', `podio_${i + 1}`);
      block.position.set(p.x, 0, 3);
      const num = textSprite(String(i + 1), { height: 0.9, color: '#ffffff' });
      num.position.set(p.x, p.h / 2, 4.3);
      this.podium.add(block, num);
    }
    let back = 0;
    const backTotal = ranked.filter((r) => r.rank > 3).length;
    // Os de trás ficam nos intervalos entre degraus (ao meio ficavam com o nome por cima do vencedor).
    const BACK_X = [-1.3, 1.3, -3.9, 3.9, -5.4, 5.4, -6.7, 6.7, -8, 8];
    for (const r of ranked) {
      const model = new CharacterModel(getCharacter(r.characterId));
      this.scene.add(model.root);
      const slot: Slot = { model, label: null };
      this.slots.set(r.key, slot);
      if (r.rank <= 3) {
        const p = places[r.rank - 1]!;
        // Empates no mesmo degrau ficam lado a lado.
        const same = ranked.filter((o) => o.rank === r.rank);
        const idx = same.indexOf(r);
        const off = same.length > 1 ? (idx - (same.length - 1) / 2) * Math.min(1.1, 2.2 / (same.length - 1)) : 0;
        model.root.position.set(p.x + off, p.h, 3);
        model.setAnim(r.rank === 1 ? 'cheer' : 'idle');
      } else {
        const x = BACK_X[back] ?? back * 1.3;
        model.root.position.set(x, 0.1, -0.8);
        model.setAnim('sad');
        back++;
      }
      this.setLabel(r.key, r.name);
      // Nomes de empatados/vizinhos em alturas alternadas para não se sobreporem.
      const label = this.slots.get(r.key)?.label;
      const sameRank = ranked.filter((o) => o.rank === r.rank);
      if (label && sameRank.indexOf(r) % 2 === 1) label.position.y += 0.6;
      if (label && r.rank > 3 && backTotal > 4) label.position.y += 0.6 + (back % 2 ? 0 : 0.45);
    }
    this.view({ distance: backTotal > 4 ? 16 : 13, height: backTotal > 4 ? 5.5 : 4.5, orbitSpeed: 0, target: new THREE.Vector3(0, 2.2, 1.5) });
    this.orbit = 0;
    this.spawnConfetti();
  }

  private spawnConfetti(): void {
    const count = 260;
    const geo = new THREE.PlaneGeometry(0.16, 0.26);
    const mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
    const inst = new THREE.InstancedMesh(geo, mat, count);
    const colors = ['#ff5a5f', '#ffd23f', '#3fa7ff', '#4cd964', '#b36bff', '#ff8fc7'];
    const c: Confetti = { mesh: inst, velocities: [], spins: [], positions: [], rotations: [] };
    for (let i = 0; i < count; i++) {
      inst.setColorAt(i, new THREE.Color(colors[i % colors.length]!));
      c.positions.push(new THREE.Vector3((Math.random() - 0.5) * 16, 8 + Math.random() * 10, (Math.random() - 0.5) * 8));
      c.velocities.push(new THREE.Vector3((Math.random() - 0.5) * 0.6, -1.2 - Math.random(), (Math.random() - 0.5) * 0.6));
      c.spins.push(new THREE.Vector3(Math.random() * 6, Math.random() * 6, Math.random() * 6));
      c.rotations.push(new THREE.Euler());
    }
    this.confetti = c;
    this.scene.add(inst);
  }

  private remove(key: string): void {
    const slot = this.slots.get(key);
    if (!slot) return;
    this.scene.remove(slot.model.root);
    slot.model.dispose();
    if (slot.label) disposeObject(slot.label);
    if (slot.name) disposeObject(slot.name);
    this.slots.delete(key);
  }

  private clock = 0;

  /** Na sala, de vez em quando, a personagem vira a cabeça devagar para um lado e volta (sem sair do lugar). */
  private idleGlance(slot: Slot, time: number): void {
    const pick = () => (Math.random() < 0.5 ? -1 : 1) * (0.25 + Math.random() * 0.25);
    const g = (slot.glance ??= { at: time + 3 + Math.random() * 6, yaw: pick(), len: 2.4 });
    const k = (time - g.at) / g.len;
    if (k >= 1) {
      Object.assign(g, { at: time + 5 + Math.random() * 7, yaw: pick(), len: 2 + Math.random() * 1.5 });
      slot.model.pose.headY = 0;
      return;
    }
    slot.model.pose.headY = k > 0 && slot.asked !== 'cheer' ? g.yaw * Math.sin(Math.PI * k) ** 2 : 0;
  }

  update(dt: number, time: number): void {
    this.clock = time;
    this.room?.update(time);
    for (const slot of this.slots.values()) {
      if (slot.backAt !== undefined && time >= slot.backAt && slot.rest) {
        slot.backAt = undefined;
        slot.model.setAnim(slot.rest);
      }
    }
    if (!this.room) {
      this.water.update(time);
      this.clouds.update(dt);
    }
    for (const slot of this.slots.values()) {
      if (this.room && slot.rest) this.idleGlance(slot, time);
      slot.model.update(dt);
      const s = slot.model.root.scale.x;
      if (s < 1) slot.model.root.scale.setScalar(Math.min(1, s + (1 - s) * damp(8, dt) + 0.01));
    }
    for (const [key, roll] of this.rolls) {
      for (const d of roll.dice) d.update(dt);
      const m = roll.merge;
      if (m && roll.dice.length) {
        m.t += dt;
        const e = ease.in(Math.min(1, m.t / MERGE_TIME));
        roll.dice.forEach((d, i) => {
          d.root.position.lerpVectors(m.from[i]!, m.to, e);
          d.root.scale.setScalar(1 - e * 0.99);
        });
        if (m.t >= MERGE_TIME) {
          this.dropDice(roll);
          const sprite = textSprite(String(m.total), { height: 1.15, color: '#ffd23f', number: true });
          sprite.position.copy(m.to);
          roll.number = { sprite, base: sprite.scale.clone(), t: 0 };
          sprite.scale.multiplyScalar(0.01);
          this.scene.add(sprite);
          sound.play('beep', { vol: 0.4 });
        }
      }
      const num = roll.number;
      if (num && num.t < POP_TIME) {
        num.t += dt;
        num.sprite.scale.copy(num.base).multiplyScalar(Math.max(0.01, ease.backOut(Math.min(1, num.t / POP_TIME))));
      }
      if (roll.jump === null) continue;
      roll.jump += dt;
      const k = Math.min(1, roll.jump / JUMP_TIME);
      const slot = this.slots.get(key);
      if (slot) this.liftSlot(slot, roll.baseY, Math.sin(k * Math.PI) * 1.1);
      if (k >= 1) {
        roll.jump = null;
        slot?.model.setAnim('idle');
      }
    }
    if (this.confetti) {
      const m = new THREE.Matrix4();
      const q = new THREE.Quaternion();
      const one = new THREE.Vector3(1, 1, 1);
      const c = this.confetti;
      for (let i = 0; i < c.positions.length; i++) {
        const p = c.positions[i]!;
        p.addScaledVector(c.velocities[i]!, dt);
        p.x += Math.sin(time * 2 + i) * dt * 0.5;
        if (p.y < 0) p.y = 14;
        const r = c.rotations[i]!;
        r.x += c.spins[i]!.x * dt;
        r.y += c.spins[i]!.y * dt;
        m.compose(p, q.setFromEuler(r), one);
        c.mesh.setMatrixAt(i, m);
      }
      c.mesh.instanceMatrix.needsUpdate = true;
    }
    this.orbit += dt * this.orbitSpeed;
    const angle = Math.sin(this.orbit) * 0.35;
    const homePos = new THREE.Vector3(
      this.camTarget.x + Math.sin(angle) * this.camDistance,
      this.camTarget.y + this.camHeight,
      this.camTarget.z + Math.cos(angle) * this.camDistance,
    );
    const pos = this.fly?.pos ?? homePos;
    const look = this.fly?.look ?? this.camTarget;
    if (!this.camReady || (!this.fly && this.camPos.distanceToSquared(homePos) < 1e-4)) {
      this.camPos.copy(pos);
      this.camLook.copy(look);
      this.camReady = true;
    } else {
      // A andar: depressa ao início e a abrandar ao chegar.
      const k = damp(this.fly ? 2.4 : 3, dt);
      this.camPos.lerp(pos, k);
      this.camLook.lerp(look, k);
    }
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
  }

  dispose(): void {
    // Os materiais dos dados são partilhados: tirar os dados antes de libertar a cena.
    for (const key of [...this.rolls.keys()]) this.clearDice(key);
    for (const key of [...this.slots.keys()]) this.remove(key);
    disposeObject(this.scene);
  }
}
