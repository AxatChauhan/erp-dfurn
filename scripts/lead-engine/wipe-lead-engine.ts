import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function wipeDatabase() {
  console.log('Initiating wipe of Lead Engine test data...');

  // 1. Delete Telephony Call Sessions linked to test leads or test sessions
  const deletedCalls = await prisma.telephonyCallSession.deleteMany({
    where: {
      OR: [
        { leadId: { not: null } },
        { sessionCode: { startsWith: 'DF-CALL-' } }
      ]
    }
  });
  console.log(`Deleted ${deletedCalls.count} TelephonyCallSession rows.`);

  // 2. Delete all LeadEngineItem records
  const deletedLeads = await prisma.leadEngineItem.deleteMany({});
  console.log(`Deleted ${deletedLeads.count} LeadEngineItem rows.`);

  // 3. Delete all LeadGenerationJob records
  const deletedJobs = await prisma.leadGenerationJob.deleteMany({});
  console.log(`Deleted ${deletedJobs.count} LeadGenerationJob rows.`);

  // 4. Delete all RejectedLead records (so search deduplication starts completely fresh)
  const deletedRejected = await prisma.rejectedLead.deleteMany({});
  console.log(`Deleted ${deletedRejected.count} RejectedLead rows.`);

  // Verify remaining counts
  const finalLeads = await prisma.leadEngineItem.count();
  const finalJobs = await prisma.leadGenerationJob.count();
  const finalRejected = await prisma.rejectedLead.count();
  const finalCalls = await prisma.telephonyCallSession.count();

  console.log('--- WIPE VERIFICATION ---');
  console.log({
    finalLeads,
    finalJobs,
    finalRejected,
    finalCalls
  });
}

wipeDatabase()
  .catch((err) => {
    console.error('Error during wipe:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
