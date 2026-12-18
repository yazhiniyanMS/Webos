'use strict';

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const store = {
  get(key, fallback) {
    try { return JSON.parse(localStorage.getItem('webos.' + key)) ?? fallback; }
    catch { return fallback; }
  },
  set(key, value) {
    try { localStorage.setItem('webos.' + key, JSON.stringify(value)); } catch { /* storage unavailable */ }
  },
};

/* The os object is the only shared global: app registry plus a few hooks. */
const os = { apps: {}, bar: 28 };

/* ---------- icons ---------- */

const GLYPHS = {
  finder: '<rect x="4" y="4.5" width="16" height="15" rx="3"/><path d="M12 4.5v15M8.2 9.5v2M15.8 9.5v2M8.5 15c1.8 1.4 5.2 1.4 7 0"/>',
  browser: '<circle cx="12" cy="12" r="8"/><path d="M15.4 8.6l-1.8 5-5 1.8 1.8-5z"/>',
  notes: '<path d="M7 4h10a1.5 1.5 0 011.5 1.5v13A1.5 1.5 0 0117 20H7a1.5 1.5 0 01-1.5-1.5v-13A1.5 1.5 0 017 4z"/><path d="M9 9h6M9 12.5h6M9 16h3"/>',
  editor: '<path d="M5 19l.8-3.6L15.5 5.7a1.8 1.8 0 012.6 0l.2.2a1.8 1.8 0 010 2.6L8.6 18.2z"/><path d="M13.5 7.7l2.8 2.8"/>',
  calc: '<rect x="5.5" y="4" width="13" height="16" rx="2.5"/><path d="M8.5 8h7M9 12h.01M12 12h.01M15 12h.01M9 16h.01M12 16h.01M15 16h.01"/>',
  terminal: '<path d="M6 8.5l3.5 3.5L6 15.5M12.5 16H18"/>',
  snake: '<path d="M4.5 15.5c2.6 0 2.6-4.5 5.2-4.5s2.6 4.5 5.2 4.5c1.6 0 2.3-1.6 3.1-3"/><circle cx="18.7" cy="11.2" r=".6"/>',
  settings: '<circle cx="12" cy="12" r="2.8"/><path d="M12 4v2.6M12 17.4V20M4 12h2.6M17.4 12H20M6.3 6.3l1.8 1.8M15.9 15.9l1.8 1.8M17.7 6.3l-1.8 1.8M8.1 15.9l-1.8 1.8"/>',
  about: '<circle cx="12" cy="12" r="8"/><path d="M12 11v5M12 8v.01"/>',
  trash: '<path d="M5 7.5h14M9.5 7.5V5.5h5v2M7 7.5l.9 11h8.2l.9-11"/>',
  trashFull: '<path d="M5 7.5h14M9.5 7.5V5.5h5v2M7 7.5l.9 11h8.2l.9-11M10 11v4.5M14 11v4.5"/>',
  search: '<circle cx="11" cy="11" r="5.5"/><path d="M15.2 15.2L19 19"/>',
  file: '<path d="M7 3.5h6.5L18 8v12.5H7z"/><path d="M13.5 3.5V8H18"/>',
  desktop: '<rect x="4" y="5" width="16" height="11" rx="1.5"/><path d="M9 20h6M12 16v4"/>',
  downloads: '<path d="M12 4.5v10M7.8 10.5l4.2 4.2 4.2-4.2M5.5 19h13"/>',
  apps: '<rect x="4.5" y="4.5" width="6" height="6" rx="1.2"/><rect x="13.5" y="4.5" width="6" height="6" rx="1.2"/><rect x="4.5" y="13.5" width="6" height="6" rx="1.2"/><rect x="13.5" y="13.5" width="6" height="6" rx="1.2"/>',
  back: '<path d="M14.5 6l-6 6 6 6"/>',
  forward: '<path d="M9.5 6l6 6-6 6"/>',
  reload: '<path d="M18.5 12a6.5 6.5 0 11-2-4.7M18.5 5v3.5H15"/>',
  logo: '<path d="M12 3l7.5 4.3v8.4L12 20l-7.5-4.3V7.3z"/>',
};

const glyph = name => `<svg class="glyph" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${GLYPHS[name] || ''}</svg>`;

const TILE_COLORS = {
  finder: '#2f6fe0', browser: '#1c8f80', notes: '#c98a14', editor: '#c98a14', calc: '#4a4a50',
  terminal: '#1f1f22', snake: '#3a8f55', settings: '#7b7b82', trash: '#7b7b82', about: '#2f6fe0',
};
const appIcon = id => `<span class="app-icon" style="--tile:${TILE_COLORS[id] || '#777'}">${glyph(id)}</span>`;

/* ---------- files ---------- */

const FOLDERS = ['Desktop', 'Documents', 'Downloads'];

const files = {
  data: store.get('files', {
    'Documents/Notes.txt': [
      'Keyboard shortcuts',
      '',
      'Ctrl+Space or Alt+Space   Search',
      'Alt+W                     Close window',
      'Alt+M                     Minimize window',
      'Alt+`                     Switch window',
      'Alt+Enter                 Zoom window',
      'Esc                       Close menu or search',
    ].join('\n'),
  }),
  meta: store.get('meta', {}),
  subscribers: [],

  subscribe(fn) { this.subscribers.push(fn); return () => this.subscribers.splice(this.subscribers.indexOf(fn), 1); },
  emit(event) { this.subscribers.slice().forEach(fn => fn(event)); },
  save(event) {
    store.set('files', this.data);
    store.set('meta', this.meta);
    this.emit(event);
  },

  has(path) { return path in this.data; },
  read(path) { return this.data[path] ?? ''; },
  names(folder) { return Object.keys(this.data).filter(p => p.startsWith(folder + '/')).map(p => p.slice(folder.length + 1)); },
  count(folder) { return this.names(folder).length; },
  modified(path) { return this.meta[path] || 0; },

  write(path, text, { silent = false } = {}) {
    this.data[path] = text;
    this.meta[path] = Date.now();
    if (silent) { store.set('files', this.data); store.set('meta', this.meta); } else this.save({ type: 'write', path });
  },

  unique(folder, name) {
    if (!this.has(`${folder}/${name}`)) return name;
    const dot = name.lastIndexOf('.');
    const stem = dot > 0 ? name.slice(0, dot) : name;
    const ext = dot > 0 ? name.slice(dot) : '';
    let n = 2;
    while (this.has(`${folder}/${stem} ${n}${ext}`)) n++;
    return `${stem} ${n}${ext}`;
  },

  create(folder, name = 'Untitled.txt') {
    const path = `${folder}/${this.unique(folder, name)}`;
    this.data[path] = '';
    this.meta[path] = Date.now();
    this.save({ type: 'create', path });
    return path;
  },

  ensure(path) { if (!this.has(path)) { this.data[path] = ''; this.meta[path] = Date.now(); this.save({ type: 'create', path }); } return path; },

  move(from, to) {
    this.data[to] = this.data[from];
    this.meta[to] = this.meta[from] || Date.now();
    delete this.data[from];
    delete this.meta[from];
  },

  rename(path, newName) {
    const folder = path.split('/')[0];
    newName = newName.trim().replace(/[\\/]/g, '-');
    if (!newName || newName === path.split('/').pop()) return path;
    const to = `${folder}/${this.unique(folder, newName)}`;
    this.move(path, to);
    this.save({ type: 'rename', from: path, to });
    return to;
  },

  trash(path) {
    const name = path.split('/').pop();
    const to = `Trash/${this.unique('Trash', name)}`;
    this.move(path, to);
    this.save({ type: 'trash', path, to });
    return to;
  },

  remove(path) { delete this.data[path]; delete this.meta[path]; this.save({ type: 'remove', path }); },
  emptyTrash() { this.names('Trash').forEach(n => { delete this.data['Trash/' + n]; delete this.meta['Trash/' + n]; }); this.save({ type: 'remove' }); },
};

const kindOf = name => {
  const ext = name.includes('.') ? name.split('.').pop().toLowerCase() : '';
  return { txt: 'Plain Text', md: 'Markdown', csv: 'CSV Document', json: 'JSON', html: 'HTML', js: 'JavaScript', css: 'Stylesheet' }[ext] || 'Document';
};
const formatSize = n => (n < 1000 ? `${n} bytes` : `${(n / 1000).toFixed(n < 10000 ? 1 : 0)} KB`);
const formatDate = t => (t ? new Date(t).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '–');

/* ---------- preferences ---------- */

const contour = (color, opacity) => {
  const rings = Array.from({ length: 16 }, (_, i) => {
    const r = 70 + i * 62;
    return `<ellipse cx="1180" cy="280" rx="${r * 1.25}" ry="${r}" transform="rotate(-14 1180 280)"/>`;
  }).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice"><g fill="none" stroke="${color}" stroke-opacity="${opacity}" stroke-width="1.2">${rings}</g></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
};

const WALLPAPERS = [
  { name: 'Slate', color: '#44505c', image: contour('#fff', .07) },
  { name: 'Moss', color: '#4b5844', image: contour('#fff', .07) },
  { name: 'Sand', color: '#b8ab92', image: contour('#000', .08) },
  { name: 'Clay', color: '#86584a', image: contour('#fff', .08) },
  { name: 'Ink', color: '#1b1d22', image: contour('#fff', .06) },
  { name: 'Grey', color: '#9a9aa0', image: 'none' },
];

const prefs = {
  theme: store.get('theme', 'system'),
  wallpaper: store.get('wallpaper', 0),
  dockHide: store.get('dockHide', false),
  dockSize: store.get('dockSize', 44),

  set(key, value) { this[key] = value; store.set(key, value); this.apply(); },

  apply() {
    const dark = this.theme === 'dark' || (this.theme === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    const wp = WALLPAPERS[this.wallpaper] || WALLPAPERS[0];
    const desktop = $('#desktop');
    desktop.style.backgroundColor = wp.color;
    desktop.style.backgroundImage = wp.image;
    document.body.classList.toggle('dock-hidden', this.dockHide);
    document.documentElement.style.setProperty('--dock-icon', this.dockSize + 'px');
  },
};
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => prefs.apply());

/* ---------- arithmetic, shared by search and the terminal ---------- */

function evaluate(text) {
  const s = text.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').replace(/\s/g, '');
  let i = 0;
  const fail = () => { throw new Error('Not a valid expression'); };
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
