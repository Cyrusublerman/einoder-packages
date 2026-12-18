/**
 * Rules — the rulebook as the parts pages show it. The packed catalogue (data/rules.json) loads
 * only when a page first needs it. Each part names the rulebook components (and, where the book
 * has none of its own, the words) that pick its rules; rules for no one part sit on subject pages.
 */
import { textGrid } from '@einoder/system/textgrid.js';
import { esc } from './sheet.js';

export const DOMAINS = {
  GR: 'grid', TY: 'type', CO: 'colour', LA: 'layout', CT: 'controls', TO: 'touch', KB: 'keyboard', PO: 'pointer', TE: 'text entry',
  FO: 'forms', DD: 'data display', NA: 'navigation', SE: 'search', FB: 'feedback', ER: 'errors', MO: 'motion', PE: 'performance',
  DI: 'dialogs', ME: 'menus', WI: 'windows', FI: 'files', HE: 'help', PR: 'process', AC: 'accessibility', IN: 'languages',
  SP: 'security and privacy', TM: 'terminal',
};

/** Part id → { c: rulebook components, d: a whole subject's general rules, w: words that pick rules where the book has no component }. */
export const RULE_MAP = {
  button: { c: ['button'] }, toolbar: { c: ['toolbar'] }, clipboard: { c: ['clipboard'] }, undo: { c: ['undo'] },
  reorder: { c: ['drag-drop'] }, keys: { c: ['key-strip', 'keyboard'] }, palette: { c: ['command-palette'] },
  menubar: { c: ['menu-bar'] }, context: { c: ['context-menu'] },
  checks: { c: ['checkbox', 'checklist'] }, choices: { c: ['radio'] }, setting: { c: ['toggle', 'settings'] }, dropdown: { c: ['select'] },
  combo: { c: ['combobox'] }, listbox: { w: /list ?box|single-select/i }, multi: { w: /multi-?select|select(ing)? (several|many|multiple)/i },
  range: { c: ['slider'] }, span: { w: /range slider|two.(thumb|ended)|\bspan\b/i }, date: { w: /\bdates?\b|calendar/i },
  time: { w: /time picker|\bhh:mm|24-hour|12-hour|\bclock/i }, colour: { w: /colou?r picker|swatch/i },
  fields: { c: ['text-field', 'label'] }, password: { w: /password|passphrase/i }, area: { c: ['text-area'] }, steppers: { c: ['spin-box'] },
  search: { c: ['search-field'] }, autocomplete: { w: /auto-?complet|suggestion/i }, form: { c: ['form'] }, file: { c: ['file-input', 'files'] },
  page: { c: ['page', 'heading', 'title', 'layout'] }, links: { c: ['link', 'command-link'] }, crumbs: { c: ['breadcrumb'] }, tabs: { c: ['tabs'] },
  pages: { w: /paginat|page numbers|next page/i }, tree: { c: ['tree'] }, blocks: { c: ['accordion'] }, disclosure: { c: ['disclosure'] },
  scroll: { c: ['scroll'] }, split: { w: /split (pane|view)|splitter|\bpanes?\b|divider/i }, wizard: { c: ['wizard'] },
  group: { c: ['group'] }, table: { c: ['table'] }, treegrid: { w: /tree.?grid|tree table|outline view/i }, grid: { c: ['data-grid'] },
  list: { c: ['list'] }, props: { w: /propert(y|ies)|inspector/i }, chart: { c: ['chart'] }, meter: { w: /\bmeters?\b|gauge|level indicator/i },
  progress: { c: ['progress'] }, statusbar: { c: ['status-bar'] }, marks: { w: /\[ ?(ok|warn|fail|busy|info) ?\]|badge|truncat/i },
  empty: { w: /empty state|\bempty\b|no results/i }, figure: { c: ['image'] }, help: { c: ['tooltip', 'target'] },
  notices: { c: ['notification'] }, alert: { c: ['alert'] }, errors: { w: /\b404\b|not found|error page|offline/i },
  dialog: { c: ['dialog', 'dialogs'] }, message: { w: /message box|alert ?dialog/i }, find: { c: ['popup', 'panel'] },
  save: { w: /save dialog|save as|overwrit/i }, about: { w: /\(About|About, Options|About box|version number|credits|copyright/ }, helppage: { c: ['documentation'], d: 'HE' },
  window: { c: ['window'] }, icons: { w: /\bicons?\b/i }, taskbar: { w: /taskbar|start menu|\bdock\b/i }, terminal: { d: 'TM', w: /terminal|\bshell\b|command line/i },
};

/** A rule: { id, domain, component, mistake, verdict, text, siteboy, call }. */
export class Rules {
  static #all = null;
  static #wait = null;

  static get ready() { return Rules.#all != null; }

  static use(rows) {
    Rules.#all = rows.map(([id, component, mistake, verdict, text, siteboy, call]) => ({ id, domain: DOMAINS[id.slice(0, 2)] ?? id.slice(0, 2), component, mistake: Boolean(mistake), verdict, text, siteboy, call }));
    return Rules.#all;
  }

  /** Loads once; resolves to every rule. A failed load can be tried again. */
  static load(url = 'data/rules.json') {
    if (Rules.#all) return Promise.resolve(Rules.#all);
    Rules.#wait ??= fetch(url).then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); })
      .then((rows) => Rules.use(rows))
      .catch((e) => { Rules.#wait = null; throw e; });
    return Rules.#wait;
  }

  static get all() { return Rules.#all ?? []; }

  /** The rules for a part, in rulebook order. */
  static forPart(id) {
    const m = RULE_MAP[id];
    if (!m) return [];
    return Rules.all.filter((r) => m.c?.includes(r.component) || (m.d && r.id.startsWith(m.d) && r.component === 'general') || (m.w && m.w.test(r.text)));
  }

  /** General rules of a subject: those no component claims. */
  static forDomain(prefix) { return Rules.all.filter((r) => r.id.startsWith(prefix) && r.component === 'general'); }

  /** Components that no part takes (a gap to show). */
  static loose() {
    const taken = new Set(Object.values(RULE_MAP).flatMap((m) => m.c ?? []));
    return [...new Set(Rules.all.map((r) => r.component))].filter((c) => c !== 'general' && !taken.has(c));
  }
}

/** Draws rules with the id in its own column and the words hanging beside it. */
export class RulesDrawing {
  static draw(p, rules, { byDomain = true } = {}) {
    let last = null;
    const iw = 6; const room = p.cols - 2 - iw;
    for (const r of rules) {
      if (byDomain && r.domain !== last) {
        last = r.domain;
        const n = rules.filter((x) => x.domain === r.domain).length;
        p.y++;
        p.cell(0, p.y++, p.cols, 1, { cls: 'bold', text: `${r.domain[0].toUpperCase()}${r.domain.slice(1)}: ${n}` });
      }
      const lines = textGrid.wrap(r.text, room);
      lines.forEach((ln, i) => p.cell(0, p.y++, p.cols, 1, { html: esc(` ${textGrid.pad(i ? '' : r.id, iw)}${ln}`) }));
      const note = r.verdict === 'conflict' ? 'SiteBoy overrides the source: ' : 'SiteBoy: ';
      if (r.siteboy) for (const ln of textGrid.wrap(`${note}${r.siteboy}`, room)) p.cell(0, p.y++, p.cols, 1, { text: `${' '.repeat(iw)}${ln}` });
      if (r.call) {
        textGrid.wrap(`Changed 18 Dec: ${r.call}`, room).forEach((ln, i) => p.cell(0, p.y++, p.cols, 1, {
          html: esc(` ${' '.repeat(iw)}`) + (i ? esc(ln) : `<b>${esc(ln.slice(0, 15))}</b>${esc(ln.slice(15))}`),
        }));
      }
    }
  }
}
