// System stats worker: runs in its own process (Electron utilityProcess) because the
// systeminformation library calls some system commands synchronously, which would freeze the
// notch's main process.
//
// A light loop (every 2 s) always runs: CPU load and battery, which the mascot reacts to.
// While the Stats tab is open the full set is sampled every second: memory, disk, network
// and, on Windows, GPU load from the "GPU Engine" performance counters.

const si = require('systeminformation');
const { spawn } = require('child_process');

const HISTORY = 60;

let emit = () => {};
let detailed = false;
let fastTimer = null;
let detailTimer = null;
let tick = 0;
let gpuProcess = null;

const state = {
  cpu: 0,
  cpuHistory: [],
  cpuName: '',
  gpu: null,
  gpuHistory: [],
  gpuName: '',
  memUsed: 0,
  memTotal: 0,
  diskFree: 0,
  diskTotal: 0,
  download: 0,
  upload: 0,
  downloadHistory: [],
  battery: null,
};

function push(history, value) {
  history.push(value);
  if (history.length > HISTORY) history.splice(0, history.length - HISTORY);
}

async function sampleCpu() {
  try {
    const load = await si.currentLoad();
    state.cpu = Math.max(0, Math.min(1, load.currentLoad / 100));
    push(state.cpuHistory, state.cpu);
  } catch {}
}

async function sampleBattery() {
  try {
    const b = await si.battery();
    if (!b.hasBattery) {
      state.battery = null;
      return;
    }
    const health =
      b.designedCapacity > 0 && b.maxCapacity > 0
        ? Math.round((b.maxCapacity / b.designedCapacity) * 100)
        : null;
    state.battery = {
      percent: b.percent,
      charging: b.isCharging,
      pluggedIn: b.acConnected,
      cycles: b.cycleCount || null,
      health: health && health <= 120 ? health : null,
      minutesLeft: b.timeRemaining > 0 ? b.timeRemaining : null,
    };
  } catch {}
}

async function sampleDetails() {
  tick += 1;
  try {
    const mem = await si.mem();
    state.memTotal = mem.total;
    state.memUsed = mem.active;
  } catch {}

  try {
    const nets = await si.networkStats('*');
    let rx = 0;
    let tx = 0;
    for (const n of nets) {
      if (n.iface && /^(lo|loopback|vEthernet|utun|awdl|llw|bridge)/i.test(n.iface)) continue;
      rx += Math.max(0, n.rx_sec || 0);
      tx += Math.max(0, n.tx_sec || 0);
    }
    state.download = rx;
    state.upload = tx;
    push(state.downloadHistory, rx);
  } catch {}

  if (tick % 5 === 1) {
    try {
      const disks = await si.fsSize();
      const system =
        disks.find((d) => /^c:/i.test(d.mount)) ||
        disks.find((d) => d.mount === '/System/Volumes/Data') ||
        disks.find((d) => d.mount === '/') ||
        disks.sort((a, b) => b.size - a.size)[0];
      if (system) {
        state.diskTotal = system.size;
        state.diskFree = system.available ?? system.size - system.used;
      }
    } catch {}
  }
  emit({ ...state });
}

// Windows: a PowerShell loop that prints the summed 3D engine load once a second.
function startGpuCounter() {
  if (process.platform !== 'win32' || gpuProcess) return;
  const script =
    "while($true){ $s = (Get-Counter '\\GPU Engine(*engtype_3D)\\Utilization Percentage' -ErrorAction SilentlyContinue).CounterSamples | Measure-Object -Property CookedValue -Sum; " +
    '[Console]::Out.WriteLine([math]::Min(100,[math]::Round($s.Sum,1))); [Console]::Out.Flush() }';
  try {
    gpuProcess = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], {
      windowsHide: true,
    });
  } catch {
    gpuProcess = null;
    return;
  }
  let buffer = '';
  gpuProcess.stdout.on('data', (chunk) => {
    buffer += chunk.toString();
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop();
    for (const line of lines) {
      const value = parseFloat(line.replace(',', '.'));
      if (!Number.isNaN(value)) {
        state.gpu = Math.max(0, Math.min(1, value / 100));
        push(state.gpuHistory, state.gpu);
      }
    }
  });
  gpuProcess.on('exit', () => {
    gpuProcess = null;
  });
}

function stopGpuCounter() {
  if (gpuProcess) {
    gpuProcess.kill();
    gpuProcess = null;
  }
}

async function loadStaticInfo() {
  try {
    const cpu = await si.cpu();
    state.cpuName = [cpu.manufacturer, cpu.brand].filter(Boolean).join(' ').replace(/\(R\)|\(TM\)|CPU|Processor/gi, '').replace(/\s+/g, ' ').trim();
  } catch {}
  try {
    const g = await si.graphics();
    const main = g.controllers.sort((a, b) => (b.vram || 0) - (a.vram || 0))[0];
    if (main) state.gpuName = (main.model || '').replace(/\(R\)|\(TM\)/gi, '').trim();
  } catch {}
  emit({ ...state });
}

function start() {
  emit = (state) => process.parentPort.postMessage({ type: 'stats', state });
  loadStaticInfo();
  const fast = async () => {
    await Promise.all([sampleCpu(), sampleBattery()]);
    if (!detailed) emit({ ...state });
  };
  fast();
  fastTimer = setInterval(fast, 2000);
}

function setDetailed(on) {
  if (on === detailed) return;
  detailed = on;
  if (on) {
    tick = 0;
    sampleDetails();
    detailTimer = setInterval(sampleDetails, 1000);
    startGpuCounter();
  } else {
    clearInterval(detailTimer);
    detailTimer = null;
    stopGpuCounter();
  }
}

process.parentPort.on('message', (e) => {
  if (e.data && e.data.type === 'detailed') setDetailed(!!e.data.on);
});
process.on('exit', stopGpuCounter);
start();
