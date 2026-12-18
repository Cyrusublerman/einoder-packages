/**
 * Theme — writes the Aesthetic's tokens onto the page and switches ground and ink.
 * Two tones carry everything; colour is only for status and links (lexicon).
 */
import { Aesthetic } from '@einoder/system/aesthetic.js';

// Status and link colours per tone. VGA has no light blue, so a link is aqua on black and blue on white.
const SIGNAL = {
  roles: { link: '#00ffff', fail: '#ff0000', warn: '#ffff00', ok: '#00ff00', dim: '#808080' },
  inverted: { link: '#0000ff', fail: '#800000', warn: '#808000', ok: '#008000', dim: '#808080' },
};

export class Theme {
  constructor(aesthetic = Aesthetic.siteboy()) {
    this.aesthetic = aesthetic;
    try { this.set = localStorage.getItem('sb-theme') === 'inverted' ? 'inverted' : 'roles'; } catch { this.set = 'roles'; }
  }

  apply(root = document.documentElement) {
    const c = this.aesthetic.colours(this.set);
    const vars = { '--bg': c.bg, '--ink': c.text, '--rule': c.border, ...Object.fromEntries(Object.entries(SIGNAL[this.set]).map(([k, v]) => [`--${k}`, v])) };
    for (const [k, v] of Object.entries(vars)) root.style.setProperty(k, v);
    root.style.colorScheme = this.set === 'roles' ? 'dark' : 'light';
  }

  toggle() {
    this.set = this.set === 'roles' ? 'inverted' : 'roles';
    try { localStorage.setItem('sb-theme', this.set); } catch { /* private mode */ }
    this.apply();
  }
}
