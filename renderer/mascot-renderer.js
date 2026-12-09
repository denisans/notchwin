// The Claude Code pixel critter, drawn on a 16 x 13 grid. A pure function of (mood, time),
// ported from notchmac's SwiftUI renderer.
//
// Grid (columns x rows): rows 0-2 effects, rows 3-10 body (cols 2-13), rows 7-8 arms
// (cols 0-1, 14-15), rows 5-6 eyes (cols 4, 11), rows 11-12 legs (cols 3, 5, 10, 12).

const COLS = 16;
const ROWS = 13;

const rgb = (r, g, b) => `rgb(${Math.round(r * 255)}, ${Math.round(g * 255)}, ${Math.round(b * 255)})`;
const C = {
  orange: rgb(0.8, 0.49, 0.37),
  orangeHot: rgb(0.9, 0.4, 0.3),
  orangeTired: rgb(0.58, 0.46, 0.42),
  ink: rgb(0.03, 0.035, 0.04),
  gold: rgb(1, 0.84, 0.35),
  drop: rgb(0.55, 0.8, 1),
  white: '#fff',
  red: rgb(1, 0.42, 0.38),
  pink: rgb(1, 0.42, 0.55),
  blue: rgb(0.36, 0.55, 0.95),
  sky: rgb(0.45, 0.65, 1),
  green: rgb(0.42, 0.85, 0.45),
  amber: rgb(1, 0.62, 0.2),
};

const floor = Math.floor;

/**
 * @param ctx CanvasRenderingContext2D (already scaled for devicePixelRatio)
 * @param w,h size in CSS pixels
 * @param mood string, e.g. 'idle', 'working'
 * @param t seconds
 * @param o { look:{x,y}|null, hat:'santa'|'party'|null, daypart:'morning'|'lateNight'|null, level:number }
 */
export function drawMascot(ctx, w, h, mood, t, o = {}) {
  const { look = null, hat = null, daypart = null, level = 1 } = o;
  const u = Math.max(0.5, floor(Math.min(w / COLS, h / ROWS) * 2) / 2);
  const ox = Math.round(((w - COLS * u) / 2) * 2) / 2;
  const oy = Math.round(((h - ROWS * u) / 2) * 2) / 2;

  const px = (c, r, pw, ph, color, alpha = 1) => {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.fillRect(ox + c * u, oy + r * u, pw * u, ph * u);
    ctx.globalAlpha = 1;
  };
  const glyph = (text, x, y, size, color, alpha = 1, weight = 900, family = 'system-ui, sans-serif') => {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.font = `${weight} ${size}px ${family}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y);
    ctx.globalAlpha = 1;
  };

  // ----- pose -----
  let dx = 0, dy = 0, squash = false, leftArm = 7, rightArm = 7;
  let eyes = 'open', eyeShift = 0, eyeLift = 0, body = C.orange;
  let shortLegs = [], raisedArm = null, blush = false, mug = false, puffed = false, yawning = false;

  switch (mood) {
    case 'idle':
      squash = floor(t / 1.1) % 2 === 1;
      if (daypart === 'morning') mug = true;
      if (daypart === 'lateNight' && t % 8 > 6.6) yawning = true;
      if (look) {
        eyeShift = Math.round(look.x);
        eyeLift = look.y > 0.5 ? 1 : 0;
      } else {
        eyeShift = [0, -1, 0, 1][floor(t / 2.3) % 4];
      }
      if (t % 3.7 > 3.55) eyes = 'blink';
      break;
    case 'sleeping':
      squash = floor(t / 1.8) % 2 === 1;
      eyes = 'closed';
      break;
    case 'working': {
      eyes = 'down';
      eyeShift = (floor(t * 1.5) % 3) - 1;
      const typing = floor(t * 7) % 2 === 0;
      leftArm = typing ? 7 : 8;
      rightArm = typing ? 8 : 7;
      break;
    }
    case 'celebrating':
      dy = -[0, 1, 2, 3, 2, 1][floor(t * 6) % 6];
      eyes = 'happy';
      leftArm = rightArm = 5;
      break;
    case 'sweating':
      dx = floor(t * 14) % 2 === 0 ? 0 : 1;
      eyes = 'wide';
      body = C.orangeHot;
      break;
    case 'focusing':
      eyes = 'down';
      eyeShift = floor(t / 1.6) % 2 === 0 ? -1 : 0;
      leftArm = rightArm = 8;
      if (t % 4.1 > 3.95) eyes = 'blink';
      break;
    case 'charged':
      dy = -[0, 1, 0, 1][floor(t * 5) % 4];
      eyes = 'happy';
      leftArm = rightArm = 6;
      break;
    case 'running': {
      eyeShift = 1;
      const stride = floor(t * 12) % 2 === 0;
      shortLegs = stride ? [3, 10] : [5, 12];
      leftArm = stride ? 6 : 8;
      rightArm = stride ? 8 : 6;
      break;
    }
    case 'waving':
      eyes = 'happy';
      raisedArm = floor(t * 4) % 2 === 0 ? 15 : 14;
      break;
    case 'tickled':
      dx = floor(t * 12) % 2 === 0 ? 0 : 1;
      squash = floor(t * 6) % 2 === 0;
      eyes = 'happy';
      blush = true;
      leftArm = floor(t * 8) % 2 === 0 ? 6 : 8;
      rightArm = floor(t * 8) % 2 === 0 ? 8 : 6;
      break;
    case 'levelUp':
      dy = -[0, 2, 3, 2, 0, 0][floor(t * 6) % 6];
      eyes = 'happy';
      leftArm = rightArm = 4;
      break;
    case 'needsYou':
      eyes = floor(t / 2.5) % 6 === 5 ? 'blink' : 'wide';
      dy = floor(t * 3) % 2 === 0 ? 0 : -1;
      raisedArm = 15;
      break;
    case 'stuffed':
      puffed = true;
      eyes = 'half';
      squash = floor(t / 0.9) % 2 === 0;
      leftArm = rightArm = 8;
      break;
    case 'dizzy':
      squash = true;
      eyes = 'cross';
      leftArm = rightArm = 9;
      break;
    case 'tired':
      squash = floor(t / 2.2) % 2 === 1;
      if (look) eyeShift = Math.round(look.x);
      eyes = 'half';
      leftArm = rightArm = 9;
      body = C.orangeTired;
      break;
  }

  const top = 3 + dy;
  const bodyTop = top + (squash ? 1 : 0);

  // ----- body, arms, legs -----
  px(2 + dx, bodyTop, 12, top + 8 - bodyTop, body);
  if (puffed) {
    px(1 + dx, bodyTop + 3, 14, 4, body);
    px(3 + dx, top + 8, 10, 1, body);
  }
  px(0 + dx, leftArm + dy, 2, 2, body);
  if (raisedArm !== null) {
    px(14 + dx, 6 + dy, 1, 2, body);
    px(15 + dx, 4 + dy, 1, 2, body);
    px(raisedArm + dx, 1.5 + dy, 1, 2.5, body);
  } else {
    px(14 + dx, rightArm + dy, 2, 2, body);
  }
  for (const col of [3, 5, 10, 12]) px(col + dx, 11 + dy, 1, shortLegs.includes(col) ? 1 : 2, body);

  // ----- eyes -----
  if (yawning) eyes = 'closed';
  const eyeTop = 5 + dy + (squash ? 1 : 0) + eyeLift;
  for (const base of [4, 11]) {
    const x = base + eyeShift + dx;
    switch (eyes) {
      case 'open': px(x, eyeTop, 1, 2, C.ink); break;
      case 'down': px(x, eyeTop + 1, 1, 2, C.ink); break;
      case 'wide': px(x, eyeTop - 1, 1, 3, C.ink); break;
      case 'blink':
      case 'half': px(x, eyeTop + 1, 1, 1, C.ink); break;
      case 'closed': px(base === 4 ? x : x - 1, eyeTop + 1, 2, 1, C.ink); break;
      case 'cross':
        for (const [cx, cy] of [[-1, 0], [1, 0], [0, 1], [-1, 2], [1, 2]]) px(x + cx, eyeTop + cy, 1, 1, C.ink);
        break;
      case 'happy':
        px(x - 1, eyeTop + 1, 1, 1, C.ink);
        px(x, eyeTop, 1, 1, C.ink);
        px(x + 1, eyeTop + 1, 1, 1, C.ink);
        break;
    }
  }

  if (blush) {
    px(2.5 + dx, eyeTop + 2, 1.5, 1, rgb(1, 0.55, 0.6), 0.9);
    px(12 + dx, eyeTop + 2, 1.5, 1, rgb(1, 0.55, 0.6), 0.9);
  }
  if (yawning) px(7 + dx, 7.5 + dy + (squash ? 1 : 0), 2, 2, C.ink);
  if (mug) {
    const s0 = dy + (squash ? 0.5 : 0);
    px(9.5 + dx, 8 + s0, 3, 3, '#f2f2f2');
    px(12.5 + dx, 8.8 + s0, 0.7, 1.4, '#f2f2f2');
    px(10 + dx, 8.4 + s0, 2, 0.8, rgb(0.45, 0.28, 0.18));
    const s = (t % 1.6) / 1.6;
    px(10.5 + dx + (s > 0.5 ? 0.5 : 0), 7 - s * 2.5 + dy, 0.6, 0.9, C.white, 0.7 * (1 - s));
  }

  // ----- accessories unlocked by level -----
  if (level >= 3) {
    const y = 9.2 + dy + (squash ? 0.5 : 0);
    px(6 + dx, y, 1.6, 1.4, rgb(0.88, 0.18, 0.2));
    px(8.4 + dx, y, 1.6, 1.4, rgb(0.88, 0.18, 0.2));
    px(7.5 + dx, y + 0.3, 1, 0.8, rgb(0.6, 0.1, 0.12));
  }
  if (level >= 5 && ['idle', 'running', 'celebrating', 'levelUp'].includes(mood) && !yawning) {
    const glass = '#0f0f0f';
    px(2.8 + eyeShift + dx, eyeTop - 0.2, 3.4, 2.2, glass);
    px(9.8 + eyeShift + dx, eyeTop - 0.2, 3.4, 2.2, glass);
    px(6.2 + eyeShift + dx, eyeTop + 0.2, 3.6, 0.6, glass);
    px(3.2 + eyeShift + dx, eyeTop, 0.8, 0.5, C.white, 0.6);
  }
  if (level >= 10 && !hat) {
    const y = bodyTop - 3 + 0.5;
    px(5 + dx, y + 1, 6, 1.5, C.gold);
    for (const c of [5, 7.5, 10]) px(c + dx, y, 1, 1, C.gold);
    px(7.75 + dx, y + 1.3, 0.5, 0.5, rgb(0.9, 0.2, 0.3));
  }
  if (hat) {
    const hx = dx, hy = bodyTop - 3;
    if (hat === 'santa') {
      px(7 + hx, hy, 4, 1, rgb(0.88, 0.18, 0.2));
      px(5 + hx, hy + 1, 6, 1, rgb(0.88, 0.18, 0.2));
      px(4 + hx, hy + 2, 8, 1, C.white);
      px(11 + hx, hy, 1, 1, C.white);
    } else if (hat === 'party') {
      px(7.5 + hx, hy, 1, 1, C.gold);
      px(7 + hx, hy + 1, 2, 1, C.blue);
      px(6 + hx, hy + 2, 4, 1, C.gold);
    }
  }

  // ----- effects -----
  const heart = (x, y, alpha) => {
    const p = u * 0.6;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = C.pink;
    [[0, 1, 3, 4], [0, 1, 2, 3, 4], [1, 2, 3], [2]].forEach((cols, r) =>
      cols.forEach((c) => ctx.fillRect(x + c * p, y + r * p, p, p)),
    );
    ctx.globalAlpha = 1;
  };

  switch (mood) {
    case 'sleeping': {
      const cycle = t % 2.4;
      if (cycle < 1.6) glyph('z', ox + 11 * u, oy + 1.3 * u, 3.6 * u, C.white, 0.9, 900, 'ui-monospace, monospace');
      if (cycle > 0.8) glyph('z', ox + 14 * u, oy + 1.3 * u, 3.6 * u, C.white, 0.9, 900, 'ui-monospace, monospace');
      break;
    }
    case 'working': {
      const dots = floor(t * 3) % 4;
      for (let i = 0; i < dots; i++) px(11 + i * 2, 1, 1, 1, C.white);
      break;
    }
    case 'celebrating':
      [[0, 0, C.gold], [13, 0, C.white], [6, 0, C.gold]].forEach(([c, r, col], i) => {
        if (floor(t * 5) % 2 === i % 2) {
          px(c + 1, r, 1, 3, col);
          px(c, r + 1, 3, 1, col);
        }
      });
      break;
    case 'focusing':
      px(4, 9, 8, 2.5, C.blue);
      px(4.5, 9.4, 3.25, 1.7, rgb(0.96, 0.93, 0.85));
      px(8.25, 9.4, 3.25, 1.7, rgb(0.96, 0.93, 0.85));
      if (t % 6 > 5.6) px(7.5, 8.6, 1, 2.5, rgb(0.96, 0.93, 0.85));
      break;
    case 'charged': {
      const phase = (t % 1.2) / 1.2;
      const left = floor(t / 1.2) % 2 === 0;
      heart(ox + (left ? 1.5 : 11.5) * u, oy + (0.8 - phase * 0.8) * u, 1 - phase * 0.7);
      break;
    }
    case 'levelUp': {
      const phase = (t % 0.6) / 0.6;
      glyph('▲', ox + 8 * u, oy + (1.2 - phase * 0.8) * u, 3.6 * u, C.gold);
      if (floor(t * 6) % 2 === 0) { px(2, 0, 1, 1, C.white); px(13, 1, 1, 1, C.gold); }
      else { px(3, 1, 1, 1, C.gold); px(12, 0, 1, 1, C.white); }
      break;
    }
    case 'needsYou': {
      const a = 0.55 + 0.45 * Math.abs(Math.sin(t * 4));
      px(9, 0, 3, 0.8, C.amber, a);
      px(11.2, 0.6, 0.8, 1, C.amber, a);
      px(10, 1.4, 1.2, 0.8, C.amber, a);
      px(10, 2.6, 1, 0.7, C.amber, a);
      break;
    }
    case 'stuffed': {
      px(4, 0, 8, 2.2, C.white);
      px(4.4, 0.4, 7.2, 1.4, C.red, floor(t * 2) % 2 === 0 ? 1 : 0.5);
      px(12, 0.6, 0.6, 1, C.white);
      const p = (t % 1.4) / 1.4;
      px(1, 3 + p * 3, 1, 1.4, C.drop, 1 - p * 0.7);
      break;
    }
    case 'tickled': {
      const phase = (t % 0.9) / 0.9;
      heart(ox + 13 * u, oy + (1.2 - phase * 1.2) * u, 1 - phase * 0.7);
      break;
    }
    case 'waving': {
      const phase = (t % 0.5) / 0.5;
      px(12.5, 0.5 - phase * 0.5, 1, 1, C.white, 1 - phase);
      break;
    }
    case 'sweating': {
      const phase = (t * 1.3) % 1;
      px(14, 3 + floor(phase * 4), 1, 2, C.drop, 1 - phase * 0.7);
      break;
    }
  }

  if (daypart === 'lateNight' && mood === 'idle' && !hat) {
    px(13, 0, 1.4, 0.6, C.gold);
    px(12.6, 0.5, 0.8, 1.4, C.gold);
    px(13, 1.8, 1.4, 0.6, C.gold);
  }
  if (hat === 'santa' && (mood === 'idle' || mood === 'sleeping')) {
    [1, 14.5, 8].forEach((col, i) => {
      const period = 3.2 + i * 0.7;
      const phase = ((t + i * 1.3) % period) / period;
      const drift = Math.sin((t + i) * 2) * 0.5;
      px(col + drift, phase * 13 - 1, 1, 1, C.white, 0.95 - 0.6 * phase);
    });
  }
}

export function seasonalHat(date = new Date()) {
  const m = date.getMonth() + 1;
  const d = date.getDate();
  if (m === 12 && d <= 26) return 'santa';
  if ((m === 12 && d === 31) || (m === 1 && d === 1)) return 'party';
  return null;
}

export function daypart(date = new Date()) {
  const h = date.getHours();
  if (h >= 6 && h <= 9) return 'morning';
  if (h === 23 || h <= 3) return 'lateNight';
  return null;
}
