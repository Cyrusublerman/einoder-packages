// Copies the prototypes and only the system modules they reach into one folder that opens as a static page.
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

class PrototypeBuild {
  constructor(root, out) {
    this.root = root;
    this.out = resolve(out);
    this.files = new Map();
  }

  source(spec, from) {
    if (spec.startsWith('@einoder/system/')) return join(this.root, 'packages/system/src', spec.slice(16));
    return resolve(dirname(from), spec);
  }

  target(file) {
    const sys = join(this.root, 'packages/system/src/');
    if (file.startsWith(sys)) return join('system', file.slice(sys.length));
    return file.slice(join(this.root, 'packages/prototypes/').length);
  }

  walk(file) {
    if (this.files.has(file)) return;
    const text = readFileSync(file, 'utf8');
    this.files.set(file, text);
    for (const [, spec] of text.matchAll(/(?:import|export)[^'"]*?from\s*'([^']+)'/g)) this.walk(this.source(spec, file));
  }

  run() {
    const proto = join(this.root, 'packages/prototypes');
    this.walk(join(proto, 'src/main.js'));
    this.files.set(join(proto, 'index.html'), readFileSync(join(proto, 'index.html'), 'utf8'));
    this.files.set(join(proto, 'data/rules.json'), readFileSync(join(proto, 'data/rules.json'), 'utf8'));
    rmSync(this.out, { recursive: true, force: true });
    let bytes = 0;
    for (const [file, text] of this.files) {
      const dest = join(this.out, this.target(file));
      mkdirSync(dirname(dest), { recursive: true });
      writeFileSync(dest, text);
      bytes += Buffer.byteLength(text);
    }
    return { files: [...this.files.keys()].map((f) => this.target(f)).sort(), bytes };
  }
}

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const result = new PrototypeBuild(root, process.argv[2] ?? join(root, 'packages/prototypes/dist')).run();
console.log(JSON.stringify(result, null, 1));
