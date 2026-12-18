import { App } from './app.js';
import { GalleryView } from './gallery.js';
import { ToolView } from './tool.js';
import { DesktopView } from './desktop.js';
import { NotesView } from './notes.js';

new App(document.getElementById('app'), [GalleryView, ToolView, DesktopView, NotesView]).start();
