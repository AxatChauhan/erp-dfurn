import fs from 'fs';
import path from 'path';
import { prisma } from '../src/lib/prisma';

async function main() {
  const jsonPath = path.join(process.cwd(), 'public', 'data', 'agent-conversations.json');
  if (!fs.existsSync(jsonPath)) {
    console.error('File not found:', jsonPath);
    process.exit(1);
  }

  const content = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
  const conversations = content.conversations || [];

  console.log(`Syncing ${conversations.length} conversations to Supabase...`);

  for (const c of conversations) {
    await prisma.$executeRawUnsafe(
      `INSERT INTO antigravity_conversations 
       (id, title, status, last_modified, step_count, processes_count, answers_count, latest_answer, data, updated_at)
       VALUES ($1, $2, $3, $4::timestamptz, $5, $6, $7, $8, $9::jsonb, NOW())
       ON CONFLICT (id) DO UPDATE SET 
         title = EXCLUDED.title,
         status = EXCLUDED.status,
         last_modified = EXCLUDED.last_modified,
         step_count = EXCLUDED.step_count,
         processes_count = EXCLUDED.processes_count,
         answers_count = EXCLUDED.answers_count,
         latest_answer = EXCLUDED.latest_answer,
         data = EXCLUDED.data,
         updated_at = NOW()`,
      c.id,
      c.title,
      c.status,
      c.lastModified,
      c.metrics?.totalActions || 0,
      c.metrics?.totalActions || 0,
      c.metrics?.deliverables || 0,
      c.executiveSummary || '',
      JSON.stringify(c)
    );
  }

  console.log(`Successfully synced all ${conversations.length} conversations to Supabase!`);
  await prisma.$disconnect();
}

main().catch(async (e) => {
  console.error('Supabase sync error:', e);
  await prisma.$disconnect();
  process.exit(1);
});
