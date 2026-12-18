/**
 * A second site on the SiteBoy system: a small studio portfolio with its own
 * aesthetic. Home is the tree, each collection is a gallery, all inside one page frame.
 */
import { Aesthetic } from '@einoder/system';
import { GalleryView, PageShell, ThemeStyle, TreeView } from '@einoder/ui';

export const STUDIO_AESTHETIC = Aesthetic.siteboy().with({
  f: 16,
  roles: { bg: 'navy', text: 'white', border: 'teal', accent: 'yellow' },
  inverted: { bg: 'white', text: 'navy', border: 'teal', accent: 'navy' },
  margin: { mode: 'S' },
});

export class StudioSite {
  constructor(data, { aesthetic = STUDIO_AESTHETIC, viewport = { w: 1280, h: 800 } } = {}) {
    this.data = data;
    this.aesthetic = aesthetic;
    this.viewport = viewport;
    this.theme = new ThemeStyle(aesthetic);
    this.shell = new PageShell({ aesthetic, title: data.title, section: 'Index', nav: 'Sections', footer: data.footer });
    this.view = null;
  }

  render() {
    const root = this.shell.render();
    root.appendChild(this.theme.render());
    this.shell.resizeTo(this.viewport);
    this.showHome();
    return root;
  }

  contentWidth() { return this.shell.result.boxes.find((b) => b.id === 'content').w; }

  show(view, section) {
    this.view?.destroy();
    this.view = view;
    this.shell.texts['subheader-title'] = section.toUpperCase();
    this.shell.draw();
    this.shell.content.appendChild(view.render());
    return view;
  }

  showHome() {
    const tree = {
      label: this.data.title,
      children: this.data.collections.map((c) => ({ id: c.id, label: c.title, description: c.blurb, children: c.items.map((it, i) => ({ id: `${c.id}--${i}`, label: it.label })) })),
    };
    return this.show(new TreeView(tree, {
      aesthetic: this.aesthetic,
      // A branch folds; a leaf opens its collection.
      onSelect: (node) => { if (node && !node.children?.length) this.showCollection(node.id.split('--')[0]); },
    }), 'Index');
  }

  showCollection(id) {
    const c = this.data.collections.find((x) => x.id === id);
    return this.show(new GalleryView(c.items, {
      aesthetic: this.aesthetic, mode: c.layout ?? 'grid', width: this.contentWidth(), viewportW: this.viewport.w,
    }), c.title);
  }

  /** Model-level audit of everything on screen. */
  audit() {
    return [this.shell.audit(), this.view.audit()];
  }
}
