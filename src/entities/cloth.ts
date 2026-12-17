// Animated cloth (sails, flags): GPU displacement along local +z with billow + flutter.
import * as THREE from 'three';
import { setFlat, toonRamp } from '../world/toon';
import { TriBuilder } from './hull';

export interface ClothUniforms { uTime: THREE.IUniform<number>; uBillow: THREE.IUniform<number>; uFlutter: THREE.IUniform<number>; uMode: THREE.IUniform<number> }

/** mode 0 = sail fixed at luff & foot (triangle/lateen); 1 = square sail fixed at top yard; 2 = flag fixed at u=0 */
export function clothMaterial(mode: number, glow = false): { mat: THREE.Material; u: ClothUniforms } {
  const u: ClothUniforms = { uTime: { value: 0 }, uBillow: { value: 0.5 }, uFlutter: { value: 0.2 }, uMode: { value: mode } };
  const mat: THREE.Material = glow
    ? new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false })
    : setFlat(new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp(), side: THREE.DoubleSide }), true);
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = 'uniform float uTime, uBillow, uFlutter, uMode;\nattribute vec2 aCloth;\n' + sh.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
       float cu = aCloth.x, cv = aCloth.y; float d = 0.0;
       if (uMode < 0.5) {
         d = uBillow * sin(3.14159 * cu) * (0.35 + 0.65 * sin(3.14159 * clamp(cv * 0.95 + 0.05, 0.0, 1.0)));
         d += uFlutter * sin(uTime * 13.0 + cu * 9.0 + cv * 4.0) * cu * cu * 0.22;
       } else if (uMode < 1.5) {
         d = uBillow * sin(3.14159 * cu) * pow(1.0 - cv, 0.7) * (0.6 + 0.4 * (1.0 - cv));
         d += uFlutter * sin(uTime * 11.0 + cu * 6.0 + cv * 7.0) * (1.0 - cv) * 0.15;
       } else {
         d = (sin(uTime * 9.0 - cu * 7.0 + cv * 2.0) * 0.5 + sin(uTime * 15.0 - cu * 13.0) * 0.18) * cu * uFlutter;
       }
       transformed.z += d;`,
    );
  };
  mat.customProgramCacheKey = () => 'cloth' + (glow ? 'g' : 't');
  return { mat, u };
}

/** Grid cloth with per-face colours from pattern(u,v). shape: 'tri' (luff at u=0 along +y), 'rect', 'trap' */
export function clothGeometry(w: number, h: number, shape: 'tri' | 'rect' | 'trap', pattern: (u: number, v: number) => number, nu = 6, nv = 7): THREE.BufferGeometry {
  const tb = new TriBuilder();
  const cloth: number[] = [];
  const P = (u: number, v: number) => {
    let x = u * w;
    if (shape === 'tri') x = u * w * (1 - v);
    if (shape === 'trap') x = u * w * (1 - v * 0.35);
    return new THREE.Vector3(x, v * h, 0);
  };
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const u0 = i / nu, u1 = (i + 1) / nu, v0 = j / nv, v1 = (j + 1) / nv;
    const col = pattern((u0 + u1) / 2, (v0 + v1) / 2);
    const a = P(u0, v0), b = P(u1, v0), c = P(u1, v1), d = P(u0, v1);
    tb.tri(a, b, c, col); cloth.push(u0, v0, u1, v0, u1, v1);
    tb.tri(a, c, d, col); cloth.push(u0, v0, u1, v1, u0, v1);
  }
  const g = tb.geometry();
  g.setAttribute('aCloth', new THREE.Float32BufferAttribute(cloth, 2));
  return g;
}
