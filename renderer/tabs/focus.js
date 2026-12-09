// Focus tab: Pomodoro ring and controls.
import * as pomodoro from '../pomodoro.js';
import { fmt, hiDPI } from '../store.js';

export function mount(el) {
  el.innerHTML = `
    <div class="row">
      <div class="card">
        <div class="focus-row">
          <div class="ring-wrap"><canvas id="ring" style="width:104px;height:104px"></canvas>
            <div class="center"><div class="time" id="time"></div><div class="phase" id="phase"></div></div></div>
          <div>
            <div id="headline" style="font-size:13px;font-weight:600"></div>
            <div class="rounds" id="rounds"></div>
            <div class="buttons">
              <button class="pill-button" id="toggle"></button>
              <button class="pill-button secondary" id="skip">⏭ Skip</button>
              <button class="pill-button secondary" id="reset">↺ Reset</button>
            </div>
          </div>
        </div>
      </div>
      <div class="card" style="flex:0 0 130px">
        <div class="card-header">TODAY</div>
        <div class="spacer"></div>
        <div><span class="huge" id="today"></span> <span class="small muted" style="font-size:11px" id="today-label"></span></div>
        <div class="small muted" id="minutes"></div>
      </div>
    </div>`;
  const $ = (id) => el.querySelector('#' + id);
  $('toggle').onclick = () => pomodoro.toggle();
  $('skip').onclick = () => pomodoro.skip();
  $('reset').onclick = () => pomodoro.reset();

  const render = (p) => {
    const color = pomodoro.phaseColor(p.phase);
    pomodoro.drawRing(hiDPI($('ring'), 104, 104), 104, p.progress, color, 7);
    $('time').textContent = fmt.clock(p.remaining);
    $('phase').textContent = pomodoro.phaseLabel[p.phase].toUpperCase();
    $('phase').style.color = color;
    $('headline').textContent =
      p.phase === 'focus'
        ? p.running ? 'Heads down, you got this' : p.active ? 'Paused' : 'Ready to focus?'
        : p.running ? 'Stretch, drink some water' : 'Break is paused';
    $('rounds').innerHTML =
      Array.from({ length: pomodoro.ROUNDS }, (_, i) => `<span class="r" style="${i < p.roundsDone ? `background:${color}` : ''}"></span>`).join('') +
      `<span class="small muted" style="margin-left:3px">${p.roundsDone}/${pomodoro.ROUNDS} before long break</span>`;
    const t = $('toggle');
    t.textContent = p.running ? '❚❚ Pause' : p.active ? '▶ Resume' : '▶ Start';
    t.style.background = color;
    $('reset').disabled = !p.active;
    $('today').textContent = p.today;
    $('today-label').textContent = p.today === 1 ? 'round' : 'rounds';
    $('minutes').textContent = `${p.today * (window.__settings?.focusMinutes || 25)} min focused`;
  };
  render(pomodoro.get());
  return pomodoro.subscribe(render);
}
