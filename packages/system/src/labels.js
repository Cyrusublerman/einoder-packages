/**
 * Label taxonomy and text treatment.
 * Controls: UPPERCASE at F×0.75. Block titles: Title Case at F.
 * Prose and errors: Sentence case. Status cells: "LABEL: VALUE".
 */
const SMALL_WORDS = new Set(['a', 'an', 'and', 'as', 'at', 'by', 'for', 'in', 'of', 'on', 'or', 'the', 'to', 'vs']);

export class LabelFormatter {
  control(text = '') {
    return String(text).toUpperCase();
  }

  title(text = '') {
    return String(text)
      .toLowerCase()
      .split(/(\s+)/)
      .map((w, i) => (i > 0 && SMALL_WORDS.has(w) ? w : w.charAt(0).toUpperCase() + w.slice(1)))
      .join('');
  }

  prose(text = '') {
    const s = String(text).trim();
    return s.charAt(0).toUpperCase() + s.slice(1);
  }

  /** Status cell: "LABEL: VALUE". */
  status(label, value) {
    return `${this.control(label)}: ${this.control(value)}`;
  }

  /** Stable config key from a label, as SiteBoy's _makeKey does. */
  key(label = '') {
    return String(label)
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+(.)?/g, (_, c) => (c ? c.toUpperCase() : ''));
  }

  /** Numeric readout with fixed precision and optional unit. */
  readout(value, precision = 0, unit = '') {
    const n = Number(value);
    const s = Number.isFinite(n) ? n.toFixed(precision) : '—';
    return unit ? `${s} ${unit}` : s;
  }
}

export const labels = new LabelFormatter();
