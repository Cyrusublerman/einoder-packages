/**
 * App — one page, five sections, routed on the hash (#gallery #tool #desktop #parts #notes).
 * Every size comes from the CellGrid fit of the viewport; a resize recomputes everything.
 * The model is audited (WholeCellRule) and the drawn page is measured (GridCheck) on every render.
 */
import { Aesthetic } from '@einoder/system/aesthetic.js';
import { DesignAudit, WholeCellRule } from '@einoder/system/audit.js';
import { lexicon } from '@einoder/system/lexicon.js';
import { Sheet } from './sheet.js';
import { Theme } from './theme.js';
import { SiteFrame } from './frame.js';
import { GridCheck } from './check.js';
import { PanControl } from './tree.js';
import { PlaceKeeper } from './place.js';

export class App {
  constructor(root, Views) {
    this.root = root;
    this.aesthetic = Aesthetic.siteboy();
    this.theme = new Theme(this.aesthetic);
    this.sections = Views.map((V) => ({ id: V.id, label: V.label }));
    this.views = Object.fromEntries(Views.map((V) => [V.id, new V(this)]));
    this.frame = new SiteFrame(this.aesthetic, this.sections);
    this.audit = new DesignAudit(this.aesthetic.scale, { rules: [new WholeCellRule()] });
    this.checker = new GridCheck();
    this.lastCheck = null;
    this.modelFindings = [];
    this.drawn = null; // route last drawn
    this.place = new PlaceKeeper(root, () => this.placeOf(this.drawn), {
      // A page tab that became the page list on a narrow screen lends its focus to the list's toggle.
      standIn: (key) => (key.startsWith('data-go=') ? this.root.querySelector('[data-act="nav"]') : null),
    });
  }

  /** A route plus its view's own sub-place, e.g. 'parts|12'; null before the first draw. */
  placeOf(route) {
    if (route == null) return null;
    const sub = this.views[route].placeId?.();
    return sub == null ? route : `${route}|${sub}`;
  }

  get route() {
    const id = location.hash.slice(1);
    return this.views[id] ? id : this.sections[0].id;
  }

  start() {
    this.theme.apply();
    addEventListener('hashchange', () => this.render());
    let t = 0;
    // A phone keyboard changes only the height; redrawing then would drop the field being typed in.
    addEventListener('resize', () => {
      const typing = document.activeElement?.matches('input') && document.documentElement.clientWidth === this.vw;
      if (!typing) { clearTimeout(t); t = setTimeout(() => this.render(), 60); }
    });
    addEventListener('keydown', (e) => this.key(e));
    this.root.addEventListener('click', (e) => this.click(e));
    this.pan = new PanControl(this.root);
    this.render();
    document.fonts?.ready.then(() => this.check());
  }

  render() {
    this.place.save();
    const vp = { w: document.documentElement.clientWidth, h: innerHeight };
    this.vw = vp.w;
    const dpr = Sheet.dpr();
    const { g, boxes, cells, content } = this.frame.compute(vp, dpr);
    this.g = g;
    this.content = content;
    const view = this.views[this.route];
    const s = this.root.style;
    s.setProperty('--f', `${g.f}px`); s.setProperty('--c', `${g.c}px`); s.setProperty('--l', `${g.l}px`);
    const sheet = new Sheet(g, { ox: g.rect.x, oy: g.rect.y, cols: g.cols });
    for (const b of cells) {
      const at = [b.x, b.y, b.w, b.h];
      if (b.id === 'content') sheet.cell(...at, { edges: true, html: '<div class="scroll" id="content"></div>' });
      else if (b.id === 'header-title') sheet.cell(...at, { edges: true, text: 'EINODER / SITEBOY' });
      else if (b.id === 'header-toggle') sheet.cell(...at, { edges: true, cls: 'btn', attrs: 'data-act="theme" role="button" tabindex="0" aria-label="Switch ground and ink"', text: SiteFrame.TOGGLE });
      else if (b.id === 'nav-toggle') {
        const open = !!this.frame.navOpen;
        const label = open ? 'Pages' : this.sections.find((x) => x.id === this.route).label;
        sheet.cell(...at, { edges: true, cls: 'opt', attrs: `data-act="nav" role="button" tabindex="0" aria-expanded="${open}"`, text: `${lexicon.disclosure(open)} ${label}` });
      } else if (b.id.startsWith('tab-')) {
        const id = b.id.slice(4); const cur = id === this.route;
        const label = this.sections.find((x) => x.id === id).label;
        const listed = b.w === this.g.cols; // a row of the page list, indented under ▾ Pages
        sheet.cell(...at, { edges: true, cls: `tab${cur ? ' inv' : ''}`, attrs: `data-go="${id}" role="${listed ? 'link' : 'tab'}" tabindex="0" ${cur ? 'aria-current="page"' : ''}`, text: listed ? `  ${label}` : label });
      } else if (b.id === 'footer-keys') sheet.cell(...at, { edges: true, attrs: 'id="keys"', text: this.fitKeys(view.keys(), b.w) });
      else if (b.id === 'footer-check') sheet.cell(...at, { edges: true, attrs: 'id="tag" data-go="notes" role="link" tabindex="0" aria-label="Grid check"', text: '[BUSY]' });
    }
    const r = g.rect;
    this.root.innerHTML = `<div id="frame" style="position:absolute;left:${r.x}px;top:${r.y}px;width:${g.cols * g.c}px;height:${g.rows * g.l}px">${sheet.html()}</div>`;
    this.contentEl = this.root.querySelector('#content');
    this.modelFindings = this.audit.run(boxes).findings;
    view.mount(this.contentEl, { g, cols: content.cols, rows: content.rows, ox: content.ox, oy: content.oy });
    this.drawn = this.route;
    this.place.restore();
    this.check();
  }

  /** Re-measure after the view changes its own boxes. */
  check() {
    clearTimeout(this.ct);
    this.ct = setTimeout(() => {
      const frame = this.root.querySelector('#frame');
      if (!frame) return;
      this.lastCheck = this.checker.run(frame, this.g);
      const ok = this.lastCheck.passed && !this.modelFindings.length;
      const tag = this.root.querySelector('#tag');
      tag.innerHTML = ` <span class="${ok ? 'ok' : 'fail'}">${ok ? lexicon.status('ok') : lexicon.status('fail')}</span>`;
      this.views.notes?.refresh?.();
    }, 30);
  }

  setKeys(text) { const k = this.root.querySelector('#keys'); if (k) k.textContent = Sheet.text(this.fitKeys(text, this.g.cols - SiteFrame.TAG), this.g.cols - SiteFrame.TAG); }

  /** The key hints that fit whole in a strip of `cells`; the rest drop, last first (LA111), never cut (LA027). */
  fitKeys(text, cells) {
    const room = cells - 2;
    const hints = String(text).split(/ {2,}/);
    let out = hints[0];
    for (const h of hints.slice(1)) { if ([...`${out}  ${h}`].length > room) break; out = `${out}  ${h}`; }
    return out;
  }

  go(id) {
    this.frame.navOpen = false;
    if (location.hash.slice(1) === id) this.render(); else location.hash = id;
  }

  toggleNav() {
    this.frame.navOpen = !this.frame.navOpen;
    this.render();
    this.root.querySelector('[data-act="nav"]')?.focus();
  }

  click(e) {
    const t = e.target.closest('[data-go],[data-act]');
    if (!t) return;
    if (t.dataset.act === 'theme') { this.theme.toggle(); return; }
    if (t.dataset.act === 'nav') { this.toggleNav(); return; }
    if (t.dataset.go) this.go(t.dataset.go);
  }

  key(e) {
    if (e.defaultPrevented || e.target.matches('input,textarea,select')) return;
    if (e.key === 'Escape' && this.frame.navOpen) { this.toggleNav(); e.preventDefault(); return; }
    if (e.key === 'Enter' && document.activeElement?.matches('[data-go],[data-act]')) { document.activeElement.click(); e.preventDefault(); return; }
    if (/^[1-9]$/.test(e.key) && Number(e.key) <= this.sections.length && !e.ctrlKey && !e.metaKey) { this.go(this.sections[Number(e.key) - 1].id); return; }
    this.views[this.route].key?.(e);
  }
}
