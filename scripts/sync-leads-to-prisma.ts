import { syncHybridCandidatesToPrisma } from '../src/lib/lead-engine/sync-candidates';
import { prisma } from '../src/lib/prisma';

export async function syncCandidatesToPrisma() {
  console.log('Starting v3 sync from lead_engine.candidates -> Prisma LeadEngineItem...');
  const res = await syncHybridCandidatesToPrisma();
  console.log(`Synced ${res.totalScanned} v3 hybrid leads (${res.created} new, ${res.updated} updated).`);
  await prisma.$disconnect();
  return res;
}

if (require.main === module) {
  syncCandidatesToPrisma().catch(async (err) => {
    console.error('Sync failed:', err);
    await prisma.$disconnect().catch(() => {});
    process.exit(1);
  });
}
