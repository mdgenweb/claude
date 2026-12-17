// Obstacle avoidance on the land SDF: when the way ahead is blocked, slide along the obstacle's
// contour (tangent of the distance gradient) on a sticky side until the goal is clear again.
import type { Land } from '../world/land';

export interface NavState { side: number; t: number }
export const navState = (): NavState => ({ side: 1, t: 0 });

/** Returns a unit direction toward (dx, dz) that steers around islets, props and walls. */
export function avoid(land: Land, x: number, z: number, dx: number, dz: number, radius: number, look: number, st: NavState, dt: number): [number, number] {
  let l = Math.hypot(dx, dz) || 1;
  dx /= l; dz /= l;
  st.t = Math.max(0, st.t - dt);
  for (let k = 0; k < 3; k++) {
    const clear = (f: number) => land.sample(x + dx * look * f, z + dz * look * f) > radius + 0.8;
    if (clear(1) && clear(0.5)) return [dx, dz];
    const px = x + dx * look * 0.6, pz = z + dz * look * 0.6;
    const [gx, gz] = land.grad(px, pz);
    let tx = -gz, tz = gx;
    if (st.t <= 0) { st.side = tx * dx + tz * dz >= 0 ? 1 : -1; }
    st.t = 0.9;
    tx *= st.side; tz *= st.side;
    const nx = tx + gx * 0.6, nz = tz + gz * 0.6;
    l = Math.hypot(nx, nz) || 1;
    dx = nx / l; dz = nz / l;
  }
  return [dx, dz];
}
