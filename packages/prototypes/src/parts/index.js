/**
 * The parts inventory: every part in group order, the specs its live controls use, and the
 * standard names (the rulebook's element kinds and common GUI and terminal lists) each matched to a page.
 */
import { ACTING } from './acting.js';
import { MENUS_PARTS } from './menus.js';
import { CHOOSING } from './choosing.js';
import { TYPING } from './typing.js';
import { MOVING } from './moving.js';
import { SHOWING } from './showing.js';
import { TELLING } from './telling.js';
import { ASKING } from './asking.js';
import { WINDOWS } from './windows.js';

export const PARTS = [...ACTING, ...MENUS_PARTS, ...CHOOSING, ...TYPING, ...MOVING, ...SHOWING, ...TELLING, ...ASKING, ...WINDOWS];
export const GROUPS = [...new Set(PARTS.map((x) => x.group))];
export const SPECS = PARTS.flatMap((x) => x.specs ?? []);

/** Names from the rulebook's element kinds and the usual GUI and terminal inventories. */
export const STANDARD = [
  'Accordion', 'Alert', 'About box', 'Autocomplete', 'Badge', 'Banner', 'Breadcrumbs', 'Button', 'Calendar', 'Chart', 'Checkbox', 'Clipboard',
  'Close button', 'Colour picker', 'Combo box', 'Command link', 'Command palette', 'Context menu', 'Data grid', 'Date picker', 'Desktop icon',
  'Dialog', 'Disclosure', 'Documentation', 'Drag and drop', 'Drop-down list', 'Editable table', 'Empty state', 'Error page', 'File input',
  'File picker', 'Files', 'Form', 'Gauge', 'Group', 'Help', 'Image', 'Inline validation', 'Key strip', 'Keyboard shortcut hints', 'Label',
  'Link', 'List', 'List box', 'Maximise', 'Menu bar', 'Message box', 'Meter', 'Minimise', 'Modal dialog', 'Move and resize',
  'Multi-select list', 'Non-modal dialog', 'Notification', 'Number field', 'Page', 'Pagination', 'Panel', 'Password field', 'Popup',
  'Progress bar', 'Property sheet', 'Radio button', 'Range slider', 'Redo', 'Save dialog', 'Scroll area', 'Scroll bar', 'Search field',
  'Search with results', 'Select', 'Slider', 'Spin box', 'Split panes', 'Start menu', 'Status bar', 'Submenu', 'Table', 'Tabs', 'Taskbar',
  'Terminal', 'Text area', 'Text field', 'Time picker', 'Title', 'Title bar', 'Toast', 'Toggle', 'Toggle button', 'Toggle switch', 'Toolbar',
  'Tooltip', 'Tree', 'Tree grid', 'Undo', 'Window', 'Wizard',
];

const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

/** Each standard name with the index of the part that shows it, or -1 where there is none. */
export const INDEX = STANDARD.map((name) => ({
  name,
  at: PARTS.findIndex((x) => [x.title, ...(x.aka ?? [])].some((a) => norm(a) === norm(name))),
}));
