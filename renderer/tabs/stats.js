// Stats tab: battery, CPU, GPU, RAM, disk and network with a speed test.
import { store, on, fmt, hiDPI } from '../store.js';
import { icons } from '../icons.js';

const header = (icon, title, trail = '') =>
  `<div class="card-header">${icons[icon]}<span>${title}</span><span class="trail" data-trail="${title}">${trail}</span></div>`;

export function mount(el) {
  el.innerHTML = `
    <div class="row">
      <div class="card" style="flex: 0 0 172px">
        ${header('battery', 'Battery')}
        <div style="display:flex;align-items:baseline;gap:8px;margin-top:4px">
          <span class="huge" id="b-pct">–</span><span class="small" id="b-state" style="font-size:13px"></span>
        </div>
        <div class="gauge" style="margin-top:7px"><div id="b-gauge" style="width:0"></div></div>
        <div class="grid2">
          <div><div class="k">Time left</div><div class="v" id="b-time">–</div></div>
          <div><div class="k">Health</div><div class="v" id="b-health">–</div></div>
          <div><div class="k">Cycles</div><div class="v" id="b-cycles">–</div></div>
          <div><div class="k">Power</div><div class="v" id="b-power">–</div></div>
        </div>
      </div>
      <div class="col">
        <div class="row">
          <div class="card">${header('cpu', 'CPU')}<div class="spacer"></div>
            <div style="display:flex;align-items:center;gap:8px"><span class="big" id="cpu">–</span><canvas class="spark" id="cpu-spark"></canvas></div></div>
          <div class="card">${header('gpu', 'GPU')}<div class="spacer"></div>
            <div style="display:flex;align-items:center;gap:8px"><span class="big" id="gpu">–</span><canvas class="spark" id="gpu-spark"></canvas></div></div>
        </div>
        <div class="row">
          <div class="card">${header('ram', 'RAM')}<div class="spacer"></div>
            <div style="display:flex;align-items:baseline;gap:4px"><span class="big" id="ram">–</span><span class="spacer"></span><span class="small muted" id="ram-pct"></span></div>
            <div class="gauge" style="margin-top:3px"><div id="ram-gauge" style="width:0"></div></div></div>
          <div class="card">${header('disk', 'Disk')}<div class="spacer"></div>
            <div style="display:flex;align-items:baseline;gap:4px"><span class="big" id="disk">–</span><span class="small muted">free</span></div>
            <div class="gauge" style="margin-top:3px"><div id="disk-gauge" style="width:0"></div></div></div>
        </div>
      </div>
      <div class="card" style="flex: 0 0 104px">
        ${header('net', 'Net')}
        <div class="spacer"></div>
        <div style="font-size:13px;font-weight:700"><span style="color:var(--accent)">↓</span> <span id="down">–</span></div>
        <div style="font-size:13px;font-weight:700;margin-top:2px"><span style="color:var(--up)">↑</span> <span id="up">–</span></div>
        <div style="height:1px;background:rgba(255,255,255,.08);margin:6px 0"></div>
        <div id="speed"></div>
      </div>
    </div>`;

  const $ = (id) => el.querySelector('#' + id);
  const trail = (title, text) => {
    const t = el.querySelector(`[data-trail="${title}"]`);
    if (t) t.textContent = text;
  };

  const spark = (canvas, values, max = 1) => {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    const ctx = hiDPI(canvas, w, h);
    if (values.length < 2) return;
    const pts = values.map((v, i) => [(i / (values.length - 1)) * w, h - 2 - Math.min(1, v / max) * (h - 4)]);
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.strokeStyle = 'rgb(125,227,166)';
    ctx.lineWidth = 1.5;
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, 'rgba(125,227,166,0.25)');
    grad.addColorStop(1, 'rgba(125,227,166,0)');
    ctx.fillStyle = grad;
    ctx.fill();
  };

  const render = (s) => {
    if (!s) return;
    trail('CPU', s.cpuName.replace(/^(Intel|AMD|Apple)\s+/i, '').split(' ').slice(0, 3).join(' '));
    trail('GPU', s.gpuName.replace(/^(NVIDIA|AMD|Intel)\s+/i, '').split(' ').slice(0, 3).join(' '));
    $('cpu').textContent = fmt.percent(s.cpu);
    spark($('cpu-spark'), s.cpuHistory);
    $('gpu').textContent = s.gpu === null ? '–' : fmt.percent(s.gpu);
    spark($('gpu-spark'), s.gpuHistory);

    if (s.memTotal) {
      trail('RAM', `of ${fmt.gib(s.memTotal)}`);
      $('ram').textContent = fmt.gib(s.memUsed);
      $('ram-pct').textContent = fmt.percent(s.memUsed / s.memTotal);
      $('ram-gauge').style.width = `${(s.memUsed / s.memTotal) * 100}%`;
    }
    if (s.diskTotal) {
      trail('Disk', `of ${fmt.gb(s.diskTotal)}`);
      $('disk').textContent = fmt.gb(s.diskFree);
      $('disk-gauge').style.width = `${(1 - s.diskFree / s.diskTotal) * 100}%`;
    }
    $('down').textContent = fmt.rate(s.download);
    $('up').textContent = fmt.rate(s.upload);

    const b = s.battery;
    if (b) {
      $('b-pct').textContent = `${Math.round(b.percent)}%`;
      $('b-state').textContent = b.charging ? 'charging' : b.pluggedIn ? 'plugged in' : 'on battery';
      $('b-state').style.color = b.charging ? 'var(--accent)' : 'var(--muted)';
      const g = $('b-gauge');
      g.style.width = `${b.percent}%`;
      g.style.background = b.percent <= 15 ? 'var(--critical)' : b.percent <= 30 ? 'var(--warning)' : 'var(--accent)';
      $('b-time').textContent = b.minutesLeft ? `${Math.floor(b.minutesLeft / 60)}h ${b.minutesLeft % 60}m` : '–';
      $('b-health').textContent = b.health ? `${b.health}%` : '–';
      $('b-cycles').textContent = b.cycles ?? '–';
      $('b-power').textContent = b.pluggedIn ? 'AC' : 'Battery';
    } else {
      $('b-pct').textContent = 'AC';
      $('b-state').textContent = 'no battery';
    }
  };

  const renderSpeed = () => {
    const box = $('speed');
    const sp = store.speed;
    const last = store.lastSpeed;
    if (sp && sp.phase && !['done', 'failed'].includes(sp.phase)) {
      box.innerHTML = `<div class="small" style="font-weight:600">Testing ${sp.phase}…</div>
        <div class="gauge" style="height:3px;margin-top:4px"><div style="width:${Math.round(sp.fraction * 100)}%"></div></div>`;
      return;
    }
    if (sp && sp.phase === 'failed') {
      box.innerHTML = `<button class="small" style="color:var(--warning);text-align:left" id="sp-run">${sp.error}<br><span class="muted">Tap to retry</span></button>`;
    } else if (last) {
      box.innerHTML = `<button id="sp-run" style="text-align:left" title="Speed test (Cloudflare). Click to test again.">
        <div style="font-size:11px;font-weight:700"><span style="color:var(--accent)">▼</span> ${fmt.mbps(last.downloadBitsPerSecond)}</div>
        <div style="font-size:11px;font-weight:700"><span style="color:var(--up)">▲</span> ${fmt.mbps(last.uploadBitsPerSecond)}</div>
        <div class="muted" style="font-size:8.5px;font-weight:500">${Math.round(last.latencyMs)} ms · ${fmt.ago(last.date)}</div></button>`;
    } else {
      box.innerHTML = `<button class="pill-button" id="sp-run" title="Measure your internet speed (about 15 s)">Speed test</button>`;
    }
    box.querySelector('#sp-run').onclick = () => window.notch.runSpeedTest();
  };

  window.notch.setDetailedStats(true);
  const offs = [on('stats', render), on('speed', renderSpeed), on('lastSpeed', renderSpeed)];
  render(store.stats);
  renderSpeed();
  return () => {
    window.notch.setDetailedStats(false);
    offs.forEach((off) => off());
  };
}
