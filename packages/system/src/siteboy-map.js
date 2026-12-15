/**
 * Where every SiteBoy module went. SiteBoy names are often odd (art_section.js holds
 * the gallery router, masonry-gallery.js holds the ImageGrid, layout.js holds the page
 * header), so this table is matched against the real file tree by scripts/map-modules.mjs,
 * which reports any module that no rule covers.
 *
 * status: system  — has a tested equivalent in @einoder/system or @einoder/ui
 *         theme   — now a parameter of Aesthetic
 *         gap     — UI still to port
 *         not-ui  — compute, data, services or site plumbing; outside a UI system
 *
 * match: 'dir/' prefix, 'file.js', or 'file.js#ExportName'. The most specific rule wins.
 */
export const SITEBOY_MODULES = Object.freeze([
  // Layout and theme
  { match: 'core/config.js', status: 'system', becomes: 'PageFrame (layout splits) + Aesthetic (F, margin presets, breakpoints)' },
  { match: 'core/f-config.js', status: 'theme', becomes: 'Aesthetic.f / Scale' },
  { match: 'shared/dynamic-f-utils.js', status: 'theme', becomes: 'Aesthetic.with({ f })' },
  { match: 'core/font-loader.js', status: 'theme', becomes: 'Aesthetic.font + tokens.css @import' },
  { match: 'shared/foundation.js#BaseComponent', status: 'system', becomes: '@einoder/ui BaseComponent' },
  { match: 'shared/foundation.js#BaseNavigationDropdown', status: 'system', becomes: 'SelectControl anchored list' },
  { match: 'shared/layout.js#PageHeader', status: 'system', becomes: 'PageShell header (title | nav | toggle)' },
  { match: 'shared/layout.js#Subheader', status: 'system', becomes: 'PageShell subheader (title | prev | next)' },
  { match: 'shared/layout.js#PageFooter', status: 'system', becomes: 'PageShell footer' },
  { match: 'shared/layout.js#PageContainer', status: 'system', becomes: 'PageFrame / PageShell' },
  { match: 'shared/layout.js#Panel', status: 'system', becomes: 'Block' },
  { match: 'shared/layout.js#Grid', status: 'system', becomes: 'Partition.row / GridLayout' },
  { match: 'shared/layout.js#Spacing', status: 'theme', becomes: 'Scale sizes' },
  { match: 'shared/components/container/Grid.js', status: 'system', becomes: 'Partition.row / GridLayout' },
  { match: 'shared/components/container/Stack.js', status: 'system', becomes: 'Partition.column' },
  { match: 'shared/components/container/Section.js', status: 'system', becomes: 'Block (collapsible)' },
  { match: 'shared/components/container/Tabs.js', status: 'system', becomes: 'TabBar' },
  { match: 'shared/components/container/FileTable.js', status: 'system', becomes: 'DataTable' },
  { match: 'shared/components/container/Collection.js', status: 'gap', becomes: 'list view' },

  // Home page and index variants
  { match: 'sections/home_section.js', status: 'system', becomes: "PageFrame chrome 'home' + TreeView (pan not ported)" },
  { match: 'shared/tree-toc-core.js', status: 'system', becomes: 'TreeLayout' },
  { match: 'shared/content.js#TreeTOC', status: 'system', becomes: 'TreeLayout + TreeView' },
  { match: 'shared/index-map-toc.js', status: 'system', becomes: 'TreeLayout (INDEX/MAP modes not ported)' },
  { match: 'shared/index-map-view.js', status: 'gap', becomes: 'map view' },
  { match: 'sections/index_map_section.js', status: 'gap', becomes: 'map view' },

  // Galleries
  { match: 'shared/masonry-gallery.js#ImageGrid', status: 'system', becomes: 'GridLayout + GalleryView' },
  { match: 'shared/masonry-gallery.js#MasonryGallery', status: 'system', becomes: "MasonryLayout + GalleryView mode 'masonry'" },
  { match: 'shared/masonry-gallery.js#GalleryLightbox', status: 'gap', becomes: 'lightbox' },
  { match: 'shared/masonry-gallery.js#ArtworkPage', status: 'gap', becomes: 'artwork block stack' },
  { match: 'shared/masonry-gallery.js#HorizontalImageStrip', status: 'gap', becomes: 'image strip' },
  { match: 'sections/art_section.js', status: 'system', becomes: 'GalleryView routes (data loading is site code)' },
  { match: 'shared/r2-integration-example.js', status: 'not-ui', becomes: 'example code' },
  { match: 'shared/gallery-upload.js', status: 'not-ui', becomes: 'site service' },

  // Tool base
  { match: 'tools/core/tool-base.js', status: 'system', becomes: 'ToolSchema + SiteBoyConfigAdapter + ToolShell + ToolFrame' },
  { match: 'tools/core/tool-test-ui.js', status: 'system', becomes: 'DesignAudit + DomProbe + node tests' },
  { match: 'tools/tool-test-ui.js', status: 'system', becomes: 'DesignAudit + DomProbe + node tests' },
  { match: 'shared/components/tool/ToolContainer.js', status: 'system', becomes: 'ToolShell' },
  { match: 'shared/components/tool/ToolSidebar.js', status: 'system', becomes: 'ToolShell sidebar' },
  { match: 'shared/components/tool/ToolTabs.js', status: 'system', becomes: 'TabBar' },
  { match: 'shared/components/tool/CategoryTabsBar.js', status: 'system', becomes: 'TabBar' },
  { match: 'shared/components/tool/ToolToolbar.js', status: 'system', becomes: 'Toolbar' },
  { match: 'shared/components/tool/ToolbarPanelStack.js', status: 'system', becomes: 'Block stack' },
  { match: 'shared/components/tool/ToolCanvas.js', status: 'system', becomes: 'ToolShell surface' },
  { match: 'shared/components/tool/NavigationDropdown.js', status: 'system', becomes: 'SelectControl' },
  { match: 'shared/components/tool/SeedInput.js', status: 'system', becomes: 'NumberControl' },
  { match: 'shared/components/tool/', status: 'gap', becomes: 'generator, canvas-mode and transport controls' },
  { match: 'sections/tools_section.js', status: 'system', becomes: 'ToolShell host (routing is site code)' },

  // Controls
  { match: 'shared/components/input/Button.js', status: 'system', becomes: 'ButtonControl' },
  { match: 'shared/components/input/Slider.js', status: 'system', becomes: 'SliderControl' },
  { match: 'shared/components/input/NumericInput.js', status: 'system', becomes: 'NumberControl' },
  { match: 'shared/components/input/TextInput.js', status: 'system', becomes: 'TextControl' },
  { match: 'shared/components/input/Select.js', status: 'system', becomes: 'SelectControl' },
  { match: 'shared/components/input/Dropdown.js', status: 'system', becomes: 'SelectControl' },
  { match: 'shared/components/input/ToggleGroup.js', status: 'system', becomes: 'ChoiceControl / ToggleControl' },
  { match: 'shared/components/input/ColorInput.js', status: 'system', becomes: 'ColorControl' },
  { match: 'shared/components/input/CanvasSizePair.js', status: 'system', becomes: 'two NumberControls in one Block' },
  { match: 'shared/components/input/', status: 'gap', becomes: 'specialist inputs (equation, modulator, palette, gradient, file)' },
  { match: 'shared/interactive.js#Button', status: 'system', becomes: 'ButtonControl' },
  { match: 'shared/interactive.js#ButtonGroup', status: 'system', becomes: 'Toolbar actions' },
  { match: 'shared/interactive.js#Input', status: 'system', becomes: 'TextControl' },
  { match: 'shared/interactive.js#Select', status: 'system', becomes: 'SelectControl' },
  { match: 'shared/interactive.js#Dropdown', status: 'system', becomes: 'SelectControl' },
  { match: 'shared/interactive.js#NumericInput', status: 'system', becomes: 'NumberControl' },
  { match: 'shared/interactive.js#CollapsibleBase', status: 'system', becomes: 'Block' },
  { match: 'shared/interactive.js#CollapsibleSection', status: 'system', becomes: 'Block' },
  { match: 'shared/interactive.js#ProgressBar', status: 'gap', becomes: 'progress readout' },
  { match: 'shared/interactive.js', status: 'gap', becomes: 'menu, breadcrumb, lightbox, carousel, sequencers' },
  { match: 'shared/components/output/Text.js', status: 'system', becomes: 'ReadoutControl' },
  { match: 'shared/components/output/ProgressBar.js', status: 'gap', becomes: 'progress readout' },
  { match: 'shared/components/feedback/', status: 'system', becomes: 'StateModel (loading, error, disabled)' },
  { match: 'shared/components/feedback/ModalConfirm.js', status: 'gap', becomes: 'confirm dialog' },

  // Page content
  { match: 'shared/content.js#Table', status: 'system', becomes: 'DataTable' },
  { match: 'shared/content.js#StatusDisplay', status: 'system', becomes: 'Toolbar status / ReadoutControl' },
  { match: 'shared/content.js', status: 'gap', becomes: 'prose blocks (heading, paragraph, media, markdown, TOCs)' },
  { match: 'sections/project-page.js', status: 'gap', becomes: 'block page' },
  { match: 'sections/', status: 'gap', becomes: 'section pages on PageShell' },
  { match: 'shared/graphs.js', status: 'gap', becomes: 'charts' },
  { match: 'shared/specialized.js#VGAGrid', status: 'theme', becomes: 'Aesthetic palette (VGA_PALETTE)' },
  { match: 'shared/specialized.js', status: 'gap', becomes: 'canvas and animation controls' },
  { match: 'shared/components/navigation/', status: 'gap', becomes: 'scrollbar' },
  { match: 'shared/components/drawing/', status: 'gap', becomes: 'drawing surfaces' },
  { match: 'shared/components/output/', status: 'gap', becomes: 'media and canvas outputs' },
  { match: 'shared/components/three-d/', status: 'gap', becomes: '3D viewers' },
  { match: 'shared/components/admin/AdminTabBar.js', status: 'system', becomes: 'TabBar' },
  { match: 'shared/components/admin/', status: 'gap', becomes: 'admin editors' },
  { match: 'shared/p5-integration.js', status: 'gap', becomes: 'canvas surface adapters' },
  { match: 'shared/pkl-public-ui.js', status: 'gap', becomes: 'blog page' },

  // Outside a UI system
  { match: 'core/', status: 'not-ui', becomes: 'site runtime (router, loader, cleanup)' },
  { match: 'admin/', status: 'not-ui', becomes: 'site admin' },
  { match: 'tools/', status: 'not-ui', becomes: 'tool algorithms' },
  { match: 'shared/algorithms/', status: 'not-ui', becomes: 'compute' },
  { match: 'shared/image-adjustments/', status: 'not-ui', becomes: 'compute' },
  { match: 'shared/workers/', status: 'not-ui', becomes: 'compute' },
  { match: 'shared/data/', status: 'not-ui', becomes: 'data' },
  { match: 'shared/typography/', status: 'not-ui', becomes: 'font data' },
  { match: 'shared/utils/', status: 'not-ui', becomes: 'helpers' },
  { match: 'shared/', status: 'not-ui', becomes: 'site services' },
]);

/** Most specific rule for a file and (optional) export name. */
export function mapModule(file, name = null, rules = SITEBOY_MODULES) {
  const exact = name && rules.find((r) => r.match === `${file}#${name}`);
  if (exact) return exact;
  const whole = rules.find((r) => r.match === file);
  if (whole) return whole;
  return rules
    .filter((r) => r.match.endsWith('/') && file.startsWith(r.match))
    .sort((a, b) => b.match.length - a.match.length)[0] ?? null;
}
