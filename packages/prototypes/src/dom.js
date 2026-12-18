/**
 * Dom — the one place markup is written. Boxes from any @einoder/system layout become absolutely
 * placed elements; a line on the cut is drawn by the box that owns that edge (class t = top, s = side).
 */
export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);
const n = (v) => Math.round(v * 100) / 100;

export class Dom {
  /** Inline geometry for a box, relative to an origin. */
  static at(b, o = { x: 0, y: 0 }) {
    return `left:${n(b.x - o.x)}px;top:${n(b.y - o.y)}px;width:${n(b.w)}px;height:${n(b.h)}px`;
  }

  /** Classes for the lines a box owns. */
  static lines(b) {
    const out = [];
    if (b.borders?.top) out.push('t');
    if (b.borders?.left) out.push('s');
    return out.join(' ');
  }

  /** One box element. attrs: extra attribute string; cls: extra classes. */
  static box(b, { o, cls = '', attrs = '', html = '' } = {}) {
    return `<div class="b ${Dom.lines(b)} ${cls}" style="${Dom.at(b, o)}" ${attrs}>${html}</div>`;
  }

  /** A box that scrolls: the outer box owns the lines, the inner element scrolls its content. */
  static scroller(b, { o, id = '', html = '' } = {}) {
    return `<div class="b ${Dom.lines(b)}" style="${Dom.at(b, o)}"><div class="scroll" ${id ? `id="${id}"` : ''}>${html}</div></div>`;
  }

  /** A box of whole cells: x, y in cells/lines from the origin, w, h likewise. */
  static cells(g, x, y, w, h, { cls = '', attrs = '', html = '', top = false, side = false } = {}) {
    const b = { x: x * g.c, y: y * g.l, w: w * g.c, h: h * g.l, borders: { top: top ? 1 : 0, left: side ? 1 : 0 } };
    return Dom.box(b, { cls, attrs, html });
  }
}
