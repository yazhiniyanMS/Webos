'use strict';

os.apps.calc = {
  title: 'Calculator',
  size: [236, 340],
  resizable: false,
  chrome: 'overlay',

  open(win) {
    const keys = [
      ['clear', 'AC', 'fn'], ['negate', '±', 'fn'], ['percent', '%', 'fn'], ['/', '÷', 'op'],
      ['7', '7'], ['8', '8'], ['9', '9'], ['*', '×', 'op'],
      ['4', '4'], ['5', '5'], ['6', '6'], ['-', '−', 'op'],
      ['1', '1'], ['2', '2'], ['3', '3'], ['+', '+', 'op'],
      ['0', '0', 'zero'], ['.', '.'], ['=', '=', 'op'],
    ];
    win.content.innerHTML = `<div class="calc"><output class="calc-display">0</output>` +
      keys.map(([id, label, cls = '']) => `<button class="${cls}" data-key="${id}">${label}</button>`).join('') + '</div>';
    const display = $('.calc-display', win.content);
    const clearKey = $('[data-key="clear"]', win.content);

    const apply = (a, op, b) => ({ '+': a + b, '-': a - b, '*': a * b, '/': b === 0 ? NaN : a / b }[op]);
    let entry = '0';     // number being typed or shown
    let acc = null;      // left operand
    let op = null;       // pending operator
    let fresh = true;    // next digit starts a new number
    let repeat = null;   // [op, operand] for repeated equals
    let error = false;

    function format(text) {
      if (error) return 'Error';
      const n = Number(text);
      if (!Number.isFinite(n)) return 'Error';
      if (!fresh && text.includes('.')) {
        const [i, f] = text.split('.');
        return Number(i).toLocaleString('en-US') + '.' + f;
      }
      const abs = Math.abs(n);
      if (abs >= 1e9 || (abs > 0 && abs < 1e-6)) return n.toExponential(4).replace(/\.?0+e/, 'e');
      return Number(n.toPrecision(9)).toLocaleString('en-US', { maximumFractionDigits: 8 });
    }

    function show() {
      const text = format(entry);
      display.textContent = text;
      display.style.fontSize = text.length > 11 ? '28px' : text.length > 8 ? '36px' : '48px';
      clearKey.textContent = entry !== '0' && !fresh ? 'C' : 'AC';
      $$('.op', win.content).forEach(b => b.classList.toggle('pending', fresh && op === b.dataset.key));
    }

    function setResult(value) {
      if (!Number.isFinite(value)) { error = true; entry = '0'; acc = op = repeat = null; return; }
      entry = String(Math.round(value * 1e10) / 1e10);
    }

    function press(key) {
      if (error && key !== 'clear') return;
      if (/^\d$/.test(key)) {
        if (fresh) { entry = key; fresh = false; }
        else if (entry.replace(/[-.]/g, '').length < 9) entry = entry === '0' ? key : entry + key;
      } else if (key === '.') {
        if (fresh) { entry = '0.'; fresh = false; }
        else if (!entry.includes('.')) entry += '.';
      } else if ('+-*/'.includes(key)) {
        if (op && !fresh) { setResult(apply(acc, op, Number(entry))); acc = Number(entry); }
        else acc = Number(entry);
        op = key; fresh = true; repeat = null;
      } else if (key === '=') {
        if (op) {
          const b = Number(entry);
          setResult(apply(acc, op, b));
          repeat = [op, b]; op = null; acc = null;
        } else if (repeat) {
          setResult(apply(Number(entry), repeat[0], repeat[1]));
        }
        fresh = true;
      } else if (key === 'negate') {
        entry = entry.startsWith('-') ? entry.slice(1) : entry === '0' ? entry : '-' + entry;
      } else if (key === 'percent') {
        const n = Number(entry);
        setResult(op && acc !== null ? acc * n / 100 : n / 100);
        fresh = true;
      } else if (key === 'clear') {
        if (clearKey.textContent === 'C') { entry = '0'; fresh = true; }
        else { entry = '0'; acc = op = repeat = null; fresh = true; error = false; }
      } else if (key === 'back') {
        if (!fresh) entry = entry.length > 1 && !(entry.length === 2 && entry.startsWith('-')) ? entry.slice(0, -1) : '0';
      }
      show();
    }

    win.content.addEventListener('click', e => { const b = e.target.closest('[data-key]'); if (b) press(b.dataset.key); });
    win.onkey = e => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const map = { Enter: '=', Escape: 'clear', c: 'clear', C: 'clear', Backspace: 'back', '%': 'percent', x: '*', X: '*' };
      const key = map[e.key] ?? e.key;
      if (/^[\d.+\-*/=]$/.test(key) || ['clear', 'back', 'percent'].includes(key)) { e.preventDefault(); press(key); }
    };
    show();
  },
};
