/**
 * Veículos das viagens no tabuleiro: cabine do teleférico/elevador (castelo), vagoneta da mina
 * (vulcão) e carrinho da montanha-russa (parque). Modelados no Blender (os packs não têm nenhum).
 *
 * O veículo fica no ponto da curva (y = 0 são os carris, que estão 0,3 abaixo da curva, mais as
 * rodas); a personagem vai de pé no chão do veículo, `seat` acima desse ponto.
 */
import * as THREE from 'three';
import { model } from '../three/props';

export type RideKind = 'cart' | 'elevator' | 'coaster';

/** Quanto o elevador sobe acima do andar mais alto da viagem antes de seguir pelo cabo. */
export const ELEVATOR_RISE = 8;
/** Altura do cabo do teleférico acima dos pés de quem vai na cabine. */
export const CABLE_ABOVE = 3;

/** Altura dos carris abaixo da curva (ver `rails` no boardThemes). */
const RAIL = -0.3;

export interface RideVehicle {
  root: THREE.Group;
  /** Altura dos pés de quem vai lá dentro, acima do ponto da curva. */
  seat: number;
  /** Porta/barra: 0 = fechada, 1 = aberta. */
  setOpen(k: number): void;
  /** Animação durante a viagem (rodas, balanço, corda do elevador). */
  update(time: number, speed: number, cableY?: number): void;
}

export function rideVehicle(kind: RideKind): RideVehicle {
  if (kind === 'elevator') return cabin();
  if (kind === 'cart') return mineCart();
  return coasterCar();
}

/** As quatro rodas (peças 'roda_0'..'roda_3', rodam em x). */
function wheels(root: THREE.Group): THREE.Object3D[] {
  return [0, 1, 2, 3].map((i) => root.getObjectByName(`roda_${i}`)!);
}

/** Cabine de ferro com lanterna, pendurada num braço que agarra o cabo; a porta da frente sobe. */
function cabin(): RideVehicle {
  const FLOOR = -0.1;
  const root = model('viagens', 'cabine');
  const lamp = root.getObjectByName('lanterna')!;
  const grip = root.getObjectByName('garra')!;
  // Corda vertical (até à roldana) enquanto sobe/desce no poço.
  const rope = root.getObjectByName('corda')!;
  rope.visible = false;
  // Porta de grade à frente: sobe para abrir.
  const door = root.getObjectByName('porta')!;
  return {
    root,
    seat: 0,
    setOpen: (k) => (door.position.y = FLOOR + 1.35 + k * 2.1),
    update: (time, speed, cableY) => {
      // Balança um pouco quando vai depressa no cabo.
      root.rotation.z = Math.sin(time * 3) * 0.03 * Math.min(1, speed / 6);
      grip.rotation.z = time * speed * 2;
      lamp.scale.setScalar(1 + Math.sin(time * 11) * 0.08);
      if (cableY === undefined) return;
      const len = cableY - (root.position.y + CABLE_ABOVE);
      rope.visible = len > 0.15;
      if (rope.visible) {
        rope.scale.y = len;
        rope.position.y = CABLE_ABOVE + len / 2;
      }
    },
  };
}

/** Vagoneta de mina: caixa de madeira com aros de ferro, rodas e uma lanterna à frente. */
function mineCart(): RideVehicle {
  const FLOOR = RAIL + 0.24 + 0.14; // rodas (raio 0,24) em cima dos carris
  const root = model('viagens', 'vagoneta');
  const body = root.getObjectByName('caixa')!;
  const ws = wheels(root);
  return {
    root,
    seat: FLOOR + 0.06,
    setOpen: () => {},
    update: (time, speed) => {
      for (const w of ws) w.rotation.x += speed * 0.06;
      // Abana nos carris.
      body.rotation.z = Math.sin(time * 17) * 0.025 * Math.min(1, speed / 5);
      body.position.y = Math.abs(Math.sin(time * 23)) * 0.03 * Math.min(1, speed / 5);
    },
  };
}

/** Carrinho da montanha-russa: carroçaria vermelha, frente arredondada e barra de segurança. */
function coasterCar(): RideVehicle {
  const FLOOR = RAIL + 0.18 + 0.12; // rodas (raio 0,18) em cima dos carris
  const root = model('viagens', 'carrinho');
  const ws = wheels(root);
  // Barra de segurança: baixa ao arrancar.
  const bar = root.getObjectByName('barra')!;
  return {
    root,
    seat: FLOOR + 0.1,
    setOpen: (k) => (bar.rotation.x = -k * 1.2),
    update: (_time, speed) => {
      for (const w of ws) w.rotation.x += speed * 0.08;
    },
  };
}
