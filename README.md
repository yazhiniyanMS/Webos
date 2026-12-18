# WebOS

A desktop environment that runs in a browser tab. Plain HTML, CSS and JavaScript, no build step.

Live demo: https://yazhiniyanms.github.io/Webos/

## Includes

- Window manager: drag, resize from any edge, minimize, zoom, focus stacking
- Dock with running indicators, minimize/restore, context menu
- Menu bar with working menus; search palette (Ctrl+Space)
- Finder (sort, rename, trash), Notes and a text editor, Calculator, Terminal, Browser, Snake, Settings
- Light, dark or system appearance

Files and settings persist in `localStorage`.

## Shortcuts

| Keys | Action |
| --- | --- |
| Ctrl+Space / Alt+Space | Search |
| Alt+W | Close window |
| Alt+M | Minimize |
| Alt+Enter | Zoom |
| Alt+` | Next window |

## Layout

```
css/base.css   tokens, menu bar, windows, dock
css/apps.css   per-app styles
js/lib.js      helpers, icons, file store, preferences
js/windows.js  window manager
js/apps/       one file per app
js/shell.js    menus, dock, search, shortcuts, boot
```
