// DOM UI: genre HUD layout (Shop/Index left, speed+money bottom-left, hotbar, cargo right), world labels,
// popups, toasts, zone banner, panels (Shop, Index, Pets, Market, Rebirth, Settings), touch controls.
import * as THREE from 'three';
import { clamp, fmt, fmtTime } from '../core/math';
import { BIOMES } from '../data/biomes';
import { BOATS, type BoatId } from '../data/boats';
import { eggValue, millGainPerSec, millUpgradeCost, MUTATIONS, PEN_MAX, penUnlockCost, petIncome, petSellValue, RARITIES, rebirthCost, rebirthIncomeMult, rebirthTrainMult } from '../data/economy';
import { PETS, petById } from '../data/pets';
import type { Game } from '../game/game';
import type { Item } from '../game/state';
import { boatArt, ICON } from './icons';

type PanelName = 'shop' | 'index' | 'pets' | 'market' | 'rebirth' | 'settings' | 'welcome';
interface Lbl { el: HTMLDivElement; html: string; cls: string; used: boolean; x: number; y: number; z: number; lift: number }

const h = (tag: string, cls = '', html = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; return e; };
const hex = (n: number) => '#' + n.toString(16).padStart(6, '0');
const BOAT_COL: Record<BoatId, [string, string, number, boolean]> = {
  raft: ['#b07a45', '#fff8ec', 1, false], rowboat: ['#ff6f59', '#fff8ec', 0, false], sloop: ['#16b5a5', '#fff8ec', 1, false],
  steamer: ['#3a4250', '#ffc93c', 1, false], catamaran: ['#3a8dff', '#fff8ec', 1, false], longship: ['#7a5230', '#ff4f6a', 1, false],
  speedboat: ['#ff4f6a', '#ffffff', 0, false], galleon: ['#5a3a20', '#fff8ec', 3, false], hydrofoil: ['#9b6bff', '#e0f7ff', 1, false],
  duck: ['#ffd84f', '#ff9a3c', 0, false], clipper: ['#123047', '#ffe6ff', 2, true],
};
export function itemName(it: Item) {
  if (it.k === 'egg') return `${BIOMES[it.biome].egg.name}`;
  const d = petById(it.pet)!;
  return `${MUTATIONS[it.mut].name ? MUTATIONS[it.mut].name + ' ' : ''}${d.name}`;
}

export class UI {
  readonly root = h('div'); private labelsEl = h('div');
  private lbls = new Map<string, Lbl>();
  private v = new THREE.Vector3();
  private el: Record<string, HTMLElement> = {};
  private cache: Record<string, string> = {};
  private modal = h('div'); panel: PanelName | null = null; private tab = 'boats';
  private bannerT = 0; private cardOn = false;
  stickBase!: HTMLElement; stickKnob!: HTMLElement;

  constructor(private g: Game) {
    this.root.id = 'hud';
    this.labelsEl.id = 'labels';
    this.root.append(this.labelsEl);
    this.build();
    document.body.append(this.root);
    this.modal.id = 'modal';
    this.modal.addEventListener('pointerdown', (e) => { if (e.target === this.modal) this.close(); });
    document.body.append(this.modal);
    if (matchMedia('(pointer: coarse)').matches) document.body.classList.add('touch');
    addEventListener('touchstart', () => document.body.classList.add('touch'), { once: true, passive: true });
  }

  private btn(cls: string, html: string, on: () => void, parent: HTMLElement) {
    const b = h('button', 'btn ' + cls, html) as HTMLButtonElement;
    b.addEventListener('pointerdown', (e) => e.stopPropagation());
    b.addEventListener('click', (e) => { e.stopPropagation(); this.g.audio.play('click'); on(); });
    parent.append(b);
    return b;
  }

  private slingSeen = 0;

  private build() {
    const r = this.root, g = this.g;
    const left = h('div'); left.id = 'left'; r.append(left);
    this.el.shopBadge = h('div', 'badge', '!');
    this.btn('side shop', `${ICON.shop}<span class="o">Shop</span>`, () => this.open('shop'), left).append(this.el.shopBadge);
    this.el.idxBadge = h('div', 'badge off', '');
    this.btn('side index', `${ICON.book}<span class="o">Index</span>`, () => this.open('index'), left).append(this.el.idxBadge);
    this.btn('side pets', `${ICON.paw}<span class="o">Pets</span>`, () => this.open('pets'), left);
    this.el.rebBadge = h('div', 'badge off', '!');
    this.btn('side reb', `${ICON.rebirth}<span class="o">Rebirth</span>`, () => this.open('rebirth'), left).append(this.el.rebBadge);

    const stats = h('div'); stats.id = 'stats'; r.append(stats);
    const sp = h('div', 'pill spd o', `<div class="ic">${ICON.sling}</div><b data-k="spd">0</b><span class="sub" data-k="spdsub"></span>`);
    const plus = this.btn('plus', '+', () => { this.tab = 'mill'; this.open('shop'); }, sp);
    plus.title = 'Upgrade Current Mill';
    stats.append(sp);
    stats.append(h('div', 'pill money o', `<div class="ic">${ICON.coin}</div><b data-k="money">$0</b><span class="sub" data-k="inc"></span>`));

    const hb = h('div'); hb.id = 'hotbar'; r.append(hb);
    const tools: [string, string, number][] = [['1', ICON.oar, 1], ['2', ICON.net, 2], ['3', ICON.turbo, 3]];
    for (const [k, ic, n] of tools) {
      const s = this.btn('slot', `<span class="k">${k}</span>${ic}<span class="n o" data-k="t${n}n"></span><div class="cd" data-k="t${n}cd"></div>`, () => g.tool(n), hb);
      s.title = ['Bonk Oar — knock thieves and protectors', 'Snare Net — drop behind you', 'Turbo — burst of speed'][n - 1];
    }

    const right = h('div'); right.id = 'right'; r.append(right);
    this.el.cargoBadge = h('div', 'badge o', '0/1');
    this.btn('round cargo', ICON.egg, () => this.open('market'), right).append(this.el.cargoBadge);
    this.btn('round set', ICON.gear, () => this.open('settings'), right);

    const obj = h('div', 'o', `<div class="ic">${ICON.arrow}</div><span data-k="obj"></span>`); obj.id = 'obj'; r.append(obj);
    const banner = h('div', 'o', '<div class="a"></div><div class="b"></div><div class="c"></div>'); banner.id = 'banner'; r.append(banner); this.el.banner = banner;
    const toasts = h('div'); toasts.id = 'toasts'; r.append(toasts); this.el.toasts = toasts;
    const board = h('div', '', '<h4>Money/s</h4><div data-k="board"></div>'); board.id = 'board'; r.append(board);
    const vig = h('div'); vig.id = 'vig'; r.append(vig); this.el.vig = vig;
    const sling = h('div', '', '<div class="lbl o">POWER</div><div class="tube"><div class="fill" data-k="slfill"></div><div class="gold"><span>PERFECT</span></div><div class="tick" data-k="sltick"></div></div><div class="pct o" data-k="slpct"></div>');
    sling.id = 'sling'; r.append(sling); this.el.sling = sling;
    const mh = h('div', 'o', 'Launch in the current to train <b>Power</b> · release in <span class="g">gold</span> = ×3');
    mh.id = 'millhint'; r.append(mh); this.el.millhint = mh;
    const card = h('div', '', `<h3>2× Egg Hatch</h3><p>Eggs hatch twice as fast for 5 minutes!</p>`); card.id = 'card'; r.append(card); this.el.card = card;
    this.btn('', 'Claim!', () => { g.claimCard(); this.showCard(false); }, card);

    const touch = h('div'); touch.id = 'touch'; r.append(touch);
    this.stickBase = h('div'); this.stickBase.id = 'stick'; this.stickKnob = h('div'); this.stickKnob.id = 'knob';
    this.stickBase.append(this.stickKnob); touch.append(this.stickBase);
    const act = this.btn('o', 'Action', () => g.act(), touch); act.id = 'act'; this.el.act = act;
    const lb = h('button', 'btn o', `${ICON.sling}<span>LAUNCH</span>`); lb.id = 'launchbtn'; touch.append(lb);
    const hold = (on: boolean) => (e: Event) => { e.preventDefault(); e.stopPropagation(); g.input.hold('launch', on); lb.classList.toggle('down', on); };
    lb.addEventListener('pointerdown', hold(true)); lb.addEventListener('pointerup', hold(false));
    lb.addEventListener('pointercancel', hold(false)); lb.addEventListener('pointerleave', hold(false));
    lb.addEventListener('touchstart', (e) => e.stopPropagation(), { passive: true });

    r.querySelectorAll<HTMLElement>('[data-k]').forEach((e) => (this.el[e.dataset.k!] = e));
  }

  private set(k: string, v: string, html = false) {
    if (this.cache[k] === v) return;
    this.cache[k] = v;
    const e = this.el[k]; if (!e) return;
    if (html) e.innerHTML = v; else e.textContent = v;
  }

  // ---------- start screen ----------
  showStart(onGo: () => void, returning: boolean) {
    const s = h('div', '', `<div class="inner"><h1>Yolk Ho!</h1><div class="tag">Train · Sail out · Steal eggs · Hatch · Get rich</div></div>`);
    s.id = 'start';
    const inner = s.querySelector('.inner')!;
    const go = h('button', 'btn go', returning ? 'Continue' : 'Set Sail!') as HTMLButtonElement;
    go.addEventListener('click', () => { s.classList.add('hide'); onGo(); });
    inner.append(go);
    inner.append(h('div', 'help', `Hold <span class="key">W</span> / <span class="key">Space</span> to pull the slingshot, release to launch · <span class="key">A</span><span class="key">D</span> aim · <span class="key">S</span> brake<br><span class="key">E</span> steal / interact · <span class="key">1</span><span class="key">2</span><span class="key">3</span> gear · drag to look · phones: left thumb aims, hold LAUNCH`));
    document.body.append(s);
  }

  // ---------- frame update ----------
  update(dt: number) {
    const g = this.g, s = g.save, p = g.player;
    this.set('spd', fmt(g.statNow()));
    this.set('spdsub', `${p.boat.maxSpeed.toFixed(1)} m/s`);
    this.set('money', '$' + fmt(s.money));
    const inc = g.incomePerSec();
    this.set('inc', inc > 0 ? `+$${fmt(inc)}/s` : '');
    this.set('cargoBadge', `${p.cargo.length}/${p.boat.def.cargo}`);
    this.set('t2n', `x${s.nets}`);
    this.set('obj', g.objective.text);
    const cd = (k: string, f: number) => { const v = `scaleY(${clamp(f, 0, 1).toFixed(2)})`; if (this.cache[k] !== v) { this.cache[k] = v; this.el[k].style.transform = v; } };
    cd('t1cd', p.bonkCd / 0.9); cd('t3cd', p.turboCd / 14); cd('t2cd', s.nets > 0 ? 0 : 1);
    const canShop = g.affordableCount() > 0;
    this.el.shopBadge.classList.toggle('off', !canShop);
    this.set('shopBadge', canShop ? String(g.affordableCount()) : '');
    this.el.rebBadge.classList.toggle('off', !g.canRebirth());
    const c = p.boat.charge, showSling = c > 0.02 || (g.training && performance.now() - this.slingSeen < 1500);
    if (c > 0.02) this.slingSeen = performance.now();
    this.el.sling.classList.toggle('on', showSling);
    this.el.sling.classList.toggle('hot', c >= 0.86);
    this.el.millhint.classList.toggle('on', g.training);
    const fh = `${(c * 100).toFixed(1)}%`;
    if (this.cache.slfill !== fh) { this.cache.slfill = fh; this.el.slfill.style.height = fh; this.el.sltick.style.bottom = fh; }
    this.set('slpct', c > 0.02 ? `${Math.round(c * 100)}%` : '');
    this.el.vig.classList.toggle('on', g.chased);
    const pr = g.prompt;
    this.set('act', pr ? pr.text : 'Action', false);
    this.el.act.classList.toggle('off', !pr);
    if (this.bannerT > 0) { this.bannerT -= dt; if (this.bannerT <= 0) this.el.banner.classList.remove('on'); }
    if (g.boardDirty) {
      g.boardDirty = false;
      this.set('board', g.leaderboard().map((r) => `<div class="row${r.me ? ' me' : ''}"><span>${r.name}</span><span>$${fmt(r.value)}/s</span></div>`).join(''), true);
    }
  }

  // ---------- world labels ----------
  beginLabels() { for (const l of this.lbls.values()) l.used = false; }
  label(key: string, x: number, y: number, z: number, html: string, cls = '', lift = 0) {
    let l = this.lbls.get(key);
    if (!l) { l = { el: h('div', 'lbl') as HTMLDivElement, html: '', cls: '', used: true, x, y, z, lift }; this.labelsEl.append(l.el); this.lbls.set(key, l); }
    l.used = true; l.x = x; l.y = y; l.z = z; l.lift = lift;
    if (l.html !== html) { l.html = html; l.el.innerHTML = html; }
    if (l.cls !== cls) { l.cls = cls; l.el.className = 'lbl ' + cls; if (cls.includes('prompt')) l.el.onclick = () => this.g.act(); }
  }
  endLabels(cam: THREE.Camera) {
    const W = innerWidth, H = innerHeight;
    for (const [k, l] of this.lbls) {
      if (!l.used) { if (l.el.style.display !== 'none') l.el.style.display = 'none'; if (!k.startsWith('p:')) { l.el.remove(); this.lbls.delete(k); } continue; }
      this.v.set(l.x, l.y, l.z).project(cam);
      if (this.v.z > 1 || Math.abs(this.v.x) > 1.3 || Math.abs(this.v.y) > 1.3) { l.el.style.display = 'none'; continue; }
      const d = cam.position.distanceTo(this.v.set(l.x, l.y, l.z));
      this.v.project(cam);
      const sc = clamp(40 / Math.max(1, d), 0.5, 1.15);
      l.el.style.display = '';
      l.el.style.transform = `translate(${((this.v.x + 1) / 2) * W}px, ${((1 - this.v.y) / 2) * H - l.lift}px) translate(-50%, -100%) scale(${sc.toFixed(3)})`;
    }
  }

  popup(text: string, x: number, y: number, z: number, cam: THREE.Camera, color = '#fff', size = 26) {
    this.v.set(x, y, z).project(cam);
    if (this.v.z > 1) return;
    const e = h('div', 'pop', text);
    e.style.color = color; e.style.fontSize = size + 'px';
    e.style.left = `${((this.v.x + 1) / 2) * innerWidth + (Math.random() - 0.5) * 30}px`;
    e.style.top = `${((1 - this.v.y) / 2) * innerHeight}px`;
    this.root.append(e);
    setTimeout(() => e.remove(), 1000);
  }

  toast(html: string, kind: '' | 'good' | 'bad' | 'gold' = '', icon = '', ms = 3200) {
    const t = h('div', 'toast ' + kind, (icon ? icon : '') + `<span>${html}</span>`);
    this.el.toasts.append(t);
    while (this.el.toasts.children.length > 4) this.el.toasts.firstElementChild!.remove();
    setTimeout(() => { t.style.transition = 'opacity .4s'; t.style.opacity = '0'; setTimeout(() => t.remove(), 400); }, ms);
  }

  banner(a: string, b: string, c: string, color = '#fff') {
    const e = this.el.banner;
    (e.children[0] as HTMLElement).textContent = a;
    (e.children[1] as HTMLElement).textContent = b;
    (e.children[2] as HTMLElement).innerHTML = c;
    (e.children[1] as HTMLElement).style.color = color;
    e.classList.add('on'); this.bannerT = 3.2;
  }

  showCard(on: boolean) { if (this.cardOn !== on) { this.cardOn = on; this.el.card.classList.toggle('on', on); } }
  get cardVisible() { return this.cardOn; }

  // ---------- panels ----------
  open(name: PanelName, tab?: string) {
    if (tab) this.tab = tab;
    this.panel = name;
    this.g.input.enabled = name === 'welcome' ? true : true;
    this.render();
    this.modal.classList.add('on');
  }
  close() { this.panel = null; this.modal.classList.remove('on'); this.modal.innerHTML = ''; }
  refresh() { if (this.panel) this.render(); }

  private shell(title: string, color = '') {
    this.modal.innerHTML = '';
    const p = h('div', 'panel'); const hd = h('header', color, title); p.append(hd);
    this.btn('x', ICON.close, () => this.close(), hd);
    this.modal.append(p);
    return p;
  }

  private render() {
    const g = this.g, s = g.save;
    const body = h('div', 'body');
    const st = body.scrollTop;
    switch (this.panel) {
      case 'shop': {
        const p = this.shell('Shop');
        const tabs = h('div', 'tabs');
        for (const [id, nm] of [['boats', 'Boats'], ['mill', 'Current Mill'], ['pens', 'Pens'], ['gear', 'Gear']]) this.btn('tab' + (this.tab === id ? ' on' : ''), nm, () => { this.tab = id; this.render(); }, tabs);
        p.append(tabs, body);
        if (this.tab === 'boats') {
          const next = BOATS.find((b) => !s.owned.includes(b.id));
          if (next) body.append(h('div', 'feat', `— FEATURED — &nbsp; ${next.name} &nbsp; ×${next.mult} Speed!`));
          const grid = h('div', 'grid'); body.append(grid);
          for (const b of BOATS) {
            const owned = s.owned.includes(b.id), eq = s.boat === b.id;
            const [hc, sc, masts, glow] = BOAT_COL[b.id];
            const c = h('div', 'card2', `<div class="art">${boatArt(hc, sc, masts, glow)}</div><h5>${b.name}</h5><div class="bl">${b.blurb}</div><div class="st"><span class="chip">×${b.mult} Speed</span><span class="chip">Cargo ${b.cargo}</span><span class="chip">${b.capacityKg} kg</span></div>`);
            const label = eq ? 'Equipped' : owned ? 'Equip' : b.cost === 0 ? 'Free' : '$' + fmt(b.cost);
            const bt = this.btn(eq ? 'no' : owned ? 'eq' : '', label, () => { owned ? g.equipBoat(b.id) : g.buyBoat(b.id); this.render(); }, c) as HTMLButtonElement;
            if (eq || (!owned && s.money < b.cost)) bt.disabled = true;
            grid.append(c);
          }
        } else if (this.tab === 'mill') {
          const lv = s.mill, cost = millUpgradeCost(lv), gain = millGainPerSec(lv) * rebirthTrainMult(s.rebirths), gain2 = millGainPerSec(lv + 1) * rebirthTrainMult(s.rebirths);
          body.append(h('div', 'feat', `Current Mill — Level ${lv} › Level ${lv + 1}`));
          body.append(h('div', 'row2', `<div class="dot" style="background:#16b5a5"></div><div class="grow">Training speed<small>Sail into the Current Mill at your dock and hold forward. Press Space (or Pump!) on the beat for ×3.</small></div><div>+${fmt(gain)}/s › <b>+${fmt(gain2)}/s</b></div>`));
          const row = h('div', 'row2', `<div class="dot" style="background:#ffc93c"></div><div class="grow">Upgrade<small>Costs $${fmt(cost)}</small></div>`);
          const bt = this.btn('', '$' + fmt(cost), () => { g.upgradeMill(); this.render(); }, row) as HTMLButtonElement;
          bt.disabled = s.money < cost;
          body.append(row);
        } else if (this.tab === 'pens') {
          body.append(h('div', 'feat', `Pens unlocked: ${s.pens} / ${PEN_MAX}`));
          if (s.pens < PEN_MAX) {
            const cost = penUnlockCost(s.pens);
            const row = h('div', 'row2', `<div class="dot" style="background:#ff9a3c"></div><div class="grow">Unlock pen #${s.pens + 1}<small>More pens = more pets earning money.</small></div>`);
            const bt = this.btn('', '$' + fmt(cost), () => { g.buyPen(); this.render(); }, row) as HTMLButtonElement;
            bt.disabled = s.money < cost;
            body.append(row);
          } else body.append(h('div', 'row2', 'All pens unlocked!'));
        } else {
          const price = g.netPrice();
          const row = h('div', 'row2', `<div class="dot" style="background:#e8f6ff"></div><div class="grow">Snare Nets ×3 (you have ${s.nets})<small>Drop behind you (key 2). Roots rivals and protectors for 3 s.</small></div>`);
          const bt = this.btn('', '$' + fmt(price), () => { g.buyNets(); this.render(); }, row) as HTMLButtonElement;
          bt.disabled = s.money < price;
          body.append(row);
          body.append(h('div', 'row2', `<div class="dot" style="background:#d9a066"></div><div class="grow">Bonk Oar (key 1)<small>Free. Knocks stolen eggs and pets out of thieves' boats, stuns protectors.</small></div>`));
          body.append(h('div', 'row2', `<div class="dot" style="background:#ff9a3c"></div><div class="grow">Turbo (key 3)<small>Free. 2.5 s burst of speed, 14 s cooldown.</small></div>`));
        }
        break;
      }
      case 'index': {
        const p = this.shell('Pet Index', 'blue'); p.append(body);
        const done = g.indexRows();
        body.append(h('div', 'feat', `${s.index.length} / ${PETS.length} pets found · Complete an area for +10% income (now ×${g.indexMult().toFixed(1)})`));
        BIOMES.forEach((b, bi) => {
          const row = h('div', 'idx', `<div class="nm">${b.name}${done.includes(bi) ? '<div class="done">Complete +10%</div>' : ''}</div>`);
          for (const pet of PETS.filter((q) => q.biome === bi)) {
            const known = s.index.includes(pet.id);
            row.append(h('div', 'p' + (known ? '' : ' unk'), known ? pet.name : '?'));
            if (known) (row.lastElementChild as HTMLElement).style.background = hex(pet.c1);
          }
          body.append(row);
        });
        break;
      }
      case 'pets': {
        const p = this.shell('Your Pens', 'orange'); p.append(body);
        body.append(h('div', 'feat', `Income: $${fmt(g.incomePerSec())}/s · ×${(rebirthIncomeMult(s.rebirths) * g.indexMult()).toFixed(2)} bonus`));
        let any = false;
        s.slots.forEach((sl, i) => {
          if (!sl) return; any = true;
          const it = sl.item, rc = RARITIES[it.rarity];
          if (it.k === 'egg') {
            body.append(h('div', 'row2', `<div class="dot" style="background:${rc.color}"></div><div class="grow">${rc.name} ${itemName(it)}<small>${BIOMES[it.biome].name} · ${it.kg} kg · hatching in ${fmtTime(Math.max(0, sl.left) / g.hatchRate())}</small></div>`));
          } else {
            const inc = petIncome(it.biome, it.rarity, it.kg, it.mut) * rebirthIncomeMult(s.rebirths) * g.indexMult();
            const row = h('div', 'row2', `<div class="dot" style="background:${hex(petById(it.pet)!.c1)}"></div><div class="grow">${itemName(it)} <span style="color:${rc.color};text-shadow:0 1px 0 #123047">${rc.name}</span><small>${it.kg} kg · $${fmt(inc)}/s</small></div>`);
            this.btn('', 'Sell $' + fmt(petSellValue(inc)), () => { g.sellPet(i); this.render(); }, row);
            body.append(row);
          }
        });
        if (!any) body.append(h('div', 'row2', 'No pets yet — steal an egg and bring it home to your dock!'));
        break;
      }
      case 'market': {
        const at = g.atMarket;
        const p = this.shell(at ? 'Egg Market' : 'Cargo Hold', 'coral'); p.append(body);
        const total = g.player.cargo.reduce((a, it) => a + g.sellPrice(it), 0);
        body.append(h('div', 'feat', at ? `Sell eggs for cash · Total $${fmt(total)}` : 'Sell at the Egg Market in the harbor plaza — or bring eggs home to hatch!'));
        if (!g.player.cargo.length) body.append(h('div', 'row2', 'Your cargo hold is empty.'));
        for (const it of g.player.cargo) {
          const rc = RARITIES[it.rarity];
          const row = h('div', 'row2', `<div class="dot" style="background:${rc.color}"></div><div class="grow">${rc.name} ${itemName(it)}<small>${BIOMES[it.biome].name} · ${it.kg} kg</small></div>`);
          const bt = this.btn('', '$' + fmt(g.sellPrice(it)), () => { g.sellCargo(it.uid); this.render(); }, row) as HTMLButtonElement;
          bt.disabled = !at;
          body.append(row);
        }
        if (at && g.player.cargo.length > 1) this.btn('big-btn', 'Sell all · $' + fmt(total), () => { g.sellCargo(null); this.render(); }, body);
        break;
      }
      case 'rebirth': {
        const p = this.shell('Rebirth', 'purple'); p.append(body);
        const n = s.rebirths, c = rebirthCost(n);
        body.append(h('div', 'feat', `Rebirth ${n} › ${n + 1}`));
        body.append(h('div', 'req', `<span class="chip ${s.money >= c.money ? 'ok' : 'bad'}">$${fmt(s.money)} / $${fmt(c.money)}</span><span class="chip ${s.power >= c.power ? 'ok' : 'bad'}">Trained ⚡${fmt(s.power)} / ${fmt(c.power)}</span>`));
        body.append(h('div', 'row2', `<div class="dot" style="background:#9b6bff"></div><div class="grow">Rewards<small>Income ×${rebirthIncomeMult(n + 1).toFixed(1)} · Training ×${rebirthTrainMult(n + 1).toFixed(2)} · +1 pen · +10 s dock lock</small></div>`));
        body.append(h('div', 'row2', `<div class="dot" style="background:#ff4f6a"></div><div class="grow">Resets<small>Money, trained Speed, boats and mill level. Pets and pens stay.</small></div>`));
        const bt = this.btn('big-btn', 'Rebirth!', () => { g.doRebirth(); this.close(); }, body) as HTMLButtonElement;
        bt.disabled = !g.canRebirth();
        break;
      }
      case 'settings': {
        const p = this.shell('Settings', 'gray'); p.append(body);
        const tg = (label: string, on: boolean, fn: () => void) => { const r = h('div', 'toggle', `<span>${label}</span>`); this.btn(on ? '' : 'off', on ? 'On' : 'Off', () => { fn(); this.render(); }, r); body.append(r); };
        tg('Music', s.settings.music, () => g.setSetting('music', !s.settings.music));
        tg('Sound effects', s.settings.sfx, () => g.setSetting('sfx', !s.settings.sfx));
        tg('High quality (shadows)', s.settings.quality === 'high', () => g.setSetting('quality', s.settings.quality === 'high' ? 'low' : 'high'));
        tg('Camera shake', s.settings.shake, () => g.setSetting('shake', !s.settings.shake));
        body.append(h('div', 'row2', `<div class="grow">Stats<small>Eggs stolen ${s.stats.eggs} · Hatched ${s.stats.hatched} · Dock raids won ${s.stats.stolen} · Earned $${fmt(s.stats.earned)} · Played ${fmtTime(s.stats.play)}</small></div>`));
        let armed = false;
        const rb = this.btn('big-btn', 'Reset progress', () => { if (!armed) { armed = true; rb.textContent = 'Tap again to erase everything'; return; } g.resetSave(); }, body);
        rb.style.background = 'linear-gradient(#ff7b86,#e8334a)';
        break;
      }
      case 'welcome': {
        const p = this.shell('Welcome back, Captain!', ''); p.append(body);
        body.append(h('div', 'feat', g.welcomeText));
        this.btn('big-btn', 'Collect', () => this.close(), body).style.background = 'linear-gradient(#5ee08b,#23b35a)';
        break;
      }
    }
    body.scrollTop = st;
  }

  sellHint(it: Item) { return eggValue(it.biome, it.rarity, it.kg); }
}
