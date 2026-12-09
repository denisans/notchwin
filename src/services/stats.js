// System stats, sampled in a separate process (see stats-worker.js) so slow or synchronous
// system calls never stall the notch. This side only forwards messages.

const { app, utilityProcess } = require('electron');
const path = require('path');

let worker = null;
let onStats = () => {};
let detailed = false;
let stopping = false;

app.on('before-quit', () => {
  stopping = true;
  if (worker) worker.kill();
});

function spawn() {
  worker = utilityProcess.fork(path.join(__dirname, 'stats-worker.js'), [], { serviceName: 'notchwin stats' });
  worker.on('message', (msg) => {
    if (msg && msg.type === 'stats') onStats(msg.state);
  });
  worker.on('exit', () => {
    worker = null;
    if (stopping) return;
    // Restart after a crash, keeping the current mode.
    setTimeout(() => {
      spawn();
      if (detailed) worker.postMessage({ type: 'detailed', on: true });
    }, 3000);
  });
}

function start(callback) {
  onStats = callback;
  spawn();
}

function setDetailed(on) {
  detailed = on;
  if (worker) worker.postMessage({ type: 'detailed', on });
}

module.exports = { start, setDetailed };
