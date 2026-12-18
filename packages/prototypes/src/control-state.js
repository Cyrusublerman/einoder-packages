/**
 * ControlState — the values behind ControlRow controls and the one place their input is read:
 * presses (open, pick, choose, toggle, step), typing, and range drags. A view gives it the
 * container and a redraw; it keeps the values inside each spec's bounds and step.
 */
export class ControlState {
  constructor(specs, onChange) {
    this.spec = Object.fromEntries(specs.map((s) => [s.key, s]));
    this.values = Object.fromEntries(specs.filter((s) => s.type !== 'button').map((s) => [s.key, s.value]));
    this.open = new Set(specs.filter((s) => s.open).map((s) => s.key));
    this.onChange = onChange;
  }

  get(key) { return this.values[key]; }

  /** A value brought inside the spec: numbers clamped and set to the step. */
  clean(spec, v) {
    if (spec.type !== 'number' && spec.type !== 'slider') return v;
    const n = Number(v);
    if (!Number.isFinite(n)) return this.values[spec.key];
    const places = (String(spec.step ?? 1).split('.')[1] ?? '').length;
    return Number(Math.min(spec.max, Math.max(spec.min, Math.round(n / spec.step) * spec.step)).toFixed(places));
  }

  set(key, v, how = 'set') {
    const spec = this.spec[key];
    this.values[key] = this.clean(spec, v);
    this.onChange(key, this.values[key], how);
  }

  owns(t) { return Boolean(t?.dataset?.key && this.spec[t.dataset.key]); }

  /** A press on a control; true when it was one of ours. */
  press(t) {
    if (!this.owns(t)) return false;
    const d = t.dataset; const spec = this.spec[d.key];
    if (d.act === 'increment' || d.act === 'decrement') this.set(d.key, this.values[d.key] + (d.act === 'increment' ? 1 : -1) * spec.step, 'step');
    else if (d.act === 'toggle') this.set(d.key, !this.values[d.key], 'toggle');
    else if (d.act === 'choose' || d.act === 'pick') {
      const o = spec.options.find((x) => String(x.value ?? x) === d.value);
      this.open.delete(d.key);
      this.set(d.key, o.value ?? o, 'pick');
    } else if (d.act === 'open') {
      if (this.open.has(d.key)) this.open.delete(d.key); else this.open.add(d.key);
      this.onChange(d.key, this.values[d.key], 'open');
    } else if (d.act === 'press') this.onChange(d.key, null, 'press');
    else return false;
    return true;
  }

  typed(t) { if (this.owns(t) && t.matches('input')) this.set(t.dataset.key, t.value, 'typed'); }

  /** Arrow keys on a focused range move it a step; Enter leaves a field. */
  keydown(e) {
    const t = e.target;
    if (!this.owns(t)) return;
    if (t.dataset.act === 'range' && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      const spec = this.spec[t.dataset.key];
      this.set(t.dataset.key, this.values[t.dataset.key] + (e.key === 'ArrowRight' ? 1 : -1) * spec.step, 'step');
      e.preventDefault();
    } else if (e.key === 'Enter' && t.matches('input')) t.blur();
  }

  /** Range: the value follows the cell under the finger. c: cell width in px. */
  drag(e, c) {
    const t = e.target.closest('[data-act="range"]');
    if (!this.owns(t)) return;
    const k = t.dataset.key; const spec = this.spec[k];
    const r = t.getBoundingClientRect();
    const at = (ev) => spec.min + Math.min(1, Math.max(0, (ev.clientX - r.left - c) / (r.width - 2 * c))) * (spec.max - spec.min);
    this.set(k, at(e), 'drag');
    const move = (ev) => this.set(k, at(ev), 'drag');
    const up = (ev) => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); this.set(k, at(ev), 'set'); };
    addEventListener('pointermove', move);
    addEventListener('pointerup', up);
    e.preventDefault();
  }
}
