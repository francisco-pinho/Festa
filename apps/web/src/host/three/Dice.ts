/**
 * Dado 3D de 6 faces. Gira no ar até ser "batido"; depois assenta a mostrar
 * o valor virado para cima (e ligeiramente para a câmara).
 *
 * O modelo é nosso (blender/modelos/dado.py): cantos redondos e um número em relevo, de cor
 * diferente, em cada face.
 */
import * as THREE from 'three';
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

/** Corpo, botões e números 1 a 6: a ordem das colunas nas UV do modelo. */
const COLORS = ['#1f7ae0', '#ffffff', '#ff3b5c', '#ff8c1a', '#22b14c', '#00a9c7', '#2f5bff', '#8a3ffc'];

let material: THREE.MeshStandardMaterial | null = null;
/** Um só material para todos os dados: as cores vêm de uma tira com um pixel por cor. */
function diceMaterial(): THREE.MeshStandardMaterial {
  if (!material) {
    const map = new THREE.DataTexture(new Uint8Array(COLORS.flatMap((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)).concat(255))), COLORS.length, 1);
    map.colorSpace = THREE.SRGBColorSpace;
    map.needsUpdate = true;
    map.userData.shared = true;
    material = new THREE.MeshStandardMaterial({ map, roughness: 0.38 });
    material.userData.shared = true;
  }
  return material;
}

export class Dice {
  readonly root = new THREE.Group();
  private readonly body = new THREE.Group();
  private spinning = true;
  private readonly spinAxis = new THREE.Vector3(Math.random(), 1, Math.random()).normalize();
  private target: THREE.Quaternion | null = null;
  private t = Math.random() * 10;
  value: number | null = null;

  constructor(size = 0.9) {
    this.body.add(model('dado', 'dado', { a: diceMaterial() }));
    this.body.scale.setScalar(size);
    this.root.add(this.body);
  }

  /**
   * Para o dado num valor. `yaw` roda-o para a face ficar virada para a câmara e `pitch` é quanto a
   * câmara está acima do dado (rad): a face com o valor fica de frente para ela.
   */
  settle(value: number, yaw = 0, pitch = 0.9): void {
    this.value = value;
    this.spinning = false;
    const up = new THREE.Quaternion().setFromEuler(UP_ROTATION[value]!);
    // A face de cima (com o valor) roda para a câmara: de pé se a câmara estiver à altura do dado,
    // mais deitada se estiver por cima.
    const tilt = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2 - pitch, yaw, 0, 'YXZ'));
    this.target = tilt.multiply(up);
  }

  update(dt: number): void {
    this.t += dt;
    if (this.spinning) {
      this.body.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(this.spinAxis, dt * 14));
      this.body.position.y = Math.sin(this.t * 5) * 0.08;
    } else if (this.target) {
      this.body.quaternion.slerp(this.target, damp(12, dt));
      this.body.position.y *= 1 - damp(10, dt);
    }
  }
}
