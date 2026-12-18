/**
 * Steps — the fewest-steps principle as a measure: presses from arriving on a page to each
 * destination in a navigation tree. A closed branch costs one press to open; the destination
 * costs one press. Budget: every destination within maxSteps (default 2: open, then go).
 */
export class Steps {
  constructor({ defaultCollapsed = true, maxSteps = 2 } = {}) {
    Object.assign(this, { defaultCollapsed, maxSteps });
  }

  /** [{ path, label, steps }] for every leaf. */
  toEach(tree) {
    const out = [];
    const walk = (node, depth, opened, path) => {
      const kids = node.children ?? [];
      if (!kids.length) { out.push({ path, label: node.label ?? '', steps: opened + 1 }); return; }
      const closed = depth > 0 && (node.collapsed ?? this.defaultCollapsed);
      kids.forEach((k, i) => walk(k, depth + 1, opened + (closed ? 1 : 0), `${path}.${i}`));
    };
    walk(tree, 0, 0, '0');
    return out;
  }

  /** Destinations over budget. Empty when every page is within maxSteps. */
  over(tree) { return this.toEach(tree).filter((d) => d.steps > this.maxSteps); }
}
