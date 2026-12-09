// Picks the mascot's mood from live data, keeps its XP / level, and tracks tickles.
//
// Priority: needs you > celebrating (Claude just finished) > short reactions (level up, wave,
// charger) > stuffed (context almost full) > working > focusing (Pomodoro) > tired (low battery)
// > sweating (CPU busy) > sleeping (nothing for 90 s) > idle.

import { store, on } from './store.js';
import * as pomodoro from './pomodoro.js';

const CELEBRATE_FOR = 6000;
const MIN_RUN_TO_CELEBRATE = 8000;
const SLEEP_AFTER = 90000;

let runningSince = null;
let celebrateUntil = 0;
let reaction = null; // { mood, until }
let lastExcitement = Date.now();
let recentCPU = [];
let mood = 'idle';
const listeners = new Set();

// ---------- XP ----------

export const xpCost = (level) => 10 + 5 * (level - 1);
export function levelFor(xp) {
  let level = 1;
  let left = xp;
  while (left >= xpCost(level)) {
    left -= xpCost(level);
    level += 1;
  }
  return { level, into: left, needed: xpCost(level) };
}
export const xp = () => Number(localStorage.getItem('mascotXP') || 0);
export const level = () => levelFor(xp()).level;

export function award(points) {
  const before = level();
  localStorage.setItem('mascotXP', String(xp() + points));
  if (level() > before) react('levelUp', 5000);
}

// ---------- sounds ----------

function beep(freq = 880) {
  if (!store.settings.mascotSound) return;
  try {
    const ac = new AudioContext();
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.12, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + 0.35);
    o.connect(g).connect(ac.destination);
    o.start();
    o.stop(ac.currentTime + 0.4);
  } catch {}
}

// ---------- inputs ----------

export function react(newMood, ms) {
  reaction = { mood: newMood, until: Date.now() + ms };
  lastExcitement = Date.now();
  beep(newMood === 'levelUp' ? 1046 : 784);
  evaluate();
}

on('claude', (sessions) => {
  const now = Date.now();
  const running = sessions.some((s) => s.running);
  const needsYou = sessions.some((s) => s.needsYou);
  if (running || needsYou) {
    runningSince = runningSince ?? now;
    lastExcitement = now;
  } else if (runningSince !== null) {
    if (now - runningSince >= MIN_RUN_TO_CELEBRATE) {
      celebrateUntil = now + CELEBRATE_FOR;
      lastExcitement = now;
      beep(988);
      award(2);
    }
    runningSince = null;
  }
  evaluate();
});

on('stats', (s) => {
  if (!s) return;
  recentCPU.push(s.cpu);
  if (recentCPU.length > 5) recentCPU.shift();
  evaluate();
});

pomodoro.subscribe(() => evaluate());
pomodoro.onFocusRoundDone.add(() => award(5));
setInterval(evaluate, 2000);

// ---------- mood ----------

function evaluate() {
  const now = Date.now();
  const sessions = store.claude || [];
  const stats = store.stats;
  const p = pomodoro.get();
  const avgCPU = recentCPU.length ? recentCPU.reduce((a, b) => a + b, 0) / recentCPU.length : 0;
  const battery = stats && stats.battery;

  if (store.hovering) lastExcitement = now;

  let next;
  if (sessions.some((s) => s.needsYou)) next = 'needsYou';
  else if (now < celebrateUntil) next = 'celebrating';
  else if (reaction && now < reaction.until) next = reaction.mood;
  else if (sessions.some((s) => s.running && s.tokens / s.limit > 0.85)) next = 'stuffed';
  else if (sessions.some((s) => s.running)) next = 'working';
  else if (p.running && p.phase === 'focus') { lastExcitement = now; next = 'focusing'; }
  else if (battery && battery.percent <= 15 && !battery.pluggedIn) next = 'tired';
  else if (avgCPU > 0.8 && recentCPU.length >= 3) { lastExcitement = now; next = 'sweating'; }
  else if (now - lastExcitement > SLEEP_AFTER) next = 'sleeping';
  else next = 'idle';

  if (next !== mood) {
    mood = next;
    for (const fn of listeners) fn(mood);
  }
}

export const currentMood = () => mood;
export function onMood(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

// ---------- tickles: wiggle the cursor left-right fast near the mascot ----------

let lastX = null;
let lastDir = 0;
let reversals = [];
let tickledUntil = 0;

export function trackPointer(x, nearMascot) {
  if (lastX !== null && Math.abs(x - lastX) > 4) {
    const dir = x > lastX ? 1 : -1;
    if (lastDir && dir !== lastDir && nearMascot) {
      const now = Date.now();
      reversals = reversals.filter((t) => now - t < 1200);
      reversals.push(now);
      if (reversals.length >= 4) {
        tickledUntil = now + 2500;
        reversals = [];
        lastExcitement = now;
      }
    }
    lastDir = dir;
  }
  lastX = x;
}

export const isTickled = () => Date.now() < tickledUntil;
export const QUIET_MOODS = new Set(['idle', 'sleeping', 'focusing', 'tired', 'sweating']);
