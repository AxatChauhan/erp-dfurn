import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const PRODUCTS_DIR = path.join(ROOT, 'public', 'photos', 'products');
const OUT_FILE = path.join(ROOT, 'src', 'components', 'showcase', 'd2cSwatchMacros.generated.ts');

const map = {};
if (fs.existsSync(PRODUCTS_DIR)) {
  const dirs = fs.readdirSync(PRODUCTS_DIR).sort();
  for (const dir of dirs) {
    const full = path.join(PRODUCTS_DIR, dir);
    if (!fs.statSync(full).isDirectory()) continue;
    const files = fs.readdirSync(full).sort();
    const macros = {};
    for (const f of files) {
      if (f.endsWith('-swatch.webp') || f.endsWith('-swatch.png') || f.endsWith('-swatch.jpg')) {
        const key = f.replace(/-swatch\.(webp|png|jpg)$/i, '').toLowerCase();
        macros[key] = `/photos/products/${dir}/${f}`;
      }
    }
    if (Object.keys(macros).length > 0) {
      map[dir] = macros;
    }
  }
}

const content = `// Auto-generated from public/photos/products/*/*-swatch.webp by scripts/generate-d2c-swatch-map.mjs
export const SWATCH_MACRO_MAP: Record<string, Record<string, string>> = ${JSON.stringify(map, null, 2)};

export function getSwatchMacroUrl(productId: string, swatchName?: string): string | null {
  const entry = SWATCH_MACRO_MAP[productId];
  if (!entry) return null;
  if (swatchName) {
    const normalized = swatchName.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    if (entry[normalized]) return entry[normalized];
  }
  const first = Object.values(entry)[0];
  return first ?? null;
}
`;

fs.writeFileSync(OUT_FILE, content, 'utf8');
console.log(`Wrote ${Object.keys(map).length} product swatch macro entries to ${OUT_FILE}`);
