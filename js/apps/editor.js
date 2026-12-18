'use strict';

function openDocument(win, path) {
  let current = path;
  win.setTitle(current.split('/').pop());
  win.content.innerHTML = `
    <div class="editor">
      <textarea spellcheck="false" aria-label="Document"></textarea>
      <footer class="statusbar"><span class="counts"></span><span class="state"></span></footer>
    </div>`;
  const area = $('textarea', win.content);
  const counts = $('.counts', win.content);
  const state = $('.state', win.content);
  area.value = files.read(current);

  const updateCounts = () => {
    const words = area.value.trim() ? area.value.trim().split(/\s+/).length : 0;
    counts.textContent = `${words} ${words === 1 ? 'word' : 'words'} · ${area.value.length} characters`;
  };

  let timer;
  area.addEventListener('input', () => {
    updateCounts();
    state.textContent = 'Editing…';
    clearTimeout(timer);
    timer = setTimeout(() => { files.write(current, area.value, { silent: true }); state.textContent = 'Saved'; }, 300);
  });

  const unsubscribe = files.subscribe(event => {
    if (!event) return;
    if (event.type === 'rename' && event.from === current) {
      current = event.to;
      win.setTitle(current.split('/').pop());
    } else if (event.type === 'trash' && event.path === current) {
      current = event.to;
      area.readOnly = true;
      state.textContent = 'In the Trash';
    } else if (event.type === 'remove' && !files.has(current)) {
      area.readOnly = true;
      state.textContent = 'Deleted';
    }
  });

  win.onclose = () => { clearTimeout(timer); if (!area.readOnly && files.has(current)) files.write(current, area.value, { silent: true }); unsubscribe(); };
  updateCounts();
  area.focus();
}

os.apps.editor = { title: 'TextEdit', size: [520, 400], min: [320, 200], single: false, hidden: true, open: openDocument };

os.apps.notes = {
  title: 'Notes',
  size: [480, 380],
  min: [320, 200],
  open(win) { openDocument(win, files.ensure('Documents/Notes.txt')); win.setTitle('Notes'); },
};
