import fs from 'fs';

const files = [
  'c:/Users/DELL/Documents/antigravity/optimistic-carson/src/app/leads-explorer/page.tsx',
  'c:/Users/DELL/Documents/antigravity/optimistic-carson/src/app/api/leads-explorer/route.ts',
  'C:/Users/DELL/Documents/antigravity/dfurn-lead-engine/src/lib/hybrid-engine/smtp-verifier.ts'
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
  console.log('✅ PASS: Zero em dashes found across explorer files.');
} else {
  process.exit(1);
}
