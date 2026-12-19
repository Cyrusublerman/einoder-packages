/**
 * GridCheck — measures the real page on the device: every placed box must start on a cell and be
 * whole cells wide and whole lines tall, and the loaded face must be 3/5 F wide per letter.
 * Results are shown in the footer and on the Notes page, so the claim is checked where it is seen.
 */
export class GridCheck {
  /**
   * Every surface (the frame, the page, a pan box) and every box on it snaps to device pixels, half a
   * device pixel at most each time. So an edge may sit half a device pixel from its exact cell line for
   * each surface it is drawn on, and a size may differ by one device pixel; anything more is off the grid.
   * The browser lays out in 1/64 px steps, so each surface may add 1/64 px to that.
   */
  constructor(dpr = globalThis.devicePixelRatio || 1) { this.dpr = dpr; this.size = 1 / dpr + 0.01; }

  edge(depth) { return (depth + 1) * (0.5 / this.dpr + 1 / 64); }

  /** Width of one letter of the page font, in cells. */
  font(g) {
    const probe = document.createElement('span');
    probe.textContent = 'M'.repeat(100);
    probe.style.cssText = `position:absolute;visibility:hidden;white-space:pre;font:${g.f}px/1 var(--font)`;
    document.body.appendChild(probe);
    const w = probe.getBoundingClientRect().width / 100;
    probe.remove();
    return w / g.c;
  }

  run(frameEl, g) {
    const o = frameEl.getBoundingClientRect();
    const off = (v, u, t) => Math.abs(v - Math.round(v / u) * u) > t;
    const findings = [];
    let checked = 0;
    for (const el of frameEl.querySelectorAll('.b')) {
      const r = el.getBoundingClientRect();
      if (!r.width && !r.height) continue;
      // Boxes inside scrollers (the page, a pan box) are measured as if nothing were scrolled.
      let x = r.left - o.left; let y = r.top - o.top; let depth = 0;
      for (let sc = el.parentElement?.closest('.scroll,.pan'); sc && frameEl.contains(sc); sc = sc.parentElement?.closest('.scroll,.pan')) { x += sc.scrollLeft; y += sc.scrollTop; depth++; }
      checked++;
      const bad = [];
      if (off(x, g.c, this.edge(depth))) bad.push(`x ${(x / g.c).toFixed(2)}c`);
      if (off(y, g.l, this.edge(depth))) bad.push(`y ${(y / g.l).toFixed(2)}l`);
      if (off(r.width, g.c, this.size)) bad.push(`w ${(r.width / g.c).toFixed(2)}c`);
      if (off(r.height, g.l, this.size)) bad.push(`h ${(r.height / g.l).toFixed(2)}l`);
      if (bad.length) findings.push({ el: el.dataset.id ?? el.className, bad: bad.join(' ') });
    }
    const font = this.font(g);
    return { checked, findings, font, fontOk: Math.abs(font - 1) < 0.005, passed: !findings.length && Math.abs(font - 1) < 0.005 };
  }
}
