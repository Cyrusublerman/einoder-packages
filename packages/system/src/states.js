/**
 * State taxonomy from the Design Law. State is shown by inversion,
 * error by the accent edge, never by new colours.
 */
export const STATES = Object.freeze([
  'uninitiated', 'loading', 'active', 'hover', 'selected', 'disabled', 'error', 'broken',
]);

const TRANSITIONS = Object.freeze({
  uninitiated: ['loading', 'active', 'disabled', 'error'],
  loading: ['active', 'error', 'broken'],
  active: ['hover', 'selected', 'disabled', 'error', 'loading', 'broken'],
  hover: ['active', 'selected', 'disabled'],
  selected: ['active', 'hover', 'disabled', 'error'],
  disabled: ['active'],
  error: ['active', 'loading', 'disabled'],
  broken: ['loading'],
});

export class StateModel {
  constructor(initial = 'uninitiated', onChange = null) {
    this.assertKnown(initial);
    this.state = initial;
    this.onChange = onChange;
  }

  assertKnown(state) {
    if (!STATES.includes(state)) throw new Error(`Unknown state "${state}"`);
  }

  can(next) {
    return TRANSITIONS[this.state].includes(next);
  }

  set(next) {
    this.assertKnown(next);
    if (next === this.state) return false;
    if (!this.can(next)) throw new Error(`Illegal state change ${this.state} → ${next}`);
    const prev = this.state;
    this.state = next;
    this.onChange?.(next, prev);
    return true;
  }

  /** Class name the renderer applies, e.g. "is-selected". */
  className(state = this.state) {
    return `is-${state}`;
  }

  /** Deterministic text for the loading state: the lexicon's [BUSY] tag, an optional count, no spinners. */
  static loadingText(subject = '', { done = null, total = null } = {}) {
    const count = total != null ? ` ${done ?? 0}/${total}` : '';
    return `[BUSY]${count}${subject ? ` LOADING ${String(subject).toUpperCase()}` : ''}`;
  }
}
