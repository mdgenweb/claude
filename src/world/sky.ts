// Gradient sky dome with toon sun, stars/nebula for night biomes, drifting low-poly clouds,
// and per-region lighting/fog blending driven by the camera's z.
import * as THREE from 'three';
import { WORLD, worldEndZ } from '../core/config';
import { rng } from '../core/math';
import { blendColor, blendNum } from './regions';
import { G, jitter, merge, toonMat, xf } from './toon';

export class Sky {
  dome: THREE.Mesh;
  clouds: THREE.InstancedMesh;
  hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 1.2);
  sun = new THREE.DirectionalLight(0xffffff, 2.4);
  sunDir = new THREE.Vector3(0.45, 0.8, 0.4).normalize();
  fog = new THREE.Fog(0xbfeaff, 140, 520);
  readonly u: Record<string, THREE.IUniform>;
  private c = new THREE.Color();

  constructor(scene: THREE.Scene, shadows: boolean) {
    this.u = {
      uTop: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() }, uFog: { value: new THREE.Color() },
      uSunDir: { value: this.sunDir }, uSunColor: { value: new THREE.Color() }, uStars: { value: 0 }, uTime: { value: 0 },
    };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.u, side: THREE.BackSide, depthWrite: false, fog: false,
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        void main() { vDir = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uTop, uHorizon, uFog, uSunDir, uSunColor; uniform float uStars, uTime;
        varying vec3 vDir;
        float h31(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
        void main() {
          vec3 d = normalize(vDir);
          float e = clamp(d.y, -1.0, 1.0);
          vec3 col = mix(uHorizon, uTop, pow(max(e, 0.0), 0.55));
          col = mix(uFog, col, smoothstep(-0.02, 0.12, e));
          float sd = dot(d, uSunDir);
          col += uSunColor * (smoothstep(0.9975, 0.9985, sd) * 1.2 + pow(max(sd, 0.0), 24.0) * 0.25);
          // stars + soft nebula for dark skies
          vec3 cell = floor(d * 180.0);
          float st = step(0.9965, h31(cell)) * (0.6 + 0.4 * sin(uTime * 2.0 + h31(cell + 7.0) * 40.0));
          float neb = smoothstep(0.55, 1.0, sin(d.x * 5.0 + d.z * 3.0) * 0.5 + sin(d.y * 7.0 - d.x * 4.0) * 0.5);
          col += uStars * smoothstep(0.02, 0.25, e) * (vec3(st) + neb * vec3(0.35, 0.15, 0.45));
          gl_FragColor = vec4(col, 1.0);
          #include <colorspace_fragment>
        }`,
    });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), mat);
    this.dome.frustumCulled = false;
    this.dome.renderOrder = -2;
    scene.add(this.dome);

    // clouds: one merged puff geometry, many instances along the canyon
    const r = rng(42);
    const parts = [];
    for (let i = 0; i < 6; i++) {
      parts.push({ g: xf(jitter(G.ico(1, 1), 0.12, i), [r.range(-2.4, 2.4), r.range(-0.2, 0.6), r.range(-0.8, 0.8)], [0, 0, 0], r.range(0.9, 1.6)), c: 0xffffff });
    }
    const cg = merge(parts);
    const cm = toonMat(0xffffff, { emissive: 0x888888, emissiveIntensity: 0.25 });
    cm.vertexColors = true;
    const count = 48;
    this.clouds = new THREE.InstancedMesh(cg, cm, count);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
    const zTop = WORLD.harborStart + 60, zBot = worldEndZ() - 60;
    for (let i = 0; i < count; i++) {
      const sc = r.range(5, 11);
      p.set(r.range(-160, 160), r.range(75, 140), zTop - (i / count) * (zTop - zBot) + r.range(-20, 20));
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), r.range(0, Math.PI));
      s.set(sc * r.range(1, 1.8), sc * 0.8, sc);
      this.clouds.setMatrixAt(i, m.compose(p, q, s));
    }
    this.clouds.frustumCulled = false;
    scene.add(this.clouds);

    scene.add(this.hemi);
    this.sun.position.copy(this.sunDir).multiplyScalar(120);
    scene.add(this.sun, this.sun.target);
    if (shadows) {
      this.sun.castShadow = true;
      this.sun.shadow.mapSize.set(2048, 2048);
      const sc = this.sun.shadow.camera;
      sc.left = -55; sc.right = 55; sc.top = 55; sc.bottom = -55; sc.near = 10; sc.far = 300;
      this.sun.shadow.bias = -0.0008;
      this.sun.shadow.normalBias = 0.04;
    }
    scene.fog = this.fog;
  }

  update(t: number, camPos: THREE.Vector3, focus: THREE.Vector3, renderer: THREE.WebGLRenderer) {
    const z = camPos.z;
    blendColor('skyTop', z, this.u.uTop.value);
    blendColor('skyHorizon', z, this.u.uHorizon.value);
    blendColor('fog', z, this.u.uFog.value);
    blendColor('sun', z, this.u.uSunColor.value);
    this.u.uTime.value = t;
    const top = this.u.uTop.value as THREE.Color;
    this.u.uStars.value = Math.max(0, 1 - (top.r + top.g + top.b) * 6);
    this.dome.position.copy(camPos);

    blendColor('fog', z, this.fog.color);
    this.fog.near = blendNum('fogNear', z);
    this.fog.far = blendNum('fogFar', z);
    renderer.setClearColor(this.fog.color);
    blendColor('hemiSky', z, this.hemi.color);
    blendColor('hemiGround', z, this.hemi.groundColor);
    blendColor('sun', z, this.sun.color);
    this.sun.intensity = blendNum('sunIntensity', z);
    this.hemi.intensity = 1.15;
    // keep the shadow frustum centred on the player
    this.sun.target.position.copy(focus);
    this.sun.position.copy(focus).addScaledVector(this.sunDir, 120);
    this.c.copy(this.fog.color);
  }
}
