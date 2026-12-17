// Game orchestrator — the genre loop on water: train at the Current Mill → sail out → steal an egg from a
// guarded nest → outrun its protector → place it in a pen → it hatches → pets earn $/s → upgrade → farther areas.
import * as THREE from 'three';
import { biomeAt } from '../core/config';
import { clamp, damp, dampAngle, fmt, fmtTime, rng, wrapAngle } from '../core/math';
import { BIOMES } from '../data/biomes';
import { boatById, BOATS, type BoatId } from '../data/boats';
import {
  eggValue, hatchTime, millGainPerSec, millUpgradeCost, PEN_MAX, penUnlockCost, petIncome, petSellValue, RARITIES,
  reachableArea, rebirthCost, rebirthIncomeMult, rebirthTrainMult, rollMutation, rollRarity, rollTier, rollWeight,
} from '../data/economy';
import { petById, petsOfBiome } from '../data/pets';
import { PLAYER_SCHEME, type Scheme } from '../entities/boatModels';
import type { CaptainLook } from '../entities/captain';
import { rainbowUniform } from '../entities/creatures';
import { eggTime } from '../entities/eggs';
import { AimLine, Particles, Rings } from '../entities/fx';
import { SLING } from '../entities/boat';
import { Audio } from '../ui/audio';
import { ICON } from '../ui/icons';
import { itemName, UI } from '../ui/ui';
import { buildDock, buildHarbor, type HarborVisual } from '../world/harbor';
import { Land } from '../world/land';
import { buildLayout, DOCK, type Layout } from '../world/layout';
import { Sky } from '../world/sky';
import { buildBiomeMeshes, buildCliffs, buildZoneSigns, drawZoneSign, swayUniforms, type ZoneSign } from '../world/terrain';
import { inked, toonMat } from '../world/toon';
import { Water } from '../world/water';
import { setShoreSampler } from '../world/waves';
import { Base, itemMesh } from './base';
import { FollowCam } from './camera';
import { Input } from './input';
import { avoid, navState } from './nav';
import { Rival, type RivalCtx, type RivalHooks } from './rivals';
import { Sailor } from './sailor';
import { loadSave, wipeSave, writeSave, type Item, type PetItem, type Save, type Settings } from './state';
import { Wild, type Nest, type Protector } from './wild';

interface Flight { m: THREE.Object3D; a: THREE.Vector3; to: () => THREE.Vector3; t: number; dur: number; h: number; done: () => void }
interface Net { m: THREE.Object3D; x: number; z: number; life: number }
interface Prompt { text: string; key: string; x: number; y: number; z: number; run: () => void }

const PLAYER_LOOK: CaptainLook = { coat: 0x16b5a5, hat: 0x123047, trim: 0xffc93c };
const RIVALS: { name: string; dock: string; scheme: Scheme; look: CaptainLook; color: number; roof: number; k: number; lock: number; greed: number }[] = [
  { name: 'Barnacle Bea', dock: "Bea's Dock", scheme: { a: 0x9b6bff, b: 0xff9ad5, sail: 0xfff0fb, sailB: 0x9b6bff, flag: 0xff9ad5 }, look: { coat: 0x9b6bff, hat: 0x5a2a8a, trim: 0xff9ad5 }, color: 0x9b6bff, roof: 0xffc93c, k: 0.7, lock: 0.25, greed: 0.5 },
  { name: 'Captain Kipper', dock: "Kipper's Dock", scheme: { a: 0xff9a3c, b: 0x3a8dff, sail: 0xfff8ec, sailB: 0xff9a3c, flag: 0x3a8dff }, look: { coat: 0xff9a3c, hat: 0x2a3a5a, trim: 0xffffff }, color: 0xff9a3c, roof: 0x3a8dff, k: 0.95, lock: 0.4, greed: 0.7 },
  { name: 'Sir Squall', dock: "Squall's Dock", scheme: { a: 0x2a3a5a, b: 0xc0c8d8, sail: 0xe8eef8, sailB: 0x2a3a5a, flag: 0xff4f6a }, look: { coat: 0x2a3a5a, hat: 0x111827, trim: 0xff4f6a }, color: 0xff4f6a, roof: 0x5a6a8a, k: 1.25, lock: 0.55, greed: 0.85 },
];

export class Game {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  readonly cam: FollowCam;
  readonly land = new Land();
  readonly layout: Layout;
  readonly sky: Sky;
  readonly water: Water;
  readonly harbor: HarborVisual;
  readonly bases: Base[] = [];
  readonly wild: Wild;
  readonly signs: ZoneSign[];
  readonly spray = new Particles(1800);
  readonly glow = new Particles(500, true);
  readonly rings = new Rings();
  readonly aim = new AimLine();
  readonly save: Save;
  readonly player: Sailor;
  readonly rivals: Rival[] = [];
  readonly audio = new Audio();
  readonly ui: UI;
  readonly input: Input;
  time = 0;
  started = false;
  training = false;
  chased = false;
  prompt: Prompt | null = null;
  objective = { text: '', target: null as THREE.Vector3 | null };
  boardDirty = true; private boardT = 0;
  atMarket = false; private inRing: Record<string, boolean> = {};
  welcomeText = '';
  private flights: Flight[] = [];
  private nets: Net[] = [];
  private arrow: THREE.Group;
  private curArea = -99;
  private saveT = 0; private noSave = false;
  private cardT = 0;
  private fullWarned = 0;
  private lidT = 0;
  private tmp = new THREE.Vector3(); private tmp2 = new THREE.Vector3();

  constructor(app: HTMLElement, hot: unknown) {
    const { save, fromHot } = loadSave(hot);
    this.save = save;
    const hq = save.settings.quality === 'high';
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, hq ? 2 : 1.25));
    this.renderer.setSize(innerWidth, innerHeight);
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.shadowMap.enabled = hq;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    app.appendChild(this.renderer.domElement);
    this.camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.3, 1500);
    this.cam = new FollowCam(this.camera);

    this.layout = buildLayout(this.land);
    this.land.build();
    setShoreSampler((x, z) => this.land.sample(x, z));
    this.sky = new Sky(this.scene, true);
    this.water = new Water(this.land, 220, 640);
    this.scene.add(this.water.mesh);
    for (const m of buildCliffs(this.land)) this.scene.add(m);
    for (const m of buildBiomeMeshes(this.layout)) this.scene.add(m);
    this.signs = buildZoneSigns(this.land, this.layout);
    for (const s of this.signs) this.scene.add(s.group);
    this.harbor = buildHarbor();
    this.scene.add(this.harbor.group);
    this.scene.add(this.spray.points, this.glow.points, this.rings.group, this.aim.mesh, this.aim.marker);
    this.spray.setScale(innerHeight); this.glow.setScale(innerHeight);
    const fx = { spray: this.spray, glow: this.glow };

    // docks: 0 = player, 1..3 rivals
    const docks = this.layout.docks.map((spot, i) => {
      const r = i ? RIVALS[i - 1] : null;
      const v = buildDock(spot, r ? r.color : 0x16b5a5, r ? r.roof : 0xff6f59);
      this.scene.add(v.group, v.coin, v.bell);
      return v;
    });
    this.bases.push(new Base(0, 'Your Dock', docks[0], save.slots, save.pens, 0x16b5a5));
    this.wild = new Wild(this.scene, this.layout.nests, this.land, () => this.save.uid++);
    this.player = new Sailor(0, 'You', save.boat, PLAYER_SCHEME, PLAYER_LOOK, fx, 0x16b5a5);
    this.addSailor(this.player);
    this.placeAtDock(this.player, this.bases[0]);
    RIVALS.forEach((r, i) => {
      const base = new Base(i + 1, r.dock, docks[i + 1], new Array(PEN_MAX).fill(null), 8, r.color);
      this.bases.push(base);
      const s = new Sailor(i + 1, r.name, 'raft', r.scheme, r.look, fx, r.color);
      s.stat = Math.max(8, 20 * r.k);
      this.addSailor(s);
      this.placeAtDock(s, base);
      this.seedRivalBase(base, r.k);
      this.rivals.push(new Rival(s, base, r.k, r.lock, r.greed));
    });

    // guide arrow: a flat chevron floating on the water ahead of the boat
    this.arrow = new THREE.Group();
    const sh = new THREE.Shape();
    sh.moveTo(0, 2.4); sh.lineTo(1.9, 0.3); sh.lineTo(0.75, 0.3); sh.lineTo(0.75, -1.8); sh.lineTo(-0.75, -1.8); sh.lineTo(-0.75, 0.3); sh.lineTo(-1.9, 0.3); sh.closePath();
    const ag = new THREE.ExtrudeGeometry(sh, { depth: 0.4, bevelEnabled: false }); ag.rotateX(Math.PI / 2);
    this.arrow.add(inked(ag, toonMat(0xff4f4a, { emissive: 0x7a1a10 }), 0.06));
    this.arrow.visible = false;
    this.scene.add(this.arrow);

    this.ui = new UI(this);
    this.input = new Input(this.renderer.domElement, { base: this.ui.stickBase, knob: this.ui.stickKnob });
    this.audio.musicOn = save.settings.music; this.audio.sfxOn = save.settings.sfx;
    this.offline(fromHot);
    this.cam.snap(this.player.boat);
    this.cam.intro = 1;

    addEventListener('resize', () => this.resize());
    const resume = () => { if (this.started) this.audio.start(); };
    addEventListener('pointerdown', resume); addEventListener('keydown', resume);
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.persist(); });
    addEventListener('pagehide', () => this.persist());
    void document.fonts?.ready.then(() => { for (const s of this.signs) s.ok = null; this.boardDirty = true; });
  }

  // ---------- setup helpers ----------
  private addSailor(s: Sailor) {
    this.scene.add(s.boat.group, s.boat.wake.mesh);
    s.boat.onImpact = (v) => { if (s === this.player) { this.audio.play('bonk', Math.min(1, v / 8)); if (this.save.settings.shake) this.cam.shake(Math.min(1.2, v * 0.12)); } };
    s.boat.onLaunch = (c, perfect) => this.onLaunch(s, c, perfect);
    s.boat.onLand = (imp) => this.onLand(s, imp);
  }

  /** Slingshot release: shockwave ring + water blast at the stern, camera punch, Mill training gain. */
  private onLaunch(s: Sailor, c: number, perfect: boolean) {
    const b = s.boat, me = s === this.player;
    const near = Math.abs(b.z - this.camera.position.z) < 160;
    if (!near) return;
    b.group.updateMatrixWorld();
    const st = this.tmp.copy(b.model.stern).applyMatrix4(b.group.matrixWorld);
    const fx = -Math.sin(b.heading), fz = -Math.cos(b.heading);
    if (c > 0.35) {
      this.rings.spawn(st.x, st.y + 0.8, st.z, b.heading, false, 0.8 + b.model.beam * 0.3, 2.6 + b.model.beam * 0.9 * c, 0.38, perfect ? 0xffd23f : 0xffffff);
      this.spray.burst(st.x, Math.max(0.2, st.y), st.z, Math.round(10 + 16 * c), 3 + 4 * c, { size: 0.55 + c * 0.35, life: 0.7, up: 2.5 + 2 * c, color: 0xffffff });
      for (let i = 0; i < 6 * c; i++) this.spray.emit(st.x, st.y + 0.3, st.z, -fx * (6 + Math.random() * 5) + (Math.random() - 0.5) * 3, 2 + Math.random() * 3, -fz * (6 + Math.random() * 5) + (Math.random() - 0.5) * 3, { size: 0.6, life: 0.7, grav: 9, drag: 1.4, color: 0xf2fbff });
    }
    if (!me) { if (c > 0.6 && Math.hypot(b.x - this.player.x, b.z - this.player.z) < 40) this.audio.play('twang', 0.35); return; }
    this.audio.play('twang', 0.45 + 0.55 * c);
    if (c > 0.6) this.audio.play('whoosh', 0.5 * c);
    this.cam.kick(c * (perfect ? 1.25 : 1));
    if (perfect) {
      this.audio.play('perfect', 0.7);
      this.ui.popup('PERFECT!', b.x, b.y + 4.5, b.z, this.camera, '#ffd23f', 26);
    }
    if (this.training) {
      const pb = this.playerBase;
      pb.training = 1;
      const gain = millGainPerSec(this.save.mill) * 0.8 * c * c * rebirthTrainMult(this.save.rebirths) * (perfect ? 3 : 1);
      this.save.power += gain;
      this.ui.popup(`+${fmt(gain)}`, b.x + (Math.random() - 0.5) * 3, b.y + 3.5, b.z, this.camera, perfect ? '#ffe066' : '#ffffff', perfect ? 34 : 24);
      this.audio.play('tick', 0.6);
    }
  }

  /** Hop landing: flat splash ring + side sheets of spray. */
  private onLand(s: Sailor, imp: number) {
    const b = s.boat;
    if (Math.abs(b.z - this.camera.position.z) > 160) return;
    const w = b.model.beam * 0.6;
    this.rings.spawn(b.x, b.y + 0.12, b.z, 0, true, w, w + 2.5 + imp * 0.5, 0.55, 0xffffff);
    const c = Math.cos(b.heading), sn = Math.sin(b.heading);
    for (const side of [-1, 1]) this.spray.burst(b.x + c * side * w, Math.max(0.2, b.y), b.z - sn * side * w, Math.round(6 + imp * 2), 2.5 + imp * 0.4, { size: 0.5, life: 0.6, up: 1.5 + imp * 0.35, color: 0xffffff });
    if (s === this.player) { this.audio.play('splash', Math.min(1, 0.3 + imp * 0.1)); if (imp > 5 && this.save.settings.shake) this.cam.shake(0.18); }
  }
  private placeAtDock(s: Sailor, b: Base) {
    const c = b.center(this.tmp);
    s.boat.place(c.x, c.z, b.spot.side * Math.PI / 2);
  }
  private seedRivalBase(base: Base, k: number) {
    const n = 3 + Math.floor(Math.random() * 3);
    const reach = reachableArea(60 * k);
    const r = rng((Math.random() * 1e9) | 0);
    for (let i = 0; i < n; i++) {
      const b = Math.max(0, reach - (Math.random() < 0.5 ? 1 : 0));
      const rarity = rollRarity(r), kg = rollWeight(r, b);
      const pool = petsOfBiome(b), def = pool[Math.min(pool.length - 1, rollTier(r, rarity))];
      const pet: PetItem = { k: 'pet', uid: this.save.uid++, pet: def.id, biome: b, rarity, kg, mut: rollMutation(r) };
      base.place(i, pet, itemMesh(pet), 0, 1);
    }
  }

  private offline(fromHot: boolean) {
    const s = this.save, pb = this.playerBase;
    if (fromHot) return;
    const away = clamp((Date.now() - s.lastSeen) / 1000, 0, 7200);
    if (away < 60) return;
    const earned = pb.incomePerSec(this.incomeMult()) * away * 0.5;
    let hatched = 0;
    pb.hatch(away, 1, (_i, pet) => { hatched++; if (!s.index.includes(pet.pet)) s.index.push(pet.pet); });
    s.stats.hatched += hatched;
    pb.coin += earned;
    if (earned > 0 || hatched > 0) {
      this.welcomeText = `You were away ${fmtTime(away)}. Your pets earned $${fmt(earned)} (waiting at your Coin Buoy)${hatched ? ` and ${hatched} egg${hatched > 1 ? 's' : ''} hatched` : ''}!`;
    }
  }

  begin() {
    this.started = true;
    this.audio.start();
    this.audio.setMusic(this.save.settings.music); this.audio.setSfx(this.save.settings.sfx);
    if (this.welcomeText) this.ui.open('welcome');
    else if (this.save.tut === 0) this.ui.toast('Steal eggs, hatch them, get rich! Follow the arrow.', 'gold', ICON.star, 5000);
  }

  get playerBase() { return this.bases[0]; }
  sailorById(id: number): Sailor { return id === 0 ? this.player : this.rivals[id - 1].s; }
  get sailors(): Sailor[] { return [this.player, ...this.rivals.map((r) => r.s)]; }

  // ---------- derived stats ----------
  statNow() { return this.save.power * this.player.boat.def.mult; }
  indexRows() { return BIOMES.map((_, i) => i).filter((b) => petsOfBiome(b).every((p) => this.save.index.includes(p.id))); }
  indexMult() { return 1 + 0.1 * this.indexRows().length; }
  incomeMult() { return rebirthIncomeMult(this.save.rebirths) * this.indexMult(); }
  incomePerSec() { return this.playerBase.incomePerSec(this.incomeMult()); }
  hatchRate() { return this.save.boostUntil > Date.now() ? 2 : 1; }
  netPrice() { return Math.max(60, Math.round(this.incomePerSec() * 25)); }
  sellPrice(it: Item) { return it.k === 'egg' ? eggValue(it.biome, it.rarity, it.kg) : petSellValue(petIncome(it.biome, it.rarity, it.kg, it.mut) * this.incomeMult()); }
  canRebirth() { const c = rebirthCost(this.save.rebirths); return this.save.money >= c.money && this.save.power >= c.power; }
  affordableCount() {
    const s = this.save;
    let n = 0;
    const next = BOATS.find((b) => !s.owned.includes(b.id));
    if (next && s.money >= next.cost) n++;
    if (s.money >= millUpgradeCost(s.mill)) n++;
    if (s.pens < PEN_MAX && s.money >= penUnlockCost(s.pens)) n++;
    return n;
  }
  leaderboard() {
    const rows = [{ name: 'You', value: this.incomePerSec(), me: true }];
    for (const r of this.rivals) rows.push({ name: r.s.name, value: r.base.incomePerSec(1 + r.k * 0.6), me: false });
    return rows.sort((a, b) => b.value - a.value);
  }

  // ---------- actions (UI + keys) ----------
  act() { if (this.prompt) this.prompt.run(); }
  tool(n: number) {
    if (!this.started || this.ui.panel) return;
    const p = this.player, b = p.boat;
    if (n === 1) {
      if (p.bonkCd > 0) return;
      p.bonkCd = 0.9;
      b.model.captain.celebrate();
      const fx = -Math.sin(b.heading), fz = -Math.cos(b.heading);
      let hit = false;
      for (const r of this.rivals) {
        const dx = r.s.x - b.x, dz = r.s.z - b.z, d = Math.hypot(dx, dz);
        if (d < 5 + r.s.radius || (d < 9 + r.s.radius && (dx * fx + dz * fz) / d > 0.3)) {
          hit = true;
          r.s.boat.knock(dx / d, dz / d, 11, 1.5);
          const mine = r.s.cargo.filter((it) => r.s.stolen.get(it.uid)?.from === 0);
          const it = mine.length ? mine[mine.length - 1] : r.s.cargo[r.s.cargo.length - 1];
          if (it) { this.dropItem(r.s, it.uid); if (mine.length) this.ui.toast(`Got it back from ${r.s.name}!`, 'good', ICON.star); }
          this.ui.popup('BONK!', r.s.x, r.s.boat.y + 4, r.s.z, this.camera, '#ffffff', 32);
          this.spray.burst(r.s.x, 1, r.s.z, 20, 5, { size: 0.6, life: 0.7, up: 4 });
        }
      }
      for (const n2 of this.wild.near(b.z, 40)) {
        const pr = n2.protector;
        if (pr.mode === 'sleep') continue;
        if (Math.hypot(pr.x - b.x, pr.z - b.z) < 9 + pr.radius) { pr.stun(2.5); hit = true; this.ui.popup('BONK!', pr.x, 4, pr.z, this.camera, '#ffffff', 32); }
      }
      this.audio.play(hit ? 'bonk' : 'whoosh');
      if (hit && this.save.settings.shake) this.cam.shake(0.4);
    } else if (n === 2) {
      if (this.save.nets <= 0) { this.ui.toast('No Snare Nets left — buy more in the Shop (Gear).', 'bad'); this.audio.play('error'); return; }
      this.save.nets--;
      const st = this.tmp.set(-Math.sin(b.heading), 0, -Math.cos(b.heading)).multiplyScalar(-(b.def.length * 0.5 + 3)).add(this.tmp2.set(b.x, 0, b.z));
      const m = new THREE.Mesh(new THREE.TorusGeometry(1.8, 0.18, 4, 16), toonMat(0xf0e6c8));
      m.rotation.x = Math.PI / 2;
      const grid = new THREE.Mesh(new THREE.CircleGeometry(1.7, 12), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, wireframe: true }));
      grid.rotation.x = -Math.PI / 2; m.add(grid); grid.rotation.set(0, 0, 0);
      m.position.set(st.x, 0.3, st.z);
      this.scene.add(m);
      this.nets.push({ m, x: st.x, z: st.z, life: 45 });
      this.audio.play('splash');
    } else if (n === 3) {
      if (p.turboCd > 0) return;
      p.turboCd = 14; b.boost = 2.5;
      this.audio.play('boost');
      this.spray.burst(b.x, 1, b.z, 30, 6, { size: 0.7, life: 0.8, up: 3 });
    }
  }
  buyBoat(id: BoatId) {
    const s = this.save, d = boatById(id);
    if (s.owned.includes(id)) return this.equipBoat(id);
    if (s.money < d.cost) { this.audio.play('error'); return; }
    s.money -= d.cost; s.owned.push(id);
    this.audio.play('buy');
    this.ui.toast(`New boat: ${d.name}! ×${d.mult} Speed`, 'gold', ICON.boat);
    this.equipBoat(id);
  }
  equipBoat(id: BoatId) {
    this.save.boat = id; this.player.setBoat(id); this.player.boat.model.captain.celebrate();
    this.spray.burst(this.player.x, 1, this.player.z, 40, 6, { size: 0.8, life: 1, up: 5 });
  }
  upgradeMill() {
    const s = this.save, c = millUpgradeCost(s.mill);
    if (s.money < c) { this.audio.play('error'); this.ui.toast(`Need $${fmt(c)} to upgrade the mill.`, 'bad'); return; }
    s.money -= c; s.mill++;
    this.audio.play('buy');
    this.ui.toast(`Current Mill upgraded to Level ${s.mill}!`, 'good', ICON.mill);
    const p = this.playerBase.vis.signPos; this.ui.popup(`Lv ${s.mill}!`, p.x, p.y, p.z, this.camera, '#ffe066', 34);
    this.ui.refresh();
  }
  buyPen() {
    const s = this.save; if (s.pens >= PEN_MAX) return;
    const c = penUnlockCost(s.pens);
    if (s.money < c) { this.audio.play('error'); return; }
    s.money -= c; s.pens++; this.playerBase.setPens(s.pens);
    this.audio.play('buy'); this.ui.toast(`Pen #${s.pens} unlocked!`, 'good', ICON.pen);
  }
  buyNets() {
    const c = this.netPrice();
    if (this.save.money < c) { this.audio.play('error'); return; }
    this.save.money -= c; this.save.nets += 3; this.audio.play('buy');
  }
  sellCargo(uid: number | null) {
    if (!this.atMarket) return;
    const p = this.player;
    const list = uid === null ? [...p.cargo] : p.cargo.filter((c) => c.uid === uid);
    let total = 0;
    for (const it of list) {
      total += this.sellPrice(it);
      const r = p.remove(it.uid);
      r?.mesh.removeFromParent();
    }
    if (!total) return;
    this.save.money += total; this.save.stats.earned += total;
    this.audio.play('coin');
    this.ui.popup(`+$${fmt(total)}`, p.x, p.boat.y + 4, p.z, this.camera, '#7dff9e', 32);
  }
  sellPet(slot: number) {
    const pb = this.playerBase, sl = pb.slots[slot];
    if (!sl || sl.item.k !== 'pet') return;
    const v = this.sellPrice(sl.item);
    pb.take(slot)?.mesh.removeFromParent();
    this.save.money += v; this.save.stats.earned += v;
    this.audio.play('coin');
    this.ui.toast(`Sold for $${fmt(v)}`, 'good', ICON.coin);
  }
  doRebirth() {
    if (!this.canRebirth()) return;
    const s = this.save;
    s.money = 0; s.power = 0; s.owned = ['raft']; s.mill = 1; s.rebirths++;
    s.pens = Math.min(PEN_MAX, s.pens + 1); this.playerBase.setPens(s.pens);
    this.equipBoat('raft');
    this.audio.play('hatch');
    this.ui.banner('REBIRTH', `Rebirth ${s.rebirths}!`, `Income ×${rebirthIncomeMult(s.rebirths).toFixed(1)} · Training ×${rebirthTrainMult(s.rebirths).toFixed(2)}`, '#c49bff');
  }
  claimCard() {
    const now = Date.now();
    this.save.boostUntil = now + 300_000; this.save.cardAt = now + 720_000;
    this.audio.play('gift');
    this.ui.toast('2× Egg Hatch active for 5:00!', 'gold', ICON.egg);
  }
  setSetting<K extends keyof Settings>(k: K, v: Settings[K]) {
    this.save.settings[k] = v;
    if (k === 'music') this.audio.setMusic(v as boolean);
    if (k === 'sfx') this.audio.setSfx(v as boolean);
    if (k === 'quality') {
      const hq = v === 'high';
      this.renderer.shadowMap.enabled = hq;
      this.renderer.setPixelRatio(Math.min(devicePixelRatio, hq ? 2 : 1.25));
      this.scene.traverse((o) => { const m = (o as THREE.Mesh).material; if (m) (Array.isArray(m) ? m : [m]).forEach((x) => (x.needsUpdate = true)); });
    }
  }
  resetSave() { this.noSave = true; wipeSave(); location.reload(); }
  persist() { if (!this.noSave) writeSave(this.save); }

  // ---------- core interactions ----------
  private fly(m: THREE.Object3D, to: () => THREE.Vector3, dur: number, done: () => void, h = 4) {
    this.scene.attach(m);
    this.flights.push({ m, a: m.position.clone(), to, t: 0, dur, h, done });
  }

  snatch(s: Sailor, n: Nest): boolean {
    if (s.full) return false;
    const e = this.wild.take(n);
    if (!e) return false;
    s.cargo.push(e.item);
    n.protector.wake(s);
    this.fly(e.mesh, () => this.tmp.set(s.x, s.boat.y + 2, s.z), 0.45, () => {
      if (s.cargo.includes(e.item)) { s.meshes.set(e.item.uid, e.mesh); s.refresh(); }
      else e.mesh.removeFromParent();
    });
    if (s === this.player) {
      this.save.stats.eggs++;
      this.audio.play('snatch');
      const rc = RARITIES[e.item.rarity];
      this.ui.popup(`${rc.name}!`, n.spot.x, 4, n.spot.z, this.camera, rc.color, 28);
      setTimeout(() => this.audio.play('roar'), n.protector.react * 600);
      if (this.save.stats.eggs <= 2) this.ui.toast(`Egg stolen! Sail home before the ${BIOMES[n.spot.biome].guardian.name} catches you!`, 'gold', ICON.egg, 4500);
    }
    return true;
  }

  private stealFromBase(base: Base, slot: number) {
    const p = this.player;
    if (p.full) { this.ui.toast('Cargo full!', 'bad'); return; }
    const r = base.take(slot);
    if (!r) return;
    p.add(r.slot.item, r.mesh, { from: base.owner, left: r.slot.left, total: r.slot.total });
    const rv = this.rivals[base.owner - 1];
    rv.chasePlayer();
    this.audio.play('snatch');
    this.ui.toast(`You grabbed ${rv.s.name}'s ${itemName(r.slot.item)}! Get it home!`, 'gold', ICON.paw, 4000);
  }

  /** Remove an item from a sailor's cargo and send it back where it came from. */
  dropItem(s: Sailor, uid: number) {
    const r = s.remove(uid);
    if (!r) return;
    const { item, mesh, stolen } = r;
    if (stolen) {
      const home = this.bases[stolen.from];
      const slot = home.free();
      if (slot >= 0) {
        home.slots[slot] = { item, left: stolen.left, total: stolen.total };
        this.fly(mesh, () => home.penWorld(slot, this.tmp2), 0.9, () => home.place(slot, item, mesh, stolen.left, stolen.total), 8);
        return;
      }
    }
    if (item.k === 'egg') {
      this.scene.attach(mesh);
      if (this.wild.giveBack(item, mesh)) return;
    }
    this.glow.burst(mesh.getWorldPosition(this.tmp).x, this.tmp.y, this.tmp.z, 16, 3, { size: 0.6, life: 0.8, color: 0xffffff });
    mesh.removeFromParent();
  }

  private onCatch(p: Protector) {
    const tg = p.target; if (!tg) return;
    const s = this.sailorById(tg.id);
    const fromNest = s.cargo.filter((i) => i.k === 'egg' && this.wild.eggHome.get(i.uid) === p.nest);
    const wildEggs = s.cargo.filter((i) => i.k === 'egg' && this.wild.eggHome.has(i.uid));
    const drop = fromNest.length ? fromNest : wildEggs.slice(-1);
    for (const it of drop) this.dropItem(s, it.uid);
    // catapulted back toward the harbor, like being thrown out of the area
    const dx = s.x - p.x, dz = s.z - p.z, d = Math.hypot(dx, dz) || 1;
    let fx = dx / d, fz = dz / d + 1.4; const fl = Math.hypot(fx, fz); fx /= fl; fz /= fl;
    s.boat.fling(fx, fz, 26 + Math.random() * 6, 10);
    this.spray.burst(s.x, 1, s.z, 30, 7, { size: 0.8, life: 0.9, up: 6 });
    this.rings.spawn(s.x, s.boat.y + 0.2, s.z, 0, true, 1.5, 9, 0.6, 0xffffff);
    if (s === this.player) {
      this.audio.play('caught'); this.audio.play('whoosh');
      this.ui.popup('FLUNG!', s.x, s.boat.y + 5, s.z, this.camera, '#ff6f59', 34);
      if (this.save.settings.shake) this.cam.shake(1);
      this.ui.toast(drop.length ? `The ${BIOMES[p.nest.spot.biome].guardian.name} caught you! Egg dropped.` : `The ${BIOMES[p.nest.spot.biome].guardian.name} rammed you!`, 'bad', ICON.alarm);
      if (drop.length && this.statNow() < BIOMES[p.nest.spot.biome].req) this.ui.toast(`Train at your Current Mill: this area needs ${fmt(BIOMES[p.nest.spot.biome].req)} Power.`, '', ICON.sling, 4500);
    }
  }

  private unloadPlayer() {
    const p = this.player, pb = this.playerBase;
    for (const it of [...p.cargo]) {
      if (!p.meshes.has(it.uid)) continue; // still flying in
      const slot = pb.free();
      if (slot < 0) {
        if (this.time - this.fullWarned > 6) { this.fullWarned = this.time; this.ui.toast('All pens are full! Sell eggs at the Egg Market or unlock pens in the Shop.', 'bad', ICON.pen, 4500); }
        return;
      }
      const r = p.remove(it.uid)!;
      const total = r.item.k === 'egg' ? (r.stolen?.total ?? hatchTime(r.item.biome, r.item.rarity)) : 0;
      const left = r.item.k === 'egg' ? (r.stolen?.left ?? total) : 0;
      pb.slots[slot] = { item: r.item, left, total };
      this.fly(r.mesh, () => pb.penWorld(slot, this.tmp2), 0.6, () => { pb.place(slot, r.item, r.mesh, left, total); this.audio.play('pop'); }, 5);
      if (r.stolen) { this.save.stats.stolen++; this.ui.toast(`Steal successful! ${itemName(r.item)} is yours.`, 'good', ICON.star); }
      else if (r.item.k === 'egg' && this.save.stats.hatched === 0) this.ui.toast(`Egg placed! It hatches in ${fmtTime(left / this.hatchRate())}.`, 'good', ICON.egg);
    }
  }

  private hooks: RivalHooks = {
    snatchEgg: (s, n) => this.snatch(s, n),
    raidPen: (s, victim, slot) => {
      if (s.full) return false;
      const r = victim.take(slot); if (!r) return false;
      s.add(r.slot.item, r.mesh, { from: victim.owner, left: r.slot.left, total: r.slot.total });
      if (victim.owner === 0) {
        this.save.stats.lost++;
        this.audio.play('alarm');
        this.ui.toast(`${s.name} stole your ${itemName(r.slot.item)}! Bonk them (1) to get it back!`, 'bad', ICON.alarm, 5000);
      }
      return true;
    },
    unload: (s, base) => {
      for (const it of [...s.cargo]) {
        const slot = base.free();
        const r = s.remove(it.uid)!;
        if (slot < 0) { r.mesh.removeFromParent(); continue; }
        const total = r.item.k === 'egg' ? (r.stolen?.total ?? hatchTime(r.item.biome, r.item.rarity)) : 0;
        base.place(slot, r.item, r.mesh, r.stolen?.left ?? total, total);
      }
    },
    touchPlayer: (s) => {
      const p = this.player;
      const mine = p.cargo.filter((it) => p.stolen.get(it.uid)?.from === s.id);
      for (const it of mine) this.dropItem(p, it.uid);
      const dx = p.x - s.x, dz = p.z - s.z, d = Math.hypot(dx, dz) || 1;
      p.boat.knock(dx / d, dz / d, 8, 0.7);
      this.audio.play('caught');
      if (mine.length) this.ui.toast(`${s.name} caught you and took it back!`, 'bad', ICON.alarm);
    },
  };

  // ---------- per-frame ----------
  step(dt: number) {
    this.time += dt;
    const t = this.time, s = this.save, p = this.player, b = p.boat, pb = this.playerBase;
    if (this.started) s.stats.play += dt;
    swayUniforms.uTime.value = t; eggTime.value = t; rainbowUniform.value = t;

    this.controls(dt);
    p.stat = this.statNow();
    p.applySpeed();
    const ctx: RivalCtx = { time: t, land: this.land, wild: this.wild, bases: this.bases, player: p, playerBase: pb, hooks: this.hooks, allowRaid: this.started && s.tut >= 5 && s.stats.play > 150, playerStat: p.stat };
    for (const r of this.rivals) r.update(dt, ctx);
    for (const sl of this.sailors) { sl.boat.update(dt, t, this.land); sl.bonkCd = Math.max(0, sl.bonkCd - dt); sl.turboCd = Math.max(0, sl.turboCd - dt); }
    this.mill(dt);
    this.booms();
    for (const sl of this.sailors) for (const n of this.wild.near(sl.z, 30)) {
      const pr = n.protector;
      if (pr.awake) continue;
      const dx = sl.x - pr.x, dz = sl.z - pr.z, d = Math.hypot(dx, dz), min = sl.radius + pr.radius * 0.85;
      if (d < min && d > 1e-3) { sl.boat.x += (dx / d) * (min - d); sl.boat.z += (dz / d) * (min - d); }
    }
    this.bump();
    for (const sl of this.sailors) sl.boat.updateWake(dt, t);

    this.wild.update(dt, t, this.land, this.camera.position.z, (pr) => this.onCatch(pr));
    this.chased = this.wild.nests.some((n) => n.protector.target === p && n.protector.awake) || this.rivals.some((r) => r.state === 'chase');

    const rate = this.hatchRate(), mult = this.incomeMult();
    for (const base of this.bases) {
      const mine = base.owner === 0;
      base.hatch(dt, mine ? rate : 1.3, (i, pet) => { if (mine) this.onHatch(i, pet); });
      base.coin += base.incomePerSec(mine ? mult : 1) * dt;
      base.anim(t, dt, Math.abs(base.spot.z - this.camera.position.z) < 200);
    }
    if (this.started) this.interact();
    this.updateFlights(dt);
    this.updateNets(dt);
    this.timers(dt);
    this.updateObjective(dt);
    this.spray.update(dt); this.glow.update(dt); this.rings.update(dt);
    this.updateAim();

    if (this.started) {
      this.cam.intro = damp(this.cam.intro, 0, 1.6, dt);
      this.cam.update(dt, b, this.input, this.land, t);
    } else {
      const a = t * 0.06;
      this.camera.position.set(-20 + Math.sin(a) * 60, 34 + Math.sin(a * 0.7) * 6, 175 + Math.cos(a) * 10);
      this.cam.focus.set(0, 2, 70);
      this.camera.lookAt(this.cam.focus);
    }
    this.sky.update(t, this.camera.position, this.cam.focus, this.renderer);
    this.water.update(t, this.camera, this.cam.focus);
    const wu = this.water.uniforms;
    (wu.uFogColor.value as THREE.Color).copy(this.sky.fog.color);
    wu.uFogNear.value = this.sky.fog.near; wu.uFogFar.value = this.sky.fog.far;
    (wu.uSkyColor.value as THREE.Color).copy(this.sky.u.uHorizon.value as THREE.Color);
    (wu.uSunColor.value as THREE.Color).copy(this.sky.sun.color);
    this.audio.setSpeed(clamp(b.speed / 25, 0, 1));
    this.zones();
    this.labels();
    this.ui.update(dt);
    this.boardT -= dt;
    if (this.boardT <= 0) { this.boardT = 2; this.boardDirty = true; this.drawBoard(); }
    this.saveT += dt;
    if (this.saveT > 8 && this.started) { this.saveT = 0; this.persist(); }
    this.input.endFrame();
  }

  render() { this.renderer.render(this.scene, this.camera); }

  /** Predicted glide of the current pull, drawn as dots on the water (gold inside the PERFECT window). */
  private updateAim() {
    const b = this.player.boat, c = b.charge;
    const on = this.started && c > 0.04 && !this.ui.panel;
    if (!on) { this.aim.update(false, 0, 0, 0, 0, 0, 0, false, this.time); return; }
    const gold = c >= SLING.perfect;
    const v0 = b.launchSpeed * (gold ? SLING.perfectMult : 0.22 + 0.74 * c);
    const hop = c > 0.5 ? (1.4 + 5.2 * c) * clamp(6.5 / b.def.length, 0.5, 1.15) : 0;
    const tAir = (2 * hop) / SLING.grav;
    const hopAt = v0 * tAir;
    const dist = Math.min(70, hopAt + (v0 * Math.exp(-0.2 * tAir)) / SLING.drag * 0.8);
    this.aim.update(true, b.x, b.z, b.heading, b.def.length * 0.5 + 1, dist, hopAt, gold, this.time);
  }

  private apNav = navState();
  /** Steering toward a goal with obstacle avoidance (tests, auto-sail). */
  autopilot(gx: number, gz: number) {
    const b = this.player.boat;
    const [dx, dz] = avoid(this.land, b.x, b.z, gx - b.x, gz - b.z, b.def.radius, b.def.radius + 6 + Math.abs(b.forwardSpeed) * 0.55, this.apNav, 1 / 30);
    const d = wrapAngle(Math.atan2(-dx, -dz) - b.heading);
    return { throttle: Math.abs(d) > 1.8 ? 0.4 : 1, steer: clamp(-d * 2.2, -1, 1) };
  }

  private controls(dt: number) {
    const b = this.player.boat, inp = this.input;
    let th = 0, st = 0;
    if (inp.consume('menu')) { if (this.ui.panel) this.ui.close(); else if (this.started) this.ui.open('settings'); }
    if (this.started && !this.ui.panel) {
      const ax = inp.axes(); th = ax.throttle; st = ax.steer;
      if (inp.stick.mag > 0.15) {
        // stick aims (camera-relative); pushed far it keeps the slingshot firing like holding W
        const yaw = this.cam.yaw, f = -inp.stick.y, r = inp.stick.x;
        const dx = -Math.sin(yaw) * f + Math.cos(yaw) * r, dz = -Math.cos(yaw) * f - Math.sin(yaw) * r;
        const delta = wrapAngle(Math.atan2(-dx, -dz) - b.heading);
        st = clamp(-delta * 2.2, -1, 1);
        if (th === 0 && inp.stick.mag > 0.6 && Math.abs(delta) < 1.2) th = 1;
      }
      if (inp.consume('interact')) this.act();
      if (inp.consume('tool1')) this.tool(1);
      if (inp.consume('tool2')) this.tool(2);
      if (inp.consume('tool3')) this.tool(3);
      if (inp.consume('shop')) this.ui.open('shop');
      if (inp.consume('index')) this.ui.open('index');
      if (inp.consume('pets')) this.ui.open('pets');
      if (inp.consume('cargo')) this.ui.open('market');
    }
    if (th > 0.05 && b.charge === 0 && this.started) this.audio.play('stretch', 0.8);
    b.throttle = th; b.steer = st;
    void dt;
  }

  /** Current Mill: the channel current holds you in place; every slingshot launch here trains Power (PERFECT x3). */
  private mill(dt: number) {
    const pb = this.playerBase, p = this.player, b = p.boat, M = DOCK.mill;
    const inMill = pb.inMill(b.x, b.z);
    this.training = inMill && this.started;
    if (!inMill) return;
    const cx = pb.world(M.u, 0, 0, this.tmp).x;
    b.x = damp(b.x, cx, 3, dt);
    b.heading = dampAngle(b.heading, Math.PI, 2.5, dt);
    b.vz -= 7 * dt;
    const hold = pb.spot.z + M.v0 + 9;
    if (b.z > hold) { b.z = hold; if (b.vz > 0) b.vz *= 0.5; }
  }

  /** Locked docks: the bubble boom stops other captains at the basin mouth. */
  private booms() {
    for (const base of this.bases) {
      if (!base.locked(this.time)) continue;
      for (const s of this.sailors) {
        if (s.id === base.owner) continue;
        const [u, v] = base.local(s.x, s.z);
        if (Math.abs(v) > DOCK.basinHalfV + 1 || u < DOCK.pierLen - 3 || u > DOCK.pierLen + s.radius) continue;
        const ox = -base.spot.side; // world +u direction (x)
        const target = base.world(DOCK.pierLen + s.radius, v, 0, this.tmp);
        s.boat.x = target.x; s.boat.z = target.z;
        const vin = -(s.boat.vx * ox);
        if (vin > 0) s.boat.vx += ox * vin * 1.6;
        if (s === this.player && this.time % 1 < 0.05) this.ui.toast(`${base.name} is locked!`, 'bad', ICON.lock, 1500);
      }
    }
  }

  /** Boat-vs-boat bumps; ramming a thief fast knocks loot loose. */
  private bump() {
    const all = this.sailors;
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
      const a = all[i].boat, c = all[j].boat;
      const dx = c.x - a.x, dz = c.z - a.z, d = Math.hypot(dx, dz), min = a.def.radius + c.def.radius;
      if (d >= min || d < 1e-3) continue;
      const nx = dx / d, nz = dz / d, push = (min - d) / 2;
      a.x -= nx * push; a.z -= nz * push; c.x += nx * push; c.z += nz * push;
      const rel = (a.vx - c.vx) * nx + (a.vz - c.vz) * nz;
      if (rel <= 0) continue;
      a.vx -= nx * rel; a.vz -= nz * rel; c.vx += nx * rel; c.vz += nz * rel;
      if (rel > 6 && i === 0) {
        const victim = all[j];
        const mine = victim.cargo.filter((it) => victim.stolen.get(it.uid)?.from === 0);
        if (mine.length) { this.dropItem(victim, mine[mine.length - 1].uid); this.ui.toast('Rammed! Loot knocked loose.', 'good'); }
        victim.boat.stun = Math.max(victim.boat.stun, 0.8);
        this.audio.play('bonk');
      }
    }
  }

  private interact() {
    const p = this.player, b = p.boat, pb = this.playerBase, t = this.time;
    this.prompt = null;
    const near = (pos: THREE.Vector3, r: number) => Math.hypot(pos.x - b.x, pos.z - b.z) < r;
    // own dock: unload + coins
    if (pb.inBasin(b.x, b.z, 2) && p.cargo.length) this.unloadPlayer();
    if (pb.coin >= 1 && near(pb.vis.coinPos, 4.5 + p.radius)) {
      const c = Math.floor(pb.coin);
      pb.coin -= c; this.save.money += c; this.save.stats.earned += c;
      this.audio.play('coin');
      this.ui.popup(`+$${fmt(c)}`, pb.vis.coinPos.x, 4, pb.vis.coinPos.z, this.camera, '#7dff9e', 34);
      this.glow.burst(pb.vis.coinPos.x, 2.5, pb.vis.coinPos.z, 24, 4, { size: 0.6, life: 0.9, color: 0xffd84f, up: 3 });
    }
    if (near(pb.vis.bellPos, 6 + p.radius) && !pb.locked(t)) {
      const bp = pb.vis.bellPos;
      this.prompt = { text: 'Lock Dock', key: 'E', x: bp.x, y: 4, z: bp.z, run: () => {
        pb.lockUntil = t + 60 + 10 * this.save.rebirths;
        this.audio.play('lock');
        this.ui.toast(`Dock locked for ${60 + 10 * this.save.rebirths}s — rivals can't get in.`, 'good', ICON.lock);
      } };
    }
    const sp = pb.vis.signPos;
    if (Math.hypot(sp.x - b.x, sp.z - b.z) < 13 && !this.training) {
      const c = millUpgradeCost(this.save.mill);
      this.prompt = { text: `Upgrade Mill $${fmt(c)}`, key: 'E', x: sp.x, y: sp.y + 2, z: sp.z, run: () => this.upgradeMill() };
    }
    // nests
    const n = this.wild.nestAt(b.x, b.z, p.radius + 4.5);
    if (n) this.prompt = p.full
      ? { text: 'Cargo full!', key: 'E', x: n.spot.x, y: 4, z: n.spot.z, run: () => this.ui.toast('Cargo full — sail home to unload!', 'bad') }
      : { text: 'Steal', key: 'E', x: n.spot.x, y: 4, z: n.spot.z, run: () => this.snatch(p, n) };
    // rival docks
    for (const base of this.bases) {
      if (base.owner === 0 || !base.inBasin(b.x, b.z, 3)) continue;
      if (base.locked(t)) { this.prompt = null; break; }
      let best = -1, bd = 10;
      for (let i = 0; i < base.pens; i++) { if (!base.slots[i]) continue; const w = base.penWorld(i); const d = Math.hypot(w.x - b.x, w.z - b.z); if (d < bd) { bd = d; best = i; } }
      if (best >= 0) { const w = base.penWorld(best).clone(); const it = base.slots[best]!.item; this.prompt = { text: `Steal ${itemName(it)}`, key: 'E', x: w.x, y: w.y + 2.5, z: w.z, run: () => this.stealFromBase(base, best) }; }
    }
    // harbor rings
    const H = this.harbor;
    const ring = (key: string, pos: THREE.Vector3, r: number, onEnter: () => void) => {
      const inside = near(pos, r);
      if (inside && !this.inRing[key]) onEnter();
      this.inRing[key] = inside;
      return inside;
    };
    if (ring('shop', H.shopRing.pos, 6, () => { this.ui.open('shop', 'boats'); this.audio.play('pop'); })) this.prompt = { text: 'Boat Shop', key: 'E', x: H.shopRing.pos.x, y: 4, z: H.shopRing.pos.z, run: () => this.ui.open('shop', 'boats') };
    this.atMarket = ring('market', H.marketRing.pos, 6, () => { if (this.player.cargo.length) this.ui.open('market'); });
    if (this.atMarket) this.prompt = { text: 'Egg Market', key: 'E', x: H.marketRing.pos.x, y: 4, z: H.marketRing.pos.z, run: () => this.ui.open('market') };
    ring('gift', H.giftRing.pos, 5.5, () => this.claimGift());
  }

  private claimGift() {
    const s = this.save, now = Date.now();
    if (now < s.giftAt) { this.ui.toast(`Next free gift in ${fmtTime((s.giftAt - now) / 1000)}`, '', ICON.star); return; }
    s.giftAt = now + 240_000;
    this.lidT = 1.6;
    this.audio.play('gift');
    const p = this.player;
    if (Math.random() < 0.3 && !p.full) {
      const area = Math.max(0, reachableArea(this.statNow()) - (Math.random() < 0.5 ? 1 : 0));
      const r = rng((Math.random() * 1e9) | 0);
      const egg: Item = { k: 'egg', uid: s.uid++, biome: area, rarity: Math.max(1, rollRarity(r, 2)), kg: rollWeight(r, area) };
      const m = itemMesh(egg); m.position.copy(this.harbor.chestPos).setY(2);
      this.scene.add(m);
      p.cargo.push(egg);
      this.fly(m, () => this.tmp.set(p.x, p.boat.y + 2, p.z), 0.6, () => { p.meshes.set(egg.uid, m); p.refresh(); });
      this.ui.toast(`FREE gift: a ${RARITIES[egg.rarity].name} ${BIOMES[area].egg.name}!`, 'gold', ICON.egg);
    } else {
      const v = Math.max(150, Math.round(this.incomePerSec() * 75 + 50 * (1 + this.save.rebirths)));
      s.money += v; s.stats.earned += v;
      this.ui.toast(`FREE gift: $${fmt(v)}!`, 'gold', ICON.coin);
      this.ui.popup(`+$${fmt(v)}`, this.harbor.chestPos.x, 4, this.harbor.chestPos.z, this.camera, '#7dff9e', 34);
    }
    this.glow.burst(this.harbor.chestPos.x, 2, this.harbor.chestPos.z, 40, 5, { size: 0.7, life: 1.2, color: 0xffd84f, up: 4 });
  }

  private onHatch(i: number, pet: PetItem) {
    const s = this.save, pb = this.playerBase;
    s.stats.hatched++;
    const w = pb.penWorld(i);
    this.glow.burst(w.x, w.y + 1, w.z, 30, 4, { size: 0.7, life: 1, color: 0xfff0a0, up: 3 });
    this.audio.play('hatch');
    const def = petById(pet.pet)!, rc = RARITIES[pet.rarity];
    const isNew = !s.index.includes(pet.pet);
    if (isNew) s.index.push(pet.pet);
    const inc = petIncome(pet.biome, pet.rarity, pet.kg, pet.mut) * this.incomeMult();
    this.ui.toast(`${isNew ? 'NEW! ' : ''}${itemName(pet)} hatched <span style="color:${rc.color}">(${rc.name})</span> · $${fmt(inc)}/s`, 'gold', ICON.paw, 4200);
    this.ui.popup(def.name, w.x, w.y + 3, w.z, this.camera, rc.color, 24);
    if (isNew && petsOfBiome(pet.biome).every((q) => s.index.includes(q.id))) this.ui.toast(`${BIOMES[pet.biome].name} complete! +10% income`, 'good', ICON.book, 5000);
  }

  private updateFlights(dt: number) {
    for (let i = this.flights.length - 1; i >= 0; i--) {
      const f = this.flights[i];
      f.t += dt;
      const k = Math.min(1, f.t / f.dur), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      const to = f.to();
      f.m.position.lerpVectors(f.a, to, e);
      f.m.position.y += Math.sin(k * Math.PI) * f.h;
      f.m.rotation.y += dt * 9;
      if (k >= 1) { this.flights.splice(i, 1); f.done(); }
    }
  }

  private updateNets(dt: number) {
    for (let i = this.nets.length - 1; i >= 0; i--) {
      const n = this.nets[i];
      n.life -= dt;
      n.m.rotation.z += dt * 0.3;
      n.m.position.y = 0.25 + Math.sin(this.time * 2 + i) * 0.1;
      let hit = false;
      for (const r of this.rivals) if (Math.hypot(r.s.x - n.x, r.s.z - n.z) < 2.2 + r.s.radius) { r.s.boat.rooted = 3; hit = true; this.ui.popup('SNARED!', r.s.x, 4, r.s.z, this.camera, '#cfe8ff'); }
      for (const ne of this.wild.near(n.z, 30)) { const pr = ne.protector; if (pr.awake && Math.hypot(pr.x - n.x, pr.z - n.z) < 2.2 + pr.radius) { pr.stun(3); hit = true; this.ui.popup('SNARED!', pr.x, 4, pr.z, this.camera, '#cfe8ff'); } }
      if (hit || n.life <= 0) { if (hit) this.audio.play('splash'); n.m.removeFromParent(); this.nets.splice(i, 1); }
    }
  }

  private timers(dt: number) {
    const now = Date.now(), s = this.save, H = this.harbor;
    // gift chest
    const ready = now >= s.giftAt;
    (H.giftRing.mesh.material as THREE.MeshBasicMaterial).opacity = ready ? 0.6 + Math.sin(this.time * 5) * 0.35 : 0.25;
    this.lidT = Math.max(0, this.lidT - dt);
    H.chestLid.rotation.x = damp(H.chestLid.rotation.x, this.lidT > 0 ? -1.3 : ready ? -0.15 + Math.sin(this.time * 6) * 0.1 : 0, 6, dt);
    H.beam.rotation.y += dt * 0.6;
    for (const r of [H.shopRing, H.marketRing]) r.mesh.rotation.z += dt * 0.5;
    // boost card
    if (!this.started) return;
    if (this.ui.cardVisible) { this.cardT += dt; if (this.cardT > 25) { this.ui.showCard(false); s.cardAt = now + 420_000; } }
    else if (now >= s.cardAt && s.boostUntil < now && s.tut >= 2) { this.ui.showCard(true); this.cardT = 0; }
  }

  private updateObjective(dt: number) {
    const s = this.save, p = this.player, pb = this.playerBase, stat = this.statNow();
    let text = '', target: THREE.Vector3 | null = null;
    const nearestNest = (maxArea: number) => {
      let best: Nest | null = null, bd = Infinity;
      for (const n of this.wild.nests) {
        if (n.spot.biome > maxArea || !n.count) continue;
        const d = Math.hypot(n.spot.x - p.x, n.spot.z - p.z) - n.spot.biome * 40;
        if (d < bd) { bd = d; best = n; }
      }
      return best;
    };
    if (s.tut === 0 && (s.stats.eggs > 0 || pb.count() > 0)) s.tut = 1;
    if (s.tut === 1 && pb.count() > 0) s.tut = 2;
    if (s.tut === 2 && s.power >= 30) s.tut = 3;
    if (s.tut === 3 && s.stats.earned > 0) s.tut = 4;
    if (s.tut === 4 && s.mill >= 2) s.tut = 5;
    if (s.tut === 5 && s.owned.length > 1) s.tut = 6;
    if (p.cargo.length && p.meshes.size) { text = `Bring your ${p.cargo.length > 1 ? p.cargo.length + ' eggs' : 'egg'} home to your dock!`; target = pb.center(this.tmp2).clone(); }
    else switch (s.tut) {
      case 0: { const n = nearestNest(0); text = 'Sail out to Sunny Shallows and steal an egg (E)'; target = n ? new THREE.Vector3(n.spot.x, 0, n.spot.z) : null; break; }
      case 1: text = 'Bring the egg home to your dock'; target = pb.center(this.tmp2).clone(); break;
      case 2: text = `Train at your Current Mill while it hatches (⚡${fmt(stat)} / 30)`; target = pb.world(DOCK.mill.u, DOCK.mill.v0 + 6, 0, this.tmp2).clone(); break;
      case 3: text = pb.coin >= 1 ? 'Collect your coins at the Coin Buoy' : 'Wait for your egg to hatch — pets earn money'; target = pb.coin >= 1 ? pb.vis.coinPos.clone() : null; break;
      case 4: text = `Upgrade your Current Mill at the sign ($${fmt(millUpgradeCost(s.mill))})`; target = pb.vis.signPos.clone(); break;
      case 5: text = `Buy a Rowboat at the Boat Shop ($${fmt(BOATS[1].cost)}) — boats multiply Speed`; target = this.harbor.shopRing.pos.clone(); break;
      default: {
        const reach = reachableArea(stat), next = BIOMES[reach + 1];
        if (next) text = `Next: ${next.name} — protectors ⚡${fmt(next.req)} (you ⚡${fmt(stat)})`;
        else text = 'You can outrun every protector. Steal Starfall eggs!';
        const n = nearestNest(reach);
        target = n ? new THREE.Vector3(n.spot.x, 0, n.spot.z) : null;
      }
    }
    this.objective.text = text; this.objective.target = target;
    const a = this.arrow, b = p.boat;
    a.visible = !!target && this.started && Math.hypot(target.x - b.x, target.z - b.z) > 14;
    if (a.visible && target) {
      a.rotation.y = dampAngle(a.rotation.y, Math.atan2(target.x - b.x, target.z - b.z), 6, dt);
      const ahead = b.def.length * 0.5 + 6;
      a.position.set(b.x + Math.sin(a.rotation.y) * ahead, 1.6 + Math.sin(this.time * 3) * 0.25, b.z + Math.cos(a.rotation.y) * ahead);
    }
  }

  private zones() {
    const stat = this.statNow();
    for (const zs of this.signs) {
      const req = BIOMES[zs.biome].req, ok = stat >= req;
      if (zs.ok !== ok) drawZoneSign(zs, ok, zs.biome === 0 ? 'Sleepy protectors — start here!' : `Protectors ⚡${fmt(req)}`);
    }
    const area = biomeAt(this.player.z);
    if (area !== this.curArea && this.started) {
      const prev = this.curArea;
      this.curArea = area;
      if (prev === -99) return;
      if (area < 0) this.ui.banner('SAFE ZONE', 'Harbor', 'Protectors give up here', '#7dff9e');
      else {
        const bm = BIOMES[area], ok = stat >= bm.req;
        this.ui.banner(`AREA ${area + 1}`, bm.name, area === 0 ? 'Sleepy protectors — easy eggs!' : `Protectors ⚡${fmt(bm.req)} · <span style="color:${ok ? '#7dff9e' : '#ff8a9a'}">You ⚡${fmt(stat)}</span>`, '#fff');
        this.audio.play('whoosh');
      }
    } else if (!this.started) this.curArea = -99;
  }

  private labels() {
    const ui = this.ui, p = this.player, cz = this.camera.position.z, t = this.time, pb = this.playerBase;
    ui.beginLabels();
    if (this.started) {
      for (const n of this.wild.near(cz, 130)) {
        const pr = n.protector;
        if (n.count) {
          let best = n.eggs[0] ?? n.eggs[1]!;
          if (n.eggs[0] && n.eggs[1] && n.eggs[1].item.rarity > n.eggs[0].item.rarity) best = n.eggs[1];
          const rc = RARITIES[best.item.rarity];
          ui.label('n' + n.spot.id, n.spot.x, 3.4, n.spot.z, `<span style="color:${rc.color}">${rc.name}</span> egg${n.count > 1 ? ' ×2' : ''}<small>$${fmt(eggValue(best.item.biome, best.item.rarity, best.item.kg))} · ${best.item.kg} kg</small>`);
        }
        const py = pr.radius * 1.4 + 2;
        if (pr.mode === 'sleep') { if (Math.hypot(pr.x - p.x, pr.z - p.z) < 80) ui.label('g' + n.spot.id, pr.x, py, pr.z, 'z<small>Z</small>', 'zzz', Math.sin(t * 2 + n.spot.id) * 6 + 6); }
        else if (pr.mode === 'alert') ui.label('g' + n.spot.id, pr.x, py, pr.z, '!', 'alert');
        else if (pr.mode === 'chase') ui.label('g' + n.spot.id, pr.x, py, pr.z, `!<small>${BIOMES[n.spot.biome].guardian.name}</small>`, 'alert');
        else if (pr.mode === 'stunned') ui.label('g' + n.spot.id, pr.x, py, pr.z, '@ @', 'zzz');
      }
      for (const r of this.rivals) {
        const thief = [...r.s.stolen.values()].some((st) => st.from === 0);
        const col = '#' + r.s.color.toString(16).padStart(6, '0');
        ui.label('r' + r.s.id, r.s.x, r.s.boat.y + 5 + r.s.boat.def.length * 0.2, r.s.z, thief ? `<span style="color:#ff4f6a">THIEF! ${r.s.name}</span><small>has your pet — bonk them!</small>` : `<span style="color:${col}">${r.s.name}</span><small>${r.label} · ⚡${fmt(r.s.stat)}</small>`, 'rival');
      }
    }
    for (const base of this.bases) {
      if (Math.abs(base.spot.z - cz) > 160) continue;
      const np = base.vis.namePos, locked = base.locked(t);
      const lockTxt = locked ? `<small style="color:#9ad8ff">Locked ${Math.ceil(base.lockUntil - t)}s</small>` : base.owner ? '<small style="color:#ffb3bd">Unlocked</small>' : '';
      ui.label('b' + base.owner, np.x, np.y, np.z, `${base.name}${lockTxt}`, 'big');
      const near = Math.hypot(base.spot.edge * base.spot.side - p.x, base.spot.z - p.z) < 75;
      if (!near) continue;
      for (let i = 0; i < PEN_MAX; i++) {
        const sl = base.slots[i];
        const w = base.penWorld(i);
        if (i >= base.pens) { if (base.owner === 0 && i === base.pens) ui.label(`pen${base.owner}-${i}`, w.x, w.y + 1.5, w.z, `Unlock $${fmt(penUnlockCost(base.pens))}<small>Shop › Pens</small>`, 'timer'); continue; }
        if (!sl) continue;
        if (sl.item.k === 'egg') ui.label(`pen${base.owner}-${i}`, w.x, w.y + 2.6, w.z, base.owner === 0 ? fmtTime(Math.max(0, sl.left) / this.hatchRate()) : RARITIES[sl.item.rarity].name + ' egg', 'timer');
        else ui.label(`pen${base.owner}-${i}`, w.x, w.y + 3, w.z, `$${fmt(petIncome(sl.item.biome, sl.item.rarity, sl.item.kg, sl.item.mut) * (base.owner === 0 ? this.incomeMult() : 1))}/s`, 'money');
      }
      if (base.owner === 0) {
        if (pb.coin >= 1) ui.label('coin', pb.vis.coinPos.x, 4.6, pb.vis.coinPos.z, `$${fmt(pb.coin)}<small>Collect</small>`, 'coin');
        const sp = pb.vis.signPos;
        ui.label('mill', sp.x, sp.y + 1.2, sp.z, `Current Mill · Lv ${this.save.mill}<small>+${fmt(millGainPerSec(this.save.mill) * rebirthTrainMult(this.save.rebirths))} Speed/s · Next $${fmt(millUpgradeCost(this.save.mill))}</small>`, 'big');
        if (!pb.locked(t)) ui.label('bell', pb.vis.bellPos.x, 3.6, pb.vis.bellPos.z, 'Lock<small>bell</small>', 'timer');
      }
    }
    if (Math.abs(cz - 95) < 200) {
      const H = this.harbor;
      ui.label('shop', H.shopRing.pos.x, 7, H.shopRing.pos.z - 7.5, 'Boat Shop', 'ring');
      ui.label('mkt', H.marketRing.pos.x, 7, H.marketRing.pos.z + 7.5, 'Egg Market', 'ring');
      const now = Date.now();
      ui.label('gift', H.chestPos.x, 4.2, H.chestPos.z, now >= this.save.giftAt ? 'FREE!' : fmtTime((this.save.giftAt - now) / 1000), now >= this.save.giftAt ? 'ring' : 'timer');
    }
    const pr = this.prompt;
    if (pr && !this.input.touchMode) ui.label('p:prompt', pr.x, pr.y, pr.z, `<span class="key">${pr.key}</span>${pr.text}`, 'prompt');
    const tg = this.objective.target;
    if (tg && this.arrow.visible) {
      const d = Math.hypot(tg.x - p.x, tg.z - p.z);
      ui.label('arrowd', this.arrow.position.x, this.arrow.position.y + 1.4, this.arrow.position.z, `${Math.round(d)} m`, 'timer');
    }
    ui.endLabels(this.camera);
  }

  private drawBoard() {
    const { canvas, tex } = this.harbor.board, g = canvas.getContext('2d')!;
    g.fillStyle = '#123047'; g.fillRect(0, 0, canvas.width, canvas.height);
    g.fillStyle = '#ffc93c'; g.font = '44px "Lilita One", Nunito, sans-serif'; g.textAlign = 'center';
    g.fillText('MOST MONEY / S', canvas.width / 2, 56);
    g.font = '34px "Lilita One", Nunito, sans-serif';
    this.leaderboard().forEach((r, i) => {
      const y = 120 + i * 62;
      g.fillStyle = i % 2 ? 'rgba(255,255,255,.06)' : 'rgba(255,255,255,.12)'; g.fillRect(24, y - 40, canvas.width - 48, 54);
      g.textAlign = 'left'; g.fillStyle = r.me ? '#7dff9e' : '#ffffff'; g.fillText(`${i + 1}. ${r.name}`, 40, y);
      g.textAlign = 'right'; g.fillText(`$${fmt(r.value)}/s`, canvas.width - 40, y);
    });
    tex.needsUpdate = true;
  }

  private resize() {
    this.camera.aspect = innerWidth / innerHeight; this.camera.updateProjectionMatrix();
    this.renderer.setSize(innerWidth, innerHeight);
    this.spray.setScale(innerHeight); this.glow.setScale(innerHeight);
  }
}
