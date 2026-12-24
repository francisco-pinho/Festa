/**
 * Dado 3D de 6 faces. Gira no ar até ser "batido"; depois assenta a mostrar
 * o valor virado para cima (e ligeiramente para a câmara).
 *
 * Corpo almofadado e brilhante com uma placa em relevo em cada face (moldura, painel claro com
 * meio-tom e o número com contorno) e rebites nos cantos. Modelo do Blender (blender/modelos/dado.py),
 * partilhado por todos; as texturas das placas são desenhadas aqui.
 */
import * as THREE from 'three';
import { canvasTexture, FONT } from './materials';
import { model } from './props';
import { damp } from './tweens';

/** Rotação que põe a face com `value` virada para +Y. */
const UP_ROTATION: Record<number, THREE.Euler> = {
  1: new THREE.Euler(0, 0, Math.PI / 2),
  6: new THREE.Euler(0, 0, -Math.PI / 2),
  2: new THREE.Euler(0, 0, 0),
  5: new THREE.Euler(Math.PI, 0, 0),
  3: new THREE.Euler(-Math.PI / 2, 0, 0),
  4: new THREE.Euler(Math.PI / 2, 0, 0),
};

interface Theme {
  core: string;
  trim: string;
  panelTop: string;
  panelBottom: string;
  dots: string;
  numTop: string;
  numBottom: string;
}

/** Dado normal: corpo azul, molduras douradas, números dourados. */
const DICE: Theme = {
  core: '#2f6bff',
  trim: '#ffc83d',
  panelTop: '#f7faff',
  panelBottom: '#cfe0ff',
  dots: 'rgba(47, 107, 255, 0.4)',
  numTop: '#fff2a8',
  numBottom: '#ffa514',
};

/** Bloco numerado (ordem de jogo): corpo dourado, molduras cor de pérola, números azuis. */
const BLOCK: Theme = {
  core: '#ffb800',
  trim: '#fff1d6',
  panelTop: '#fffdf6',
  panelBottom: '#ffe3a1',
  dots: 'rgba(255, 170, 0, 0.45)',
  numTop: '#9fdcff',
  numBottom: '#2f6bff',
};

const INK = '#1b2452';
const TEX = 256;

/** Painel: fundo em gradiente, meio-tom a crescer para baixo, reflexo de vidro e o número. */
function drawFace(ctx: CanvasRenderingContext2D, s: number, text: string, t: Theme): void {
  const bg = ctx.createLinearGradient(0, 0, 0, s);
  bg.addColorStop(0, t.panelTop);
  bg.addColorStop(1, t.panelBottom);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, s, s);

  ctx.fillStyle = t.dots;
  const step = s / 20;
  const from = s * 0.42;
  for (let row = 0, y = from; y < s + step; row++, y += step) {
    const r = step * 0.46 * Math.min(1, (y - from) / (s - from));
    for (let x = ((row % 2) * step) / 2; x < s + step; x += step) {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const sheen = ctx.createLinearGradient(0, 0, s * 0.62, s * 0.62);
  sheen.addColorStop(0, 'rgba(255,255,255,0.8)');
  sheen.addColorStop(0.5, 'rgba(255,255,255,0.2)');
  sheen.addColorStop(0.52, 'rgba(255,255,255,0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, s, s);

  // Número: sombra, contorno escuro grosso, enchimento em gradiente e metade de cima mais clara.
  const size = s * (text.length > 1 ? 0.5 : 0.66);
  const x = s / 2;
  const y = s / 2 + s * 0.035;
  ctx.font = `700 ${size}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = s * 0.1;
  ctx.strokeStyle = 'rgba(27, 36, 82, 0.35)';
  ctx.strokeText(text, x + s * 0.02, y + s * 0.035);
  ctx.strokeStyle = INK;
  ctx.strokeText(text, x, y);
  const fill = ctx.createLinearGradient(0, y - size * 0.4, 0, y + size * 0.4);
  fill.addColorStop(0, t.numTop);
  fill.addColorStop(1, t.numBottom);
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, s, y - size * 0.06);
  ctx.clip();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fillText(text, x, y);
  ctx.restore();

  // Aro de vidro junto à moldura.
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = s * 0.018;
  ctx.beginPath();
  ctx.roundRect(s * 0.075, s * 0.075, s * 0.85, s * 0.85, s * 0.11);
  ctx.stroke();
}

function panelMaterial(map: THREE.Texture): THREE.MeshStandardMaterial {
  // Cor abaixo do branco: o painel quase branco ao sol estourava com o bloom.
  return new THREE.MeshStandardMaterial({ map, color: '#e4e0dc', roughness: 0.5, envMapIntensity: 0.3 });
}

const bodyCache = new Map<Theme, [THREE.Material, THREE.Material]>();
function bodyMaterials(t: Theme): [THREE.Material, THREE.Material] {
  let m = bodyCache.get(t);
  if (!m) {
    m = [
      new THREE.MeshPhysicalMaterial({ color: t.core, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.2 }),
      new THREE.MeshStandardMaterial({ color: t.trim, metalness: 0.25, roughness: 0.35 }),
    ];
    bodyCache.set(t, m);
  }
  return m;
}

let faceMaterials: THREE.MeshStandardMaterial[] | null = null;
function getFaceMaterials(): THREE.MeshStandardMaterial[] {
  faceMaterials ??= [1, 2, 3, 4, 5, 6].map((v) =>
    panelMaterial(canvasTexture(TEX, (ctx, s) => drawFace(ctx, s, String(v), DICE))),
  );
  return faceMaterials;
}

export class Dice {
  readonly root = new THREE.Group();
  private readonly body = new THREE.Group();
  private spinning = true;
  private readonly spinAxis = new THREE.Vector3(Math.random(), 1, Math.random()).normalize();
  private target: THREE.Quaternion | null = null;
  private t = Math.random() * 10;
  value: number | null = null;
  /** Bloco numerado (ordem de jogo): mostra 1–`numbers` a mudar enquanto gira. */
  private readonly numbers: number;
  private numberCanvas: HTMLCanvasElement | null = null;
  private numberTexture: THREE.CanvasTexture | null = null;
  private numberMaterial: THREE.MeshStandardMaterial | null = null;
  private shown = 0;
  private nextChange = 0;

  constructor(size = 0.9, opts: { numbers?: number } = {}) {
    this.numbers = opts.numbers ?? 0;
    let faces: THREE.Material[] = getFaceMaterials();
    if (this.numbers) {
      this.numberCanvas = document.createElement('canvas');
      this.numberCanvas.width = this.numberCanvas.height = TEX;
      this.numberTexture = new THREE.CanvasTexture(this.numberCanvas);
      this.numberTexture.colorSpace = THREE.SRGBColorSpace;
      this.numberTexture.anisotropy = 4;
      // Um só material: as 6 placas mostram o mesmo número.
      this.numberMaterial = panelMaterial(this.numberTexture);
      faces = Array(6).fill(this.numberMaterial);
      this.drawNumber(1 + Math.floor(Math.random() * this.numbers));
    }
    const [core, trim] = bodyMaterials(this.numbers ? BLOCK : DICE);
    const slots: Record<string, THREE.Material> = { a: core, b: trim };
    faces.forEach((m, i) => (slots[`p${i + 1}`] = m));
    this.body.add(model('dado', 'dado', slots));
    this.body.scale.setScalar(size);
    this.root.add(this.body);
  }

  private drawNumber(n: number): void {
    if (!this.numberCanvas || n === this.shown) return;
    this.shown = n;
    drawFace(this.numberCanvas.getContext('2d')!, TEX, String(n), BLOCK);
    this.numberTexture!.needsUpdate = true;
  }

  /**
   * Para o dado num valor. `yaw` roda-o para a face ficar virada para a câmara e `pitch` é quanto a
   * câmara está acima do dado (rad): a face com o valor fica de frente para ela.
   */
  settle(value: number, yaw = 0, pitch = 0.9): void {
    this.value = value;
    this.spinning = false;
    if (this.numbers) {
      // Bloco numerado: todas as faces mostram o número; vira uma face para a câmara.
      this.drawNumber(value);
      // Face da frente virada para a câmara: inclina-a para cima conforme a câmara está mais alta.
      this.target = new THREE.Quaternion().setFromEuler(new THREE.Euler(-pitch, yaw, 0, 'YXZ'));
      return;
    }
    const up = new THREE.Quaternion().setFromEuler(UP_ROTATION[value]!);
    // A face de cima (com o valor) roda para a câmara: de pé se a câmara estiver à altura do dado,
    // mais deitada se estiver por cima.
    const tilt = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2 - pitch, yaw, 0, 'YXZ'));
    this.target = tilt.multiply(up);
  }

  update(dt: number): void {
    this.t += dt;
    if (this.spinning && this.numbers && this.t > this.nextChange) {
      this.nextChange = this.t + 0.07;
      this.drawNumber(1 + Math.floor(Math.random() * this.numbers));
    }
    if (this.spinning) {
      this.body.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(this.spinAxis, dt * 14));
      this.body.position.y = Math.sin(this.t * 5) * 0.08;
    } else if (this.target) {
      this.body.quaternion.slerp(this.target, damp(12, dt));
      this.body.position.y *= 1 - damp(10, dt);
    }
  }

  /** A geometria e os materiais do corpo são partilhados; só o bloco numerado tem textura própria. */
  dispose(): void {
    this.numberTexture?.dispose();
    this.numberMaterial?.dispose();
  }
}
