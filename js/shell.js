'use strict';

/* Menus, dock, search palette, keyboard shortcuts and boot. */

const mod = e => e.ctrlKey || e.metaKey;
const frontApp = () => wm.active;
const apps = () => Object.keys(os.apps).filter(id => !os.apps[id].hidden);

/* ---------- menus ---------- */

const menuEl = $('#menu');
let openMenu = null;

os.showMenu = (items, x, y, onclose) => {
  menuEl.innerHTML = items.map((it, i) => it === '-' ? '<div class="menu-sep"></div>'
    : `<div class="menu-item${it.disabled ? ' disabled' : ''}${it.checked ? ' checked' : ''}" role="menuitem" data-i="${i}">${esc(it.label)}${it.keys ? `<span class="keys">${it.keys}</span>` : ''}</div>`).join('');
  menuEl.style.display = 'block';
  const r = menuEl.getBoundingClientRect();
  menuEl.style.left = Math.max(4, Math.min(x, innerWidth - r.width - 4)) + 'px';
  menuEl.style.top = Math.max(4, Math.min(y, innerHeight - r.height - 4)) + 'px';
  openMenu = { items, onclose };
};

function closeMenu() {
  if (!openMenu) return;
  menuEl.style.display = 'none';
  $$('.bar-item.open').forEach(b => b.classList.remove('open'));
  const { onclose } = openMenu;
  openMenu = null;
  if (onclose) onclose();
}

menuEl.addEventListener('pointermove', e => {
  const item = e.target.closest('.menu-item');
  $$('.menu-item.highlight', menuEl).forEach(n => n.classList.remove('highlight'));
  if (item) item.classList.add('highlight');
});
menuEl.addEventListener('click', e => {
  const el = e.target.closest('.menu-item');
  if (!el || !openMenu) return;
  const item = openMenu.items[+el.dataset.i];
  closeMenu();
  if (item && item.run) item.run();
});
document.addEventListener('pointerdown', e => { if (openMenu && !e.target.closest('#menu, .bar-item')) closeMenu(); }, true);
addEventListener('blur', closeMenu);
document.addEventListener('contextmenu', e => { if (!e.target.closest('.list, textarea, input')) e.preventDefault(); });

const closeWin = () => { const w = frontApp(); if (w) wm.close(w); };
const minimizeWin = () => { const w = frontApp(); if (w) wm.minimize(w); };
const zoomWin = () => { const w = frontApp(); if (w) wm.toggleZoom(w); };

const menus = {
  os: () => [
    { label: 'About WebOS', run: () => wm.open('about') },
    '-',
    { label: 'Settings…', run: () => wm.open('settings') },
    '-',
    { label: 'Close All Windows', run: () => wm.closeAll(), disabled: !wm.list.length },
  ],
  file: () => [
    { label: 'New Finder Window', run: () => wm.open('finder', 'Documents') },
    { label: 'New Terminal', run: () => wm.open('terminal') },
    '-',
    { label: 'Close Window', keys: 'Alt+W', run: closeWin, disabled: !frontApp() },
  ],
  edit: () => [
    { label: 'Undo', keys: 'Ctrl+Z', run: () => document.execCommand('undo') },
    { label: 'Redo', keys: 'Ctrl+Shift+Z', run: () => document.execCommand('redo') },
    '-',
    { label: 'Select All', keys: 'Ctrl+A', run: () => document.execCommand('selectAll') },
  ],
  view: () => [
    { label: 'Search…', keys: 'Ctrl+Space', run: () => palette.show() },
    '-',
    { label: 'Hide Dock Automatically', checked: prefs.dockHide, run: () => prefs.set('dockHide', !prefs.dockHide) },
    { label: 'Light', checked: prefs.theme === 'light', run: () => prefs.set('theme', 'light') },
    { label: 'Dark', checked: prefs.theme === 'dark', run: () => prefs.set('theme', 'dark') },
    { label: 'Match System', checked: prefs.theme === 'system', run: () => prefs.set('theme', 'system') },
  ],
  window: () => {
    const f = frontApp();
    return [
      { label: 'Minimize', keys: 'Alt+M', run: minimizeWin, disabled: !f },
      { label: 'Zoom', keys: 'Alt+Enter', run: zoomWin, disabled: !f || f.app.resizable === false },
      { label: 'Next Window', keys: 'Alt+`', run: () => wm.cycle(), disabled: wm.list.filter(w => !w.minimized).length < 2 },
      ...(wm.list.length ? ['-'] : []),
      ...wm.list.slice().reverse().map(w => ({ label: w.title + (w.minimized ? ' (minimized)' : ''), checked: w === f, run: () => wm.focus(w) })),
    ];
  },
  help: () => [
    { label: 'Keyboard Shortcuts', run: () => wm.open('editor', 'Documents/Notes.txt') },
  ],
};

function renderBar() {
  const f = frontApp();
  const name = f ? f.app.title : 'Finder';
  $('#menubar-menus').innerHTML =
    `<button class="bar-item logo" data-menu="os" aria-label="WebOS menu">${glyph('logo')}</button>` +
    `<button class="bar-item app-name" data-menu="window-app">${esc(name)}</button>` +
    ['file', 'edit', 'view', 'window', 'help'].map(m => `<button class="bar-item" data-menu="${m}">${m[0].toUpperCase() + m.slice(1)}</button>`).join('');
}

$('#menubar-menus').addEventListener('click', e => {
  const b = e.target.closest('.bar-item');
  if (!b) return;
  const wasOpen = b.classList.contains('open');
  closeMenu();
  if (wasOpen) return;
  const key = b.dataset.menu === 'window-app' ? 'os' : b.dataset.menu;
  b.classList.add('open');
  const r = b.getBoundingClientRect();
  os.showMenu(menus[key](), r.left, r.bottom + 2);
});
$('#menubar-menus').addEventListener('pointerenter', () => {}, true);
$('#menubar-menus').addEventListener('pointerover', e => {
  const b = e.target.closest('.bar-item');
  if (b && openMenu && !b.classList.contains('open')) b.click();
});

/* ---------- dock ---------- */

const tip = document.createElement('div');
tip.className = 'dock-tip';
tip.hidden = true;
document.body.append(tip);

function renderDock() {
  const dock = $('#dock');
  const items = apps().map(id => {
    const wins = wm.list.filter(w => w.appId === id);
    const allMin = wins.length > 0 && wins.every(w => w.minimized);
    return `<button class="dock-item${wins.length ? ' running' : ''}${allMin ? ' minimized-window' : ''}" data-app="${id}" aria-label="${esc(os.apps[id].title)}">${appIcon(id)}</button>`;
  }).join('');
  const trashed = files.count('Trash');
  dock.innerHTML = items + '<div class="dock-sep"></div>' +
    `<button class="dock-item" data-trash aria-label="Trash">${`<span class="app-icon" style="--tile:${TILE_COLORS.trash}">${glyph(trashed ? 'trashFull' : 'trash')}</span>`}</button>`;
}

$('#dock').addEventListener('click', e => {
  const b = e.target.closest('.dock-item');
  if (!b) return;
  if (b.dataset.trash !== undefined) return wm.open('finder', 'Trash');
  const id = b.dataset.app;
  const wins = wm.list.filter(w => w.appId === id);
  if (!wins.length) return wm.open(id);
  const top = wins[wins.length - 1];
  if (top === wm.active && wins.length === 1 && os.apps[id].single !== false) wm.minimize(top);
  else wm.focus(top);
});
$('#dock').addEventListener('contextmenu', e => {
  const b = e.target.closest('.dock-item[data-app]');
  if (!b) return;
  e.preventDefault();
  const id = b.dataset.app;
  const wins = wm.list.filter(w => w.appId === id);
  os.showMenu([
    { label: os.apps[id].title, disabled: true },
    '-',
    { label: wins.length ? 'New Window' : 'Open', run: () => wm.open(id), disabled: wins.length > 0 && os.apps[id].single !== false },
    { label: 'Quit', run: () => wins.forEach(w => wm.close(w)), disabled: !wins.length },
  ], e.clientX, e.clientY - 80);
});
$('#dock').addEventListener('pointerover', e => {
  const b = e.target.closest('.dock-item');
  if (!b) return;
  tip.textContent = b.getAttribute('aria-label');
  tip.hidden = false;
  const r = b.getBoundingClientRect();
  tip.style.left = r.left + r.width / 2 - tip.offsetWidth / 2 + 'px';
  tip.style.top = r.top - tip.offsetHeight - 10 + 'px';
});
$('#dock').addEventListener('pointerleave', () => { tip.hidden = true; });
$('#dock').addEventListener('click', () => { tip.hidden = true; });

/* ---------- search palette ---------- */

const palette = {
  el: $('#palette'), input: $('#palette-input'), list: $('#palette-results'), rows: [], at: 0,

  show() { closeMenu(); this.el.hidden = false; this.input.value = ''; this.render(); this.input.focus(); },
  hide() { this.el.hidden = true; },

  results(q) {
    q = q.trim();
    const low = q.toLowerCase();
    const out = [];
    if (/^[\d(.\-][\d\s+\-*/().×÷−]*$/.test(q) && /[+\-*/×÷]/.test(q.slice(1))) {
      try { const v = evaluate(q); out.push({ icon: 'calc', title: `${q} = ${v}`, kind: 'Calculator', run: () => wm.open('calc') }); } catch { /* not math */ }
    }
    apps().filter(id => os.apps[id].title.toLowerCase().includes(low)).forEach(id => out.push({ app: id, title: os.apps[id].title, kind: 'Application', run: () => wm.open(id) }));
    FOLDERS.concat('Trash').forEach(f => files.names(f).forEach(n => {
      if (low && n.toLowerCase().includes(low)) out.push({ icon: 'file', title: n, kind: f, run: () => f === 'Trash' ? wm.open('finder', 'Trash') : wm.open('editor', `${f}/${n}`) });
    }));
    return out.slice(0, 40);
  },

  render() {
    this.rows = this.results(this.input.value);
    this.at = Math.min(this.at, Math.max(0, this.rows.length - 1));
    this.list.innerHTML = this.rows.length ? this.rows.map((r, i) =>
      `<div class="palette-row${i === this.at ? ' highlight' : ''}" role="option" data-i="${i}"><span class="icon">${r.app ? appIcon(r.app) : glyph(r.icon)}</span><span class="title">${esc(r.title)}</span><span class="kind">${esc(r.kind)}</span></div>`).join('')
      : `<div class="palette-empty">No results for “${esc(this.input.value)}”</div>`;
    const cur = $('.highlight', this.list);
    if (cur) cur.scrollIntoView({ block: 'nearest' });
  },

  run(i) { const r = this.rows[i]; if (r) { this.hide(); r.run(); } },
};
palette.input.addEventListener('input', () => { palette.at = 0; palette.render(); });
palette.input.addEventListener('keydown', e => {
  if (e.key === 'ArrowDown') { palette.at = Math.min(palette.rows.length - 1, palette.at + 1); palette.render(); e.preventDefault(); }
  else if (e.key === 'ArrowUp') { palette.at = Math.max(0, palette.at - 1); palette.render(); e.preventDefault(); }
  else if (e.key === 'Enter') palette.run(palette.at);
  else if (e.key === 'Escape') palette.hide();
});
palette.list.addEventListener('click', e => { const r = e.target.closest('.palette-row'); if (r) palette.run(+r.dataset.i); });
palette.list.addEventListener('pointermove', e => { const r = e.target.closest('.palette-row'); if (r && +r.dataset.i !== palette.at) { palette.at = +r.dataset.i; $$('.palette-row', palette.list).forEach((n, i) => n.classList.toggle('highlight', i === palette.at)); } });
palette.el.addEventListener('pointerdown', e => { if (e.target === palette.el) palette.hide(); });
$('#menubar-search').innerHTML = glyph('search');
$('#menubar-search').addEventListener('click', () => palette.show());

/* ---------- keyboard ---------- */

document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { if (openMenu) { closeMenu(); return; } }
  if ((mod(e) || e.altKey) && e.code === 'Space') { e.preventDefault(); palette.el.hidden ? palette.show() : palette.hide(); return; }
  if (!palette.el.hidden) return;
  if (e.altKey && !mod(e)) {
    const k = e.key.toLowerCase();
    if (e.code === 'KeyW') { e.preventDefault(); closeWin(); return; }
    if (e.code === 'KeyM') { e.preventDefault(); minimizeWin(); return; }
    if (e.code === 'Backquote') { e.preventDefault(); wm.cycle(); return; }
    if (e.key === 'Enter') { e.preventDefault(); zoomWin(); return; }
  }
  const f = frontApp();
  if (f && f.onkey && !e.target.closest('input, textarea')) f.onkey(e);
}, true);

/* ---------- clock ---------- */

function tick() {
  const d = new Date();
  $('#clock').textContent = d.toLocaleString([], { weekday: 'short', month: 'short', day: 'numeric' }) + '  ' + d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  setTimeout(tick, 60000 - (d.getSeconds() * 1000 + d.getMilliseconds()));
}

/* ---------- boot ---------- */

wm.onchange = () => { renderBar(); renderDock(); };
files.subscribe(() => renderDock());
prefs.apply();
tick();
renderBar();
renderDock();
wm.open('finder', 'Documents');
