import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { buildChairGroup } from '../src/components/showcase/chair3d/chairModelBuilder.ts';

// Minimal FileReader polyfill for Three.js GLTFExporter binary mode in Node.js
if (typeof globalThis.FileReader === 'undefined') {
  globalThis.FileReader = class NodeFileReader {
    constructor() {
      this.result = null;
      this.onloadend = null;
      this.onerror = null;
    }
    readAsArrayBuffer(blob) {
      blob
        .arrayBuffer()
        .then((ab) => {
          this.result = ab;
          if (typeof this.onloadend === 'function') this.onloadend();
        })
        .catch((err) => {
          if (typeof this.onerror === 'function') this.onerror(err);
        });
    }
  };
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const outPath = path.join(rootDir, 'public', 'models', 'kiya-woven-chair.glb');

fs.mkdirSync(path.dirname(outPath), { recursive: true });

const chairGroup = buildChairGroup();
const exporter = new GLTFExporter();

exporter.parse(
  chairGroup,
  (result) => {
    if (!(result instanceof ArrayBuffer)) {
      throw new Error('Expected binary ArrayBuffer from GLTFExporter.');
    }
    const buf = Buffer.from(result);
    fs.writeFileSync(outPath, buf);
    console.log(`Generated ${outPath} (${buf.length} bytes)`);
  },
  (err) => {
    console.error('GLTFExporter failed:', err);
    process.exit(1);
  },
  { binary: true }
);
