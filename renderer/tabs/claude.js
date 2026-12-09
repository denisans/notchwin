// Claude tab: the newest Claude Code sessions, running / waiting / idle, and context left.
import { store, on, fmt, escapeHTML } from '../store.js';

export function mount(el) {
  const render = (sessions) => {
    if (!sessions.length) {
      el.innerHTML = `<div class="card"><div class="empty">✦<br>No Claude Code sessions yet</div></div>`;
      return;
    }
    const cards = sessions.map((s, i) => {
      const left = Math.max(0, 1 - s.tokens / s.limit);
      const color = left < 0.15 ? 'var(--critical)' : left < 0.4 ? 'var(--warning)' : 'var(--accent)';
      const label = s.needsYou ? 'NEEDS YOU' : s.running ? 'RUNNING' : 'IDLE';
      const tone = s.needsYou ? 'var(--amber)' : s.running ? 'var(--accent)' : 'var(--muted)';
      const right = s.needsYou ? s.waitingFor || 'waiting' : s.running ? s.model : fmt.ago(s.lastActivity);
      const clickable = !!s.desktopSessionId;
      return `<div class="card session ${clickable ? 'clickable' : ''} ${s.needsYou ? 'needs-you' : ''}" data-i="${i}"
          title="${clickable ? 'Open this session in the Claude app' : 'Started from a terminal'}">
        <div class="status" style="color:${tone}">
          <span class="dot ${s.running || s.needsYou ? 'live' : ''}" style="background:${s.running || s.needsYou ? tone : ''}"></span>
          ${label}<span class="spacer"></span><span class="muted" style="letter-spacing:0;font-weight:500">${escapeHTML(right)}</span>
        </div>
        <div class="title2">${escapeHTML(s.title)}</div>
        <div class="small muted" style="margin-top:1px">${escapeHTML(s.project)}</div>
        <div class="spacer"></div>
        <div style="display:flex;align-items:baseline;gap:4px">
          <span class="big">${Math.round(left * 100)}%</span><span class="small muted" style="font-size:11px">left</span>
          <span class="spacer"></span><span class="small muted">${fmt.tokens(s.tokens)} / ${fmt.tokens(s.limit)}</span>
        </div>
        <div class="gauge" style="margin-top:3px"><div style="width:${left * 100}%;background:${color}"></div></div>
      </div>`;
    });
    while (cards.length < 3) cards.push('<div style="flex:1"></div>');
    el.innerHTML = `<div class="row">${cards.join('')}</div>`;
    el.querySelectorAll('.session.clickable').forEach((card) => {
      card.onclick = () => window.notch.openClaudeSession(sessions[+card.dataset.i]);
    });
  };
  const off = on('claude', render);
  render(store.claude || []);
  return off;
}
