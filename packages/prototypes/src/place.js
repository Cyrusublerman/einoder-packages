/**
 * PlaceKeeper — keeps the reader's place across redraws and history moves (NA043, FI016, KB060).
 *
 * A redraw rebuilds the page from the model, so DOM nodes do not survive it. An element is found
 * again by its signature (its data-*, id, role and aria-label attributes) and its rank among
 * elements with the same signature; a scroll box with no signature by its rank among scroll boxes.
 *
 * A place is a route plus the view's own sub-place (the open work, the open part), so a view that
 * opens a new page itself still starts that page at the top. Each place keeps the scroll of every
 * box and the last focus inside the content. A redraw of the same place (a resize, the phone
 * keyboard, a breakpoint) puts back exactly what had focus, in the frame or the content; a return
 * to a place (Back, a tab, a digit key) puts back that place's last content focus, else keeps
 * focus on the frame control that was pressed.
 *
 * When the focused control is gone after a redraw (a tab that became the page list on a phone),
 * focus is lent to its stand-in, which the app names; the loan is remembered, so widening the
 * screen again gives focus back to the control itself.
 */
export class PlaceKeeper {
  static ATTRS = ['id', 'role', 'aria-label'];
  static BOXES = '.scroll,.pan';

  /** `where` names the place drawn now (route plus the view's sub-place), or null before the first draw. */
  constructor(root, where, { content = '#content', standIn = () => null } = {}) {
    this.root = root;
    this.where = where;
    this.standIn = standIn;
    this.lent = null; // { wanted: key, to: key } while a stand-in holds focus
    this.content = content;
    this.places = new Map(); // place -> { scroll: Map<key, {top, left}>, focus: key|null }
    this.current = null;
    this.held = null; // what had focus at the last save
    root.addEventListener('focusin', (e) => this.noteFocus(e.target));
  }

  /** The attributes that name an element, as one sorted string; null for an anonymous element. */
  static signature(attrs) {
    const parts = Object.entries(attrs)
      .filter(([k, v]) => v != null && (k.startsWith('data-') || PlaceKeeper.ATTRS.includes(k)))
      .map(([k, v]) => `${k}=${v}`)
      .sort();
    return parts.length ? parts.join('|') : null;
  }

  static attrs(el) {
    return Object.fromEntries([...el.attributes].map((a) => [a.name, a.value]));
  }

  /** '<signature>#<rank>', or '@box#<rank>' for an anonymous scroll box; null if neither. */
  key(el) {
    const sig = PlaceKeeper.signature(PlaceKeeper.attrs(el));
    if (sig) return `${sig}#${this.named(sig).indexOf(el)}`;
    if (el.matches(PlaceKeeper.BOXES)) return `@box#${[...this.root.querySelectorAll(PlaceKeeper.BOXES)].indexOf(el)}`;
    return null;
  }

  named(sig) {
    return [...this.root.querySelectorAll('*')].filter((x) => PlaceKeeper.signature(PlaceKeeper.attrs(x)) === sig);
  }

  find(key) {
    if (!key) return null;
    const at = key.lastIndexOf('#');
    const sig = key.slice(0, at); const n = Number(key.slice(at + 1));
    if (sig === '@box') return this.root.querySelectorAll(PlaceKeeper.BOXES)[n] ?? null;
    return this.named(sig)[n] ?? null;
  }

  record(place) {
    if (!this.places.has(place)) this.places.set(place, { scroll: new Map(), focus: null });
    return this.places.get(place);
  }

  inContent(el) { return !!el?.closest?.(this.content); }

  noteFocus(el) {
    const place = this.where();
    if (place != null && this.inContent(el)) this.record(place).focus = this.key(el);
  }

  /** Before a redraw: note every scroll box of the place now drawn, and what holds focus. */
  save() {
    const a = document.activeElement;
    this.held = a && a !== document.body && this.root.contains(a) ? { key: this.key(a), content: this.inContent(a) } : null;
    if (this.lent && this.held?.key === this.lent.to) this.held.key = this.lent.wanted;
    else this.lent = null;
    this.current = this.where();
    if (this.current == null) return;
    const r = this.record(this.current);
    for (const box of this.root.querySelectorAll(PlaceKeeper.BOXES)) {
      const k = this.key(box);
      if (k) r.scroll.set(k, { top: box.scrollTop, left: box.scrollLeft });
    }
    if (this.held?.content) r.focus = this.held.key;
  }

  /** After a redraw: put scroll and focus back where the place now drawn last had them. */
  restore() {
    const place = this.where();
    const same = place === this.current;
    this.current = place;
    const r = this.places.get(place);
    for (const [k, s] of r?.scroll ?? []) {
      const box = this.find(k);
      if (box) { box.scrollTop = s.top; box.scrollLeft = s.left; }
    }
    const target = same ? this.held?.key : (r?.focus ?? (this.held && !this.held.content ? this.held.key : null));
    let el = this.find(target);
    if (!el && target) {
      el = this.standIn(target);
      if (el) this.lent = { wanted: target, to: this.key(el) };
    }
    if (el && document.activeElement !== el) el.focus({ preventScroll: true });
  }
}
