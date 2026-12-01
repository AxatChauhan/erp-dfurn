import { prisma } from '../src/lib/prisma';

async function main() {
  try {
    await prisma.$executeRawUnsafe(`
      ALTER TABLE "TelephonyCallSession" 
      ADD COLUMN IF NOT EXISTS "recordingUrl" TEXT,
      ADD COLUMN IF NOT EXISTS "recordingDuration" INT;
    `);
    console.log('Columns recordingUrl and recordingDuration successfully added to TelephonyCallSession!');
  } catch (error) {
    console.error('Error adding recording columns:', error);
  } finally {
    await prisma.$disconnect();
  }
}

main();
