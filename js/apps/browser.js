'use strict';

os.apps.browser = {
  title: 'Browser',
  size: [820, 520],
  min: [420, 260],

  open(win, query) {
    const home = 'https://en.wikipedia.org/wiki/Special:Random';
    win.content.innerHTML = `
      <div class="browser">
        <div class="toolbar">
          <button class="icon-button reload" aria-label="Reload">${glyph('reload')}</button>
          <input class="address" type="text" placeholder="Search Wikipedia or enter an address" spellcheck="false" aria-label="Address">
          <a class="button external" target="_blank" rel="noopener" aria-disabled="true">Open in tab</a>
        </div>
        <iframe title="Page" sandbox="allow-scripts allow-same-origin allow-forms allow-popups" referrerpolicy="no-referrer"></iframe>
        <p class="browser-note">Many sites refuse to load inside another page. Use “Open in tab” for those.</p>
      </div>`;
    const address = $('.address', win.content);
    const frame = $('iframe', win.content);
    const external = $('.external', win.content);

    function go(text) {
      text = text.trim();
      if (!text) return;
      const url = /^https?:\/\//i.test(text) ? text
        : /^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(text) ? 'https://' + text
        : 'https://en.wikipedia.org/w/index.php?search=' + encodeURIComponent(text);
      address.value = url;
      frame.src = url;
      external.href = url;
      external.removeAttribute('aria-disabled');
    }

    address.addEventListener('keydown', e => { if (e.key === 'Enter') go(address.value); });
    $('.reload', win.content).onclick = () => { if (frame.src) frame.src = frame.src; };
    go(query || home);
    if (!query) address.value = '';
  },
};
