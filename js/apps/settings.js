'use strict';

os.apps.settings = {
  title: 'Settings',
  size: [460, 440],
  min: [380, 300],

  open(win) {
    function render() {
      win.content.innerHTML = `
        <div class="settings">
          <section>
            <h3>Appearance</h3>
            <div class="segmented" role="radiogroup" aria-label="Appearance">
              ${['system', 'light', 'dark'].map(t => `<button role="radio" aria-checked="${prefs.theme === t}" data-theme="${t}">${t[0].toUpperCase() + t.slice(1)}</button>`).join('')}
            </div>
          </section>
          <section>
            <h3>Wallpaper</h3>
            <div class="swatches">
              ${WALLPAPERS.map((w, i) => `<button class="swatch" role="radio" aria-checked="${prefs.wallpaper === i}" aria-label="${w.name}" data-wp="${i}" style="background-color:${w.color};background-image:${w.image}"></button>`).join('')}
            </div>
          </section>
          <section>
            <h3>Dock</h3>
            <label class="field"><span>Icon size</span><input type="range" min="32" max="64" step="2" value="${prefs.dockSize}" data-size><output>${prefs.dockSize}</output></label>
            <label class="field check"><input type="checkbox" data-hide ${prefs.dockHide ? 'checked' : ''}><span>Hide automatically</span></label>
          </section>
          <section>
            <h3>Data</h3>
            <p class="muted">Files and settings are stored in this browser only.</p>
            <button class="button danger" data-reset>Reset WebOS…</button>
          </section>
        </div>`;
    }
    render();
    win.content.addEventListener('click', e => {
      const t = e.target.closest('[data-theme]'), w = e.target.closest('[data-wp]');
      if (t) { prefs.set('theme', t.dataset.theme); render(); }
      else if (w) { prefs.set('wallpaper', +w.dataset.wp); render(); }
      else if (e.target.closest('[data-reset]')) {
        const b = e.target.closest('[data-reset]');
        if (b.dataset.armed) { Object.keys(localStorage).filter(k => k.startsWith('webos.')).forEach(k => localStorage.removeItem(k)); location.reload(); }
        else { b.dataset.armed = 1; b.textContent = 'Click again to erase everything'; setTimeout(() => { b.dataset.armed = ''; b.textContent = 'Reset WebOS…'; }, 3000); }
      }
    });
    win.content.addEventListener('input', e => {
      if (e.target.matches('[data-size]')) { prefs.set('dockSize', +e.target.value); e.target.nextElementSibling.textContent = e.target.value; }
    });
    win.content.addEventListener('change', e => { if (e.target.matches('[data-hide]')) prefs.set('dockHide', e.target.checked); });
  },
};

os.apps.about = {
  title: 'About WebOS',
  size: [300, 230],
  resizable: false,
  hidden: true,
  open(win) {
    win.content.innerHTML = `<div class="about"><div class="about-logo">${glyph('logo')}</div><h1>WebOS</h1><p>Version 6.0</p><p class="muted">A desktop that runs in a browser tab.<br>No dependencies, no build step.</p></div>`;
  },
};
