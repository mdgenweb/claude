// Input: W/Space/Up pull the slingshot (release = launch, hold = auto-fire), A/D aim, S brake; E interact,
// 1-3 tools; mouse-drag orbit + wheel zoom; touch: left stick aims (push far = auto-launch), LAUNCH button.
import { clamp } from '../core/math';

export type Action = 'interact' | 'tool1' | 'tool2' | 'tool3' | 'launch' | 'menu' | 'shop' | 'index' | 'pets' | 'cargo';

const KEYMAP: Record<string, Action> = {
  KeyE: 'interact', KeyF: 'interact', Enter: 'interact',
  Digit1: 'tool1', Digit2: 'tool2', Digit3: 'tool3', Space: 'launch', KeyW: 'launch', ArrowUp: 'launch', KeyZ: 'launch',
  Escape: 'menu', KeyB: 'shop', KeyI: 'index', KeyP: 'pets', KeyC: 'cargo',
};

export class Input {
  private keys = new Set<string>();
  private pressed = new Set<Action>();
  private held = new Set<Action>();
  orbitX = 0; orbitY = 0; zoom = 0;
  lastOrbit = -99;
  touchMode = false;
  stick = { id: -1, x: 0, y: 0, cx: 0, cy: 0, mag: 0 };
  private orbitTouch = -1; private ox = 0; private oy = 0;
  private mouseDown = false; private mx = 0; private my = 0;
  enabled = true;

  constructor(el: HTMLElement, private stickEl?: { base: HTMLElement; knob: HTMLElement }) {
    addEventListener('keydown', (e) => {
      if (!this.enabled || (e.target as HTMLElement)?.tagName === 'INPUT') return;
      if (!this.keys.has(e.code)) { const a = KEYMAP[e.code]; if (a) { this.pressed.add(a); this.held.add(a); } }
      this.keys.add(e.code);
      if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
    });
    addEventListener('keyup', (e) => { this.keys.delete(e.code); const a = KEYMAP[e.code]; if (a) this.held.delete(a); });
    addEventListener('blur', () => { this.keys.clear(); this.held.clear(); });

    el.addEventListener('contextmenu', (e) => e.preventDefault());
    el.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch') return;
      this.mouseDown = true; this.mx = e.clientX; this.my = e.clientY;
      el.setPointerCapture(e.pointerId);
    });
    el.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch' || !this.mouseDown) return;
      this.orbitX += (e.clientX - this.mx) * 0.006; this.orbitY += (e.clientY - this.my) * 0.004;
      this.mx = e.clientX; this.my = e.clientY; this.lastOrbit = performance.now() / 1000;
    });
    el.addEventListener('pointerup', (e) => { if (e.pointerType !== 'touch') this.mouseDown = false; });
    el.addEventListener('wheel', (e) => { this.zoom += Math.sign(e.deltaY) * 0.12; e.preventDefault(); }, { passive: false });

    el.addEventListener('touchstart', (e) => this.touch(e, 'start'), { passive: false });
    el.addEventListener('touchmove', (e) => this.touch(e, 'move'), { passive: false });
    el.addEventListener('touchend', (e) => this.touch(e, 'end'), { passive: false });
    el.addEventListener('touchcancel', (e) => this.touch(e, 'end'), { passive: false });
  }

  private touch(e: TouchEvent, phase: 'start' | 'move' | 'end') {
    e.preventDefault();
    this.touchMode = true;
    const s = this.stick;
    for (const t of Array.from(e.changedTouches)) {
      if (phase === 'start') {
        if (t.clientX < innerWidth * 0.45 && s.id < 0) {
          s.id = t.identifier; s.cx = t.clientX; s.cy = t.clientY; s.x = s.y = s.mag = 0;
          this.showStick(true);
        } else if (this.orbitTouch < 0) { this.orbitTouch = t.identifier; this.ox = t.clientX; this.oy = t.clientY; }
      } else if (phase === 'move') {
        if (t.identifier === s.id) {
          const R = 56;
          let dx = t.clientX - s.cx, dy = t.clientY - s.cy;
          const d = Math.hypot(dx, dy);
          if (d > R) { s.cx += (dx / d) * (d - R); s.cy += (dy / d) * (d - R); dx = t.clientX - s.cx; dy = t.clientY - s.cy; }
          s.x = dx / R; s.y = dy / R; s.mag = clamp(Math.hypot(s.x, s.y), 0, 1);
          this.showStick(true);
        } else if (t.identifier === this.orbitTouch) {
          this.orbitX += (t.clientX - this.ox) * 0.008; this.orbitY += (t.clientY - this.oy) * 0.005;
          this.ox = t.clientX; this.oy = t.clientY; this.lastOrbit = performance.now() / 1000;
        }
      } else {
        if (t.identifier === s.id) { s.id = -1; s.x = s.y = s.mag = 0; this.showStick(false); }
        if (t.identifier === this.orbitTouch) this.orbitTouch = -1;
      }
    }
  }

  private showStick(on: boolean) {
    const st = this.stickEl; if (!st) return;
    const s = this.stick;
    st.base.style.opacity = on ? '1' : '0.45';
    if (on) { st.base.style.left = `${s.cx}px`; st.base.style.top = `${s.cy}px`; st.base.style.bottom = 'auto'; }
    else { st.base.style.left = ''; st.base.style.top = ''; st.base.style.bottom = ''; }
    st.knob.style.transform = `translate(${s.x * 56}px, ${s.y * 56}px)`;
  }

  /** Keyboard axes: throttle (+1 = pulling the slingshot, -1 = brake) and steer (D = +1 right). */
  axes() {
    const k = this.keys;
    const up = this.held.has('launch');
    const dn = k.has('KeyS') || k.has('ArrowDown');
    const lf = k.has('KeyA') || k.has('ArrowLeft') || k.has('KeyQ');
    const rt = k.has('KeyD') || k.has('ArrowRight');
    return { throttle: (up ? 1 : 0) - (dn ? 1 : 0), steer: (rt ? 1 : 0) - (lf ? 1 : 0) };
  }

  press(a: Action) { this.pressed.add(a); }
  hold(a: Action, on: boolean) { if (on) this.held.add(a); else this.held.delete(a); }
  isHeld(a: Action) { return this.held.has(a); }
  consume(a: Action) { const had = this.pressed.has(a); this.pressed.delete(a); return had; }
  endFrame() { this.pressed.clear(); this.orbitX = 0; this.orbitY = 0; this.zoom = 0; }
}
