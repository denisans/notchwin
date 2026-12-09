// Small JSON settings file in the app's userData folder.
const fs = require('fs');
const path = require('path');

const DEFAULTS = {
  showMascot: true,
  mascotSound: false,
  showStats: true,
  showClaude: true,
  showFocus: true,
  showGame: true,
  showClip: true,
  focusMinutes: 25,
  breakMinutes: 5,
  longBreakMinutes: 15,
};

let file = null;
let values = { ...DEFAULTS };

function load(dir) {
  file = path.join(dir, 'settings.json');
  try {
    values = { ...DEFAULTS, ...JSON.parse(fs.readFileSync(file, 'utf8')) };
  } catch {
    values = { ...DEFAULTS };
  }
}

function get() {
  return { ...values };
}

function set(key, value) {
  if (!(key in DEFAULTS)) return;
  values[key] = value;
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(values, null, 2));
  } catch {
    // not fatal: settings just won't persist
  }
}

module.exports = { load, get, set };
