// notchwin renderer: the pill, its open view, tabs, and the mascot loop.
import { store, set, on, hiDPI } from './store.js';
import { icons } from './icons.js';
import { drawMascot, seasonalHat, daypart } from './mascot-renderer.js';
import * as model from './mascot-model.js';
import * as pomodoro from './pomodoro.js';
import * as statsTab from './tabs/stats.js';
import * as claudeTab from './tabs/claude.js';
import * as focusTab from './tabs/focus.js';
import * as gameTab from './tabs/game.js';
import * as clipTab from './tabs/clip.js';

const notch = document.getElementById('notch');
const tabsEl = document.getElementById('tabs');
const content = document.getElementById('content');
const mascotCanvas = document.getElementById('mascot-mini');
const ringCanvas = document.getElementById('ring-mini');

const TABS = [
  { id: 'stats', title: 'Stats', setting: 'showStats', mod: statsTab },
  { id: 'claude', title: 'Claude', setting: 'showClaude', mod: claudeTab },
  { id: 'focus', title: 'Focus (Pomodoro)', setting: 'showFocus', mod: focusTab },
  { id: 'game', title: 'Play: Claude Run', setting: 'showGame', mod: gameTab },
  { id: 'clip', title: 'Clipboard & to-do', setting: 'showClip', mod: clipTab },
];

let current = localStorage.getItem('tab') || 'stats';
let unmount = null;
let isOpen = false;
let openTimer = null;
let closeTimer = null;

// ---------- tabs ----------

const visibleTabs = () => TABS.filter((t) => store.settings[t.setting] !== false);

function renderTabs() {
  const tabs = visibleTabs();
  if (!tabs.some((t) => t.id === current)) current = tabs[0]?.id;
  tabsEl.innerHTML = tabs
    .map((t) => `<button data-tab="${t.id}" title="${t.title}" class="${t.id === current ? 'active' : ''}">${icons[t.id]}</button>`)
    .join('');
  tabsEl.querySelectorAll('button').forEach((b) => (b.onclick = () => selectTab(b.dataset.tab)));
}

function selectTab(id) {
  current = id;
  localStorage.setItem('tab', id);
  renderTabs();
  if (isOpen) mountTab();
}

function mountTab() {
  if (unmount) unmount();
  unmount = null;
  const tab = TABS.find((t) => t.id === current);
  content.innerHTML = '';
  if (tab) unmount = tab.mod.mount(content) || null;
}

// ---------- open / close ----------

function open() {
  if (isOpen) return;
  isOpen = true;
  notch.classList.replace('closed', 'open');
  mountTab();
}

function close() {
  if (!isOpen) return;
  isOpen = false;
  notch.classList.replace('open', 'closed');
  if (unmount) unmount();
  unmount = null;
  setTimeout(() => { if (!isOpen) content.innerHTML = ''; }, 250);
}

notch.addEventListener('mouseenter', () => {
  clearTimeout(closeTimer);
  set('hovering', true);
  window.notch.captureMouse(true);
  openTimer = setTimeout(open, 250);
});

notch.addEventListener('mouseleave', () => {
  if (window.__pinned) return; // snapshot mode keeps it open
  clearTimeout(openTimer);
  set('hovering', false);
  closeTimer = setTimeout(() => {
    close();
    window.notch.captureMouse(false);
  }, 300);
});

notch.addEventListener('click', () => {
  if (!isOpen) {
    clearTimeout(openTimer);
    open();
  }
});

// ---------- header battery ----------

function renderBattery(s) {
  const b = s && s.battery;
  const text = document.getElementById('battery-text');
  const icon = document.getElementById('battery-icon');
  if (!b) {
    text.textContent = '';
    icon.style.display = 'none';
    return;
  }
  icon.style.display = '';
  text.textContent = `${Math.round(b.percent)}%`;
  icon.classList.toggle('charging', !!b.charging);
  icon.querySelector('.fill').style.width = `${Math.max(4, b.percent)}%`;
}

// ---------- closed pill: mascot + Pomodoro ring ----------

let mouse = null; // { x, y, at }

window.addEventListener('mousemove', (e) => {
  mouse = { x: e.clientX, y: e.clientY, at: performance.now() };
  const r = mascotCanvas.getBoundingClientRect();
  const near = Math.hypot(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2)) < 160;
  model.trackPointer(e.clientX, near);
});

function look() {
  if (!mouse || performance.now() - mouse.at > 6000) return null;
  const r = mascotCanvas.getBoundingClientRect();
  const dx = mouse.x - (r.left + r.width / 2);
  const dy = mouse.y - (r.top + r.height / 2);
  return { x: Math.max(-1, Math.min(1, dx / 120)), y: Math.max(0, Math.min(1, (dy - 20) / 150)) };
}

const FRAME_INTERVAL = { sleeping: 125, idle: 66, tired: 66, focusing: 66 };
let lastFrame = 0;

function loop(now) {
  requestAnimationFrame(loop);
  let mood = model.currentMood();
  if (model.isTickled() && model.QUIET_MOODS.has(mood)) mood = 'tickled';
  if (now - lastFrame < (FRAME_INTERVAL[mood] ?? 33)) return;
  lastFrame = now;
  if (isOpen) return;

  const t = now / 1000;
  if (store.settings.showMascot !== false) {
    mascotCanvas.style.visibility = 'visible';
    const ctx = hiDPI(mascotCanvas, 32, 26);
    const date = new Date();
    drawMascot(ctx, 32, 26, mood, t, { look: look(), hat: seasonalHat(date), daypart: daypart(date), level: model.level() });
  } else {
    mascotCanvas.style.visibility = 'hidden';
  }

  const p = pomodoro.get();
  ringCanvas.style.visibility = p.active ? 'visible' : 'hidden';
  if (p.active) {
    const ctx = hiDPI(ringCanvas, 22, 22);
    pomodoro.drawRing(ctx, 22, p.progress, pomodoro.phaseColor(p.phase), 2);
    const s = p.remaining;
    ctx.fillStyle = p.running ? '#fff' : 'rgba(255,255,255,0.5)';
    ctx.font = '700 9px Segoe UI, system-ui';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(s > 60 ? String(Math.ceil(s / 60)) : String(s), 11, 11.5);
  }
}

function mascotTooltip() {
  const lv = model.levelFor(model.xp());
  const label = {
    idle: 'Hanging out', sleeping: 'Zzz…', working: 'Claude is working', celebrating: 'Claude finished!',
    sweating: 'CPU is working hard', tired: 'Battery is low', charged: 'Yum, power!', focusing: 'Focusing…',
    waving: 'Welcome back!', needsYou: 'Claude needs you (permission or an answer)', stuffed: 'So full… context is almost used up',
    levelUp: 'Level up!',
  }[model.currentMood()] || '';
  mascotCanvas.title = `${label}  ·  Lv ${lv.level} · ${lv.into}/${lv.needed} XP`;
}

// ---------- wiring ----------

// Used by the screenshot script (src/dev/screenshots.js).
window.__notch = { open, close, selectTab, react: (mood, ms) => model.react(mood, ms) };

async function init() {
  const settings = await window.notch.getSettings();
  set('settings', settings);
  window.__settings = settings;
  pomodoro.init();
  renderTabs();
  requestAnimationFrame(loop);

  window.notch.onSettings((s) => {
    set('settings', s);
    window.__settings = s;
    renderTabs();
    if (isOpen) mountTab();
  });
  window.notch.onStats((s) => {
    set('stats', s);
    renderBattery(s);
  });
  window.notch.onClaude((sessions) => {
    set('claude', sessions);
    notch.classList.toggle('needs-you', sessions.some((s) => s.needsYou) && settings.showClaude !== false);
  });
  window.notch.onClip((items) => set('clips', items));
  // Not needed for the first frame: fetch in the background.
  window.notch.clipItems().then((items) => set('clips', items));
  window.notch.lastSpeedTest().then((last) => set('lastSpeed', last));
  window.notch.onSpeedTest((p) => {
    set('speed', p);
    if (p.phase === 'done') set('lastSpeed', p.result);
  });
  window.notch.onEvent((name) => {
    if (name === 'wake') model.react('waving', 4000);
    if (name === 'plugged') model.react('charged', 4000);
  });

  model.onMood(mascotTooltip);
  setInterval(mascotTooltip, 5000);
  mascotTooltip();
}

init();
