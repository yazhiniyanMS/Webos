'use strict';

os.apps.finder = {
  title: 'Finder',
  size: [720, 440],
  min: [480, 260],

  open(win, folder = 'Documents') {
    const places = [
      ['Desktop', 'desktop'], ['Documents', 'file'], ['Downloads', 'downloads'], ['Applications', 'apps'],
    ];
    let selected = null;
    let renaming = null;
    let sort = { key: 'name', dir: 1 };
    const history = [folder];
    let at = 0;
    folder = history[0];

    win.content.innerHTML = `
      <div class="finder">
        <aside class="sidebar"></aside>
        <div class="finder-main">
          <div class="toolbar">
            <button class="icon-button back" aria-label="Back">${glyph('back')}</button>
            <button class="icon-button forward" aria-label="Forward">${glyph('forward')}</button>
            <h3 class="folder-name"></h3>
            <button class="button action"></button>
          </div>
          <div class="list-head">
            <button data-sort="name">Name</button><button data-sort="mtime">Date Modified</button>
            <button data-sort="size">Size</button><button data-sort="kind">Kind</button>
          </div>
          <div class="list" tabindex="0" role="listbox" aria-label="Files"></div>
          <footer class="statusbar"></footer>
        </div>
      </div>`;
    const sidebar = $('.sidebar', win.content);
    const list = $('.list', win.content);
    const action = $('.action', win.content);

    const entries = () => {
      if (folder === 'Applications') {
        return Object.keys(os.apps).filter(id => !os.apps[id].hidden).map(id => ({ id, name: os.apps[id].title, kind: 'Application', size: 0, mtime: 0 }));
      }
      return files.names(folder).map(name => {
        const path = `${folder}/${name}`;
        return { path, name, kind: kindOf(name), size: files.read(path).length, mtime: files.modified(path) };
      });
    };

    const sorted = () => entries().sort((a, b) => {
      const x = a[sort.key], y = b[sort.key];
      const cmp = typeof x === 'string' ? x.localeCompare(y, undefined, { numeric: true }) : x - y;
      return (cmp || a.name.localeCompare(b.name)) * sort.dir;
    });

    function render() {
      sidebar.innerHTML = '<div class="side-label">Favorites</div>' +
        places.map(([name, icon]) => `<button class="side-item ${name === folder ? 'selected' : ''}" data-folder="${name}">${glyph(icon)}${name}</button>`).join('') +
        '<div class="side-label">Locations</div>' +
        `<button class="side-item ${folder === 'Trash' ? 'selected' : ''}" data-folder="Trash">${glyph(files.count('Trash') ? 'trashFull' : 'trash')}Trash</button>`;
      $('.folder-name', win.content).textContent = folder;
      $('.back', win.content).disabled = at === 0;
      $('.forward', win.content).disabled = at === history.length - 1;
      $$('[data-sort]', win.content).forEach(b => {
        b.classList.toggle('sorted', b.dataset.sort === sort.key);
        b.dataset.dir = b.dataset.sort === sort.key ? (sort.dir > 0 ? '▲' : '▼') : '';
      });

      action.style.display = folder === 'Applications' ? 'none' : '';
      if (folder === 'Trash') { action.textContent = 'Empty Trash'; action.disabled = !files.count('Trash'); }
      else { action.textContent = 'New File'; action.disabled = false; }

      const rows = sorted();
      if (selected && !rows.some(r => (r.path || r.id) === selected)) selected = null;
      list.innerHTML = rows.length ? rows.map(r => {
        const key = r.path || r.id;
        const icon = r.id ? `<span class="mini-icon">${appIcon(r.id)}</span>` : `<span class="file-icon">${glyph('file')}</span>`;
        const label = renaming === key ? `<input class="rename" value="${esc(r.name)}" spellcheck="false">` : `<span class="label">${esc(r.name)}</span>`;
        return `<div class="row ${selected === key ? 'selected' : ''}" role="option" data-key="${esc(key)}">
          <span class="name">${icon}${label}</span>
          <span>${r.id ? '' : formatDate(r.mtime)}</span><span>${r.id ? '' : formatSize(r.size)}</span><span>${r.kind}</span></div>`;
      }).join('') : `<div class="empty">${folder === 'Trash' ? 'Trash is empty' : 'No files in ' + folder}</div>`;
      $('.statusbar', win.content).textContent = `${rows.length} ${rows.length === 1 ? 'item' : 'items'}${selected && !selected.startsWith('Applications') && files.has(selected) ? ' · 1 selected' : ''}`;

      const input = $('.rename', list);
      if (input) {
        input.focus();
        const dot = input.value.lastIndexOf('.');
        input.setSelectionRange(0, dot > 0 ? dot : input.value.length);
      }
    }

    function go(target, record = true) {
      if (record) { history.splice(at + 1); history.push(target); at = history.length - 1; }
      folder = target; selected = null; renaming = null;
      render();
    }

    function open(key) {
      if (folder === 'Applications') wm.open(key);
      else if (folder !== 'Trash') wm.open('editor', key);
    }

    function startRename(key) { if (folder !== 'Applications' && folder !== 'Trash') { selected = renaming = key; render(); } }

    function commitRename(save) {
      const input = $('.rename', list);
      if (!input || !renaming) return;
      const path = renaming;
      renaming = null;
      if (save) selected = files.rename(path, input.value) ; else render();
    }

    function remove(key) {
      if (folder === 'Applications' || !files.has(key)) return;
      if (folder === 'Trash') files.remove(key); else files.trash(key);
    }

    function contextMenu(e, key) {
      e.preventDefault();
      if (key) {
        selected = key; render();
        const inTrash = folder === 'Trash';
        os.showMenu([
          { label: 'Open', run: () => open(key), disabled: inTrash },
          { label: 'Rename', run: () => startRename(key), disabled: inTrash || folder === 'Applications' },
          '-',
          { label: inTrash ? 'Delete Permanently' : 'Move to Trash', run: () => remove(key), disabled: folder === 'Applications' },
        ], e.clientX, e.clientY);
      } else if (folder !== 'Applications' && folder !== 'Trash') {
        os.showMenu([{ label: 'New File', run: newFile }], e.clientX, e.clientY);
      }
    }

    function newFile() {
      const path = files.create(folder);
      selected = renaming = path;
    }

    sidebar.addEventListener('click', e => { const b = e.target.closest('[data-folder]'); if (b && b.dataset.folder !== folder) go(b.dataset.folder); });
    $('.back', win.content).onclick = () => { if (at > 0) go(history[--at], false); };
    $('.forward', win.content).onclick = () => { if (at < history.length - 1) go(history[++at], false); };
    action.onclick = () => { if (folder === 'Trash') files.emptyTrash(); else newFile(); };
    $('.list-head', win.content).addEventListener('click', e => {
      const b = e.target.closest('[data-sort]');
      if (!b) return;
      sort = { key: b.dataset.sort, dir: sort.key === b.dataset.sort ? -sort.dir : 1 };
      render();
    });

    list.addEventListener('click', e => {
      if (e.target.closest('.rename')) return;
      const row = e.target.closest('.row');
      selected = row ? row.dataset.key : null;
      render();
    });
    list.addEventListener('dblclick', e => { const row = e.target.closest('.row'); if (row) open(row.dataset.key); });
    list.addEventListener('contextmenu', e => { const row = e.target.closest('.row'); contextMenu(e, row && row.dataset.key); });
    list.addEventListener('focusout', e => { if (e.target.classList.contains('rename')) commitRename(true); });
    list.addEventListener('keydown', e => {
      if (e.target.classList.contains('rename')) {
        if (e.key === 'Enter') { e.preventDefault(); commitRename(true); list.focus(); }
        else if (e.key === 'Escape') { e.stopPropagation(); commitRename(false); list.focus(); }
        return;
      }
      const rows = sorted().map(r => r.path || r.id);
      const i = rows.indexOf(selected);
      if (e.key === 'ArrowDown') { selected = rows[Math.min(rows.length - 1, i + 1)] ?? rows[0]; render(); e.preventDefault(); }
      else if (e.key === 'ArrowUp') { selected = rows[Math.max(0, i - 1)] ?? rows[0]; render(); e.preventDefault(); }
      else if (e.key === 'Enter' && selected) open(selected);
      else if (e.key === 'F2' && selected) startRename(selected);
      else if ((e.key === 'Delete' || e.key === 'Backspace') && selected) remove(selected);
    });

    const unsubscribe = files.subscribe(event => {
      if (event && event.type === 'rename' && selected === event.from) selected = event.to;
      render();
    });
    win.onclose = unsubscribe;
    render();
  },
};
