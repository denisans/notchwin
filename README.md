# notchwin

A Dynamic-Island-style notch for Windows. A small black pill sits at the top centre of your
screen; hover it and it opens into a panel with tabs. A tiny pixel critter lives in the pill
and reacts to what your PC (and Claude Code) is doing.

Sister project of a macOS notch app; this is the Windows port, built with Electron.

## Features

| Tab | What it shows |
| --- | --- |
| **Stats** | Battery (percent, time left, health, cycles), CPU, GPU, RAM, disk, live network speed and an on-demand **speed test** (Cloudflare) |
| **Claude** | Your newest Claude Code sessions: running / waiting on you / idle, model, and how much of the context window is left. Click a card to open a Claude desktop session |
| **Focus** | Pomodoro timer (25/5, long break every 4 rounds). Keeps counting if you quit the app |
| **Play** | *Claude Run*: jump over bugs (click, space or ↑) |
| **Clip** | Last 10 copied texts (click to copy again) and a quick to-do list |

**The mascot** (right side of the closed pill):

- types while Claude Code works, celebrates when it finishes, raises its hand when Claude is waiting for your permission or answer (the pill edge also pulses orange), gets "stuffed" when a session's context is almost full
- reads a book during a Pomodoro focus round, sweats when the CPU is busy, gets tired on low battery, falls asleep when nothing happens
- waves when you come back, smiles when you plug in the charger, giggles when you wiggle the cursor next to it
- eyes follow your cursor, coffee in the morning, yawns late at night, Santa hat in December
- earns XP (Claude tasks, Pomodoro rounds, game records) and unlocks a bow tie (Lv 3), shades (Lv 5) and a crown (Lv 10)

The Pomodoro countdown ring shows on the left side of the pill while a timer is active.

## Install

Download the latest build from the **Actions** tab (artifact `notchwin-windows`) or from
**Releases**:

- `notchwin-Setup-x.y.z.exe`: installer
- `notchwin-x.y.z-portable.exe`: run without installing

The builds are not code-signed, so Windows SmartScreen may say "Windows protected your PC".
Click **More info → Run anyway**.

Right-click the tray icon to turn tabs / the mascot on or off, start with Windows, or quit.

## Privacy

- **Claude tab / mascot** read Claude Code's own files in `%USERPROFILE%\.claude` (transcripts and
  live session status) and, for desktop sessions, `%APPDATA%\Claude\claude-code-sessions`.
  Nothing is sent anywhere.
- **Clipboard history** stays on this PC (`%APPDATA%\notchwin\clipboard.json`). Copies that
  password managers mark as private (`ExcludeClipboardContentFromMonitorProcessing`,
  `CanIncludeInClipboardHistory`) are never recorded. Turn the Clip tab off in the tray menu to
  stop recording.
- **Speed test** downloads from / uploads to `speed.cloudflare.com` only when you click it.

## Develop

```bash
npm install
npm start          # runs on Windows, and also on macOS for UI work
npm run dist       # Windows installer + portable exe (run on Windows)
```

`NOTCHWIN_SNAPSHOT=<folder> npm start` saves a PNG of the closed pill and of every tab, then quits.

## Notes

Not affiliated with or endorsed by Anthropic. "Claude" and "Claude Code" are trademarks of
Anthropic; the critter is fan art of the Claude Code mascot.

License: MIT
