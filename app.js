const $ = (sel, root = document) => root.querySelector(sel);

const store = {
  get(key, fallback) {
    try { return JSON.parse(localStorage.getItem('webos.' + key)) ?? fallback; }
    catch { return fallback; }
  },
  set(key, value) { localStorage.setItem('webos.' + key, JSON.stringify(value)); },
};

const escapeHtml = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const svg = body => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
const icons = {
  finder: svg('<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M9 10v1.5M15 10v1.5M8.5 15c2 1.6 5 1.6 7 0"/>'),
  browser: svg('<circle cx="12" cy="12" r="8.5"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>'),
  notes: svg('<rect x="5" y="4" width="14" height="16" rx="2.5"/><path d="M9 9h6M9 13h6M9 17h3"/>'),
  editor: svg('<path d="M5 19l1-4 9-9 3 3-9 9z"/>'),
  calc: svg('<rect x="5" y="4" width="14" height="16" rx="2.5"/><path d="M8.5 8h7M9 12h.01M12 12h.01M15 12h.01M9 16h.01M12 16h.01M15 16h.01"/>'),
  terminal: svg('<path d="M6 8l4 4-4 4M12.5 16.5H18"/>'),
  snake: svg('<path d="M4 16c3 0 3-5 6-5s3 5 6 5 2.5-4 4-4"/>'),
  settings: svg('<circle cx="12" cy="12" r="3"/><path d="M12 3.5v3M12 17.5v3M3.5 12h3M17.5 12h3M6 6l2 2M16 16l2 2M18 6l-2 2M8 16l-2 2"/>'),
  trash: svg('<path d="M5 7h14M9.5 7V5h5v2M7 7l1 12h8l1-12"/>'),
  search: svg('<circle cx="11" cy="11" r="6"/><path d="M16 16l4 4"/>'),
  file: '<svg viewBox="0 0 16 16"><path d="M3 1.5h6.500L13 5v9.500H3z" fill="#fff" stroke="#000"/><path d="M9.500 1.500V5H13" fill="none" stroke="#000"/></svg>',
  logo: '<svg viewBox="0 0 24 24"><path d="M12 3l8 4.500v9L12 21l-8-4.500v-9z" fill="#000"/><path d="M8 10l2 5 2-4 2 4 2-5" fill="none" stroke="#fff" stroke-width="1.600"/></svg>',
};

const wallpapers = [
  '#6b8e9b',
  '#8a9a5b',
  '#c2b280',
  '#8b7d9b',
  '#3a3a3a',
  'repeating-linear-gradient(45deg, #7f9aa8 0 2px, #6b8795 2px 4px)',
  'conic-gradient(#9ab 25%, #89a 0 50%, #9ab 0 75%, #89a 0) 0 0 / 8px 8px',
  'radial-gradient(#556 1px, #99a 1px) 0 0 / 6px 6px',
];

/* files, stored in localStorage as { "Folder/name.txt": "contents" } */

const folders = ['Desktop', 'Documents', 'Downloads'];
let files = store.get('files', {
  'Documents/Notes.txt': 'Welcome to WebOS.\n\nWhatever you type here is saved in your browser.',
  'Documents/todo.md': '# To do\n- build a desktop\n- ship it',
  'Documents/budget.csv': 'item,cost\ncoffee,4\nbooks,25',
  'Desktop/Readme.txt': 'Double-click a file to open it.\nPress Ctrl+Space (or Cmd+Space) for Spotlight.',
});
const saveFiles = () => store.set('files', files);
const filesIn = folder => Object.keys(files).filter(p => p.startsWith(folder + '/')).map(p => p.slice(folder.length + 1)).sort();

function newFile(folder) {
  let name = (prompt('File name:', 'Untitled.txt') || '').trim().replace(/[\\/]/g, '-');
  if (!name) return;
  if (!name.includes('.')) name += '.txt';
  const path = `${folder}/${name}`;
  if (!(path in files)) { files[path] = ''; saveFiles(); }
  openApp('editor', path);
  renderFinders();
}

/* theme and wallpaper */

const desktop = $('#desktop');
let wallpaper = store.get('wallpaper', 0);
let autohide = store.get('autohide', false);

function applyWallpaper() { desktop.style.background = wallpapers[wallpaper]; }
function applyDock() { $('#dock').classList.toggle('autohide', autohide); }
function toggleDock() { autohide = !autohide; store.set('autohide', autohide); applyDock(); }

/* windows */

const wins = [];
let active = null;
let zIndex = 10;
let uid = 0;

function openApp(id, arg) {
  const app = apps[id];
  const existing = wins.find(w => w.id === id);
  if (existing && app.single !== false) { showWindow(existing); return existing; }

  const el = document.createElement('div');
  el.className = 'window';
  el.innerHTML = `
    <div class="titlebar">
      <button class="box close"></button>
      <div class="title">${app.title}</div>
      <button class="box min"></button><button class="box zoom"></button>
    </div>
    <div class="content"></div>
    <div class="grip"></div>`;

  const offset = (wins.length % 6) * 28;
  const width = Math.min(app.size[0], innerWidth - 20);
  const height = Math.min(app.size[1], innerHeight - 120);
  const left = Math.max(10, Math.min(100 + offset, innerWidth - width - 10));
  Object.assign(el.style, { width: width + 'px', height: height + 'px', left: left + 'px', top: 60 + offset + 'px' });
  desktop.append(el);

  const win = { uid: ++uid, id, el, title: app.title, minimized: false, content: $('.content', el) };
  win.setTitle = title => {
    win.title = title;
    $('.title', el).textContent = title;
    updateAppName();
  };
  wins.push(win);

  $('.close', el).onclick = () => closeWindow(win);
  $('.min', el).onclick = () => minimizeWindow(win);
  $('.zoom', el).onclick = () => el.classList.toggle('maximized');
  $('.titlebar', el).ondblclick = e => { if (!e.target.closest('.box')) el.classList.toggle('maximized'); };
  el.addEventListener('pointerdown', () => focusWindow(win));
  makeDraggable(el);
  makeResizable(el);

  app.open(win, arg);
  focusWindow(win);
  updateDock();
  return win;
}

function makeDraggable(el) {
  $('.titlebar', el).addEventListener('pointerdown', e => {
    if (e.target.closest('.box') || el.classList.contains('maximized')) return;
    const dx = e.clientX - el.offsetLeft;
    const dy = e.clientY - el.offsetTop;
    const move = ev => {
      el.style.left = ev.clientX - dx + 'px';
      el.style.top = Math.max(26, ev.clientY - dy) + 'px';
    };
    const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); };
    addEventListener('pointermove', move);
    addEventListener('pointerup', up);
  });
}

function makeResizable(el) {
  $('.grip', el).addEventListener('pointerdown', e => {
    e.stopPropagation();
    const startW = el.offsetWidth, startH = el.offsetHeight, x = e.clientX, y = e.clientY;
    const move = ev => {
      el.style.width = Math.max(260, startW + ev.clientX - x) + 'px';
      el.style.height = Math.max(150, startH + ev.clientY - y) + 'px';
    };
    const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); };
    addEventListener('pointermove', move);
    addEventListener('pointerup', up);
  });
}

function focusWindow(win) {
  active = win;
  win.el.style.zIndex = ++zIndex;
  wins.forEach(w => w.el.classList.toggle('active', w === win));
  updateAppName();
}

function showWindow(win) {
  win.minimized = false;
  win.el.classList.remove('minimized');
  focusWindow(win);
  updateDock();
}

function focusTopWindow() {
  const visible = wins.filter(w => !w.minimized);
  if (visible.length) focusWindow(visible.reduce((a, b) => (+a.el.style.zIndex > +b.el.style.zIndex ? a : b)));
  else { active = null; updateAppName(); }
}

function minimizeWindow(win) {
  win.minimized = true;
  win.el.classList.add('minimized');
  win.el.classList.remove('active');
  if (active === win) focusTopWindow();
  updateDock();
}

function closeWindow(win) {
  if (win.onclose) win.onclose();
  win.el.remove();
  wins.splice(wins.indexOf(win), 1);
  if (active === win) focusTopWindow();
  updateDock();
}

function updateAppName() {
  $('#appname').textContent = active ? apps[active.id].title : 'Finder';
}

/* dock */

const dock = $('#dock');
const dockApps = ['finder', 'browser', 'notes', 'calc', 'terminal', 'snake', 'settings'];

function dockButton(id, label, extra = '') {
  return `<button class="dock-item" ${extra}><span class="tile">${icons[id]}</span><span class="label">${label}</span></button>`;
}

function buildDock() {
  dock.innerHTML =
    dockApps.map(id => dockButton(id, apps[id].title, `data-app="${id}"`)).join('') +
    '<div class="sep"></div><span id="minimized" style="display:contents"></span>' +
    dockButton('trash', 'Trash', 'data-trash');
  updateDock();
}

function updateDock() {
  dock.querySelectorAll('[data-app]').forEach(b => b.classList.toggle('running', wins.some(w => w.id === b.dataset.app)));
  $('#minimized').innerHTML = wins.filter(w => w.minimized).map(w => dockButton(w.id, w.title, `data-uid="${w.uid}"`)).join('');
}

dock.addEventListener('click', e => {
  const item = e.target.closest('.dock-item');
  if (!item) return;
  if (item.dataset.uid) return showWindow(wins.find(w => w.uid == item.dataset.uid));
  if (item.hasAttribute('data-trash')) return;
  openApp(item.dataset.app);
});

/* menu bar */

const menuEl = $('#menu');
let openMenuName = null;

const menus = {
  apple: () => [
    ['About WebOS', () => openApp('about')],
    '-',
    ['System Settings…', () => openApp('settings')],
    ['Restart', () => location.reload()],
  ],
  app: () => [[`Quit ${active ? apps[active.id].title : ''}`, () => closeWindow(active), !active]],
  file: () => [
    ['New File', () => newFile('Documents')],
    ['Close Window', () => closeWindow(active), !active],
  ],
  view: () => [
    [autohide ? 'Always Show Dock' : 'Hide Dock', toggleDock],
  ],
  window: () => [
    ['Minimize', () => minimizeWindow(active), !active],
    ['Zoom', () => active.el.classList.toggle('maximized'), !active],
    '-',
    ...wins.map(w => [w.title, () => showWindow(w)]),
  ],
  help: () => [['Source on GitHub', () => window.open('https://github.com/yazhiniyanMS/Webos', '_blank', 'noopener')]],
};

function closeMenu() {
  menuEl.style.display = 'none';
  openMenuName = null;
  document.querySelectorAll('#menubar .open').forEach(b => b.classList.remove('open'));
}

function showMenu(items, x, y) {
  menuEl.innerHTML = items.map((item, i) =>
    item === '-' ? '<hr>' : `<div data-i="${i}" class="${item[2] ? 'disabled' : ''}">${escapeHtml(item[0])}</div>`).join('');
  menuEl.style.display = 'block';
  menuEl.style.left = Math.min(x, innerWidth - menuEl.offsetWidth - 6) + 'px';
  menuEl.style.top = y + 'px';
  menuEl.onclick = e => {
    const row = e.target.closest('[data-i]');
    if (!row) return;
    closeMenu();
    items[row.dataset.i][1]();
  };
}

document.querySelectorAll('[data-menu]').forEach(button => {
  button.addEventListener('click', () => {
    const name = button.dataset.menu;
    const wasOpen = openMenuName === name;
    closeMenu();
    if (wasOpen) return;
    button.classList.add('open');
    openMenuName = name;
    showMenu(menus[name](), button.getBoundingClientRect().left, 26);
  });
});

addEventListener('pointerdown', e => { if (!e.target.closest('#menu, #menubar')) closeMenu(); });

$('#logo').innerHTML = icons.logo;
$('#search').innerHTML = icons.search;
$('#search').onclick = () => openSpotlight();

function updateClock() {
  $('#clock').textContent = new Date().toLocaleString([], { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}
setInterval(updateClock, 1000);
updateClock();

/* calculator maths, used by the calculator, spotlight and terminal */

function calculate(text) {
  const s = text.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').replace(/\s/g, '');
  let i = 0;
  const fail = () => { throw new Error('Bad expression'); };
  const number = () => {
    const m = /^\d*\.?\d+/.exec(s.slice(i));
    if (!m) fail();
    i += m[0].length;
    return +m[0];
  };
  const factor = () => {
    if (s[i] === '-') { i++; return -factor(); }
    if (s[i] === '(') {
      i++;
      const v = sum();
      if (s[i++] !== ')') fail();
      return v;
    }
    return number();
  };
  const product = () => {
    let v = factor();
    while (s[i] === '*' || s[i] === '/') v = s[i++] === '*' ? v * factor() : v / factor();
    return v;
  };
  const sum = () => {
    let v = product();
    while (s[i] === '+' || s[i] === '-') v = s[i++] === '+' ? v + product() : v - product();
    return v;
  };
  const result = sum();
  if (i < s.length || !Number.isFinite(result)) fail();
  return Math.round(result * 1e10) / 1e10;
}

/* spotlight */

const spotlight = $('#spotlight');
const spotInput = $('input', spotlight);
const spotResults = $('.results', spotlight);
let spotItems = [];
let spotIndex = 0;

function openSpotlight() {
  closeMenu();
  spotlight.style.display = 'block';
  spotInput.value = '';
  renderSpotlight();
  spotInput.focus();
}

function closeSpotlight() { spotlight.style.display = 'none'; }

function renderSpotlight() {
  const q = spotInput.value.trim().toLowerCase();
  spotItems = [];
  if (/^[\d\s+\-*/().×÷−]+$/.test(q) && /[+\-*/×÷−]/.test(q)) {
    try { spotItems.push([`${q} = ${calculate(q)}`, 'Calculator', () => {}]); } catch { /* not a sum yet */ }
  }
  Object.keys(apps).filter(id => !apps[id].hidden && apps[id].title.toLowerCase().includes(q))
    .forEach(id => spotItems.push([apps[id].title, 'Application', () => openApp(id)]));
  if (q) {
    Object.keys(files).filter(p => p.split('/').pop().toLowerCase().includes(q)).slice(0, 5)
      .forEach(p => spotItems.push([p.split('/').pop(), p.split('/')[0], () => openApp('editor', p)]));
    spotItems.push([`Search the web for "${spotInput.value.trim()}"`, 'Browser', () => openApp('browser', spotInput.value.trim())]);
  }
  spotIndex = 0;
  paintSpotlight();
}

function paintSpotlight() {
  spotResults.innerHTML = spotItems.map((item, i) =>
    `<div class="row ${i === spotIndex ? 'selected' : ''}" data-i="${i}"><span>${escapeHtml(item[0])}</span><span>${escapeHtml(item[1])}</span></div>`).join('');
}

spotInput.addEventListener('input', renderSpotlight);
spotInput.addEventListener('keydown', e => {
  if (e.key === 'Escape') closeSpotlight();
  else if (e.key === 'Enter' && spotItems[spotIndex]) { closeSpotlight(); spotItems[spotIndex][2](); }
  else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    const step = e.key === 'ArrowDown' ? 1 : -1;
    spotIndex = (spotIndex + step + spotItems.length) % Math.max(spotItems.length, 1);
    paintSpotlight();
  }
});
spotResults.addEventListener('click', e => {
  const row = e.target.closest('.row');
  if (!row) return;
  closeSpotlight();
  spotItems[row.dataset.i][2]();
});
spotlight.addEventListener('pointerdown', e => { if (e.target === spotlight) closeSpotlight(); });

addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && e.code === 'Space') {
    e.preventDefault();
    spotlight.style.display === 'block' ? closeSpotlight() : openSpotlight();
  } else if (e.key === 'Escape') {
    closeMenu();
  } else if (active && active.onkey && !/INPUT|TEXTAREA/.test(e.target.tagName)) {
    active.onkey(e);
  }
});

/* apps */

const finders = [];
const renderFinders = () => finders.forEach(render => render());

function openFinder(win) {
  let folder = 'Documents';
  let selected = null;
  win.content.innerHTML = `
    <div class="finder">
      <div class="toolbar"><div class="tabs"></div><span class="spacer"></span><button class="button new">New File</button><button class="button delete">Delete</button></div>
      <div class="row head"><span></span><span>Name</span><span>Kind</span><span>Size</span></div>
      <div class="list"></div>
      <div class="status"></div>
    </div>`;
  const tabs = $('.tabs', win.content);
  const list = $('.list', win.content);
  const places = [...folders, 'Applications'];

  const kind = name => (name.includes('.') ? name.split('.').pop().toUpperCase() + ' document' : 'Document');

  function render() {
    tabs.innerHTML = places.map(p => `<button class="${p === folder ? 'selected' : ''}" data-folder="${p}">${p}</button>`).join('');
    const isApps = folder === 'Applications';
    $('.new', win.content).style.display = $('.delete', win.content).style.display = isApps ? 'none' : '';
    $('.delete', win.content).disabled = !selected;

    let rows;
    if (isApps) {
      rows = Object.keys(apps).filter(id => !apps[id].hidden)
        .map(id => `<div class="row" data-app="${id}">${icons[id]}<span>${apps[id].title}</span><span>Application</span><span>-</span></div>`);
    } else {
      rows = filesIn(folder).map(n => {
        const path = folder + '/' + n;
        return `<div class="row ${selected === path ? 'selected' : ''}" data-path="${escapeHtml(path)}">${icons.file}<span>${escapeHtml(n)}</span><span>${kind(n)}</span><span>${files[path].length} B</span></div>`;
      });
    }
    list.innerHTML = rows.join('') || '<div class="empty">This folder is empty</div>';
    $('.status', win.content).textContent = `${rows.length} item${rows.length === 1 ? '' : 's'}`;
  }

  tabs.onclick = e => {
    const button = e.target.closest('[data-folder]');
    if (button) { folder = button.dataset.folder; selected = null; render(); }
  };
  list.onclick = e => {
    const row = e.target.closest('[data-path]');
    selected = row ? row.dataset.path : null;
    render();
  };
  list.ondblclick = e => {
    const row = e.target.closest('.row');
    if (!row) return;
    if (row.dataset.app) openApp(row.dataset.app);
    else openApp('editor', row.dataset.path);
  };
  $('.new', win.content).onclick = () => newFile(folder);
  $('.delete', win.content).onclick = () => {
    if (!selected) return;
    delete files[selected];
    selected = null;
    saveFiles();
    renderFinders();
  };

  finders.push(render);
  win.onclose = () => finders.splice(finders.indexOf(render), 1);
  render();
}

function openEditor(win, path) {
  win.setTitle(path.split('/').pop());
  win.content.innerHTML = '<div class="editor"><textarea spellcheck="false" placeholder="Start typing…"></textarea><div class="status"></div></div>';
  const area = $('textarea', win.content);
  const status = $('.status', win.content);
  area.value = files[path] ?? '';
  const count = () => {
    const words = area.value.trim() ? area.value.trim().split(/\s+/).length : 0;
    status.textContent = `${words} words, ${area.value.length} characters`;
  };
  area.addEventListener('input', () => { files[path] = area.value; saveFiles(); count(); });
  count();
  area.focus();
}

function openCalculator(win) {
  let expr = '';
  let justEvaluated = false;
  const keys = ['C', '⌫', '%', '÷', '7', '8', '9', '×', '4', '5', '6', '−', '1', '2', '3', '+', '±', '0', '.', '='];
  const kind = k => ('C⌫%±'.includes(k) ? 'fn' : '÷×−+='.includes(k) ? 'op' : '');
  win.content.innerHTML = '<div class="calc"><div class="display">0</div>' +
    keys.map(k => `<button class="${kind(k)}" data-k="${k}">${k}</button>`).join('') + '</div>';
  const display = $('.display', win.content);

  const show = () => { display.textContent = (expr || '0').replace(/\*/g, '×').replace(/\//g, '÷').replace(/-/g, '−'); };
  const toOp = { '÷': '/', '×': '*', '−': '-' };

  function press(k) {
    if (/[\d.]/.test(k)) {
      if (justEvaluated) expr = '';
      justEvaluated = false;
      expr += k;
    } else if ('÷×−+'.includes(k)) {
      justEvaluated = false;
      const op = toOp[k] || k;
      if (!expr) { if (op === '-') expr = '-'; }
      else if ('+-*/'.includes(expr.slice(-1))) expr = expr.slice(0, -1) + op;
      else expr += op;
    } else if (k === '=') {
      try { expr = String(calculate(expr)); justEvaluated = true; }
      catch { expr = ''; display.textContent = 'Error'; return; }
    } else if (k === 'C') expr = '';
    else if (k === '⌫') expr = expr.slice(0, -1);
    else if (k === '±') expr = expr.startsWith('-') ? expr.slice(1) : expr && '-' + expr;
    else if (k === '%') { try { expr = String(calculate(expr) / 100); justEvaluated = true; } catch { return; } }
    show();
  }

  win.content.onclick = e => { const b = e.target.closest('[data-k]'); if (b) press(b.dataset.k); };
  win.onkey = e => {
    const k = e.key === 'Enter' ? '=' : e.key === 'Backspace' ? '⌫' : e.key === 'Escape' ? 'C' : e.key === '*' ? '×' : e.key === '/' ? '÷' : e.key === '-' ? '−' : e.key;
    if (keys.includes(k)) { e.preventDefault(); press(k); }
  };
}

function openTerminal(win) {
  win.content.innerHTML = '<div class="terminal"><div class="out"></div><div class="prompt-line"><span class="ps"></span><input spellcheck="false" autocomplete="off" autocapitalize="off"></div></div>';
  const term = $('.terminal', win.content);
  const out = $('.out', term);
  const input = $('input', term);
  const ps = $('.ps', term);
  let cwd = '';
  const history = [];
  let h = 0;

  const prompt = () => { ps.textContent = `guest@webos ${cwd ? '~/' + cwd : '~'} % `; };
  const print = (text, cls = '') => {
    const line = document.createElement('div');
    line.className = cls;
    line.textContent = text;
    out.append(line);
    term.scrollTop = term.scrollHeight;
  };
  const path = name => (cwd ? cwd + '/' + name : name);
  const needFolder = () => { if (!cwd) print('cd into Desktop, Documents or Downloads first', 'error'); return !cwd; };

  const commands = {
    help: () => print('help  ls  cd <dir>  cat <file>  touch <file>  rm <file>  echo <text> [> file]  open <app|file>  calc <expr>  date  clear'),
    ls: () => print(cwd ? filesIn(cwd).join('  ') || '(empty)' : folders.join('  ')),
    cd: ([dir = '']) => {
      if (!dir || dir === '..' || dir === '~') cwd = '';
      else if (!cwd && folders.includes(dir)) cwd = dir;
      else print(`cd: no such directory: ${dir}`, 'error');
    },
    cat: ([name = '']) => { if (!needFolder()) path(name) in files ? print(files[path(name)]) : print(`cat: ${name}: no such file`, 'error'); },
    touch: ([name]) => { if (name && !needFolder() && !(path(name) in files)) { files[path(name)] = ''; saveFiles(); renderFinders(); } },
    rm: ([name = '']) => {
      if (needFolder()) return;
      if (path(name) in files) { delete files[path(name)]; saveFiles(); renderFinders(); }
      else print(`rm: ${name}: no such file`, 'error');
    },
    echo: args => {
      const i = args.indexOf('>');
      if (i < 0) return print(args.join(' '));
      if (needFolder() || !args[i + 1]) return;
      files[path(args[i + 1])] = args.slice(0, i).join(' ') + '\n';
      saveFiles();
      renderFinders();
    },
    open: ([name = '']) => {
      if (apps[name] && !apps[name].hidden) openApp(name);
      else if (cwd && path(name) in files) openApp('editor', path(name));
      else print(`open: can't find "${name}"`, 'error');
    },
    calc: args => { try { print(String(calculate(args.join(' ')))); } catch (err) { print(err.message, 'error'); } },
    date: () => print(new Date().toString()),
    clear: () => { out.innerHTML = ''; },
  };

  input.addEventListener('keydown', e => {
    if (e.key === 'ArrowUp' && history.length) { h = Math.max(0, h - 1); input.value = history[h]; e.preventDefault(); }
    else if (e.key === 'ArrowDown') { h = Math.min(history.length, h + 1); input.value = history[h] || ''; e.preventDefault(); }
    else if (e.key === 'Enter') {
      const line = input.value.trim();
      input.value = '';
      print(ps.textContent + line);
      if (line) {
        history.push(line);
        h = history.length;
        const [name, ...args] = line.split(/\s+/);
        if (Object.hasOwn(commands, name)) commands[name](args);
        else print(`command not found: ${name}`, 'error');
      }
      prompt();
    }
  });

  term.onclick = () => input.focus();
  print("WebOS terminal. Type 'help' for commands.");
  prompt();
  input.focus();
}

function openBrowser(win, query) {
  const home = 'https://en.wikipedia.org/wiki/MacOS';
  win.content.innerHTML = '<div class="browser"><div class="bar"><button class="button reload">Reload</button><input class="field" placeholder="Search or enter a URL"></div><iframe sandbox="allow-scripts allow-same-origin allow-forms allow-popups" referrerpolicy="no-referrer"></iframe></div>';
  const input = $('input', win.content);
  const frame = $('iframe', win.content);

  function go(text) {
    text = text.trim();
    if (!text) return;
    const url = /^https?:\/\//i.test(text) ? text
      : /^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(text) ? 'https://' + text
      : 'https://en.wikipedia.org/w/index.php?search=' + encodeURIComponent(text);
    input.value = url;
    frame.src = url;
  }

  input.addEventListener('keydown', e => { if (e.key === 'Enter') go(input.value); });
  $('.reload', win.content).onclick = () => { frame.src = frame.src; };
  go(query || home);
}

function openSnake(win) {
  const size = 20, cell = 18;
  win.content.innerHTML = `<div class="snake"><div class="score"></div><canvas width="${size * cell}" height="${size * cell}"></canvas><div>Arrow keys to move, space to pause</div></div>`;
  const canvas = $('canvas', win.content);
  const ctx = canvas.getContext('2d');
  const scoreEl = $('.score', win.content);
  let snake, dir, nextDir, food, score, best = store.get('snakeBest', 0), over, paused, timer;

  function reset() {
    snake = [[10, 10], [9, 10], [8, 10]];
    dir = nextDir = [1, 0];
    score = 0;
    over = paused = false;
    placeFood();
    draw();
  }

  function placeFood() {
    do { food = [Math.floor(Math.random() * size), Math.floor(Math.random() * size)]; }
    while (snake.some(([x, y]) => x === food[0] && y === food[1]));
  }

  function step() {
    if (win.minimized || over || paused) return;
    dir = nextDir;
    const head = [(snake[0][0] + dir[0] + size) % size, (snake[0][1] + dir[1] + size) % size];
    if (snake.some(([x, y]) => x === head[0] && y === head[1])) { over = true; draw(); return; }
    snake.unshift(head);
    if (head[0] === food[0] && head[1] === food[1]) {
      score++;
      if (score > best) { best = score; store.set('snakeBest', best); }
      placeFood();
    } else snake.pop();
    draw();
  }

  function draw() {
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 2;
    ctx.strokeRect(food[0] * cell + 3, food[1] * cell + 3, cell - 6, cell - 6);
    ctx.fillStyle = '#000';
    snake.forEach(([x, y]) => ctx.fillRect(x * cell + 1, y * cell + 1, cell - 2, cell - 2));
    scoreEl.textContent = over ? `Game over. Score ${score}. Press space.` : `Score ${score}   Best ${best}`;
  }

  function loop() {
    step();
    timer = setTimeout(loop, Math.max(60, 130 - score * 3));
  }

  win.onkey = e => {
    const moves = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
    const move = moves[e.key];
    if (move) {
      e.preventDefault();
      if (move[0] !== -dir[0] || move[1] !== -dir[1]) nextDir = move;
    } else if (e.key === ' ') {
      e.preventDefault();
      if (over) reset(); else paused = !paused;
    }
  };
  win.onclose = () => clearTimeout(timer);
  reset();
  loop();
}

function openSettings(win) {
  win.content.innerHTML = `
    <div class="settings">
      <section><h3>Desktop Picture</h3><div class="wallpapers"></div></section>
      <section><h3>Dock</h3><label><input type="checkbox" class="autohide"> Hide automatically</label></section>
      <section><h3>Data</h3><button class="button reset">Reset WebOS…</button></section>
    </div>`;
  const grid = $('.wallpapers', win.content);
  $('.autohide', win.content).checked = autohide;
  $('.autohide', win.content).onchange = toggleDock;

  const paint = () => {
    grid.innerHTML = wallpapers.map((w, i) => `<button class="${i === wallpaper ? 'selected' : ''}" data-i="${i}" style="background:${w}"></button>`).join('');
  };
  grid.onclick = e => {
    const b = e.target.closest('[data-i]');
    if (!b) return;
    wallpaper = +b.dataset.i;
    store.set('wallpaper', wallpaper);
    applyWallpaper();
    paint();
  };
  $('.reset', win.content).onclick = () => {
    if (confirm('Erase all WebOS files and settings in this browser?')) { localStorage.clear(); location.reload(); }
  };
  paint();
}

function openAbout(win) {
  win.content.innerHTML = `<div class="about">${icons.logo}<h2>WebOS</h2><p>Version 5.0</p><p>A desktop that runs in your browser.</p></div>`;
}

const apps = {
  finder: { title: 'Finder', size: [640, 400], open: openFinder },
  browser: { title: 'Browser', size: [760, 480], open: openBrowser },
  notes: { title: 'Notes', size: [440, 360], open: win => openEditor(win, 'Documents/Notes.txt') },
  calc: { title: 'Calculator', size: [260, 380], open: openCalculator },
  terminal: { title: 'Terminal', size: [560, 340], single: false, open: openTerminal },
  snake: { title: 'Snake', size: [380, 460], open: openSnake },
  settings: { title: 'Settings', size: [440, 420], open: openSettings },
  editor: { title: 'TextEdit', size: [440, 360], single: false, hidden: true, open: openEditor },
  about: { title: 'About WebOS', size: [320, 260], hidden: true, open: openAbout },
};

applyWallpaper();
applyDock();
buildDock();
openApp('finder');
