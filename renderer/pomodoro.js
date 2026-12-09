// Pomodoro: 4 focus rounds with short breaks, then a long break. A finished focus round starts
// its break by itself; a finished break waits for you. Saved in localStorage, so a running timer
// keeps counting while the app is closed (it stores the end time, not the seconds left).

import { store } from './store.js';

export const ROUNDS = 4;
const KEY = 'pomodoro';
const listeners = new Set();

const defaults = () => ({
  phase: 'focus', // 'focus' | 'short' | 'long'
  running: false,
  active: false,
  endAt: null,
  remaining: minutes('focus') * 60,
  duration: minutes('focus') * 60,
  roundsDone: 0,
  today: 0,
  todayKey: dayKey(),
});

let s = load();
let timer = null;
export const onFocusRoundDone = new Set();

function minutes(phase) {
  const st = store.settings || {};
  if (phase === 'focus') return st.focusMinutes || 25;
  if (phase === 'short') return st.breakMinutes || 5;
  return st.longBreakMinutes || 15;
}

function dayKey(d = new Date()) {
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (saved) return saved;
  } catch {}
  return defaults();
}

function save() {
  localStorage.setItem(KEY, JSON.stringify(s));
  for (const fn of listeners) fn(get());
}

function resetClock() {
  s.duration = minutes(s.phase) * 60;
  s.remaining = s.duration;
}

function rollDay() {
  if (s.todayKey !== dayKey()) {
    s.todayKey = dayKey();
    s.today = 0;
  }
}

function advance(countFocus) {
  if (s.phase === 'focus') {
    if (countFocus) {
      rollDay();
      s.today += 1;
      for (const fn of onFocusRoundDone) fn();
    }
    s.roundsDone += 1;
    if (s.roundsDone >= ROUNDS) {
      s.roundsDone = 0;
      s.phase = 'long';
    } else {
      s.phase = 'short';
    }
  } else {
    s.phase = 'focus';
  }
  resetClock();
}

function chime() {
  try {
    const ac = new AudioContext();
    [660, 880].forEach((f, i) => {
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, ac.currentTime + i * 0.18);
      g.gain.exponentialRampToValueAtTime(0.15, ac.currentTime + i * 0.18 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + i * 0.18 + 0.5);
      o.connect(g).connect(ac.destination);
      o.start(ac.currentTime + i * 0.18);
      o.stop(ac.currentTime + i * 0.18 + 0.55);
    });
  } catch {}
}

function tick() {
  if (!s.running || !s.endAt) return;
  s.remaining = Math.max(0, Math.round((s.endAt - Date.now()) / 1000));
  if (s.remaining <= 0) {
    const finished = s.phase;
    s.running = false;
    s.endAt = null;
    chime();
    advance(true);
    if (finished === 'focus') start();
    else save();
    return;
  }
  for (const fn of listeners) fn(get());
}

/** Catch up on whatever happened while the app was closed. */
function restore() {
  rollDay();
  if (s.running && s.endAt && s.endAt <= Date.now()) {
    let end = s.endAt;
    if (s.phase === 'focus') {
      advance(true);
      end += s.duration * 1000;
    }
    if (end <= Date.now()) {
      if (s.phase !== 'focus') advance(false);
      s.running = false;
      s.endAt = null;
    } else {
      s.endAt = end;
    }
  }
  if (s.running) startTicking();
  save();
}

function startTicking() {
  clearInterval(timer);
  timer = setInterval(tick, 1000);
  tick();
}

export function start() {
  if (s.running) return;
  if (s.remaining <= 0) resetClock();
  s.endAt = Date.now() + s.remaining * 1000;
  s.running = true;
  s.active = true;
  startTicking();
  save();
}

export function pause() {
  if (!s.running) return;
  tick();
  s.running = false;
  s.endAt = null;
  clearInterval(timer);
  save();
}

export function toggle() {
  s.running ? pause() : start();
}

export function reset() {
  pause();
  s.phase = 'focus';
  s.active = false;
  resetClock();
  save();
}

export function skip() {
  const wasRunning = s.running;
  pause();
  advance(false);
  if (wasRunning || s.phase !== 'focus') start();
  else save();
}

export function get() {
  return { ...s, progress: s.duration ? 1 - s.remaining / s.duration : 0 };
}

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function init() {
  restore();
}

export const phaseLabel = { focus: 'Focus', short: 'Short break', long: 'Long break' };
export const phaseColor = (phase) => (phase === 'focus' ? 'rgb(255, 107, 97)' : 'rgb(125, 227, 166)');

/** Ring with the elapsed part dimmed, starting at 12 o'clock. */
export function drawRing(ctx, size, progress, color, lineWidth) {
  const r = size / 2 - lineWidth / 2;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, r, 0, Math.PI * 2);
  ctx.stroke();
  const left = Math.max(0.001, 1 - progress);
  ctx.strokeStyle = color;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * left);
  ctx.stroke();
}
