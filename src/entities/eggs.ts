// Egg meshes: lathe egg + procedural pattern shader per biome; rarity shown by outline colour + aura.
import * as THREE from 'three';
import { BIOMES, type EggPattern } from '../data/biomes';
import { RARITIES } from '../data/economy';
import { inked, setFlat, toonRamp } from '../world/toon';

let eggGeo: THREE.BufferGeometry | null = null;
export function eggGeometry() {
  if (eggGeo) return eggGeo;
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12, y = -Math.cos(t * Math.PI);
    const r = Math.sin(t * Math.PI) * (1 - 0.18 * y) * 0.78;
    pts.push(new THREE.Vector2(Math.max(0.001, r), y + 1));
  }
  eggGeo = new THREE.LatheGeometry(pts, 14);
  return eggGeo;
}

const PATTERN_ID: Record<EggPattern, number> = { spots: 0, stripes: 1, zigzag: 2, swirl: 3, stars: 4, cracks: 5, scales: 6, bands: 7 };
const eggMats = new Map<number, THREE.MeshToonMaterial>();
export const eggTime = { value: 0 };

export function eggMaterial(biome: number): THREE.MeshToonMaterial {
  let m = eggMats.get(biome);
  if (m) return m;
  const b = BIOMES[biome];
  m = new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: toonRamp(), emissive: biome >= 8 ? 0x1a1a2a : 0 });
  setFlat(m, false);
  const uA = { value: new THREE.Color(b.egg.a) }, uB = { value: new THREE.Color(b.egg.b) }, uP = { value: PATTERN_ID[b.egg.pattern] };
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uA = uA; sh.uniforms.uB = uB; sh.uniforms.uP = uP; sh.uniforms.uT = eggTime;
    sh.vertexShader = 'varying vec3 vObj;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position;');
    sh.fragmentShader = 'uniform vec3 uA, uB; uniform float uP, uT; varying vec3 vObj;\n' +
      'float eh(vec3 p){ p = fract(p * 0.3183 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }\n' +
      sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        vec3 q = vObj; float ang = atan(q.z, q.x); float k = 0.0;
        if (uP < 0.5) { vec3 c = floor(q * 3.2); vec3 f = fract(q * 3.2) - 0.5; k = step(length(f), 0.18 + 0.16 * eh(c)); }
        else if (uP < 1.5) { k = step(0.5, fract(q.y * 2.6)); }
        else if (uP < 2.5) { k = step(abs(q.y - 1.0 - sin(ang * 6.0) * 0.18), 0.16); }
        else if (uP < 3.5) { k = step(0.5, fract(ang / 6.2831 * 3.0 + q.y * 0.8)); }
        else if (uP < 4.5) { vec3 c = floor(q * 5.0); vec3 f = fract(q * 5.0) - 0.5; k = step(length(f), 0.12) * step(0.55, eh(c)); k = max(k, step(0.985, eh(floor(q * 14.0)))) ; }
        else if (uP < 5.5) { float n = abs(fract(ang * 1.6 + sin(q.y * 7.0) * 0.4) - 0.5); k = step(n, 0.05) * step(0.4, q.y) * step(q.y, 1.6); }
        else if (uP < 6.5) { k = step(0.5, fract(q.y * 4.0 + step(0.5, fract(ang * 1.9)) * 0.5)); }
        else { k = step(0.62, q.y) * step(q.y, 0.95) + step(1.3, q.y) * step(q.y, 1.5); }
        diffuseColor.rgb = mix(uA, uB, k);`);
  };
  m.customProgramCacheKey = () => 'egg' + biome;
  eggMats.set(biome, m);
  return m;
}

const RARITY_INK = [0x123047, 0x1f7a3a, 0x1f5fb8, 0x7a2fd0, 0xc98a00, 0xd02f7a];
export function buildEgg(biome: number, rarity: number, kg: number): THREE.Mesh {
  const m = inked(eggGeometry(), eggMaterial(biome), rarity >= 3 ? 0.06 : 0.04, RARITY_INK[rarity]);
  const base = BIOMES[biome].baseWeight;
  m.scale.setScalar(0.55 * (0.75 + 0.35 * Math.min(2.4, kg / base)));
  m.castShadow = true;
  if (rarity >= 3) {
    const aura = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.06, 4, 18), new THREE.MeshBasicMaterial({ color: new THREE.Color(RARITIES[rarity].color), transparent: true, opacity: 0.85 }));
    aura.rotation.x = Math.PI / 2; aura.position.y = 0.2; aura.name = 'aura';
    m.add(aura);
  }
  return m;
}
