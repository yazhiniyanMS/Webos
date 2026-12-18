'use strict';

/*
 * Window manager. `list` is ordered back to front, so z-index is just the
 * position in the list and the active window is the last one that isn't minimized.
 */

const wm = {
  list: [],
  nextId: 1,
  opened: 0,
  onchange: () => {},

  get active() {
    for (let i = this.list.length - 1; i >= 0; i--) if (!this.list[i].minimized) return this.list[i];
    return null;
  },

  open(appId, arg) {
    const app = os.apps[appId];
    if (!app) return null;
    if (app.single !== false) {
      const existing = this.list.find(w => w.appId === appId);
      if (existing) { this.focus(existing); return existing; }
    }
    const win = this.create(appId, app);
    app.open(win, arg);
    this.focus(win);
    return win;
  },

  create(appId, app) {
    const size = app.size || [560, 400];
    const min = app.min || [280, 160];
    const area = { w: innerWidth, h: innerHeight - os.bar };
    const w = Math.min(size[0], area.w - 24);
    const h = Math.min(size[1], area.h - 100);
    const step = (this.opened++ % 8) * 26;
    const x = Math.max(8, Math.round((area.w - w) / 2) - 60 + step);
    const y = Math.max(os.bar + 8, Math.round((area.h - h) / 3) + os.bar + step);

    const el = document.createElement('section');
    el.className = 'window' + (app.chrome === 'overlay' ? ' overlay' : '');
    el.dataset.app = appId;
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', app.title);
    el.innerHTML = `
      <header class="titlebar">
        <div class="traffic">
          <button class="tl close" aria-label="Close"></button>
          <button class="tl minimize" aria-label="Minimize"></button>
          <button class="tl zoom" aria-label="Zoom"${app.resizable === false ? ' disabled' : ''}></button>
        </div>
        <h2 class="window-title"></h2>
      </header>
      <div class="content"></div>
      ${app.resizable === false ? '' : ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'].map(d => `<i class="edge edge-${d}" data-edge="${d}"></i>`).join('')}`;

    const win = {
      uid: this.nextId++,
      appId,
      app,
      el,
      content: $('.content', el),
      title: app.title,
      minimized: false,
      maximized: false,
      min,
      bounds: { x, y, w, h },
    };
    win.setTitle = title => { win.title = title; $('.window-title', el).textContent = title; el.setAttribute('aria-label', title); this.onchange(); };
    $('.window-title', el).textContent = app.title;

    this.place(win);
    this.list.push(win);
    $('#desktop').append(el);

    $('.close', el).onclick = () => this.close(win);
    $('.minimize', el).onclick = () => this.minimize(win);
    $('.zoom', el).onclick = () => this.toggleZoom(win);
    $('.titlebar', el).addEventListener('dblclick', e => { if (!e.target.closest('.tl')) this.toggleZoom(win); });
    el.addEventListener('pointerdown', () => { if (this.active !== win) this.focus(win); }, true);
    this.enableDrag(win);
    this.enableResize(win);

    if (innerWidth < 640 && app.resizable !== false) win.maximized = true;
    return win;
  },

  place(win) {
    const b = win.bounds;
    Object.assign(win.el.style, { left: b.x + 'px', top: b.y + 'px', width: b.w + 'px', height: b.h + 'px' });
  },

  focus(win) {
    win.minimized = false;
    this.list.splice(this.list.indexOf(win), 1);
    this.list.push(win);
    this.sync();
  },

  minimize(win) { win.minimized = true; this.sync(); },

  toggleZoom(win) {
    if (win.app.resizable === false) return;
    win.maximized = !win.maximized;
    this.sync();
  },

  close(win) {
    if (win.onclose) win.onclose();
    win.el.remove();
    this.list.splice(this.list.indexOf(win), 1);
    this.sync();
  },

  closeAll() { [...this.list].forEach(w => this.close(w)); },

  cycle() {
    const visible = this.list.filter(w => !w.minimized);
    if (visible.length > 1) this.focus(visible[0]);
  },

  sync() {
    const active = this.active;
    this.list.forEach((w, i) => {
      w.el.style.zIndex = 10 + i;
      w.el.classList.toggle('active', w === active);
      w.el.classList.toggle('minimized', w.minimized);
      w.el.classList.toggle('maximized', w.maximized);
    });
    this.onchange();
  },

  enableDrag(win) {
    const bar = $('.titlebar', win.el);
    bar.addEventListener('pointerdown', e => {
      if (e.button !== 0 || e.target.closest('.tl') || win.maximized) return;
      const start = { x: e.clientX, y: e.clientY, bx: win.bounds.x, by: win.bounds.y };
      bar.setPointerCapture(e.pointerId);
      win.el.classList.add('moving');
      const move = ev => {
        const b = win.bounds;
        b.x = Math.min(Math.max(start.bx + ev.clientX - start.x, 80 - b.w), innerWidth - 80);
        b.y = Math.min(Math.max(start.by + ev.clientY - start.y, os.bar), innerHeight - 40);
        this.place(win);
      };
      const end = () => {
        bar.removeEventListener('pointermove', move);
        bar.removeEventListener('pointerup', end);
        bar.removeEventListener('pointercancel', end);
        win.el.classList.remove('moving');
      };
      bar.addEventListener('pointermove', move);
      bar.addEventListener('pointerup', end);
      bar.addEventListener('pointercancel', end);
    });
  },

  enableResize(win) {
    $$('.edge', win.el).forEach(handle => {
      handle.addEventListener('pointerdown', e => {
        if (e.button !== 0 || win.maximized) return;
        e.stopPropagation();
        const dir = handle.dataset.edge;
        const start = { ...win.bounds, px: e.clientX, py: e.clientY };
        handle.setPointerCapture(e.pointerId);
        win.el.classList.add('moving');
        const move = ev => {
          const dx = ev.clientX - start.px, dy = ev.clientY - start.py, b = win.bounds;
          if (dir.includes('e')) b.w = Math.min(Math.max(win.min[0], start.w + dx), innerWidth - start.x);
          if (dir.includes('s')) b.h = Math.min(Math.max(win.min[1], start.h + dy), innerHeight - start.y);
          if (dir.includes('w')) {
            const left = Math.max(0, start.x + dx);
            b.w = Math.max(win.min[0], start.x + start.w - left);
            b.x = start.x + start.w - b.w;
          }
          if (dir.includes('n')) {
            const top = Math.max(os.bar, start.y + dy);
            b.h = Math.max(win.min[1], start.y + start.h - top);
            b.y = start.y + start.h - b.h;
          }
          this.place(win);
        };
        const end = () => {
          handle.removeEventListener('pointermove', move);
          handle.removeEventListener('pointerup', end);
          handle.removeEventListener('pointercancel', end);
          win.el.classList.remove('moving');
        };
        handle.addEventListener('pointermove', move);
        handle.addEventListener('pointerup', end);
        handle.addEventListener('pointercancel', end);
      });
    });
  },

  /* keep windows reachable after the viewport shrinks */
  fit() {
    this.list.forEach(win => {
      const b = win.bounds;
      b.w = Math.min(b.w, innerWidth - 16);
      b.h = Math.min(b.h, innerHeight - os.bar - 8);
      b.x = Math.min(Math.max(b.x, 0), Math.max(0, innerWidth - b.w));
      b.y = Math.min(Math.max(b.y, os.bar), Math.max(os.bar, innerHeight - 60));
      this.place(win);
    });
  },
};

addEventListener('resize', () => wm.fit());
