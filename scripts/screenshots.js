// npm run screenshots: regenerate docs/screenshots/*.png with sample data.
const { spawn } = require('child_process');
const path = require('path');
const electron = require('electron');

const out = path.join(__dirname, '..', 'docs', 'screenshots');
spawn(electron, [path.join(__dirname, '..')], {
  stdio: 'inherit',
  env: { ...process.env, NOTCHWIN_SCREENSHOTS: out },
}).on('exit', (code) => process.exit(code ?? 0));
