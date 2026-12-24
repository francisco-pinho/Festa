/**
 * Acessórios das personagens (folha, orelhas, coroa, hélice…), modelados no Blender
 * (blender/modelos/acessorios.py, um modelo por tipo). Coordenadas pensadas para uma cabeça de
 * raio ~0,52 com o centro a 0,38 acima da origem; quem os usa ajusta a escala e a posição à cabeça.
 */
import * as THREE from 'three';
import type { CharacterDef } from '@festa/game';
import { model } from './props';

export function buildAccessory(
  def: CharacterDef,
  mat: (color: THREE.ColorRepresentation) => THREE.MeshToonMaterial,
  onPropeller: (o: THREE.Object3D) => void,
): THREE.Object3D {
  const slots: Record<string, THREE.Material> = { a: mat(def.color), b: mat(def.accent) };
  if (def.accessory === 'antenna') {
    const glow = mat(def.accent);
    glow.emissive = new THREE.Color('#fff7a0');
    glow.emissiveIntensity = 0.6;
    slots.c = glow;
  }
  const g = model('acessorios', def.accessory, slots);
  // As cores fixas também passam por `mat` (contorno de luz e piscar).
  const own = new Set(Object.values(slots));
  const done = new Map<THREE.Material, THREE.MeshToonMaterial>();
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || own.has(m.material as THREE.Material)) return;
    const src = m.material as THREE.MeshToonMaterial;
    let n = done.get(src);
    if (!n) {
      done.set(src, (n = mat(src.color)));
      n.map = src.map; // paleta
    }
    m.material = n;
  });
  const propeller = g.getObjectByName('helice');
  if (propeller) onPropeller(propeller);
  return g;
}
