/**
 * Dado 3D de 6 faces. Gira no ar até ser "batido"; depois assenta a mostrar
 * o valor virado para cima (e ligeiramente para a câmara).
 *
 * É o dado numerado da KayKit (Board Game Bits, D6_C), com as faces na ordem do jogo
 * (blender/modelos/dado.py). A textura é a do pack, com os números mais claros para se lerem de
 * longe; o bloco da ordem de jogo é o amarelo, com o número sorteado em todas as faces.
 */
import * as THREE from 'three';
import { FONT } from './materials';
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

interface Look {
  /** Imagem do pack (models/kaykit-boardgame/<image>.png). */
  image: string;
  /** Cor do dado enquanto a imagem carrega. */
  fill: string;
  /** Cor dos números. */
  ink: string;
}

/** Dado normal: azul, números creme. */
const DICE: Look = { image: 'dice_blue', fill: '#2b93d6', ink: '#fff4d6' };
/** Bloco da ordem de jogo: amarelo, números azul-escuros. */
const BLOCK: Look = { image: 'dice_yellow', fill: '#e0a23c', ink: '#1b2452' };

/** A textura do pack tem 1024 px; chega metade. Os números 1 a 6 estão na fila de cima, um por célula. */
const TEX = 512;
const CELL = TEX / 8;

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

interface Painted {
  canvas: HTMLCanvasElement;
  /** Cor do fundo das faces (para apagar um número). */
  bg: string;
}

const painted = new Map<Look, Promise<Painted>>();
/** A imagem do pack com os números (os pixéis mais escuros que o fundo) passados para a cor `ink`. */
function paint(look: Look): Promise<Painted> {
  let p = painted.get(look);
  if (!p) {
    p = new Promise<HTMLImageElement>((ok, fail) => {
      const img = new Image();
      img.onload = () => ok(img);
      img.onerror = fail;
      img.src = `/models/kaykit-boardgame/${look.image}.png`;
    }).then((img) => {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = TEX;
      const ctx = canvas.getContext('2d')!;
      ctx.drawImage(img, 0, 0, TEX, TEX);
      const band = ctx.getImageData(0, 0, CELL * 6, CELL);
      const d = band.data;
      const lum = (i: number) => d[i]! * 0.3 + d[i + 1]! * 0.59 + d[i + 2]! * 0.11;
      const bg = [d[0]!, d[1]!, d[2]!];
      const top = lum(0);
      let low = top;
      for (let i = 0; i < d.length; i += 4) low = Math.min(low, lum(i));
      const ink = rgb(look.ink);
      for (let i = 0; i < d.length; i += 4) {
        const t = Math.min(1, Math.max(0, ((top - lum(i)) / Math.max(1, top - low)) * 1.25));
        for (let c = 0; c < 3; c++) d[i + c] = bg[c]! + (ink[c]! - bg[c]!) * t;
      }
      ctx.putImageData(band, 0, 0);
      return { canvas, bg: `rgb(${bg.join(',')})` };
    });
    painted.set(look, p);
  }
  return p;
}

function texture(canvas: HTMLCanvasElement): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.flipY = false; // UV do glTF
  t.anisotropy = 4;
  return t;
}

/** Tela com a cor do dado, até a imagem chegar. */
function blankCanvas(look: Look): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = TEX;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = look.fill;
  ctx.fillRect(0, 0, TEX, TEX);
  return canvas;
}

let diceMaterial: THREE.MeshStandardMaterial | null = null;
/** Material do dado normal (partilhado por todos). */
function getDiceMaterial(): THREE.MeshStandardMaterial {
  if (!diceMaterial) {
    const canvas = blankCanvas(DICE);
    const map = texture(canvas);
    diceMaterial = new THREE.MeshStandardMaterial({ map, roughness: 0.5 });
    void paint(DICE).then((p) => {
      canvas.getContext('2d')!.drawImage(p.canvas, 0, 0);
      map.needsUpdate = true;
    });
  }
  return diceMaterial;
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
  private block: Painted | null = null;
  private shown = 0;
  private nextChange = 0;

  constructor(size = 0.9, opts: { numbers?: number } = {}) {
    this.numbers = opts.numbers ?? 0;
    let mat = getDiceMaterial();
    if (this.numbers) {
      // Um só material: as 6 faces mostram o mesmo número.
      this.numberCanvas = blankCanvas(BLOCK);
      this.numberTexture = texture(this.numberCanvas);
      this.numberMaterial = mat = new THREE.MeshStandardMaterial({ map: this.numberTexture, roughness: 0.5 });
      this.drawNumber(1 + Math.floor(Math.random() * this.numbers));
      void paint(BLOCK).then((p) => {
        this.block = p;
        const n = this.shown;
        this.shown = 0;
        this.drawNumber(n);
      });
    }
    this.body.add(model('dado', 'dado', { a: mat }));
    this.body.scale.setScalar(size);
    this.root.add(this.body);
  }

  /** Escreve `n` nas 6 células dos números (cada face mostra uma). */
  private drawNumber(n: number): void {
    if (!this.numberCanvas || n === this.shown) return;
    this.shown = n;
    if (!this.block) return;
    const ctx = this.numberCanvas.getContext('2d')!;
    ctx.drawImage(this.block.canvas, 0, 0);
    const text = String(n);
    ctx.font = `600 ${CELL * (text.length > 1 ? 0.5 : 0.66)}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let k = 0; k < 6; k++) {
      ctx.fillStyle = this.block.bg;
      ctx.fillRect(k * CELL, 0, CELL, CELL);
      ctx.fillStyle = BLOCK.ink;
      ctx.fillText(text, k * CELL + CELL / 2, CELL / 2 + CELL * 0.04);
    }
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

  /** A geometria e o material do dado normal são partilhados; só o bloco numerado tem textura própria. */
  dispose(): void {
    this.numberTexture?.dispose();
    this.numberMaterial?.dispose();
  }
}
