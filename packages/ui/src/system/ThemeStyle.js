/**
 * ThemeStyle — one <style> element holding Aesthetic.toCss(). Swap the aesthetic and
 * every token on the page changes with it; html.inverted keeps working.
 */
import { Aesthetic } from '@einoder/system/aesthetic.js';
import { BaseComponent } from '../foundation.js';

export class ThemeStyle extends BaseComponent {
  constructor(aesthetic = Aesthetic.siteboy()) {
    super({ componentType: 'theme-style' });
    this.aesthetic = aesthetic;
  }

  render() {
    this.element = this.createElement('style', 'theme-style');
    this.apply(this.aesthetic);
    return this.element;
  }

  apply(aesthetic) {
    this.aesthetic = aesthetic;
    if (!this.element) return this;
    this.element.textContent = aesthetic.toCss();
    this.element.dataset.fingerprint = aesthetic.fingerprint();
    return this;
  }
}
