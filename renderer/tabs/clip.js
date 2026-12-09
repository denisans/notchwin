// Clip tab: clipboard history (left) and a quick to-do list (right). Both stay on this PC.
import { store, on, fmt, escapeHTML } from '../store.js';
import { icons } from '../icons.js';

const TODO_KEY = 'todos';
const loadTodos = () => { try { return JSON.parse(localStorage.getItem(TODO_KEY)) || []; } catch { return []; } };
const saveTodos = (t) => localStorage.setItem(TODO_KEY, JSON.stringify(t));

export function mount(el) {
  el.innerHTML = `
    <div class="row">
      <div class="card">
        <div class="card-header">${icons.clipboard}<span>Clipboard</span><span class="trail"><button class="link" id="clear">Clear</button></span></div>
        <div class="list" id="clips"></div>
      </div>
      <div class="card" style="flex:0 0 230px">
        <div class="card-header">${icons.todo}<span>To-do</span><span class="trail"><button class="link" id="clear-done">Clear done</button></span></div>
        <div class="list" id="todos"></div>
        <input class="add" id="add" placeholder="+ Add a task, press Enter" maxlength="200" />
      </div>
    </div>`;
  const $ = (id) => el.querySelector('#' + id);
  let copied = null;

  const renderClips = (items) => {
    $('clear').style.visibility = items.length ? 'visible' : 'hidden';
    if (!items.length) {
      $('clips').innerHTML = `<div class="empty" style="font-size:10.5px">Copy some text and it shows up here.<br>Passwords from password managers are skipped.</div>`;
      return;
    }
    $('clips').innerHTML = items
      .map((i) => `<div class="clip" data-id="${i.id}" title="Click to copy again">
          <span class="text">${escapeHTML(i.text.replace(/\n/g, ' ⏎ '))}</span>
          ${copied === i.id ? '<span class="ok">✓ Copied</span>' : `<span class="small muted">${fmt.ago(i.copiedAt)}</span>`}
          <button class="x" data-x="${i.id}" title="Remove">✕</button></div>`)
      .join('');
    $('clips').querySelectorAll('.clip').forEach((row) => {
      row.onclick = (e) => {
        if (e.target.dataset.x) { window.notch.removeClip(e.target.dataset.x); return; }
        copied = row.dataset.id;
        window.notch.copyClip(copied);
        setTimeout(() => { copied = null; renderClips(store.clips); }, 1200);
      };
    });
  };

  let todos = loadTodos();
  const renderTodos = () => {
    $('clear-done').style.visibility = todos.some((t) => t.done) ? 'visible' : 'hidden';
    $('todos').innerHTML = todos
      .map((t, i) => `<div class="todo ${t.done ? 'done' : ''}"><button class="check" data-i="${i}"></button>
        <span class="text">${escapeHTML(t.text)}</span><button class="x" data-del="${i}">✕</button></div>`)
      .join('');
    $('todos').querySelectorAll('.check').forEach((b) => (b.onclick = () => { todos[+b.dataset.i].done ^= true; saveTodos(todos); renderTodos(); }));
    $('todos').querySelectorAll('[data-del]').forEach((b) => (b.onclick = () => { todos.splice(+b.dataset.del, 1); saveTodos(todos); renderTodos(); }));
  };

  $('clear').onclick = () => window.notch.clearClips();
  $('clear-done').onclick = () => { todos = todos.filter((t) => !t.done); saveTodos(todos); renderTodos(); };
  const input = $('add');
  input.addEventListener('mousedown', () => window.notch.wantFocus());
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && input.value.trim()) {
      todos.push({ text: input.value.trim(), done: false });
      saveTodos(todos);
      input.value = '';
      renderTodos();
    }
  });

  const off = on('clips', renderClips);
  renderClips(store.clips || []);
  renderTodos();
  return off;
}
