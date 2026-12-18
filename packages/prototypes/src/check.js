/**
 * GridCheck — measures the real page on the device: every placed box must start on a cell and be
 * whole cells wide and whole lines tall, and the loaded face must be 3/5 F wide per letter.
 * Results are shown in the footer and on the Notes page, so the claim is checked where it is seen.
 */
export class GridCheck {
  constructor(tolerance = 0.5) { this.tolerance = tolerance; }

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
    const off = (v, u) => Math.abs(v - Math.round(v / u) * u) > this.tolerance;
    const findings = [];
    let checked = 0;
    for (const el of frameEl.querySelectorAll('.b')) {
      const r = el.getBoundingClientRect();
      if (!r.width && !r.height) continue;
      // Boxes inside a scroller are measured from the scroller's content origin.
      const sc = el.closest('.scroll');
      let x = r.left - o.left; let y = r.top - o.top;
      if (sc && sc !== el) { const s = sc.getBoundingClientRect(); x = r.left - s.left + sc.scrollLeft + (s.left - o.left); y = r.top - s.top + sc.scrollTop + (s.top - o.top); }
      checked++;
      const bad = [];
      if (off(x, g.c)) bad.push(`x ${(x / g.c).toFixed(2)}c`);
      if (off(y, g.l)) bad.push(`y ${(y / g.l).toFixed(2)}l`);
      if (off(r.width, g.c)) bad.push(`w ${(r.width / g.c).toFixed(2)}c`);
      if (off(r.height, g.l)) bad.push(`h ${(r.height / g.l).toFixed(2)}l`);
      if (bad.length) findings.push({ el: el.dataset.id ?? el.className, bad: bad.join(' ') });
    }
    const font = this.font(g);
    return { checked, findings, font, fontOk: Math.abs(font - 1) < 0.005, passed: !findings.length && Math.abs(font - 1) < 0.005 };
  }
}
