// Parametric low-poly hull + generic oriented-triangle mesh builder (per-face colours, crisp toon look).
import * as THREE from 'three';

export class TriBuilder {
  pos: number[] = []; col: number[] = [];
  private c = new THREE.Color();
  private ab = new THREE.Vector3(); private ac = new THREE.Vector3(); private n = new THREE.Vector3();
  /** Adds a triangle, flipping it so its normal agrees with `hint` (outward direction). */
  tri(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, color: number, hint?: THREE.Vector3) {
    if (hint) {
      this.n.crossVectors(this.ab.subVectors(b, a), this.ac.subVectors(c, a));
      if (this.n.dot(hint) < 0) { const t = b; b = c; c = t; }
    }
    this.c.set(color);
    for (const v of [a, b, c]) { this.pos.push(v.x, v.y, v.z); this.col.push(this.c.r, this.c.g, this.c.b); }
  }
  quad(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3, color: number, hint?: THREE.Vector3) {
    this.tri(a, b, c, color, hint); this.tri(a, c, d, color, hint);
  }
  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return g;
  }
}

export interface HullOpts {
  len: number; beam: number; depth: number; free: number;
  sheer?: number; sternRise?: number; bowFine?: number; sternW?: number; vee?: number;
  colors: { top: number; stripe: number; bottom: number; deck: number; rail: number };
  sections?: number; railH?: number;
}

export interface HullInfo { geo: THREE.BufferGeometry; deckY: (u: number) => number; halfBeam: (u: number) => number; zOf: (u: number) => number }

/** u=0 stern (+z), u=1 bow (-z). Waterline at y=0. */
export function buildHull(o: HullOpts): HullInfo {
  const S = o.sections ?? 12;
  const sheer = o.sheer ?? 0.3, sternRise = o.sternRise ?? 0, fine = o.bowFine ?? 0.8, sternW = o.sternW ?? 0.6;
  const vee = o.vee ?? 0.5, railH = o.railH ?? 0.14;
  const halfBeam = (u: number) => {
    let w: number;
    if (u < 0.35) { const t = u / 0.35; w = sternW + (1 - sternW) * (t * (2 - t)); }
    else if (u < 0.55) w = 1;
    else { const t = (u - 0.55) / 0.45; w = Math.cos((Math.PI / 2) * Math.pow(t, 1.15 + fine * 0.5)); }
    return Math.max(0.0, w) * o.beam * 0.5;
  };
  const deckY = (u: number) => o.free + sheer * Math.max(0, u - 0.45) ** 2 * 3.3 + sternRise * Math.max(0, 0.3 - u) ** 2 * 11;
  const keelY = (u: number) => -o.depth * (1 - 0.75 * Math.max(0, u - 0.7) / 0.3) * (0.82 + 0.18 * Math.min(1, u / 0.15));
  const zOf = (u: number) => o.len / 2 - u * o.len;
  const tb = new TriBuilder();
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  // cross-section points for one side (sx = ±1): gunwale, stripe, boot, bilge, keel
  const sec = (u: number, sx: number) => {
    const hb = halfBeam(u), dy = deckY(u), ky = keelY(u), z = zOf(u);
    return [
      V(sx * hb, dy, z),
      V(sx * hb * 1.0, dy * 0.45, z),
      V(sx * hb * 0.95, Math.min(0.05, dy * 0.2), z),
      V(sx * hb * (0.55 + 0.25 * (1 - vee)), ky * (0.55 + 0.25 * vee), z),
      V(0, ky, z),
    ];
  };
  const segCol = [o.colors.top, o.colors.stripe, o.colors.bottom, o.colors.bottom];
  const center = new THREE.Vector3(), hint = new THREE.Vector3(), cen = new THREE.Vector3();
  for (let i = 0; i < S; i++) {
    const u0 = i / S, u1 = (i + 1) / S;
    for (const sx of [-1, 1]) {
      const A = sec(u0, sx), B = sec(u1, sx);
      for (let k = 0; k < 4; k++) {
        cen.copy(A[k]).add(A[k + 1]).add(B[k]).add(B[k + 1]).multiplyScalar(0.25);
        center.set(0, (deckY((u0 + u1) / 2) + keelY((u0 + u1) / 2)) * 0.5, cen.z);
        hint.subVectors(cen, center);
        tb.quad(A[k], B[k], B[k + 1], A[k + 1], segCol[k], hint);
      }
      // rail lip
      const ai = A[0].clone(), bi = B[0].clone();
      const ar = ai.clone(); ar.y += railH; const br = bi.clone(); br.y += railH;
      const inA = ar.clone(); inA.x -= sx * 0.13; const inB = br.clone(); inB.x -= sx * 0.13;
      tb.quad(ai, bi, br, ar, o.colors.top, V(sx, 0, 0));
      tb.quad(ar, br, inB, inA, o.colors.rail, V(0, 1, 0));
      const dA = inA.clone(); dA.y = deckY(u0) - 0.1; const dB = inB.clone(); dB.y = deckY(u1) - 0.1;
      tb.quad(inA, inB, dB, dA, o.colors.rail, V(-sx, 0, 0));
    }
    // deck
    const pa = V(-(halfBeam(u0) - 0.13), deckY(u0) - 0.1, zOf(u0)), pb = V(-(halfBeam(u1) - 0.13), deckY(u1) - 0.1, zOf(u1));
    const sa = V(halfBeam(u0) - 0.13, deckY(u0) - 0.1, zOf(u0)), sb = V(halfBeam(u1) - 0.13, deckY(u1) - 0.1, zOf(u1));
    tb.quad(pa, sa, sb, pb, i % 2 ? o.colors.deck : new THREE.Color(o.colors.deck).multiplyScalar(0.93).getHex(), V(0, 1, 0));
  }
  // transom
  const L = sec(0, -1), R = sec(0, 1);
  for (let k = 0; k < 4; k++) tb.quad(L[k], R[k], R[k + 1], L[k + 1], o.colors.top, V(0, 0, 1));
  const lt = L[0].clone(), rt = R[0].clone(); lt.y += railH; rt.y += railH;
  tb.quad(L[0], R[0], rt, lt, o.colors.rail, V(0, 0, 1));
  return { geo: tb.geometry(), deckY, halfBeam, zOf };
}
