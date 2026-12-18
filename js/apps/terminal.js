'use strict';

os.apps.terminal = {
  title: 'Terminal',
  size: [600, 360],
  min: [320, 160],
  single: false,

  open(win) {
    win.content.innerHTML = `<div class="terminal"><div class="output"></div><label class="input-line"><span class="prompt"></span><input spellcheck="false" autocomplete="off" autocapitalize="off" aria-label="Command"></label></div>`;
    const term = $('.terminal', win.content);
    const output = $('.output', term);
    const input = $('input', term);
    const prompt = $('.prompt', term);
    let cwd = '';
    const history = [];
    let cursor = 0;

    const setPrompt = () => { prompt.textContent = `guest@webos ${cwd ? '~/' + cwd : '~'} % `; };
    const print = (text, cls = '') => {
      const line = document.createElement('div');
      if (cls) line.className = cls;
      line.textContent = text;
      output.append(line);
      term.scrollTop = term.scrollHeight;
    };
    const resolve = name => (cwd ? `${cwd}/${name}` : name);
    const requireFolder = () => { if (!cwd) print('Change into Desktop, Documents or Downloads first.', 'error'); return !!cwd; };

    const commands = {
      help: () => print([
        'ls                list files', 'cd <folder>       change folder (cd .. to leave)', 'cat <file>        print a file',
        'touch <file>      create an empty file', 'rm <file>         move a file to the Trash', 'echo <text> [> file]',
        'open <app|file>   open an application or file', 'calc <expression>', 'clear',
      ].join('\n')),
      ls: () => print(cwd ? files.names(cwd).sort().join('  ') || '(empty)' : FOLDERS.join('  ')),
      cd: ([dir = '']) => {
        if (!dir || dir === '..' || dir === '~') cwd = '';
        else if (!cwd && FOLDERS.includes(dir.replace(/\/$/, ''))) cwd = dir.replace(/\/$/, '');
        else print(`cd: no such folder: ${dir}`, 'error');
      },
      cat: ([name = '']) => { if (requireFolder()) files.has(resolve(name)) ? print(files.read(resolve(name))) : print(`cat: ${name}: no such file`, 'error'); },
      touch: ([name]) => { if (name && requireFolder() && !files.has(resolve(name))) files.write(resolve(name), ''); },
      rm: ([name = '']) => { if (requireFolder()) files.has(resolve(name)) ? files.trash(resolve(name)) : print(`rm: ${name}: no such file`, 'error'); },
      echo: args => {
        const i = args.indexOf('>');
        if (i < 0) return print(args.join(' '));
        if (requireFolder() && args[i + 1]) files.write(resolve(args[i + 1]), args.slice(0, i).join(' ') + '\n');
      },
      open: ([name = '']) => {
        if (os.apps[name] && !os.apps[name].hidden) wm.open(name);
        else if (cwd && files.has(resolve(name))) wm.open('editor', resolve(name));
        else print(`open: nothing called "${name}"`, 'error');
      },
      calc: args => { try { print(String(evaluate(args.join(' ')))); } catch (err) { print(err.message, 'error'); } },
      clear: () => { output.innerHTML = ''; },
    };

    input.addEventListener('keydown', e => {
      if (e.key === 'ArrowUp' && history.length) { cursor = Math.max(0, cursor - 1); input.value = history[cursor]; e.preventDefault(); }
      else if (e.key === 'ArrowDown') { cursor = Math.min(history.length, cursor + 1); input.value = history[cursor] || ''; e.preventDefault(); }
      else if (e.key === 'l' && e.ctrlKey) { e.preventDefault(); commands.clear(); }
      else if (e.key === 'Enter') {
        const line = input.value.trim();
        input.value = '';
        print(prompt.textContent + line);
        if (line) {
          history.push(line);
          cursor = history.length;
          const [name, ...args] = line.split(/\s+/);
          if (Object.hasOwn(commands, name)) commands[name](args);
          else print(`zsh: command not found: ${name}`, 'error');
        }
        setPrompt();
      }
    });
    term.addEventListener('click', () => { if (!getSelection().toString()) input.focus(); });
    print('Type "help" to list commands.');
    setPrompt();
    input.focus();
  },
};
