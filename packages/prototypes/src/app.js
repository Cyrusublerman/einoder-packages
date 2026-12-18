/**
 * App — one page, four sections, routed on the hash (#gallery #tool #desktop #notes).
 * Every size comes from the CellGrid fit of the viewport; a resize recomputes everything.
 * The model is audited (WholeCellRule) and the drawn page is measured (GridCheck) on every render.
 */
import { Aesthetic } from '@einoder/system/aesthetic.js';
import { DesignAudit, WholeCellRule } from '@einoder/system/audit.js';
import { lexicon } from '@einoder/system/lexicon.js';
import { Dom, esc } from './dom.js';
import { Theme } from './theme.js';
import { SiteFrame } from './frame.js';
import { GridCheck } from './check.js';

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
    this.render();
    document.fonts?.ready.then(() => this.check());
  }

  render() {
    const vp = { w: document.documentElement.clientWidth, h: innerHeight };
    this.vw = vp.w;
    const { g, boxes, content } = this.frame.compute(vp);
    this.g = g;
    this.content = content;
    const view = this.views[this.route];
    const s = this.root.style;
    s.setProperty('--f', `${g.f}px`); s.setProperty('--c', `${g.c}px`); s.setProperty('--l', `${g.l}px`);
    const o = { x: g.rect.x, y: g.rect.y };
    const text = {
      'header-title': ' EINODER / SITEBOY',
      'header-section': ` ${view.constructor.label}`,
    };
    const parts = boxes.slice(1).filter((b) => !['header', 'tabs', 'footer'].includes(b.id)).map((b) => {
      if (b.id === 'content') return Dom.scroller(b, { o, id: 'content' });
      if (b.id === 'header-toggle') return Dom.box(b, { o, cls: 'btn', attrs: 'data-act="theme" role="button" tabindex="0" aria-label="Switch ground and ink"', html: esc(SiteFrame.TOGGLE) });
      if (b.id.startsWith('tab-')) {
        const id = b.id.slice(4); const cur = id === this.route;
        const label = this.sections.find((x) => x.id === id).label;
        return Dom.box(b, { o, cls: `tab${cur ? ' inv' : ''}`, attrs: `data-go="${id}" role="tab" tabindex="0" ${cur ? 'aria-current="page"' : ''}`, html: esc(` ${label}`) });
      }
      if (b.id === 'footer-keys') return Dom.box(b, { o, attrs: 'id="keys"', html: esc(` ${view.keys()}`) });
      if (b.id === 'footer-check') return Dom.box(b, { o, attrs: 'id="tag" data-go="notes" role="link" tabindex="0" aria-label="Grid check"', html: ' [BUSY]' });
      return Dom.box(b, { o, attrs: `data-id="${b.id}"`, html: esc(text[b.id] ?? '') });
    });
    this.root.innerHTML = `<div id="frame" class="b frame" style="${Dom.at(boxes[0])}">${parts.join('')}</div>`;
    this.contentEl = this.root.querySelector('#content');
    this.modelFindings = this.audit.run(boxes).findings;
    view.mount(this.contentEl, { g, cols: content.cols, rows: content.rows });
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

  setKeys(text) { const k = this.root.querySelector('#keys'); if (k) k.textContent = ` ${text}`; }

  go(id) { if (location.hash.slice(1) === id) this.render(); else location.hash = id; }

  click(e) {
    const t = e.target.closest('[data-go],[data-act]');
    if (!t) return;
    if (t.dataset.act === 'theme') { this.theme.toggle(); return; }
    if (t.dataset.go) this.go(t.dataset.go);
  }

  key(e) {
    if (e.target.matches('input,textarea,select')) return;
    if (e.key === 'Enter' && document.activeElement?.matches('[data-go],[data-act]')) { document.activeElement.click(); e.preventDefault(); return; }
    if (/^[1-4]$/.test(e.key) && !e.ctrlKey && !e.metaKey) { this.go(this.sections[Number(e.key) - 1].id); return; }
    this.views[this.route].key?.(e);
  }
}
