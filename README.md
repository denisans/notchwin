<p align="center">
  <img src="assets/icon.png" width="96" alt="notchwin icon" />
</p>

<h1 align="center">notchwin</h1>

<p align="center">
  A Dynamic-Island-style notch for Windows, with a pixel critter that keeps an eye on Claude Code for you.<br />
  <a href="README.id.md">Bahasa Indonesia</a> ·
  <a href="https://github.com/denisans/notchwin/releases/latest">Download</a>
</p>

<p align="center">
  <img src="docs/screenshots/tab-stats.png" width="680" alt="notchwin open on the Stats tab" />
</p>

Windows has no notch, so notchwin adds one: a small black pill floats at the top centre of
your screen. Hover it and it opens into a panel with tabs. Everywhere else your clicks go
straight through to the apps underneath.

## The pill

The closed pill stays out of your way and still tells you what's going on.

| | |
| --- | --- |
| <img src="docs/screenshots/pill-idle.png" width="280" /> | **Idle.** The critter hangs out on the right, blinks and looks at your cursor. |
| <img src="docs/screenshots/pill-working.png" width="280" /> | **Claude Code is working.** It types away, with "thinking" dots. |
| <img src="docs/screenshots/pill-needs-you.png" width="280" /> | **Claude needs you.** It raises its hand and the pill's edge pulses orange when a session is waiting for your permission or answer. |
| <img src="docs/screenshots/pill-focus.png" width="280" /> | **Pomodoro running.** A countdown ring (minutes left) on the left, and the critter reads a book. |

## Tabs

### Stats

<img src="docs/screenshots/tab-stats.png" width="680" alt="Stats tab" />

- **Battery**: percent, charging state, time left, health and charge cycles
- **CPU / GPU**: load with a 60-second graph (GPU load comes from Windows' GPU Engine counters)
- **RAM / Disk**: memory in use and free space on C:
- **Net**: live download / upload, plus a **speed test** button (Cloudflare servers, about 15 s, runs only when you click it)

### Claude

<img src="docs/screenshots/tab-claude.png" width="680" alt="Claude tab" />

Your three newest Claude Code sessions: **running**, **needs you** or **idle**, the model, the
project, and how much of the context window is left. The 200K / 1M limit follows your Claude Code
settings. Click a card to jump into that session in the Claude desktop app.

### Focus

<img src="docs/screenshots/tab-focus.png" width="680" alt="Focus tab" />

A Pomodoro timer: 25 minutes of focus, 5-minute breaks, a 15-minute break after every fourth
round, and a count of today's rounds. A finished focus round starts its break by itself. It keeps
counting even if you quit notchwin.

### Play

<img src="docs/screenshots/tab-game.png" width="680" alt="Claude Run mini game" />

**Claude Run**: jump over the bugs with a click, <kbd>Space</kbd> or <kbd>↑</kbd>. It speeds up
the longer you last; stacked and flying bugs show up later. Your best score is kept.

### Clip

<img src="docs/screenshots/tab-clip.png" width="680" alt="Clipboard history and to-do" />

The last 10 texts you copied (click one to copy it again) and a quick to-do list.

## The critter

<img src="docs/screenshots/mascot-moods.png" width="680" alt="Mascot moods" />

| When | It… |
| --- | --- |
| Claude Code is working | types, with thinking dots |
| Claude finishes | jumps and sparkles |
| Claude waits for you | raises its hand with a "?" |
| A session's context is almost full | looks stuffed, with a full red gauge |
| A Pomodoro focus round runs | reads a book |
| The CPU is busy | sweats and turns red |
| Battery is at 15% or less | looks tired and pale |
| You plug in the charger | hops with little hearts |
| Your PC wakes up | waves hello |
| You wiggle the cursor next to it | giggles and blushes |
| Nothing happens for a while | falls asleep |

It also follows your cursor with its eyes, holds a coffee in the morning, yawns late at night
and wears a Santa hat in December.

**Levels.** It earns XP when Claude finishes a task (+2), for every Pomodoro focus round (+5) and
for a new Claude Run record (+3), and unlocks a bow tie (Lv 3), sunglasses (Lv 5) and a crown
(Lv 10). Hover the critter to see its level.

## Install

Download from [Releases](https://github.com/denisans/notchwin/releases/latest):

- `notchwin-Setup-<version>.exe`: installer
- `notchwin-<version>-portable.exe`: run without installing

The builds aren't code-signed yet, so Windows SmartScreen may show "Windows protected your PC".
Click **More info → Run anyway**.

**Tray menu** (right-click the critter icon near the clock): turn each tab, the critter and its
sounds on or off, start with Windows, or quit.

## Privacy

- **Claude tab and critter** read Claude Code's own files: transcripts and live session status
  in `%USERPROFILE%\.claude`, and `%APPDATA%\Claude\claude-code-sessions` for desktop sessions.
  Nothing is sent anywhere.
- **Clipboard history** stays on this PC (`%APPDATA%\notchwin\clipboard.json`). Copies that
  password managers mark as private are never recorded. Turn the Clip tab off in the tray menu to
  stop recording.
- **Speed test** talks to `speed.cloudflare.com`, only when you click it.

## Develop

```bash
npm install
npm start             # runs on Windows (and on macOS for UI work)
npm run screenshots   # regenerates docs/screenshots with sample data
npm run dist          # installer + portable exe (on Windows)
```

Every push builds the Windows app in GitHub Actions; pushing a `v*` tag attaches the `.exe`
files to a release.

## Notes

Not affiliated with or endorsed by Anthropic. "Claude" and "Claude Code" are trademarks of
Anthropic; the critter is fan art of the Claude Code mascot. Screenshots use sample data.

License: [MIT](LICENSE)
