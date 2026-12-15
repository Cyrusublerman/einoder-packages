import '@einoder/tokens/css';
import '@einoder/ui/css';
import { StudioSite } from './examples/site/studio-site.js';
import { STUDIO } from './examples/site/studio-data.js';

const site = new StudioSite(STUDIO, { viewport: { w: innerWidth, h: innerHeight } });
document.getElementById('app').appendChild(site.render());
for (const result of site.audit()) console.table(result.findings);
console.log('live DOM audit:', site.shell.probe().findings);
