// Internet speed test against Cloudflare's public speed test endpoints (speed.cloudflare.com),
// the same servers its web speed test uses. Windows has no built-in equivalent of macOS's
// networkQuality. Runs only when the user asks: about 15 s and a few hundred MB.

const fs = require('fs');
const path = require('path');

const BASE = 'https://speed.cloudflare.com';
const DOWNLOAD_SECONDS = 7;
const UPLOAD_SECONDS = 6;
const STREAMS = 4;

let file = null;
let lastResult = null;
let running = null;

function init(dir) {
  file = path.join(dir, 'speedtest.json');
  try {
    lastResult = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    lastResult = null;
  }
}

function last() {
  return lastResult;
}

async function latency() {
  const samples = [];
  for (let i = 0; i < 5; i++) {
    const t0 = performance.now();
    const res = await fetch(`${BASE}/__down?bytes=0`, { cache: 'no-store', signal: AbortSignal.timeout(3000) });
    await res.arrayBuffer();
    samples.push(performance.now() - t0);
  }
  samples.sort((a, b) => a - b);
  return samples[Math.floor(samples.length / 2)];
}

/** Bytes per second while `STREAMS` loops pull data for `seconds`. */
async function measureDownload(seconds, onProgress) {
  const deadline = performance.now() + seconds * 1000;
  const start = performance.now();
  let bytes = 0;
  const controller = new AbortController();
  const stop = setTimeout(() => controller.abort(), seconds * 1000);

  const loop = async () => {
    while (performance.now() < deadline) {
      try {
        const res = await fetch(`${BASE}/__down?bytes=25000000`, { cache: 'no-store', signal: controller.signal });
        const reader = res.body.getReader();
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          bytes += value.length;
          onProgress?.();
          if (performance.now() >= deadline) {
            reader.cancel().catch(() => {});
            break;
          }
        }
      } catch {
        break;
      }
    }
  };
  await Promise.all(Array.from({ length: STREAMS }, loop));
  clearTimeout(stop);
  return (bytes / (performance.now() - start)) * 1000;
}

async function measureUpload(seconds) {
  const deadline = performance.now() + seconds * 1000;
  const start = performance.now();
  // Small chunks + a hard stop, so a slow connection can't stretch the test.
  const chunk = new Uint8Array(1_000_000);
  const controller = new AbortController();
  const stop = setTimeout(() => controller.abort(), seconds * 1000);
  let bytes = 0;
  const loop = async () => {
    while (performance.now() < deadline) {
      try {
        const res = await fetch(`${BASE}/__up`, { method: 'POST', body: chunk, cache: 'no-store', signal: controller.signal });
        await res.arrayBuffer();
        bytes += chunk.length;
      } catch {
        break;
      }
    }
  };
  await Promise.all(Array.from({ length: STREAMS - 1 }, loop));
  clearTimeout(stop);
  return (bytes / (performance.now() - start)) * 1000;
}

/** Runs once at a time; progress: { phase, fraction }. Resolves to the result or { error }. */
function run(onProgress) {
  if (running) return running;
  const total = DOWNLOAD_SECONDS + UPLOAD_SECONDS + 1;
  const started = Date.now();
  const report = (phase) =>
    onProgress({ phase, fraction: Math.min(1, (Date.now() - started) / 1000 / total) });
  const ticker = setInterval(() => report(phaseNow), 500);
  let phaseNow = 'latency';

  running = (async () => {
    try {
      report('latency');
      const ping = await latency();
      phaseNow = 'download';
      const down = await measureDownload(DOWNLOAD_SECONDS);
      phaseNow = 'upload';
      const up = await measureUpload(UPLOAD_SECONDS);
      if (!(down > 0)) throw new Error('no data');
      lastResult = {
        downloadBitsPerSecond: down * 8,
        uploadBitsPerSecond: up * 8,
        latencyMs: ping,
        date: Date.now(),
      };
      try {
        fs.writeFileSync(file, JSON.stringify(lastResult));
      } catch {}
      onProgress({ phase: 'done', result: lastResult });
      return lastResult;
    } catch (err) {
      const result = { error: 'Speed test failed. No connection?' };
      onProgress({ phase: 'failed', ...result });
      return result;
    } finally {
      clearInterval(ticker);
      running = null;
    }
  })();
  return running;
}

module.exports = { init, run, last };
