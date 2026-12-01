import fs from 'fs';

const files = [
  'c:/Users/DELL/Documents/antigravity/optimistic-carson/src/app/(dashboard)/leads/page.tsx',
  'c:/Users/DELL/Documents/antigravity/optimistic-carson/src/app/api/lead-engine/leads/route.ts',
  'c:/Users/DELL/Documents/antigravity/optimistic-carson/src/middleware.ts',
  'c:/Users/DELL/Documents/antigravity/optimistic-carson/scripts/sync-leads-to-prisma.ts',
  'c:/Users/DELL/Documents/antigravity/optimistic-carson/scripts/verify-leads-page-ui.ts',
  'C:/Users/DELL/Documents/antigravity/dfurn-lead-engine/src/lib/hybrid-engine/gemini-fallback.ts',
  'C:/Users/DELL/Documents/antigravity/dfurn-lead-engine/src/lib/hybrid-engine/hybrid-scraper.ts',
  'C:/Users/DELL/Documents/antigravity/dfurn-lead-engine/scripts/run-100-leads-test.ts'
];

let emDashCount = 0;
for (const f of files) {
  if (fs.existsSync(f)) {
    const text = fs.readFileSync(f, 'utf8');
    if (text.includes('\u2014')) {
      console.error(`Em dash found in: ${f}`);
      emDashCount++;
    }
  }
}

if (emDashCount === 0) {
  console.log('✅ PASS: Zero em dashes found across all modified files.');
} else {
  process.exit(1);
}
