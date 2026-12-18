/**
 * PARTS — every part of the SiteBoy lexicon as a live page: each draws its states one under the
 * other with a caption, and answers its own presses (data-pa / data-pv). Values that ControlRow
 * draws live in the view's ControlState under the keys in SPECS.
 */
import { lexicon } from '@einoder/system/lexicon.js';
import { glyphs } from '@einoder/system/glyphs.js';
import { textGrid } from '@einoder/system/textgrid.js';
import { splitCells } from '@einoder/system/cellvariants.js';
import { esc } from './sheet.js';
import { TreeDrawing } from './tree.js';

const DRAWINGS = ['Arcs', 'Diagonals', 'Weave', 'Moire', 'Halftone', 'Flow'].map((l) => ({ value: l.toLowerCase(), label: l }));
const pa = (a, v = '', extra = '') => `data-pa="${a}" data-pv="${esc(v)}" tabindex="0" ${extra}`;
const ok = (t) => lexicon.status('ok', t);

export const SPECS = [
  { type: 'select', key: 'dd-closed', label: 'Drawing', options: DRAWINGS, value: 'arcs' },
  { type: 'select', key: 'dd-open', label: 'Drawing', options: DRAWINGS, value: 'weave', open: true },
  { type: 'choice', key: 'weight', label: 'Weight', options: [{ value: 'thin', label: 'Thin' }, { value: 'bold', label: 'Bold' }], value: 'thin' },
  { type: 'text', key: 'title-empty', label: 'Title', value: '' },
  { type: 'text', key: 'title', label: 'Title', value: 'Arcs 01' },
  { type: 'number', key: 'year', label: 'Year', min: 1990, max: 2030, step: 1, value: 2019 },
  { type: 'number', key: 'tile', label: 'Tile', min: 1, max: 8, step: 1, value: 2, unit: '\u00d75c' },
  { type: 'readout', key: 'width', label: 'Width', min: 0, max: 99, value: 10, unit: 'letters' },
  { type: 'slider', key: 'density', label: 'Density', min: 0, max: 1, step: 0.05, value: 0.6 },
  { type: 'readout', key: 'shown', label: 'Shown', min: 0, max: 100, value: 60, unit: '%' },
];

const MENUS = {
  File: ['Open…', 'Save', 'Save as…', '-', '~Print', '-', 'Close'],
  Edit: ['Undo', '~Redo', '-', 'Copy', 'Paste'],
  View: ['Grid', 'Masonry', 'Index'],
};

const FILES = [
  { name: 'arcs.art', size: 923, date: '2026-12-12' },
  { name: 'grid.txt', size: 128, date: '2026-12-18' },
  { name: 'lexicon.txt', size: 783, date: '2026-12-17' },
  { name: 'readme.txt', size: 321, date: '2026-12-18' },
  { name: 'todo.txt', size: 120, date: '2026-12-16' },
];

const TREE = (ui) => ({
  label: 'Site',
  children: [['Work', ['Gallery', 'Tool', 'Desktop']], ['About', ['Contact', 'CV']], ['Notes', ['Rules', 'Lexicon']]].map(([n, kids]) => ({
    id: `f-${n}`, label: `${lexicon.disclosure(!ui.folded.has(n))} ${n}`, collapsed: ui.folded.has(n),
    children: kids.map((k) => ({ id: `l-${k}`, label: k })),
  })),
});

export const UI = () => ({
  result: {},
  menu: 'File',
  tab: 1,
  checks: new Set(['Arcs', 'Index']),
  ground: 'black',
  blocks: new Set(['Line']),
  folded: new Set(['About']),
  page: 2,
  sort: { col: 'name', asc: true },
  cursor: 'lexicon.txt',
  dialog: true,
});

export const PARTS = [
  {
    id: 'dropdown', title: 'Drop-down', group: 'Choosing',
    draw(p, ui, v) {
      p.state('Closed: the choice and \u25b8. Press it to open.');
      p.control('dd-closed');
      p.state('Open: \u25be, and the options under it. (*) marks the choice. Press one to choose it.');
      p.control('dd-open');
    },
  },
  {
    id: 'menu', title: 'Menu', group: 'Choosing',
    draw(p, ui) {
      p.state('A menu bar. The open menu has focus, so it is inverse and shows \u25be. A line splits groups; dim items are unavailable; \u2026 asks for more first.');
      const y = p.y; let x = 0; const at = {};
      for (const name of Object.keys(MENUS)) {
        const open = ui.menu === name;
        const label = ` ${name} ${lexicon.disclosure(open)} `;
        at[name] = x;
        p.s.cell(x, y, textGrid.cells(label), 1, { cls: `opt${open ? ' inv' : ''}`, attrs: pa('menu', name, `role="button" aria-expanded="${open}"`), html: esc(label) });
        x += textGrid.cells(label);
      }
      p.y++;
      p.rule();
      if (ui.menu) {
        const items = MENUS[ui.menu];
        const rows = items.filter((i) => i !== '-');
        const w = Math.max(...rows.map((i) => textGrid.cells(i.replace(/^~/, '')))) + 2;
        const x0 = at[ui.menu];
        p.s.cuts.rect(x0, p.y, w, rows.length);
        let r = 0;
        for (const it of items) {
          if (it === '-') { p.s.hline(p.y + r, x0, x0 + w); continue; }
          const off = it.startsWith('~'); const label = it.replace(/^~/, '');
          p.s.cell(x0, p.y + r, w, 1, { cls: `opt${off ? ' dim' : ''}`, attrs: pa(off ? '' : 'item', label, `role="menuitem" ${off ? 'aria-disabled="true"' : ''}`), text: label });
          r++;
        }
        p.y += rows.length;
      }
      p.state('What the last press did:');
      p.status(ui.result.menu ?? lexicon.status('info', 'Nothing chosen yet'));
    },
    act(ui, a, v) {
      if (a === 'menu') ui.menu = ui.menu === v ? null : v;
      if (a === 'item') { ui.result.menu = ok(`Chose ${ui.menu} / ${v}`); ui.menu = null; }
    },
  },
  {
    id: 'tabs', title: 'Tabs', group: 'Choosing',
    draw(p, ui) {
      p.state('One row of tabs, the cells shared out evenly. The current tab is inverse.');
      const labels = ['Pattern', 'Output', 'Help'];
      p.rule();
      let x = 0;
      splitCells(p.cols, labels.length).forEach((w, i) => {
        const cur = i === ui.tab;
        p.s.cell(x, p.y, w, 1, { cls: `tab${cur ? ' inv' : ''}`, attrs: pa('tab', i, `role="tab" aria-selected="${cur}"`), edges: { right: x + w < p.cols, bottom: true }, text: labels[i] });
        x += w;
      });
      p.y++;
      p.text(['The drawing settings: tiles, line and seed.', 'What was drawn: tiles, file size and time.', 'Keys and what each mark means.'][ui.tab]);
    },
    act(ui, a, v) { if (a === 'tab') ui.tab = Number(v); },
  },
  {
    id: 'checks', title: 'Check boxes', group: 'Choosing',
    draw(p, ui) {
      p.state('Any number can be chosen. [-] means some of the group: press it to choose all, or none.');
      const kids = ['Arcs', 'Weave', 'Flow', 'Index'];
      const n = kids.filter((k) => ui.checks.has(k)).length;
      const mark = lexicon.mark(n === kids.length, { mixed: n > 0 && n < kids.length });
      p.line(esc(`${mark} All drawings`), { cls: 'opt', attrs: pa('check', '*', `role="checkbox" aria-checked="${n === kids.length ? 'true' : n ? 'mixed' : 'false'}"`) });
      for (const k of kids) p.line(esc(`    ${lexicon.mark(ui.checks.has(k))} ${k}`), { cls: 'opt', attrs: pa('check', k, `role="checkbox" aria-checked="${ui.checks.has(k)}"`) });
    },
    act(ui, a, v) {
      if (a !== 'check') return;
      const kids = ['Arcs', 'Weave', 'Flow', 'Index'];
      if (v === '*') { if (kids.every((k) => ui.checks.has(k))) ui.checks.clear(); else kids.forEach((k) => ui.checks.add(k)); }
      else if (ui.checks.has(v)) ui.checks.delete(v); else ui.checks.add(v);
    },
  },
  {
    id: 'choices', title: 'Choices', group: 'Choosing',
    draw(p, ui) {
      p.state('One of a set, in a column. (*) is the choice.');
      for (const g of ['Black', 'White', 'Grey']) p.line(esc(`${lexicon.mark(ui.ground === g.toLowerCase(), { one: true })} ${g}`), { cls: 'opt', attrs: pa('ground', g.toLowerCase(), `role="radio" aria-checked="${ui.ground === g.toLowerCase()}"`) });
      p.state('One of a set, in a row beside its label.');
      p.control('weight');
    },
    act(ui, a, v) { if (a === 'ground') ui.ground = v; },
  },
  {
    id: 'fields', title: 'Fields', group: 'Typing',
    draw(p) {
      p.state('Empty: dim underscores mark the room to type in.');
      p.control('title-empty');
      p.state('Filled: the value. It turns inverse while you type, because it has focus.');
      p.control('title');
      p.state('A number field takes the steppers beside it.');
      p.control('year');
    },
  },
  {
    id: 'steppers', title: 'Steppers', group: 'Typing',
    draw(p) {
      p.state('[ - ] and [ + ] move a number one step; the unit sits after it. A readout below follows it.');
      p.control('tile');
      p.control('width');
    },
  },
  {
    id: 'range', title: 'Range', group: 'Typing',
    draw(p) {
      p.state('Inverse cells for the part filled, a hairline for the rest, so it is whole cells at any value. Drag it, press it, or use \u2190 \u2192.');
      p.control('density');
      p.control('shown');
    },
  },
  {
    id: 'links', title: 'Links and buttons', group: 'Moving around',
    draw(p, ui) {
      p.state('A link goes elsewhere: underlined, in link colour.');
      p.line('<span class="lnk" data-go="notes" role="link" tabindex="0">Read the notes</span>');
      p.state('A button acts here and says what it does. \u2026 asks for more first. Dim is unavailable.');
      p.buttons([['Save', pa('btn', 'Save')], ['Save as…', pa('btn', 'Save as…')], ['Print', 'aria-disabled="true"', 'dim']]);
      p.state('What the last press did:');
      p.status(ui.result.links ?? lexicon.status('info', 'Nothing pressed yet'));
    },
    act(ui, a, v) { if (a === 'btn') ui.result.links = v.endsWith('…') ? lexicon.status('info', `${v} would ask for a name first`) : ok(`${v} pressed`); },
  },
  {
    id: 'blocks', title: 'Open and closed blocks', group: 'Moving around',
    draw(p, ui) {
      p.state('A block opens and closes from its title: \u25be open, \u25b8 closed.');
      const blocks = [['Tiles', 'Drawing, tile size, density and seed.'], ['Line', 'Weight and line ends.'], ['Output', 'Tiles drawn, file size and time.']];
      for (const [t, body] of blocks) {
        const open = !ui.blocks.has(t);
        p.rule();
        p.line(esc(`${lexicon.disclosure(open)} ${t}`), { cls: 'opt', attrs: pa('block', t, `role="button" aria-expanded="${open}"`) });
        if (open) p.text(body, { indent: 2 });
      }
    },
    act(ui, a, v) { if (a === 'block') { if (ui.blocks.has(v)) ui.blocks.delete(v); else ui.blocks.add(v); } },
  },
  {
    id: 'tree', title: 'Tree', group: 'Moving around',
    draw(p, ui, v) {
      p.state('A tree of pages. Lines run on the cuts, a cell clear of each label. Press a \u25be or \u25b8 to fold; a leaf is a link.');
      p.y = new TreeDrawing(v.app.aesthetic, v.ctx.g).draw(p.s, TREE(ui), {
        x: 1, y: p.y, cols: p.cols,
        label: (b) => (b.id.startsWith('f-') ? { cls: 'opt', attrs: pa('fold', b.id.slice(2), `role="button" aria-expanded="${!b.collapsed}"`) }
          : b.id.startsWith('l-') ? { cls: 'lnk', attrs: pa('leaf', b.id.slice(2), 'role="link"') } : {}),
      });
      p.state('What the last press did:');
      p.status(ui.result.tree ?? lexicon.status('info', 'Nothing pressed yet'));
    },
    act(ui, a, v) {
      if (a === 'fold') { if (ui.folded.has(v)) ui.folded.delete(v); else ui.folded.add(v); }
      if (a === 'leaf') ui.result.tree = ok(`Would open ${v}`);
    },
  },
  {
    id: 'pages', title: 'Pages', group: 'Moving around',
    draw(p, ui) {
      p.state('Page numbers. The current page is inverse; the arrows step one page.');
      let x = 0;
      const put = (w, html, attrs, cls = '') => { p.s.cell(x, p.y, w, 1, { cls, attrs, html }); x += w; };
      const prev = lexicon.button(glyphs.get('previous'));
      const next = lexicon.button(glyphs.get('next'));
      put(textGrid.cells(prev) + 2, esc(` ${prev}`), pa('page', ui.page - 1, 'role="button" aria-label="Previous page"'), `btn${ui.page === 1 ? ' dim' : ''}`);
      for (let n = 1; n <= 4; n++) put(3, ` ${n} `, pa('page', n, `role="link" ${n === ui.page ? 'aria-current="page"' : ''}`), n === ui.page ? 'opt inv' : 'opt');
      put(textGrid.cells(next) + 2, esc(` ${next}`), pa('page', ui.page + 1, 'role="button" aria-label="Next page"'), `btn${ui.page === 4 ? ' dim' : ''}`);
      p.y++;
      p.status(lexicon.status('info', `Page ${ui.page} of 4`));
    },
    act(ui, a, v) { if (a === 'page') ui.page = Math.min(4, Math.max(1, Number(v))); },
  },
  {
    id: 'table', title: 'Table', group: 'Showing',
    draw(p, ui) {
      p.state('Press a heading to sort by it: \u2191 up, \u2193 down. Press a row to move the cursor (inverse) to it.');
      const sw = 6; const dw = 12; const nw = p.cols - 2 - sw - dw - 2;
      const head = (col, label, w, align) => {
        const mark = ui.sort.col === col ? ` ${lexicon.sort(ui.sort.asc)}` : '';
        return { col, text: textGrid.pad(label + mark, w, align), w };
      };
      const cols = [head('name', 'Name', nw, 'left'), head('size', 'Size', sw, 'right'), head('date', 'Date', dw, 'right')];
      let x = 1;
      cols.forEach((c, i) => {
        const w = c.w + (i ? 1 : 0);
        p.s.cell(x, p.y, w, 1, { cls: 'opt', attrs: pa('sort', c.col, 'role="columnheader"'), html: esc((i ? ' ' : '') + c.text) });
        x += w;
      });
      p.y++;
      p.rule();
      const rows = [...FILES].sort((a, b) => {
        const k = ui.sort.col; const d = a[k] < b[k] ? -1 : a[k] > b[k] ? 1 : 0;
        return ui.sort.asc ? d : -d;
      });
      for (const f of rows) {
        const text = `${textGrid.pad(f.name, nw)} ${textGrid.pad(`${f.size}B`, sw, 'right')} ${textGrid.pad(f.date, dw, 'right')}`;
        p.line(esc(text), { cls: `opt${f.name === ui.cursor ? ' inv' : ''}`, attrs: pa('row', f.name, `role="row" aria-selected="${f.name === ui.cursor}"`) });
      }
    },
    act(ui, a, v) {
      if (a === 'sort') ui.sort = { col: v, asc: ui.sort.col === v ? !ui.sort.asc : true };
      if (a === 'row') ui.cursor = v;
    },
  },
  {
    id: 'status', title: 'Status and marks', group: 'Showing',
    draw(p) {
      p.state('Status tags are six letters wide, so a column of them lines up. Colour is kept for status and links.');
      p.status(lexicon.status('ok', 'Saved'));
      p.status(lexicon.status('info', '11 works'));
      p.status(lexicon.status('warn', 'Space is low'));
      p.status(lexicon.status('fail', 'Not saved'));
      p.status(lexicon.status('busy', '2 of 5'));
      p.state('Text cut to fit ends in ~, so it is never taken for the whole.');
      const w = Math.min(p.cols - 2, 20);
      p.s.cell(1, p.y, w, 1, { edges: true, text: 'A drawing with a very long name' });
      p.y++;
      p.state('Bold is look here. It marks one thing on a page.');
      p.line('<b>New:</b> two works added on 18 Dec.');
    },
  },
  {
    id: 'dialog', title: 'Dialog', group: 'Asking',
    draw(p, ui) {
      p.state('A dialog asks before it acts. Its title has focus, so it is inverse. The act that can\u2019t be undone is in the danger colour.');
      p.buttons([['Delete…', pa('dialog', 'open')]]);
      if (ui.dialog) {
        const x0 = 1; const w = Math.min(p.cols - 2, 48);
        const body = textGrid.wrap('This removes arcs.art from the gallery. You can\u2019t undo it.', w - 2);
        const h = 1 + body.length + 2;
        p.y++;
        const y0 = p.y;
        p.s.cuts.rect(x0, y0, w, h);
        p.s.cell(x0, y0, w, 1, { cls: 'inv', text: 'Delete arcs.art?' });
        p.s.hline(y0 + 1, x0, x0 + w);
        body.forEach((ln, i) => p.s.cell(x0, y0 + 1 + i, w, 1, { text: ln }));
        const cancel = lexicon.button('Cancel'); const del = lexicon.button('Delete');
        const bx = x0 + w - textGrid.cells(cancel) - textGrid.cells(del) - 3;
        p.s.cell(bx, y0 + h - 1, textGrid.cells(cancel) + 1, 1, { cls: 'btn', attrs: pa('dialog', 'cancel', 'role="button"'), html: esc(cancel) });
        p.s.cell(bx + textGrid.cells(cancel) + 1, y0 + h - 1, textGrid.cells(del) + 2, 1, { cls: 'btn fail', attrs: pa('dialog', 'delete', 'role="button"'), html: esc(`${del} `) });
        p.y = y0 + h + 1;
      }
      p.state('What the last press did:');
      p.status(ui.result.dialog ?? lexicon.status('info', 'Nothing pressed yet'));
    },
    act(ui, a, v) {
      if (a !== 'dialog') return;
      if (v === 'open') { ui.dialog = true; return; }
      ui.dialog = false;
      ui.result.dialog = v === 'delete' ? ok('Deleted (not really)') : lexicon.status('info', 'Kept arcs.art');
    },
  },
];

export const GROUPS = [...new Set(PARTS.map((x) => x.group))];
