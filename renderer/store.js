// Tiny shared state with change listeners.
const listeners = new Map();

export const store = {
  settings: {},
  stats: null,
  claude: [],
  clips: [],
  speed: null, // { phase, fraction } while running, or { result } / { error }
  lastSpeed: null,
  hovering: false,
  mouse: null, // { x, y } in window coordinates, last movement time in .at
};

export function set(key, value) {
  store[key] = value;
  for (const fn of listeners.get(key) || []) fn(value);
}

export function on(key, fn) {
  if (!listeners.has(key)) listeners.set(key, new Set());
  listeners.get(key).add(fn);
  return () => listeners.get(key).delete(fn);
}

export const fmt = {
  percent: (v) => `${Math.round((v || 0) * 100)}%`,
  gb: (bytes) => {
    const gb = (bytes || 0) / 1e9;
    return gb >= 100 ? `${Math.round(gb)} GB` : `${gb.toFixed(gb >= 10 ? 0 : 1)} GB`;
  },
  gib: (bytes) => `${Math.round((bytes || 0) / 1024 ** 3)} GB`,
  rate: (bytesPerSec) => {
    const units = ['B/s', 'KB/s', 'MB/s', 'GB/s'];
    let v = bytesPerSec || 0;
    let i = 0;
    while (v >= 1000 && i < units.length - 1) { v /= 1000; i++; }
    return `${v < 10 && i > 0 ? v.toFixed(1) : Math.round(v)} ${units[i]}`;
  },
  mbps: (bits) => {
    const m = (bits || 0) / 1e6;
    if (m >= 1000) return `${(m / 1000).toFixed(1)} Gbps`;
    return m >= 10 ? `${Math.round(m)} Mbps` : `${m.toFixed(1)} Mbps`;
  },
  tokens: (n) => (n >= 1e6 ? `${+(n / 1e6).toFixed(1)}M` : n >= 1000 ? `${Math.round(n / 1000)}K` : `${n}`),
  ago: (ms) => {
    const s = Math.floor((Date.now() - ms) / 1000);
    if (s < 60) return 'just now';
    if (s < 3600) return `${Math.floor(s / 60)}m ago`;
    if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
    return `${Math.floor(s / 86400)}d ago`;
  },
  clock: (sec) => {
    const s = Math.max(0, Math.round(sec));
    return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  },
};

export const escapeHTML = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/** Canvas sized for the device pixel ratio; returns a 2D context in CSS pixels. */
export function hiDPI(canvas, w, h) {
  const dpr = window.devicePixelRatio || 1;
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  return ctx;
}
