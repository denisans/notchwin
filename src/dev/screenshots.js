// Renders the README screenshots with sample data, so no real sessions, clipboard or files
// ever end up in a picture. Run: npm run screenshots  (writes docs/screenshots/*.png)

const fs = require('fs');
const path = require('path');

const now = Date.now();
const wave = (n, base, amp) => Array.from({ length: n }, (_, i) => Math.max(0, Math.min(1, base + amp * Math.sin(i / 4) + amp * 0.4 * Math.sin(i / 1.7))));

const demo = {
  stats: {
    cpu: 0.23,
    cpuHistory: wave(60, 0.22, 0.08),
    cpuName: 'AMD Ryzen 7 7840HS',
    gpu: 0.34,
    gpuHistory: wave(60, 0.3, 0.1),
    gpuName: 'AMD Radeon 780M',
    memUsed: 11.2 * 1024 ** 3,
    memTotal: 16 * 1024 ** 3,
    diskFree: 312e9,
    diskTotal: 512e9,
    download: 2_400_000,
    upload: 310_000,
    downloadHistory: wave(60, 0.4, 0.25).map((v) => v * 3_000_000),
    battery: { percent: 76, charging: true, pluggedIn: true, cycles: 112, health: 94, minutesLeft: null },
  },
  speed: { downloadBitsPerSecond: 186e6, uploadBitsPerSecond: 42e6, latencyMs: 18, date: now - 5 * 60_000 },
  clips: [
    { id: 'c1', text: 'npm run dist', copiedAt: now - 40_000 },
    { id: 'c2', text: 'https://github.com/denisans/notchwin', copiedAt: now - 6 * 60_000 },
    { id: 'c3', text: 'Meeting moved to 3 pm, same room', copiedAt: now - 25 * 60_000 },
    { id: 'c4', text: 'const notch = document.getElementById("notch");', copiedAt: now - 2 * 3600_000 },
    { id: 'c5', text: 'Order #4821 shipped', copiedAt: now - 5 * 3600_000 },
  ],
  sessions: (mode) => [
    {
      id: 'a', title: 'Add dark mode to the settings page', project: 'web-dashboard', model: 'Opus 5.5',
      running: mode === 'running', needsYou: mode === 'needs-you', waitingFor: mode === 'needs-you' ? 'input needed' : null,
      lastActivity: now - 20_000, tokens: 312_000, limit: 1_000_000, desktopSessionId: 'local_demo', pid: null,
    },
    {
      id: 'b', title: 'Fix the flaky login test', project: 'api-server', model: 'Sonnet 5.5',
      running: false, needsYou: false, waitingFor: null,
      lastActivity: now - 18 * 60_000, tokens: 151_000, limit: 200_000, desktopSessionId: null, pid: null,
    },
    {
      id: 'c', title: 'Write release notes for v0.1.0', project: 'notchwin', model: 'Opus 5.5',
      running: false, needsYou: false, waitingFor: null,
      lastActivity: now - 2 * 3600_000, tokens: 86_000, limit: 1_000_000, desktopSessionId: 'local_demo2', pid: null,
    },
  ],
};

// Window is 720 x 260; the closed pill is 236 wide at the top centre, the open panel 660.
const PILL = { x: 220, y: 0, width: 280, height: 52 };
const PANEL = { x: 20, y: 0, width: 680, height: 248 };
const BACKDROP = 'linear-gradient(135deg, #1d3557 0%, #2b2d6e 45%, #4a2c6b 100%)';

async function run({ app, win, send, dir }) {
  fs.mkdirSync(dir, { recursive: true });
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const js = (code) => win.webContents.executeJavaScript(code);
  const shoot = async (name, rect) => {
    const image = await win.webContents.capturePage(rect);
    fs.writeFileSync(path.join(dir, `${name}.png`), image.toPNG());
    console.log('[screenshots]', name);
  };

  let mode = 'idle';
  const feed = () => {
    send('stats', demo.stats);
    send('claude', demo.sessions(mode));
    send('clip', demo.clips);
  };
  feed();
  const feeder = setInterval(feed, 1000);

  await wait(5000); // first frame can take a few seconds
  await js(`
    document.documentElement.style.cssText = 'background: ${BACKDROP}; height: 100%';
    document.body.style.height = '100%';
    window.__pinned = true;
    localStorage.setItem('todos', JSON.stringify([
      { text: 'Review the notchwin PR', done: false },
      { text: 'Reply to design feedback', done: false },
      { text: 'Buy coffee beans', done: true },
    ]));
    localStorage.setItem('claudeRunBest', '412');
    localStorage.removeItem('pomodoro');
  `);

  // ---- closed pill ----
  mode = 'idle';
  feed();
  await wait(1200);
  await shoot('pill-idle', PILL);

  mode = 'running';
  feed();
  await wait(1500);
  await shoot('pill-working', PILL);

  mode = 'needs-you';
  feed();
  await wait(1500);
  await shoot('pill-needs-you', PILL);

  // ---- open tabs ----
  mode = 'running';
  feed();
  for (const tab of ['stats', 'claude', 'clip']) {
    await js(`window.__notch.selectTab('${tab}'); window.__notch.open();`);
    await wait(tab === 'stats' ? 1800 : 1200);
    await shoot(`tab-${tab}`, PANEL);
  }

  // Focus: start a round so the ring and the "focusing" mascot show
  mode = 'idle';
  feed();
  await js(`window.__notch.selectTab('focus'); window.__notch.open();`);
  await wait(800);
  await js(`document.querySelector('#toggle').click();`);
  await wait(3200);
  await shoot('tab-focus', PANEL);
  await js(`window.__notch.close();`);
  await wait(1500);
  await shoot('pill-focus', PILL);

  // Play: start a run and jump once, so a bug and the running mascot are in frame
  await js(`window.__notch.selectTab('game'); window.__notch.open();`);
  await wait(800);
  await js(`document.querySelector('#game').click();`);
  await wait(2600);
  await js(`window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' }));`);
  await wait(180);
  await shoot('tab-game', PANEL);
  await js(`window.__notch.close();`);
  await wait(600);

  // ---- mascot gallery, drawn by the real renderer ----
  await js(`
    (async () => {
      const { drawMascot } = await import('./mascot-renderer.js');
      const moods = [
        ['idle', 'idle', {}], ['working', 'Claude working', {}], ['celebrating', 'Claude done', {}],
        ['needsYou', 'needs you', {}], ['stuffed', 'context full', {}], ['focusing', 'Pomodoro', {}],
        ['sweating', 'CPU busy', {}], ['tired', 'low battery', {}], ['sleeping', 'sleeping', {}],
        ['tickled', 'tickled', {}], ['levelUp', 'level up', { level: 10 }], ['idle', 'Lv 10 + shades', { level: 10 }],
      ];
      const box = document.createElement('div');
      box.id = 'gallery';
      box.style.cssText = 'position:fixed;left:20px;top:0;width:680px;height:248px;background:#000;border-radius:0 0 26px 26px;display:grid;grid-template-columns:repeat(6,1fr);align-content:center;gap:4px 0;z-index:9;font:600 10px Segoe UI,system-ui;color:#8e8e93;text-align:center';
      for (const [mood, label, extra] of moods) {
        const cell = document.createElement('div');
        const c = document.createElement('canvas');
        c.style.cssText = 'width:80px;height:65px;display:block;margin:0 auto 3px';
        c.width = 160; c.height = 130;
        const ctx = c.getContext('2d');
        ctx.scale(2, 2);
        drawMascot(ctx, 80, 65, mood, 0.35, { level: 1, ...extra });
        cell.append(c, label);
        box.append(cell);
      }
      document.body.append(box);
    })();
  `);
  await wait(800);
  await shoot('mascot-moods', PANEL);

  clearInterval(feeder);
  app.quit();
}

module.exports = { run, demo };
