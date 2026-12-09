// Claude Code activity: which sessions are running, which are waiting on you, and how much
// context is left. Everything comes from files Claude Code writes in ~/.claude:
//   projects/<project>/<session>.jsonl   transcripts (token usage per reply)
//   sessions/<pid>.json                  live status of running processes (busy / waiting / idle)
// Nothing is sent anywhere.

const fs = require('fs');
const os = require('os');
const path = require('path');

const MAX_SESSIONS = 3;
const STALE_AFTER = 300; // s: an unfinished turn is "running" only if the transcript moved recently
const TAIL_BYTES = 768 * 1024;
const USER_TOOLS = new Set(['AskUserQuestion', 'ExitPlanMode']);

const home = os.homedir();
const claudeDir = path.join(home, '.claude');
const desktopSessionsDir =
  process.platform === 'win32'
    ? path.join(process.env.APPDATA || path.join(home, 'AppData', 'Roaming'), 'Claude', 'claude-code-sessions')
    : path.join(home, 'Library', 'Application Support', 'Claude', 'claude-code-sessions');

const parseCache = new Map(); // path -> { mtimeMs, parsed }
let timer = null;

// ---------- helpers ----------

function readJSON(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}

function processAlive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    return err.code === 'EPERM';
  }
}

function prettyModel(id) {
  if (!id) return '';
  const parts = id.replace(/^claude-/, '').split('-');
  const family = parts[0] ? parts[0][0].toUpperCase() + parts[0].slice(1) : '';
  const version = parts.slice(1).filter((p) => p.length <= 2 && /^\d+$/.test(p)).join('.');
  return version ? `${family} ${version}` : family;
}

function contextSettings() {
  const json = readJSON(path.join(claudeDir, 'settings.json')) || {};
  const windows = {};
  for (const [id, v] of Object.entries(json.modelSettings || {})) {
    if (v && typeof v.autoCompactWindow === 'number') windows[id] = v.autoCompactWindow;
  }
  const default1M = typeof json.model === 'string' && json.model.toLowerCase().includes('[1m]');
  return (model, tokens) => {
    if (model && windows[model] > 0) return Math.max(windows[model], tokens);
    return default1M || tokens > 200_000 ? 1_000_000 : 200_000;
  };
}

function liveStatuses() {
  const result = new Map();
  let files = [];
  try {
    files = fs.readdirSync(path.join(claudeDir, 'sessions'));
  } catch {
    return result;
  }
  for (const name of files) {
    if (!name.endsWith('.json')) continue;
    const json = readJSON(path.join(claudeDir, 'sessions', name));
    if (!json || !json.sessionId || !json.status || !json.pid || !processAlive(json.pid)) continue;
    result.set(json.sessionId, {
      status: json.status,
      waitingFor: json.waitingFor || null,
      pid: json.pid,
      hostSessionId: json.hostSessionId || null,
    });
  }
  return result;
}

function desktopSessionIds() {
  const map = new Map();
  const walk = (dir, depth) => {
    let entries = [];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of entries) {
      const full = path.join(dir, e.name);
      if (e.isDirectory() && depth < 3) walk(full, depth + 1);
      else if (e.isFile() && e.name.startsWith('local_') && e.name.endsWith('.json')) {
        const json = readJSON(full);
        if (json && json.cliSessionId && json.sessionId) map.set(json.cliSessionId, json.sessionId);
      }
    }
  };
  walk(desktopSessionsDir, 0);
  return map;
}

// ---------- transcript parsing ----------

function isInterruption(message) {
  const content = message && message.content;
  let text = '';
  if (typeof content === 'string') text = content;
  else if (Array.isArray(content)) text = content.map((p) => p.text || '').join('');
  return text.startsWith('[Request interrupted');
}

function parse(file) {
  let fd;
  try {
    fd = fs.openSync(file, 'r');
    const size = fs.fstatSync(fd).size;
    const start = Math.max(0, size - TAIL_BYTES);
    const buffer = Buffer.alloc(size - start);
    fs.readSync(fd, buffer, 0, buffer.length, start);
    let lines = buffer.toString('utf8').split('\n').filter(Boolean);
    if (start > 0) lines = lines.slice(1);

    let title = null;
    let lastPrompt = null;
    let cwd = null;
    let model = null;
    let turnFinished = null;
    let tokens = null;
    let awaitingUserTool = false;

    for (let i = lines.length - 1; i >= 0; i--) {
      let obj;
      try {
        obj = JSON.parse(lines[i]);
      } catch {
        continue;
      }
      const type = obj.type;
      if (title === null && type === 'custom-title' && obj.customTitle) title = obj.customTitle;
      if (lastPrompt === null && type === 'last-prompt' && obj.lastPrompt) lastPrompt = obj.lastPrompt;
      if (cwd === null && obj.cwd) cwd = obj.cwd;
      if ((type !== 'assistant' && type !== 'user') || obj.isSidechain === true) continue;
      const message = obj.message || {};

      if (turnFinished === null) {
        if (type === 'assistant') {
          const stop = message.stop_reason;
          if (stop === 'tool_use' && Array.isArray(message.content)) {
            awaitingUserTool = message.content.some((p) => p.type === 'tool_use' && USER_TOOLS.has(p.name));
          }
          turnFinished = stop === 'end_turn' || stop === 'stop_sequence' || stop === 'max_tokens';
        } else {
          turnFinished = isInterruption(message);
        }
      }

      if (tokens === null && type === 'assistant' && message.usage) {
        const u = message.usage;
        const total = (u.input_tokens || 0) + (u.cache_read_input_tokens || 0) + (u.cache_creation_input_tokens || 0);
        if (total > 0) {
          tokens = total;
          model = message.model || null;
        }
      }
      if (title !== null && cwd !== null && turnFinished !== null && tokens !== null) break;
    }

    const oneLine = (lastPrompt || '').replace(/\n/g, ' ').trim();
    return {
      title: title || (oneLine ? oneLine.slice(0, 60) : 'Untitled session'),
      project: cwd ? path.basename(cwd) : 'Claude',
      model,
      tokens: tokens || 0,
      turnFinished,
      awaitingUserTool,
    };
  } catch {
    return null;
  } finally {
    if (fd !== undefined) fs.closeSync(fd);
  }
}

// ---------- scan ----------

function scan() {
  const projects = path.join(claudeDir, 'projects');
  let dirs = [];
  try {
    dirs = fs.readdirSync(projects, { withFileTypes: true }).filter((d) => d.isDirectory());
  } catch {
    return [];
  }

  const candidates = [];
  for (const d of dirs) {
    let files = [];
    try {
      files = fs.readdirSync(path.join(projects, d.name));
    } catch {
      continue;
    }
    for (const f of files) {
      if (!f.endsWith('.jsonl')) continue;
      const full = path.join(projects, d.name, f);
      try {
        candidates.push({ file: full, id: f.replace(/\.jsonl$/, ''), mtimeMs: fs.statSync(full).mtimeMs });
      } catch {}
    }
  }

  const live = liveStatuses();
  const desktop = desktopSessionIds();
  const limitFor = contextSettings();
  candidates.sort((a, b) => b.mtimeMs - a.mtimeMs);
  // Sessions waiting on you always make the list.
  candidates.sort((a, b) => (live.get(b.id)?.status === 'waiting') - (live.get(a.id)?.status === 'waiting'));

  const now = Date.now();
  const sessions = [];
  for (const c of candidates) {
    if (sessions.length >= MAX_SESSIONS) break;
    let cached = parseCache.get(c.file);
    if (!cached || cached.mtimeMs !== c.mtimeMs) {
      const parsed = parse(c.file);
      if (!parsed) continue;
      cached = { mtimeMs: c.mtimeMs, parsed };
      parseCache.set(c.file, cached);
    }
    const p = cached.parsed;
    const age = (now - c.mtimeMs) / 1000;
    const status = live.get(c.id);

    let running;
    let needsYou = false;
    let waitingFor = null;
    if (status) {
      running = status.status === 'busy';
      needsYou = status.status === 'waiting';
      waitingFor = status.waitingFor;
    } else {
      running = age < 5 || (p.turnFinished === false && age < STALE_AFTER);
    }
    if (p.awaitingUserTool && age > 2 && age < STALE_AFTER && !needsYou) {
      needsYou = true;
      running = false;
      waitingFor = waitingFor || 'your answer';
    }

    sessions.push({
      id: c.id,
      title: p.title,
      project: p.project,
      model: prettyModel(p.model),
      running,
      needsYou,
      waitingFor,
      lastActivity: c.mtimeMs,
      tokens: p.tokens,
      limit: limitFor(p.model, p.tokens),
      desktopSessionId: status?.hostSessionId || desktop.get(c.id) || null,
      pid: status?.pid || null,
    });
  }
  return sessions;
}

// ---------- public ----------

function start(emit) {
  const refresh = () => {
    try {
      emit(scan());
    } catch {
      emit([]);
    }
  };
  refresh();
  timer = setInterval(refresh, 2000);
}

/** Opens a session in the Claude desktop app's Code tab when it belongs to one. */
function open(session, shell) {
  if (session && /^local_[A-Za-z0-9-]+$/.test(session.desktopSessionId || '')) {
    shell.openExternal(`claude://code/continue?session=${session.desktopSessionId}`);
  }
}

function openApp(shell) {
  shell.openExternal('claude://');
}

module.exports = { start, open, openApp, scan };
