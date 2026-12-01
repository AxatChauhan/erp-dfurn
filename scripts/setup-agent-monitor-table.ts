import { prisma } from '../src/lib/prisma';

async function main() {
  try {
    await prisma.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS antigravity_conversations (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        status TEXT NOT NULL,
        last_modified TIMESTAMPTZ,
        step_count INT DEFAULT 0,
        processes_count INT DEFAULT 0,
        answers_count INT DEFAULT 0,
        latest_answer TEXT,
        data JSONB,
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );
    `);
    console.log('Successfully created/verified antigravity_conversations table in Supabase!');
  } catch (error) {
    console.error('Failed to create table:', error);
  } finally {
    await prisma.$disconnect();
  }
}

main();
