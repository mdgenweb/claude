// Boot: build the game, keep state across live reloads (claude.hot), run the frame loop.
import { Game } from './game/game';

interface Hot { ready?: (fn: (data: unknown) => void) => void; data?: unknown; snapshot?: (fn: () => unknown) => void }
declare global { interface Window { claude?: { hot?: Hot }; __ready?: boolean; __game?: Game } }

function start(data: unknown) {
  const app = document.getElementById('app')!;
  const game = new Game(app, data);
  window.__game = game;
  window.claude?.hot?.snapshot?.(() => ({ save: game.save }));
  const params = new URLSearchParams(location.search);
  if (params.has('autostart')) game.begin();
  else game.ui.showStart(() => game.begin(), game.save.stats.play > 30);
  if (location.hash === '#dev') devPanel(game);
  let last = performance.now();
  const frame = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    game.step(dt);
    game.render();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  window.__ready = true;
}

/** #dev: quick cheats for testing progression. */
function devPanel(g: Game) {
  const d = document.createElement('div');
  d.style.cssText = 'position:fixed;left:50%;bottom:96px;transform:translateX(-50%);z-index:9;display:flex;gap:6px';
  const add = (label: string, fn: () => void) => { const b = document.createElement('button'); b.textContent = label; b.onclick = fn; d.append(b); };
  add('+$1M', () => (g.save.money += 1e6));
  add('Speed ×10', () => (g.save.power = Math.max(10, g.save.power * 10)));
  add('Hatch all', () => g.save.slots.forEach((s) => s && (s.left = 0)));
  document.body.append(d);
}

window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? {});
