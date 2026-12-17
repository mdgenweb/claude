// Procedural WebAudio: ocean ambience, a bouncy shanty loop, and every SFX — no audio files.
type Sfx = 'splash' | 'coin' | 'pop' | 'snatch' | 'hatch' | 'alarm' | 'bonk' | 'buy' | 'error' | 'tick' | 'perfect'
  | 'caught' | 'roar' | 'boost' | 'lock' | 'whoosh' | 'click' | 'gift' | 'twang' | 'stretch';

const NOTE = (n: number) => 440 * Math.pow(2, (n - 69) / 12);

export class Audio {
  ctx: AudioContext | null = null;
  private master!: GainNode; private sfx!: GainNode; private music!: GainNode; private amb!: GainNode;
  private noise!: AudioBuffer;
  private ambFilter!: BiquadFilterNode;
  private step = 0; private nextT = 0; private timer = 0;
  musicOn = true; sfxOn = true;
  private last: Partial<Record<Sfx, number>> = {};

  start() {
    if (this.ctx) { void this.ctx.resume(); return; }
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const c = (this.ctx = new AC());
    this.master = c.createGain(); this.master.gain.value = 0.8; this.master.connect(c.destination);
    const comp = c.createDynamicsCompressor(); comp.connect(this.master);
    this.sfx = c.createGain(); this.sfx.gain.value = this.sfxOn ? 0.7 : 0; this.sfx.connect(comp);
    this.music = c.createGain(); this.music.gain.value = this.musicOn ? 0.16 : 0; this.music.connect(comp);
    this.amb = c.createGain(); this.amb.gain.value = this.sfxOn ? 0.22 : 0; this.amb.connect(comp);
    const len = c.sampleRate * 2;
    this.noise = c.createBuffer(1, len, c.sampleRate);
    const d = this.noise.getChannelData(0);
    let b = 0;
    for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; b = (b + 0.02 * w) / 1.02; d[i] = w * 0.6 + b * 3; }
    // ocean: brown-ish noise through a slowly swelling lowpass
    const src = c.createBufferSource(); src.buffer = this.noise; src.loop = true;
    this.ambFilter = c.createBiquadFilter(); this.ambFilter.type = 'lowpass'; this.ambFilter.frequency.value = 500;
    const lfo = c.createOscillator(); lfo.frequency.value = 0.09;
    const lfoG = c.createGain(); lfoG.gain.value = 260; lfo.connect(lfoG); lfoG.connect(this.ambFilter.frequency);
    src.connect(this.ambFilter); this.ambFilter.connect(this.amb);
    src.start(); lfo.start();
    this.nextT = c.currentTime + 0.1;
    this.timer = window.setInterval(() => this.schedule(), 90);
  }

  setMusic(on: boolean) { this.musicOn = on; if (this.ctx) this.music.gain.setTargetAtTime(on ? 0.16 : 0, this.ctx.currentTime, 0.2); }
  setSfx(on: boolean) { this.sfxOn = on; if (this.ctx) { this.sfx.gain.setTargetAtTime(on ? 0.7 : 0, this.ctx.currentTime, 0.1); this.amb.gain.setTargetAtTime(on ? 0.22 : 0, this.ctx.currentTime, 0.3); } }
  /** Louder surf when moving fast. */
  setSpeed(sf: number) { if (this.ctx) this.ambFilter.Q.value = 0.5 + sf * 2; }

  private env(g: GainNode, t: number, a: number, peak: number, dcy: number) {
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + dcy);
  }
  private tone(type: OscillatorType, f0: number, f1: number, t: number, dur: number, vol: number, out: AudioNode = this.sfx) {
    const c = this.ctx!, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    this.env(g, t, 0.005, vol, dur); o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.05);
  }
  private hiss(t: number, dur: number, vol: number, type: BiquadFilterType, f0: number, f1: number, out: AudioNode = this.sfx) {
    const c = this.ctx!, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; s.playbackRate.value = 1 + Math.random() * 0.2;
    f.type = type; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur); f.Q.value = 1.2;
    this.env(g, t, 0.01, vol, dur); s.connect(f); f.connect(g); g.connect(out);
    s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }

  play(name: Sfx, vol = 1) {
    const c = this.ctx; if (!c || !this.sfxOn) return;
    const t = c.currentTime;
    if ((this.last[name] ?? -1) > t - 0.04) return;
    this.last[name] = t;
    switch (name) {
      case 'splash': this.hiss(t, 0.45, 0.5 * vol, 'bandpass', 1400, 300); break;
      case 'coin': this.tone('triangle', 988, 988, t, 0.08, 0.35 * vol); this.tone('triangle', 1319, 1319, t + 0.07, 0.25, 0.35 * vol); break;
      case 'pop': this.tone('sine', 380, 980, t, 0.09, 0.5 * vol); break;
      case 'click': this.tone('sine', 900, 600, t, 0.04, 0.25 * vol); break;
      case 'snatch': this.hiss(t, 0.25, 0.35, 'highpass', 600, 4000); this.tone('sine', 500, 1200, t + 0.05, 0.12, 0.45); break;
      case 'twang': this.tone('triangle', 150, 62, t, 0.28, 0.55 * vol); this.tone('sine', 640, 170, t, 0.12, 0.32 * vol); this.hiss(t, 0.05, 0.3 * vol, 'highpass', 2500, 6000); break;
      case 'stretch': this.tone('sine', 180, 420, t, 0.55, 0.12 * vol); this.tone('triangle', 90, 210, t, 0.55, 0.08 * vol); break;
      case 'whoosh': this.hiss(t, 0.35, 0.3 * vol, 'bandpass', 500, 2500); break;
      case 'hatch': [72, 76, 79, 84].forEach((n, i) => this.tone('triangle', NOTE(n), NOTE(n), t + i * 0.09, 0.3, 0.32)); this.hiss(t, 0.2, 0.2, 'highpass', 2000, 6000); break;
      case 'gift': [79, 84, 88, 91].forEach((n, i) => this.tone('sine', NOTE(n), NOTE(n), t + i * 0.07, 0.35, 0.3)); break;
      case 'alarm': for (let i = 0; i < 4; i++) this.tone('square', i % 2 ? 660 : 880, i % 2 ? 660 : 880, t + i * 0.18, 0.16, 0.18); break;
      case 'bonk': this.tone('sine', 160, 60, t, 0.22, 0.8); this.hiss(t, 0.06, 0.4, 'lowpass', 3000, 800); break;
      case 'buy': this.tone('sine', 1046, 1046, t, 0.3, 0.3); this.tone('sine', 1568, 1568, t + 0.08, 0.5, 0.25); this.tone('triangle', 2093, 2093, t + 0.16, 0.4, 0.12); break;
      case 'error': this.tone('sawtooth', 220, 160, t, 0.18, 0.18); break;
      case 'tick': this.tone('sine', 1250, 900, t, 0.05, 0.3 * vol); break;
      case 'perfect': this.tone('triangle', 1568, 1568, t, 0.1, 0.35); this.tone('triangle', 2093, 2093, t + 0.06, 0.2, 0.3); break;
      case 'caught': this.tone('sawtooth', 420, 180, t, 0.5, 0.2); this.hiss(t, 0.4, 0.35, 'bandpass', 900, 200); break;
      case 'roar': this.tone('sawtooth', 110, 70, t, 0.6, 0.25); this.hiss(t, 0.6, 0.4, 'lowpass', 600, 150); break;
      case 'boost': this.hiss(t, 0.7, 0.4, 'bandpass', 300, 3000); this.tone('square', 200, 800, t, 0.4, 0.08); break;
      case 'lock': [84, 88, 91, 96].forEach((n, i) => this.tone('sine', NOTE(n), NOTE(n), t + i * 0.05, 0.5, 0.16)); break;
    }
  }

  // ---- music: 4-bar shanty loop in G major, marimba + bass + shaker, 104 bpm ----
  private schedule() {
    const c = this.ctx; if (!c) return;
    const spb = 60 / 104 / 2; // eighth notes
    while (this.nextT < c.currentTime + 0.3) {
      if (this.musicOn) this.note(this.step, this.nextT);
      this.nextT += spb; this.step = (this.step + 1) % 64;
    }
  }
  private note(step: number, t: number) {
    const bar = Math.floor(step / 16), i = step % 16;
    const chords = [[67, 71, 74], [62, 66, 69], [64, 67, 71], [60, 64, 67]]; // G D Em C
    const ch = chords[bar];
    const mel = [0, -1, 2, -1, 1, 2, -1, 0, 2, -1, 1, 0, -1, 1, -1, -1];
    const m = mel[(i + bar * 3) % 16];
    if (m >= 0) this.mallet(NOTE(ch[m] + 12), t, i % 4 === 0 ? 0.32 : 0.2);
    if (i % 4 === 0) this.tone('sine', NOTE(ch[0] - 24), NOTE(ch[0] - 24), t, 0.32, 0.5, this.music);
    if (i % 4 === 2) this.tone('sine', NOTE(ch[2] - 24), NOTE(ch[2] - 24), t, 0.22, 0.32, this.music);
    if (i % 2 === 1) this.hiss(t, 0.05, 0.12, 'highpass', 6000, 8000, this.music);
  }
  private mallet(f: number, t: number, v: number) {
    const c = this.ctx!, o = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain();
    o.type = 'triangle'; o.frequency.value = f; o2.type = 'sine'; o2.frequency.value = f * 4;
    const g2 = c.createGain(); g2.gain.value = 0.15;
    this.env(g, t, 0.004, v, 0.35);
    o.connect(g); o2.connect(g2); g2.connect(g); g.connect(this.music);
    o.start(t); o2.start(t); o.stop(t + 0.45); o2.stop(t + 0.45);
  }

  stop() { if (this.timer) clearInterval(this.timer); void this.ctx?.close(); this.ctx = null; }
}
