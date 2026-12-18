/**
 * DesktopView — a text-mode desktop: menu bar, tiled windows (no overlap: space is divided),
 * a file list, a viewer and a terminal, all drawn as characters on a TextScreen.
 * Inverse title = the window with focus; inverse row = the cursor; ▸ ▾ menus;
 * ↑ ↓ the sorted column; dim = unavailable; [ OK ] [FAIL] in the terminal.
 * This is the porting test (Pt rules): the same lexicon with nothing but a character grid.
 */
import { SIGNALS, lexicon } from '@einoder/system/lexicon.js';
import { glyphs } from '@einoder/system/glyphs.js';
import { textGrid } from '@einoder/system/textgrid.js';
import { Rng } from './art.js';
import { TextScreen } from './screen.js';
import { Sheet, esc } from './sheet.js';

const WIN = ['files', 'view', 'term'];
const TITLE = { files: 'Files', view: 'Viewer', term: 'Terminal' };

export class DesktopView {
  static id = 'desktop';
  static label = 'Desktop';

  constructor(app) {
    this.app = app;
    this.sort = { key: 'name', asc: true };
    this.cursor = 0;
    this.focus = 'files';
    this.open = 'readme.txt';
    this.top = 0;
    this.menu = null; this.mcur = 0;
    this.dialog = null;
    this.showSize = true;
    this.trash = [];
    this.log = [{ t: 'Type help, or press a file.', c: 'dim' }];
    this.files = [
      ['readme.txt', 'Dec 18', () => 'A text-mode desktop drawn with the SiteBoy rules and nothing but a character grid. Every window, menu and mark sits on whole cells, and every line is on a cut. Inverse title: the window with focus. Inverse row: the cursor. Press a file to open it; press it again or Enter to open in the viewer. Tab moves between windows.'],
      ['lexicon.txt', 'Dec 17', () => SIGNALS.map((s) => `${textGrid.pad(s.signal, 22)} ${s.meaning}`).join('\n')],
      ['grid.txt', 'Dec 18', () => { const g = this.ctx.g; return `F     ${g.f.toFixed(3)} px\nc     ${g.c.toFixed(3)} px (3/5 F)\nl     ${g.l.toFixed(3)} px (3/2 F)\ncols  ${g.cols} (a multiple of 12)\nrows  ${g.rows}\nThis screen ${this.ctx.cols} x ${this.ctx.rows} cells.`; }],
      ['arcs.art', 'Dec 12', () => this.art('\u2571\u2572', 1911)],
      ['shade.art', 'Dec 12', () => this.art(' \u2591\u2592\u2593\u2588', 77)],
      ['todo.txt', 'Dec 16', () => '[x] Letter grid\n[x] One meaning per mark\n[x] Tree, gallery, masonry on cells\n[-] Field widths in cells\n[ ] Linux desktop'],
    ].map(([name, date, body]) => ({ name, date, body }));
  }

  art(chars, seed) {
    const rng = new Rng(seed); const w = Math.max(8, this.inner?.view ?? 30); const out = [];
    for (let y = 0; y < 12; y++) {
      let ln = '';
      for (let x = 0; x < w; x++) ln += chars.length === 2 ? chars[rng.next() < 0.5 ? 0 : 1] : chars[Math.min(chars.length - 1, Math.floor(((Math.sin(x / 4 + seed) + Math.cos(y / 2)) / 4 + 0.5) * chars.length + rng.next() * 0.6))];
      out.push(ln);
    }
    return out.join('\n');
  }

  keys() {
    if (this.dialog) return 'Enter Create  Esc Cancel';
    if (this.menu) return '\u2191 \u2193 Move  Enter Choose  Esc Close';
    return { files: 'Tab Window  \u2191 \u2193 Move  Enter Open', view: 'Tab Window  \u2191 \u2193 Scroll', term: 'Tab Window  Enter Run' }[this.focus];
  }

  sorted() {
    const k = this.sort.key; const dir = this.sort.asc ? 1 : -1;
    const size = (f) => f.body().length;
    return [...this.files].sort((a, b) => dir * (k === 'size' ? size(a) - size(b) : String(a[k]).localeCompare(String(b[k]))));
  }

  mount(el, ctx) {
    this.el = el; this.ctx = ctx;
    el.onclick = (e) => this.press(e);
    el.onkeydown = (e) => this.inputKey(e);
    this.draw();
  }

  layout(cols, rows) {
    const body = rows - 1;
    if (cols >= 72) {
      const half = Math.floor(cols / 2); const top = Math.floor(body / 2);
      return { files: [0, 1, half, body], view: [half, 1, cols - half, top], term: [half, 1 + top, cols - half, body - top] };
    }
    const f = Math.max(6, Math.round(body * 0.3)); const v = Math.max(6, Math.round(body * 0.35));
    return { files: [0, 1, cols, f], view: [0, 1 + f, cols, v], term: [0, 1 + f + v, cols, body - f - v] };
  }

  draw() {
    const { g, cols, rows } = this.ctx;
    const s = new TextScreen(cols, rows);
    const L = this.layout(cols, rows);
    this.L = L;
    this.inner = { view: L.view[2] - 2 };
    for (const id of WIN) this.window(s, id, ...L[id]);
    this.menubar(s, cols);
    if (this.menu) this.dropdown(s);
    if (this.dialog) this.dialogBox(s, cols, rows);
    this.screen = s;
    const [tx, ty, tw, th] = L.term;
    const sheet = s.draw(new Sheet(g, { ox: this.ctx.ox, oy: this.ctx.oy, cols }));
    if (this.dialog) {
      const d = this.dialog.at;
      sheet.cell(d.x, d.y, d.w, 1, { cls: 'inp', html: `<input id="dlg-in" aria-label="Note name" value="${esc(this.dialog.name)}" autocomplete="off">` });
    } else {
      sheet.cell(tx + 3, ty + th - 1, tw - 4, 1, { cls: 'inp', html: '<input id="term-in" aria-label="Command" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="go">' });
    }
    const had = document.activeElement?.id;
    this.el.innerHTML = `<div class="scr" data-id="screen" style="position:absolute;left:0;top:0;width:${cols * g.c}px;height:${rows * g.l}px">${sheet.html({ inner: true })}</div>`;
    if (had === 'term-in' || had === 'dlg-in') this.el.querySelector(this.dialog ? '#dlg-in' : '#term-in')?.focus();
    this.app.setKeys(this.keys());
    this.app.check();
  }

  window(s, id, x, y, w, h) {
    const on = this.focus === id && !this.menu && !this.dialog;
    let title = TITLE[id]; let foot = '';
    if (id === 'view') {
      const f = this.files.find((v) => v.name === this.open);
      this.viewLines = f ? textGrid.wrap(f.body(), w - 2) : ['No file open.'];
      this.top = Math.max(0, Math.min(this.top, this.viewLines.length - (h - 1)));
      title = `${title}: ${this.open}`;
      if (this.viewLines.length > h - 1) foot = `${this.top + 1}-${Math.min(this.viewLines.length, this.top + h - 1)} of ${this.viewLines.length}`;
    }
    s.box(x, y, w, h, { focus: on, title, foot });
    s.region(x, y, w, h, `focus:${id}`);
    ({ files: this.drawFiles, view: this.drawView, term: this.drawTerm })[id].call(this, s, x, y + 1, w, h - 1, on);
  }

  drawFiles(s, x, y, w, h, on) {
    const sizeW = this.showSize ? 6 : 0; const dateW = 8; const nameW = w - sizeW - dateW;
    const arrow = (k) => (this.sort.key === k ? ` ${lexicon.sort(this.sort.asc)}` : '');
    const head = [['name', 'Name', nameW], ...(this.showSize ? [['size', 'Size', sizeW]] : []), ['date', 'Date', dateW]];
    let cx = x;
    for (const [k, label, cw] of head) {
      s.put(cx, y, textGrid.pad(` ${label}${arrow(k)}`, cw), 'dim');
      s.region(cx, y, cw, 1, `sort:${k}`);
      cx += cw;
    }
    const list = this.sorted();
    this.cursor = Math.min(this.cursor, list.length - 1);
    const first = Math.max(0, this.cursor - (h - 2));
    list.slice(first, first + h - 1).forEach((f, i) => {
      const n = first + i;
      const sz = f.body().length;
      const row = textGrid.pad(` ${f.name}`, nameW) + (this.showSize ? textGrid.pad(sz > 999 ? `${(sz / 1024).toFixed(1)}K` : `${sz}B`, sizeW - 1, 'right') + ' ' : '') + textGrid.pad(` ${f.date} `, dateW);
      s.put(x, y + 1 + i, row, n === this.cursor && on ? 'inv' : (f.name === this.open ? 'bold' : ''));
      s.region(x, y + 1 + i, w, 1, `file:${n}`);
    });
  }

  drawView(s, x, y, w, h) {
    this.viewLines.slice(this.top, this.top + h).forEach((ln, i) => s.put(x + 1, y + i, ln));
    if (this.viewLines.length > h) {
      s.region(x, y, w, Math.ceil(h / 2), 'view:up');
      s.region(x, y + Math.ceil(h / 2), w, Math.floor(h / 2), 'view:down');
    }
  }

  drawTerm(s, x, y, w, h) {
    const hist = this.log.flatMap((l) => textGrid.wrap(l.t, w - 2).map((t, i) => ({ t, c: i === 0 ? l.c : '' })));
    hist.slice(-(h - 1)).forEach((l, i) => {
      const m = /^(\[FAIL\]|\[ OK \]|\[WARN\]|\[INFO\]|\[BUSY\])(.*)$/.exec(l.t);
      if (m) { s.put(x + 1, y + i, m[1], { '[FAIL]': 'fail', '[ OK ]': 'ok', '[WARN]': 'warn' }[m[1]] ?? ''); s.put(x + 7, y + i, m[2]); } else s.put(x + 1, y + i, l.t, l.c);
    });
    s.put(x + 1, y + h - 1, '>');
  }

  menus() {
    const sortItem = (k, label) => ({ label: `${lexicon.mark(this.sort.key === k, { one: true })} ${label}`, act: `sort-by:${k}` });
    return {
      File: [
        { label: 'Open', act: 'open' }, { label: `New note${glyphs.get('more')}`, act: 'new' },
        { label: 'Delete', act: 'delete' }, { label: 'Print', act: 'print', dim: true },
      ],
      View: [sortItem('name', 'By name'), sortItem('size', 'By size'), sortItem('date', 'By date'),
        { label: `${lexicon.mark(this.showSize)} Sizes`, act: 'sizes' }],
      Help: [{ label: 'Keys', act: 'help' }, { label: 'About', act: 'about' }],
    };
  }

  menubar(s, cols) {
    s.fill(0, 0, cols, 1);
    s.cuts.hline(1, 0, cols);
    let x = 0;
    this.menuX = {};
    for (const name of Object.keys(this.menus())) {
      const label = ` ${name} ${lexicon.disclosure(this.menu === name)} `;
      s.put(x, 0, label, this.menu === name ? 'inv' : '');
      s.region(x, 0, [...label].length, 1, `menu:${name}`);
      this.menuX[name] = x;
      x += [...label].length;
    }
    const now = new Date();
    const clock = ` ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')} `;
    if (cols - x > clock.length) s.put(cols - clock.length, 0, clock, 'dim');
  }

  dropdown(s) {
    const items = this.menus()[this.menu];
    const w = Math.max(...items.map((i) => [...i.label].length)) + 4;
    const x = this.menuX[this.menu];
    s.region(0, 1, s.cols, s.rows - 1, 'close-menu');
    s.panel(x, 1, w, items.length);
    items.forEach((it, i) => {
      s.put(x, 1 + i, textGrid.pad(` ${it.label}`, w), it.dim ? 'dim' : i === this.mcur ? 'inv' : '');
      s.region(x, 1 + i, w, 1, it.dim ? 'noop' : `item:${i}`);
    });
  }

  dialogBox(s, cols, rows) {
    const w = Math.min(cols - 2, 34); const h = 6;
    const x = Math.floor((cols - w) / 2); const y = Math.max(1, Math.floor((rows - h) / 2));
    s.region(0, 0, cols, rows, 'noop');
    s.box(x, y, w, h, { focus: true, title: `New note${glyphs.get('more')}` });
    s.put(x + 2, y + 2, 'Name');
    s.put(x + 8, y + 2, '_'.repeat(w - 10), 'dim');
    this.dialog.at = { x: x + 8, y: y + 2, w: w - 10 };
    const create = lexicon.button('Create'); const cancel = lexicon.button('Cancel');
    s.put(x + 2, y + 4, create); s.region(x + 2, y + 4, create.length, 1, 'dlg:create');
    s.put(x + 3 + create.length, y + 4, cancel); s.region(x + 3 + create.length, y + 4, cancel.length, 1, 'dlg:cancel');
  }

  say(t, c = '') { this.log.push({ t, c }); this.log = this.log.slice(-60); }

  run(cmd) {
    const [verb, ...args] = cmd.trim().split(/\s+/);
    const arg = args.join(' ');
    const find = (n) => this.files.find((f) => f.name === n);
    if (!verb) return;
    this.say(`> ${cmd}`, 'dim');
    switch (verb.toLowerCase()) {
      case 'help': this.say('help ls cat open sort rm undo theme grid date clear'); break;
      case 'ls': this.sorted().forEach((f) => this.say(`${textGrid.pad(f.name, 14)} ${f.body().length}B`)); break;
      case 'cat': case 'open': {
        const f = find(arg);
        if (!f) { this.say(lexicon.status('fail', `No file ${arg || '(name missing)'}`)); break; }
        if (verb === 'cat') textGrid.wrap(f.body(), 40).slice(0, 12).forEach((l) => this.say(l));
        else { this.open = f.name; this.top = 0; this.say(lexicon.status('ok', `Opened ${f.name}`)); }
        break;
      }
      case 'sort': if (['name', 'size', 'date'].includes(arg)) { this.sort = { key: arg, asc: true }; this.say(lexicon.status('ok', `Sorted by ${arg}`)); } else this.say(lexicon.status('fail', 'sort name, size or date')); break;
      case 'rm': {
        const f = find(arg);
        if (!f) { this.say(lexicon.status('fail', `No file ${arg}`)); break; }
        this.files = this.files.filter((x) => x !== f); this.trash.push(f);
        this.say(lexicon.status('ok', `Deleted ${f.name}. Type undo to bring it back.`));
        break;
      }
      case 'undo': {
        const f = this.trash.pop();
        if (f) { this.files.push(f); this.say(lexicon.status('ok', `Restored ${f.name}`)); } else this.say(lexicon.status('info', 'Nothing to undo'));
        break;
      }
      case 'theme': this.app.theme.toggle(); this.say(lexicon.status('ok', 'Ground and ink swapped')); break;
      case 'grid': { const g = this.ctx.g; this.say(`F ${g.f.toFixed(2)}px  ${g.cols} x ${g.rows} cells`); break; }
      case 'date': this.say(new Date().toString().slice(0, 24)); break;
      case 'clear': this.log = []; break;
      default: this.say(lexicon.status('fail', `Unknown command ${verb}. Type help.`));
    }
  }

  act(a) {
    if (!a || a === 'noop') return;
    const [k, v] = a.split(':');
    if (k === 'menu') { this.menu = this.menu === v ? null : v; this.mcur = 0; }
    else if (k === 'close-menu') this.menu = null;
    else if (k === 'item') this.choose(Number(v));
    else if (k === 'focus') { this.focus = v; this.menu = null; if (v === 'term') { this.draw(); this.el.querySelector('#term-in')?.focus(); return; } }
    else if (k === 'sort') this.sort = { key: v, asc: this.sort.key === v ? !this.sort.asc : true };
    else if (k === 'file') { const n = Number(v); this.focus = 'files'; if (n === this.cursor) this.openCursor(); this.cursor = n; }
    else if (k === 'view') { this.focus = 'view'; this.top += v === 'up' ? -3 : 3; }
    else if (k === 'dlg') this.closeDialog(v === 'create');
    this.draw();
  }

  openCursor() { const f = this.sorted()[this.cursor]; if (f) { this.open = f.name; this.top = 0; } }

  choose(i) {
    const it = this.menus()[this.menu][i];
    this.menu = null;
    if (!it || it.dim) return;
    const [k, v] = it.act.split(':');
    if (k === 'open') this.openCursor();
    else if (k === 'new') this.dialog = { name: '' };
    else if (k === 'delete') { const f = this.sorted()[this.cursor]; if (f) this.run(`rm ${f.name}`); }
    else if (k === 'sort-by') this.sort = { key: v, asc: true };
    else if (k === 'sizes') this.showSize = !this.showSize;
    else if (k === 'help') { this.run('help'); this.focus = 'term'; }
    else if (k === 'about') { this.open = 'readme.txt'; this.top = 0; }
  }

  closeDialog(create) {
    const name = (this.el.querySelector('#dlg-in')?.value ?? '').trim();
    this.dialog = null;
    if (!create) return;
    if (!name) { this.say(lexicon.status('fail', 'A note needs a name')); return; }
    const file = `${name.replace(/\s+/g, '-').toLowerCase()}.txt`;
    this.files.push({ name: file, date: 'Dec 18', body: () => `${name}\n\nNew note.` });
    this.open = file; this.top = 0;
    this.say(lexicon.status('ok', `Created ${file}`));
  }

  press(e) {
    if (e.target.matches('input')) return;
    const scr = this.el.querySelector('.scr').getBoundingClientRect();
    const { g } = this.ctx;
    this.act(this.screen.hit(Math.floor((e.clientX - scr.left) / g.c), Math.floor((e.clientY - scr.top) / g.l)));
  }

  inputKey(e) {
    if (e.target.id === 'term-in' && e.key === 'Enter') { this.run(e.target.value); e.target.value = ''; this.draw(); e.preventDefault(); }
    else if (e.target.id === 'dlg-in' && (e.key === 'Enter' || e.key === 'Escape')) { this.closeDialog(e.key === 'Enter'); this.draw(); e.preventDefault(); }
    else if (e.key === 'Tab' && e.target.id === 'term-in') { e.preventDefault(); e.target.blur(); this.focus = 'files'; this.draw(); }
  }

  key(e) {
    const list = this.sorted();
    if (this.menu) {
      const items = this.menus()[this.menu];
      if (e.key === 'Escape') this.menu = null;
      else if (e.key === 'ArrowDown') this.mcur = (this.mcur + 1) % items.length;
      else if (e.key === 'ArrowUp') this.mcur = (this.mcur - 1 + items.length) % items.length;
      else if (e.key === 'Enter') this.choose(this.mcur);
      else return;
    } else if (e.key === 'Tab') { this.focus = WIN[(WIN.indexOf(this.focus) + (e.shiftKey ? 2 : 1)) % 3]; if (this.focus === 'term') { this.draw(); this.el.querySelector('#term-in')?.focus(); e.preventDefault(); return; } }
    else if (this.focus === 'files' && e.key === 'ArrowDown') this.cursor = Math.min(list.length - 1, this.cursor + 1);
    else if (this.focus === 'files' && e.key === 'ArrowUp') this.cursor = Math.max(0, this.cursor - 1);
    else if (this.focus === 'files' && e.key === 'Enter') this.openCursor();
    else if (this.focus === 'view' && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) this.top += e.key === 'ArrowDown' ? 1 : -1;
    else if (e.key === 'Escape') this.focus = 'files';
    else return;
    e.preventDefault();
    this.draw();
  }
}
