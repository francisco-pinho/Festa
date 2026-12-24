/**
 * Personagem 3D com esqueleto e animações (modelos KayKit, CC0).
 *
 * Mantém a interface antiga (root, setAnim, faceTowards, faceYaw, setFaded,
 * update, dispose) para o resto do jogo não mudar, e acrescenta:
 *  - mais animações (saltar, socos, defender, esquivar, lançar, cair, levantar…);
 *  - `hand('left'|'right')` / `attach()` para segurar objetos nas mãos.
 *
 * O `root` está aos pés da personagem e ela olha para +Z.
 */
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import type { CharacterDef } from '@festa/game';
import { damp } from './tweens';
import { toonUnique } from './materials';
import { LOOKS, getAsset, getCharacterTexture } from './characterAssets';
import { buildAccessory } from './accessories';

export type CharacterAnim =
  | 'idle'
  | 'walk'
  | 'run'
  | 'cheer'
  | 'sad'
  | 'dizzy'
  | 'hit'
  | 'jump'
  | 'punchLeft'
  | 'punchRight'
  | 'block'
  | 'hurt'
  | 'dodgeLeft'
  | 'dodgeRight'
  | 'dodgeBack'
  | 'throw'
  | 'fall'
  | 'lie'
  | 'getUp'
  | 'sit'
  | 'fightIdle'
  | 'hook'
  | 'uppercut'
  | 'blockHit'
  | 'strafeLeft'
  | 'strafeRight'
  | 'walkBack'
  | 'batIdle'
  | 'batSwing'
  | 'crouch'
  | 'catch'
  | 'backhand'
  | 'serve'
  | 'talk'
  | 'talk2'
  | 'aim'
  | 'warm'
  | 'drink'
  | 'fiddle'
  | 'wave'
  | 'sitChair'
  | 'sneak'
  | 'crawl'
  | 'pushUps'
  | 'dig'
  | 'fish'
  | 'hammer'
  | 'taunt'
  | 'kick';

interface AnimSpec {
  clip: string;
  loop: boolean;
  /** Velocidade de reprodução. */
  speed?: number;
  /** Ao acabar (animações de uma vez), volta a 'idle'. */
  thenIdle?: boolean;
}

/** Nomes das animações do pack «KayKit Character Animations 1.1» (Rig_Medium). */
const ANIMS: Record<CharacterAnim, AnimSpec> = {
  idle: { clip: 'Idle_A', loop: true },
  walk: { clip: 'Walking_A', loop: true },
  run: { clip: 'Running_A', loop: true },
  cheer: { clip: 'Cheering', loop: true },
  sad: { clip: 'Idle_B', loop: true, speed: 0.5 },
  dizzy: { clip: 'Hit_B', loop: true, speed: 0.6 },
  hit: { clip: 'Melee_Unarmed_Attack_Punch_A', loop: false, speed: 1.4 },
  jump: { clip: 'Jump_Full_Short', loop: false, thenIdle: true },
  punchLeft: { clip: 'Melee_Unarmed_Attack_Punch_A', loop: false, speed: 1.6, thenIdle: true },
  punchRight: { clip: 'Melee_1H_Attack_Stab', loop: false, speed: 1.8, thenIdle: true },
  block: { clip: 'Melee_Blocking', loop: true },
  hurt: { clip: 'Hit_A', loop: false, speed: 1.3, thenIdle: true },
  dodgeLeft: { clip: 'Dodge_Left', loop: false, speed: 1.4, thenIdle: true },
  dodgeRight: { clip: 'Dodge_Right', loop: false, speed: 1.4, thenIdle: true },
  dodgeBack: { clip: 'Dodge_Backward', loop: false, speed: 1.4, thenIdle: true },
  throw: { clip: 'Throw', loop: false, speed: 1.2, thenIdle: true },
  fall: { clip: 'Death_A', loop: false },
  lie: { clip: 'Lie_Idle', loop: true },
  getUp: { clip: 'Lie_StandUp', loop: false, speed: 1.3, thenIdle: true },
  sit: { clip: 'Sit_Floor_Idle', loop: true },
  fightIdle: { clip: 'Melee_Unarmed_Idle', loop: true },
  hook: { clip: 'Melee_1H_Attack_Slice_Horizontal', loop: false, speed: 1.9, thenIdle: true },
  uppercut: { clip: 'Ranged_Magic_Raise', loop: false, speed: 2.2, thenIdle: true },
  blockHit: { clip: 'Melee_Block_Hit', loop: false, speed: 1.4, thenIdle: true },
  strafeLeft: { clip: 'Running_Strafe_Left', loop: true, speed: 0.7 },
  strafeRight: { clip: 'Running_Strafe_Right', loop: true, speed: 0.7 },
  walkBack: { clip: 'Walking_Backwards', loop: true },
  batIdle: { clip: 'Melee_2H_Idle', loop: true },
  batSwing: { clip: 'Melee_2H_Attack_Slice', loop: false, speed: 2.2, thenIdle: true },
  crouch: { clip: 'Sit_Chair_Idle', loop: true },
  catch: { clip: 'Melee_Block', loop: false, speed: 1.6, thenIdle: true },
  backhand: { clip: 'Melee_1H_Attack_Slice_Diagonal', loop: false, speed: 1.9, thenIdle: true },
  serve: { clip: 'Melee_1H_Attack_Chop', loop: false, speed: 1.6, thenIdle: true },
  talk: { clip: 'Interact', loop: false, speed: 0.9, thenIdle: true },
  talk2: { clip: 'Ranged_Magic_Spellcasting_Long', loop: false, speed: 1.1, thenIdle: true },
  // Sala de estar (ecrã inicial): a apontar um dardo, a aquecer as mãos à lareira, a beber, a mexer em algo.
  aim: { clip: 'Ranged_1H_Aiming', loop: true, speed: 0.6 },
  warm: { clip: 'Ranged_Magic_Spellcasting', loop: true, speed: 0.35 },
  drink: { clip: 'Holding_A', loop: true, speed: 0.45 },
  fiddle: { clip: 'Working_A', loop: true, speed: 0.5 },
  // Novas (pack de animações grátis).
  wave: { clip: 'Waving', loop: false, thenIdle: true },
  sitChair: { clip: 'Sit_Chair_Idle', loop: true },
  sneak: { clip: 'Sneaking', loop: true },
  crawl: { clip: 'Crawling', loop: true },
  pushUps: { clip: 'Push_Ups', loop: true },
  dig: { clip: 'Digging', loop: true },
  fish: { clip: 'Fishing_Idle', loop: true },
  hammer: { clip: 'Hammering', loop: true },
  taunt: { clip: 'Skeletons_Taunt', loop: false, thenIdle: true },
  kick: { clip: 'Melee_Unarmed_Attack_Kick', loop: false, speed: 1.4, thenIdle: true },
};

/** Altura final das personagens no mundo (topo da cabeça). */
const TARGET_HEIGHT = 2.3;

export class CharacterModel {
  readonly root = new THREE.Group();
  readonly def: CharacterDef;
  anim: CharacterAnim = 'idle';
  /** Animação para onde se volta depois das animações de uma vez (ex.: guarda no boxe). */
  restAnim: CharacterAnim = 'idle';

  /** Do osso da cabeça (no pescoço) ao topo do que se vê, com chapéu ou orelhas. */
  readonly headTop: number;

  private readonly body = new THREE.Group();
  private readonly model: THREE.Object3D;
  private readonly mixer: THREE.AnimationMixer;
  private readonly actions = new Map<string, THREE.AnimationAction>();
  private current: THREE.AnimationAction | null = null;
  private readonly materials: THREE.MeshToonMaterial[] = [];
  private readonly extraGeometries: THREE.BufferGeometry[] = [];
  private readonly bones: { head?: THREE.Object3D; chest?: THREE.Object3D; left?: THREE.Object3D; right?: THREE.Object3D } = {};
  private propeller: THREE.Object3D | null = null;
  private targetYaw = 0;
  /** Cabeça e peito como a animação os deixou, sem poses extra (repostos a cada imagem, para elas não se acumularem). */
  private animHead: THREE.Quaternion | null = null;
  private animChest: THREE.Quaternion | null = null;
  private t = Math.random() * 10;
  private flashTime = 0;
  /** Pose extra contínua (rad), somada por cima da animação a cada imagem (ex.: narrador a falar). */
  readonly pose = { headX: 0, headY: 0, headZ: 0, chestY: 0, chestZ: 0 };
  /** Cabeça suavizada (sem esticões da animação); usada na sala de estar. */
  steadyHead = false;
  private smoothHead: THREE.Quaternion | null = null;
  /** Recuo da cabeça ao levar um soco (rad), decai sozinho. */
  private headKick = new THREE.Vector2();
  /** Contorno de luz (rim) na cor do jogador, partilhado por todos os materiais deste boneco. */
  private readonly rim = { rimColor: { value: new THREE.Color('#ffffff') }, rimStrength: { value: 0 } };
  private ring: THREE.Mesh | null = null;
  /** Mãos presas a objetos (IK dos braços): cada mão vai ao ponto do mundo onde está o alvo. */
  private readonly reachTargets: { left: THREE.Object3D | null; right: THREE.Object3D | null } = { left: null, right: null };
  private arms: Record<'left' | 'right', THREE.Object3D[]> | null = null;

  /** Agarra objetos com as mãos (ex.: remo): os braços dobram-se para as mãos chegarem lá. `null` larga. */
  reach(left: THREE.Object3D | null, right: THREE.Object3D | null): void {
    this.reachTargets.left = left;
    this.reachTargets.right = right;
    if (!this.arms) {
      const get = (n: string) => this.model.getObjectByName(n);
      const chain = (s: 'l' | 'r') => [get(`upperarm${s}`), get(`lowerarm${s}`), get(`hand${s}`)].filter(Boolean) as THREE.Object3D[];
      this.arms = { left: chain('l'), right: chain('r') };
    }
  }

  /** IK simples (CCD): roda antebraço e braço para a mão se aproximar do alvo. */
  private solveArms(): void {
    if (!this.arms || (!this.reachTargets.left && !this.reachTargets.right)) return;
    this.root.updateWorldMatrix(true, true);
    const target = new THREE.Vector3();
    const eff = new THREE.Vector3();
    const pos = new THREE.Vector3();
    const q = new THREE.Quaternion();
    const wq = new THREE.Quaternion();
    const pq = new THREE.Quaternion();
    for (const side of ['left', 'right'] as const) {
      const t = this.reachTargets[side];
      const chain = this.arms[side];
      if (!t || chain.length < 3) continue;
      t.updateWorldMatrix(true, false);
      t.getWorldPosition(target);
      const hand = chain[2]!;
      for (let iter = 0; iter < 6; iter++) {
        for (const bone of [chain[1]!, chain[0]!]) {
          bone.getWorldPosition(pos);
          hand.getWorldPosition(eff);
          const a = eff.sub(pos).normalize();
          const b = target.clone().sub(pos).normalize();
          if (a.dot(b) > 0.9999) continue;
          q.setFromUnitVectors(a, b);
          bone.getWorldQuaternion(wq);
          bone.parent!.getWorldQuaternion(pq);
          bone.quaternion.copy(pq.invert().multiply(q.multiply(wq)));
          bone.updateWorldMatrix(false, true);
        }
      }
    }
  }

  /** Acrescenta ao material toon um brilho nas bordas (efeito fresnel) com a cor do jogador. */
  private addRim(m: THREE.MeshToonMaterial): void {
    const rim = this.rim;
    m.onBeforeCompile = (shader) => {
      shader.uniforms.rimColor = rim.rimColor;
      shader.uniforms.rimStrength = rim.rimStrength;
      shader.fragmentShader = shader.fragmentShader
        .replace('void main() {', 'uniform vec3 rimColor;\nuniform float rimStrength;\nvoid main() {')
        .replace(
          '#include <opaque_fragment>',
          `#include <opaque_fragment>
          float rimF = 1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0);
          gl_FragColor.rgb += rimColor * smoothstep(0.45, 1.0, rimF) * rimStrength;`,
        );
    };
    m.customProgramCacheKey = () => 'festa-rim';
  }

  /**
   * Destaque na cor do jogador: contorno de luz no boneco e (opcional) anel no chão.
   * `strength` 0 desliga o contorno.
   */
  setHighlight(color: THREE.ColorRepresentation, strength = 0.55, ring = false): void {
    this.rim.rimColor.value.set(color);
    this.rim.rimStrength.value = strength;
    if (ring && !this.ring) {
      const geo = new THREE.RingGeometry(0.55, 0.78, 40);
      geo.rotateX(-Math.PI / 2);
      this.ring = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, depthWrite: false }));
      this.ring.position.y = 0.03;
      this.ring.renderOrder = 2;
      this.root.add(this.ring);
    } else if (this.ring) (this.ring.material as THREE.MeshBasicMaterial).color.set(color);
    if (!ring && this.ring) this.ring.visible = false;
    else if (this.ring) this.ring.visible = true;
  }

  constructor(def: CharacterDef) {
    this.def = def;
    const look = LOOKS[def.id] ?? { base: 'Rogue' as const, hat: false, accessory: false };
    const asset = getAsset(look.base);
    this.model = cloneSkinned(asset.scene);

    const texture = getCharacterTexture(def.id);
    const material = toonUnique('#ffffff', { map: texture });
    this.addRim(material);
    this.materials.push(material);
    this.model.traverse((o) => {
      const parentName = o.parent?.name ?? '';
      if ((o as THREE.Mesh).isMesh) {
        const m = o as THREE.Mesh;
        // Sem armas/escudos/livros nas mãos.
        if (parentName.startsWith('handslot')) m.visible = false;
        if (/(Hat|Helmet|HelmetVisor|Hood)$/.test(m.name)) m.visible = look.hat;
        if (/_Quiver$/.test(m.name)) m.visible = false;
        m.material = material;
        m.castShadow = true;
        m.frustumCulled = false; // malhas com esqueleto: a caixa não acompanha a animação
      }
    });
    this.bones.head = this.model.getObjectByName('head');
    this.bones.chest = this.model.getObjectByName('chest');
    if (this.bones.head) this.animHead = this.bones.head.quaternion.clone();
    if (this.bones.chest) this.animChest = this.bones.chest.quaternion.clone();
    // O GLTFLoader tira os pontos dos nomes: 'handslot.l' passa a 'handslotl'.
    this.bones.left = this.model.getObjectByName('handslotl') ?? this.model.getObjectByName('handslot.l');
    this.bones.right = this.model.getObjectByName('handslotr') ?? this.model.getObjectByName('handslot.r');

    // Escala normalizada + forma do corpo
    const s = TARGET_HEIGHT / asset.height;
    const shape = def.body === 'chubby' ? new THREE.Vector3(1.12, 0.97, 1.1) : def.body === 'tall' ? new THREE.Vector3(0.96, 1.06, 0.96) : new THREE.Vector3(1, 1, 1);
    this.body.scale.set(s * shape.x, s * shape.y, s * shape.z);
    this.body.add(this.model);
    this.root.add(this.body);

    if (look.accessory) this.addAccessory();
    this.headTop = this.measureHeadTop();

    this.mixer = new THREE.AnimationMixer(this.model);
    for (const [name, clip] of asset.clips) this.actions.set(name, this.mixer.clipAction(clip));
    this.mixer.addEventListener('finished', () => {
      if (ANIMS[this.anim].thenIdle) this.setAnim(this.restAnim);
    });
    this.play('idle', 0);
    // Cada personagem tem a sua cor: um contorno de luz suave dessa cor em todo o lado.
    this.setHighlight(def.color, 0.4);
  }

  /** Muda de animação com uma transição suave. */
  setAnim(anim: CharacterAnim): void {
    if (anim === this.anim && ANIMS[anim].loop) return;
    this.anim = anim;
    this.play(anim, 0.18);
  }

  /** Velocidade da animação atual (ex.: cadência da corrida a condizer com a deslocação). */
  setAnimSpeed(speed: number): void {
    if (this.current) this.current.timeScale = speed;
  }

  private play(anim: CharacterAnim, fade: number): void {
    const spec = ANIMS[anim];
    const action = this.actions.get(spec.clip);
    if (!action) return;
    action.reset();
    // Ciclos começam num ponto aleatório: quem muda de animação ao mesmo tempo não fica a mexer-se igual.
    if (spec.loop) action.time = Math.random() * action.getClip().duration;
    action.setLoop(spec.loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity);
    action.clampWhenFinished = !spec.loop;
    action.timeScale = spec.speed ?? 1;
    action.enabled = true;
    if (this.current && this.current !== action) {
      action.crossFadeFrom(this.current, fade, false);
    }
    action.play();
    this.current = action;
  }

  /** Osso onde se prendem objetos (raquete, taco, bola, luva…). */
  hand(side: 'left' | 'right'): THREE.Object3D {
    return (side === 'left' ? this.bones.left : this.bones.right) ?? this.root;
  }

  /** Prende um objeto à cabeça (boné, capacete…), com a escala compensada. */
  attachHead(obj: THREE.Object3D): void {
    const head = this.bones.head ?? this.root;
    this.root.updateMatrixWorld(true);
    const ws = new THREE.Vector3();
    head.getWorldScale(ws);
    const rootScale = new THREE.Vector3();
    this.root.getWorldScale(rootScale);
    obj.scale.multiplyScalar(rootScale.x / (ws.x || 1));
    head.add(obj);
  }

  /** Prende um objeto a uma mão. A escala do esqueleto é compensada. */
  attach(obj: THREE.Object3D, side: 'left' | 'right'): void {
    const hand = this.hand(side);
    this.root.updateMatrixWorld(true);
    const ws = new THREE.Vector3();
    hand.getWorldScale(ws);
    const rootScale = new THREE.Vector3();
    this.root.getWorldScale(rootScale);
    obj.scale.multiplyScalar(rootScale.x / (ws.x || 1));
    hand.add(obj);
  }

  /** Vira-se suavemente para um ponto no plano XZ (coordenadas do mundo). */
  faceTowards(x: number, z: number): void {
    const p = new THREE.Vector3();
    this.root.getWorldPosition(p);
    if (Math.hypot(x - p.x, z - p.z) < 1e-3) return;
    this.targetYaw = Math.atan2(x - p.x, z - p.z);
  }

  faceYaw(yaw: number, instant = false): void {
    this.targetYaw = yaw;
    if (instant) this.root.rotation.y = yaw;
  }

  /** Flash de cor (ex.: vermelho ao levar um soco). */
  flash(color: THREE.ColorRepresentation = '#ff2a2a', seconds = 0.25): void {
    this.flashTime = seconds;
    for (const m of this.materials) m.emissive.set(color);
  }

  /** A cabeça recua (x = para trás, y = para o lado), como num soco. */
  kickHead(back: number, side = 0): void {
    this.headKick.set(back, side);
  }

  /** Mede-se na pose de repouso: chamar antes de começar as animações. */
  private measureHeadTop(): number {
    this.root.updateMatrixWorld(true);
    const box = new THREE.Box3();
    this.model.traverseVisible((o) => {
      if ((o as THREE.Mesh).isMesh) box.expandByObject(o);
    });
    return box.max.y - this.headPosition().y;
  }

  /** Posição da cabeça no mundo (o osso, no pescoço; o topo fica `headTop` acima). */
  headPosition(target = new THREE.Vector3()): THREE.Vector3 {
    const head = this.bones.head ?? this.root;
    head.getWorldPosition(target);
    if (!this.bones.head) target.y += 1.8;
    return target;
  }

  /** Personagem "apagada" (eliminada / apanhada). */
  setFaded(faded: boolean): void {
    for (const m of this.materials) {
      m.transparent = faded;
      m.opacity = faded ? 0.35 : 1;
      m.needsUpdate = true;
    }
  }

  update(dt: number): void {
    this.t += dt;
    let dy = this.targetYaw - this.root.rotation.y;
    dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    this.root.rotation.y += dy * damp(10, dt);

    // Repor cabeça e peito: se a animação não mexer neles, as poses extra
    // de imagens anteriores somavam-se e a cabeça ficava a girar/abanar sem parar.
    // Repõe-se o último valor da animação, não a pose de repouso: o mixer só escreve no osso quando o
    // valor muda, e nas partes paradas de um gesto a cabeça saltava para o repouso (safanão).
    if (this.animHead) this.bones.head!.quaternion.copy(this.animHead);
    if (this.animChest) this.bones.chest!.quaternion.copy(this.animChest);
    this.mixer.update(dt);
    if (this.animHead) this.animHead.copy(this.bones.head!.quaternion);
    if (this.animChest) this.animChest.copy(this.bones.chest!.quaternion);
    // Cabeça sem esticões: segue a animação devagar (o salto no fim de cada volta das animações
    // sentadas fazia a cabeça abanar de x em x segundos).
    if (this.steadyHead && this.bones.head) {
      this.smoothHead ??= this.bones.head.quaternion.clone();
      this.smoothHead.slerp(this.bones.head.quaternion, damp(2.5, dt));
      this.bones.head.quaternion.copy(this.smoothHead);
    }

    // Poses extra por cima da animação (suaves)
    if (this.anim === 'sad') {
      this.bones.head?.rotateX(0.35);
      this.bones.chest?.rotateX(0.12);
    } else if (this.anim === 'dizzy') {
      this.bones.head?.rotateZ(Math.sin(this.t * 2.6) * 0.16);
      this.bones.chest?.rotateZ(Math.sin(this.t * 2.6 + 1) * 0.06);
    }
    const p = this.pose;
    if (p.headX || p.headY || p.headZ) {
      this.bones.head?.rotateX(p.headX);
      this.bones.head?.rotateY(p.headY);
      this.bones.head?.rotateZ(p.headZ);
    }
    if (p.chestY || p.chestZ) {
      this.bones.chest?.rotateY(p.chestY);
      this.bones.chest?.rotateZ(p.chestZ);
    }
    if (this.headKick.lengthSq() > 1e-4) {
      this.bones.head?.rotateX(-this.headKick.x);
      this.bones.head?.rotateZ(this.headKick.y);
      this.bones.chest?.rotateX(-this.headKick.x * 0.35);
      this.headKick.multiplyScalar(1 - damp(7, dt));
    }
    if (this.flashTime > 0) {
      this.flashTime -= dt;
      const k = Math.max(0, this.flashTime / 0.25);
      for (const m of this.materials) m.emissiveIntensity = k * 0.9;
      if (this.flashTime <= 0) for (const m of this.materials) m.emissive.set('#000000');
    }
    if (this.propeller) this.propeller.rotation.y += dt * (this.anim === 'cheer' ? 30 : 8);
    this.solveArms();
  }

  dispose(): void {
    this.mixer.stopAllAction();
    for (const m of this.materials) m.dispose();
    for (const g of this.extraGeometries) g.dispose();
    // As geometrias do modelo são partilhadas entre clones: não se apagam aqui.
  }

  // ── Acessório na cabeça ─────────────────────────────────

  private addAccessory(): void {
    const head = this.bones.head;
    if (!head) return;
    let headMesh: THREE.Object3D | undefined;
    this.model.traverse((o) => {
      if ((o as THREE.Mesh).isMesh && /_Head(_Hooded)?$/.test(o.name)) headMesh = o;
    });
    if (!headMesh) return;
    this.root.updateMatrixWorld(true);
    // Caixa da cabeça na pose de repouso, no espaço do `root`.
    const box = new THREE.Box3().setFromObject(headMesh);
    const inv = new THREE.Matrix4().copy(this.root.matrixWorld).invert();
    box.applyMatrix4(inv);
    const radius = (box.max.x - box.min.x) / 2;
    const center = box.getCenter(new THREE.Vector3());
    // Os acessórios foram desenhados para cabeça de raio 0,52 com origem 0,38 abaixo do centro.
    const k = radius / 0.52;
    const originInRoot = center.clone().add(new THREE.Vector3(0, -0.38 * k, 0));

    const mat = (c: THREE.ColorRepresentation) => {
      const m = toonUnique(c);
      this.addRim(m);
      this.materials.push(m);
      return m;
    };
    // A geometria do acessório é partilhada (modelo do Blender): não vai para `extraGeometries`.
    const acc = buildAccessory(this.def, mat, (p) => (this.propeller = p));

    // Converte posição/rotação/escala do espaço do root para o espaço do osso da cabeça.
    const worldPos = originInRoot.applyMatrix4(this.root.matrixWorld);
    const headWorldQuat = head.getWorldQuaternion(new THREE.Quaternion());
    const headWorldScale = head.getWorldScale(new THREE.Vector3());
    const rootWorldScale = this.root.getWorldScale(new THREE.Vector3());
    head.worldToLocal(worldPos);
    acc.position.copy(worldPos);
    acc.quaternion.copy(headWorldQuat).invert().multiply(this.root.getWorldQuaternion(new THREE.Quaternion()));
    acc.scale.setScalar((k * rootWorldScale.x) / (headWorldScale.x || 1));
    head.add(acc);
  }
}
