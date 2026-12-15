/**
 * Minimal DOM for node:test — enough tree, class, attribute, event and value
 * behaviour to exercise the renderer. It does no layout: geometry is measured
 * on the layout model (@einoder/system) and in a browser with DomProbe.
 */
class FakeText {
  constructor(text) { this.nodeType = 3; this.textContent = String(text); this.parentNode = null; }
}

class FakeClassList {
  constructor(el) { this.el = el; }
  get set() { return new Set(this.el._class.split(/\s+/).filter(Boolean)); }
  write(set) { this.el._class = [...set].join(' '); }
  add(...names) { const s = this.set; names.forEach((n) => s.add(n)); this.write(s); }
  remove(...names) { const s = this.set; names.forEach((n) => s.delete(n)); this.write(s); }
  contains(n) { return this.set.has(n); }
  toggle(n, force) { const on = force ?? !this.contains(n); if (on) this.add(n); else this.remove(n); return on; }
}

export class FakeElement {
  constructor(tag, doc) {
    this.nodeType = 1;
    this.tagName = tag.toUpperCase();
    this.ownerDocument = doc;
    this.childNodes = [];
    this.parentNode = null;
    this.attributes = new Map();
    this.dataset = {};
    this.listeners = new Map();
    this._class = '';
    this.classList = new FakeClassList(this);
    this.hidden = false;
    this.value = '';
    const props = new Map();
    this.style = { setProperty: (k, v) => props.set(k, v), getPropertyValue: (k) => props.get(k) ?? '', props };
  }

  get className() { return this._class; }
  set className(v) { this._class = String(v); }
  get children() { return this.childNodes.filter((n) => n.nodeType === 1); }
  get textContent() { return this.childNodes.map((n) => n.textContent).join(''); }
  set textContent(v) { this.replaceChildren(); if (v !== '' && v != null) this.appendChild(new FakeText(v)); }

  appendChild(child) {
    child.parentNode?.removeChild(child);
    child.parentNode = this;
    this.childNodes.push(child);
    return child;
  }

  append(...nodes) { nodes.forEach((n) => this.appendChild(typeof n === 'string' ? new FakeText(n) : n)); }
  removeChild(child) { this.childNodes = this.childNodes.filter((n) => n !== child); child.parentNode = null; return child; }
  remove() { this.parentNode?.removeChild(this); }
  replaceChildren(...nodes) { [...this.childNodes].forEach((n) => this.removeChild(n)); this.append(...nodes); }
  setAttribute(k, v) { this.attributes.set(k, String(v)); }
  getAttribute(k) { return this.attributes.get(k) ?? null; }

  addEventListener(type, fn) {
    if (!this.listeners.has(type)) this.listeners.set(type, []);
    this.listeners.get(type).push(fn);
  }

  dispatch(type, extra = {}) {
    const event = { type, target: this, preventDefault() {}, ...extra };
    for (const fn of this.listeners.get(type) ?? []) fn(event);
  }

  click() { this.dispatch('click'); }
}

export function installFakeDom() {
  const doc = {
    createElement: (tag) => new FakeElement(tag, doc),
    createElementNS: (ns, tag) => Object.assign(new FakeElement(tag, doc), { namespaceURI: ns }),
  };
  doc.documentElement = new FakeElement('html', doc);
  globalThis.document = doc;
  return doc;
}

export function walk(root, visit) {
  visit(root);
  for (const c of root.children) walk(c, visit);
}

export function findAll(root, predicate) {
  const out = [];
  walk(root, (el) => { if (predicate(el)) out.push(el); });
  return out;
}

export const byClass = (root, name) => findAll(root, (el) => el.classList.contains(name));

/** A detached element to mount into. */
export const createHost = () => globalThis.document.createElement('div');
