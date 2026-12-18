'use strict';

os.apps.snake = {
  title: 'Snake',
  size: [360, 420],
  resizable: false,

  open(win) {
    const N = 18, CELL = 18;
    win.content.innerHTML = `<div class="snake"><div class="snake-head"><span>Score <b class="score">0</b></span><span>Best <b class="best">0</b></span></div><div class="board"><canvas width="${N * CELL}" height="${N * CELL}" aria-label="Game board"></canvas><div class="overlay-msg"></div></div><p class="hint">Arrow keys or WASD. Space pauses.</p></div>`;
    const canvas = $('canvas', win.content);
    const ctx = canvas.getContext('2d');
    const msg = $('.overlay-msg', win.content);
    const scoreEl = $('.score', win.content);
    const bestEl = $('.best', win.content);
    let best = store.get('snakeBest', 0);
    let snake, dir, queue, food, score, timer, state;
    bestEl.textContent = best;

    const css = name => getComputedStyle(win.el).getPropertyValue(name).trim();

    function reset() {
      snake = [{ x: 8, y: 9 }, { x: 7, y: 9 }, { x: 6, y: 9 }];
      dir = { x: 1, y: 0 }; queue = []; score = 0;
      scoreEl.textContent = 0;
      placeFood();
      draw();
    }
    function placeFood() {
      do { food = { x: Math.random() * N | 0, y: Math.random() * N | 0 }; }
      while (snake.some(s => s.x === food.x && s.y === food.y));
    }
    function setState(next, text = '') {
      state = next;
      msg.textContent = text;
      msg.style.display = text ? 'grid' : 'none';
      clearInterval(timer);
      if (next === 'run') timer = setInterval(step, Math.max(70, 140 - score * 3));
    }
    function step() {
      if (queue.length) dir = queue.shift();
      const head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };
      const eating = head.x === food.x && head.y === food.y;
      const body = eating ? snake : snake.slice(0, -1);
      if (head.x < 0 || head.y < 0 || head.x >= N || head.y >= N || body.some(s => s.x === head.x && s.y === head.y)) {
        if (score > best) { best = score; store.set('snakeBest', best); bestEl.textContent = best; }
        setState('over', `Game over · ${score}\nPress Space to retry`);
        return;
      }
      snake.unshift(head);
      if (eating) { score++; scoreEl.textContent = score; placeFood(); setState('run'); } else snake.pop();
      draw();
    }
    function draw() {
      ctx.fillStyle = css('--surface-2'); ctx.fillRect(0, 0, N * CELL, N * CELL);
      ctx.fillStyle = css('--line');
      for (let x = 0; x < N; x++) for (let y = 0; y < N; y++) if ((x + y) % 2) ctx.fillRect(x * CELL, y * CELL, CELL, CELL);
      ctx.fillStyle = '#d6453d';
      ctx.beginPath(); ctx.arc((food.x + .5) * CELL, (food.y + .5) * CELL, CELL * .34, 0, 7); ctx.fill();
      ctx.fillStyle = css('--accent');
      snake.forEach((s, i) => { ctx.globalAlpha = i ? .85 : 1; ctx.fillRect(s.x * CELL + 1, s.y * CELL + 1, CELL - 2, CELL - 2); });
      ctx.globalAlpha = 1;
    }

    win.onkey = e => {
      const turns = { ArrowUp: [0, -1], w: [0, -1], ArrowDown: [0, 1], s: [0, 1], ArrowLeft: [-1, 0], a: [-1, 0], ArrowRight: [1, 0], d: [1, 0] };
      if (e.key === ' ') {
        e.preventDefault();
        if (state === 'over') { reset(); setState('run'); }
        else setState(state === 'run' ? 'pause' : 'run', state === 'run' ? 'Paused' : '');
      } else if (turns[e.key] && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        const [x, y] = turns[e.key];
        const last = queue[queue.length - 1] || dir;
        if (x !== -last.x || y !== -last.y) { if (queue.length < 3) queue.push({ x, y }); }
        if (state === 'ready') setState('run');
      }
    };
    win.onclose = () => clearInterval(timer);
    reset();
    setState('ready', 'Press an arrow key to start');
  },
};
