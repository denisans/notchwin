// Play tab: "Claude Run". The mascot runs, click / space / up to jump over the bugs.
// It speeds up over time; stacked and flying bugs appear later. Paused when you leave the tab.
import { drawMascot, seasonalHat } from '../mascot-renderer.js';
import { hiDPI } from '../store.js';
import { award, level } from '../mascot-model.js';

const PLAYER_X = 56;
const PLAYER = { w: 32, h: 26 };
const GRAVITY = 1250;
const JUMP = 400;

export function mount(el) {
  el.innerHTML = `<div class="card game-card"><canvas id="game"></canvas></div>`;
  const canvas = el.querySelector('#game');
  let state = 'ready'; // ready | playing | paused | over
  let y = 0, v = 0, bugs = [], speed = 170, distance = 0, nextSpawn = 220, overAt = 0, last = null;
  let best = Number(localStorage.getItem('claudeRunBest') || 0);
  const score = () => Math.floor(distance / 10);

  const restart = () => {
    y = 0; v = 0; bugs = []; speed = 170; distance = 0; nextSpawn = 220; last = null; state = 'playing';
  };
  const tap = () => {
    if (state === 'ready' || state === 'over') restart();
    else if (state === 'paused') { last = null; state = 'playing'; }
    else if (y <= 0.01) v = JUMP;
  };

  const step = (t, width) => {
    if (state !== 'playing') { last = null; return; }
    const dt = Math.min(1 / 30, last === null ? 0 : t - last);
    last = t;
    if (dt <= 0) return;
    v -= GRAVITY * dt;
    y = Math.max(0, y + v * dt);
    if (y === 0) v = 0;
    speed = Math.min(430, speed + 7 * dt);
    const dx = speed * dt;
    distance += dx;
    bugs.forEach((b) => (b.x -= dx));
    bugs = bugs.filter((b) => b.x > -30);
    nextSpawn -= dx;
    if (nextSpawn <= 0) {
      const late = distance > 1500;
      const r = Math.random();
      bugs.push({ x: width + 20, stacked: late && r < 0.25, flying: late && r > 0.8 });
      nextSpawn = (0.9 + Math.random()) * speed * 1.05;
    }
    const px0 = PLAYER_X + 5, px1 = PLAYER_X + PLAYER.w - 5, py0 = y + 1, py1 = y + PLAYER.h - 6;
    for (const b of bugs) {
      const bh = b.stacked ? 22 : 10, bottom = b.flying ? 30 : 0;
      if (px1 > b.x + 2 && px0 < b.x + 12 && py1 > bottom && py0 < bottom + bh - 1) {
        state = 'over';
        overAt = t;
        if (score() > best) {
          if (best > 0) award(3);
          best = score();
          localStorage.setItem('claudeRunBest', String(best));
        }
        return;
      }
    }
  };

  const drawBug = (ctx, x, bottom, flying, t) => {
    const u = 2, top = bottom - 5 * u;
    const color = flying ? 'rgb(255,107,97)' : 'rgb(107,217,115)';
    const p = (c, r, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(x + c * u, top + r * u, w * u, h * u); };
    const wiggle = Math.floor(t * 10) % 2 === 0;
    p(0, 0, 1, 1, color); p(3, 0, 1, 1, color); p(0, 1, 4, 2, color); p(0.5, 1.5, 1, 1, '#08090a'); p(2, 2, 5, 2, color);
    if (flying) p(3, wiggle ? 0 : 1, 3, 1, 'rgba(255,255,255,0.7)');
    else { p(wiggle ? 2 : 3, 4, 1, 1, color); p(wiggle ? 5 : 6, 4, 1, 1, color); }
  };

  const text = (ctx, s, x, y, size, color, weight = 700, align = 'center', family = 'Segoe UI, system-ui') => {
    ctx.fillStyle = color;
    ctx.font = `${weight} ${size}px ${family}`;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillText(s, x, y);
  };

  let raf = 0;
  const frame = (ms) => {
    const t = ms / 1000;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    step(t, w);
    const ctx = hiDPI(canvas, w, h);
    const ground = h - 12;
    text(ctx, String(score()), w - 10, 14, 13, '#fff', 700, 'right', 'Consolas, ui-monospace, monospace');
    text(ctx, `BEST ${best}`, w - 10, 30, 9, '#8e8e93', 600, 'right', 'Consolas, ui-monospace, monospace');
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(0, ground, w, 1);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    const spacing = 23, off = distance % spacing;
    for (let x = -off, i = Math.floor(distance / spacing); x < w; x += spacing, i++) {
      ctx.fillRect(x, ground + 4 + (i % 2) * 3, i % 3 === 0 ? 4 : 2, 1);
    }
    for (const b of bugs) {
      for (let n = 0; n < (b.stacked ? 2 : 1); n++) drawBug(ctx, b.x, ground - (b.flying ? 30 : 0) - n * 11, b.flying, t);
    }
    const mood = state === 'over' ? 'dizzy' : state === 'playing' ? (y <= 0.01 ? 'running' : 'celebrating') : 'idle';
    ctx.save();
    ctx.translate(PLAYER_X, ground - y - PLAYER.h);
    drawMascot(ctx, PLAYER.w, PLAYER.h, mood, state === 'over' ? overAt : t, { hat: seasonalHat(), level: level() });
    ctx.restore();
    const msg = { ready: ['Claude Run', 'Click or press space to jump over the bugs'], paused: ['Paused', 'Click to keep running'],
      over: ['A bug got you!', `${score() >= best && score() > 0 ? 'New best' : 'Score'}: ${score()}  ·  click to try again`] }[state];
    if (msg) {
      text(ctx, msg[0], w / 2 + 30, h / 2 - 18, 17, '#fff');
      text(ctx, msg[1], w / 2 + 30, h / 2 + 3, 11, '#8e8e93', 500);
    }
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);

  canvas.onclick = tap;
  const key = (e) => {
    if (e.code === 'Space' || e.code === 'ArrowUp') { e.preventDefault(); tap(); }
  };
  window.addEventListener('keydown', key);
  window.notch.wantFocus();

  return () => {
    cancelAnimationFrame(raf);
    window.removeEventListener('keydown', key);
    if (state === 'playing') state = 'paused';
  };
}
