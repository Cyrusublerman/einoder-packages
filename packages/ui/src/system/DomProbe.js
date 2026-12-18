/**
 * DomProbe — measures a rendered page and runs the @einoder/system DesignAudit on it.
 * Reads getBoundingClientRect and getComputedStyle; the page must be laid out by a browser.
 * Works on any DOM, not only ToolShell: mark partitions with data-part, flexible
 * dimensions with data-flex="w" | "h" | "wh".
 */
import { Aesthetic } from '@einoder/system/aesthetic.js';
import { DesignAudit } from '@einoder/system/audit.js';

const ROLE = { control: 'control', title: 'title', panel: 'stack', block: 'stack' };
const SIDES = ['top', 'right', 'bottom', 'left'];
const cap = (s) => s[0].toUpperCase() + s.slice(1);

export class DomProbe {
  constructor(root, { aesthetic = Aesthetic.siteboy(), view = globalThis, roleVars = ['--c-bg', '--c-text', '--c-border', '--c-accent'] } = {}) {
    this.root = root;
    this.aesthetic = aesthetic;
    this.scale = aesthetic.scale;
    this.view = view;
    this.roleVars = roleVars;
  }

  /** Role colours resolved to the computed rgb() strings the browser reports. */
  palette() {
    const probe = this.root.ownerDocument.createElement('span');
    this.root.appendChild(probe);
    const out = this.roleVars.map((v) => {
      probe.style.setProperty('color', `var(${v})`);
      return this.view.getComputedStyle(probe).color;
    });
    probe.remove();
    return out;
  }

  collect() {
    const origin = this.root.getBoundingClientRect();
    const boxes = [];
    const ids = new Map();
    let n = 0;
    const visit = (el, parentId) => {
      if (el.hidden || this.view.getComputedStyle(el).display === 'none') return;
      let myParent = parentId;
      const cs = this.view.getComputedStyle(el);
      if (el.dataset?.part) {
        const r = el.getBoundingClientRect();
        const id = el.dataset.id ?? el.dataset.key ?? `${el.dataset.part}#${n++}`;
        ids.set(el, id);
        boxes.push({
          id,
          parent: parentId,
          role: ROLE[el.dataset.part] ?? el.dataset.part,
          x: r.left - origin.left, y: r.top - origin.top, w: r.width, h: r.height,
          borders: Object.fromEntries(SIDES.map((s) => [s, parseFloat(cs[`border${cap(s)}Width`]) || 0])),
          flex: { w: /w/.test(el.dataset.flex ?? ''), h: /h/.test(el.dataset.flex ?? '') },
          scroll: /(auto|scroll)/.test(cs.overflowY),
          ...this.paint(cs),
        });
        myParent = id;
      }
      const ownText = [...el.childNodes].filter((c) => c.nodeType === 3).map((c) => c.textContent).join('').trim();
      if (ownText) {
        boxes.push({
          id: `text#${n++}`, parent: null, role: 'text', x: 0, y: 0, w: 0, h: 0,
          borders: { top: 0, right: 0, bottom: 0, left: 0 }, flex: { w: true, h: true },
          fontSize: parseFloat(cs.fontSize), text: ownText, ...this.paint(cs),
        });
      }
      for (const child of el.children) visit(child, myParent);
    };
    visit(this.root, null);
    return boxes;
  }

  paint(cs) {
    const colors = [cs.color];
    if (cs.backgroundColor !== 'rgba(0, 0, 0, 0)' && cs.backgroundColor !== 'transparent') colors.push(cs.backgroundColor);
    for (const s of SIDES) if (parseFloat(cs[`border${cap(s)}Width`]) > 0) colors.push(cs[`border${cap(s)}Color`]);
    return {
      colors,
      radius: parseFloat(cs.borderTopLeftRadius) || 0,
      shadow: cs.boxShadow && cs.boxShadow !== 'none' ? cs.boxShadow : null,
      gradient: /gradient/.test(cs.backgroundImage ?? '') ? cs.backgroundImage : null,
    };
  }

  run() {
    return new DesignAudit(this.scale, { palette: this.palette() }).run(this.collect());
  }
}
