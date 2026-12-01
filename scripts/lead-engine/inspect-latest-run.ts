import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function inspectLatestJob() {
  const jobs = await prisma.leadGenerationJob.findMany({
    take: 3,
    orderBy: { createdAt: 'desc' }
  });

  console.log('--- LATEST JOBS ---');
  for (const j of jobs) {
    console.log({
      id: j.id,
      query: j.query,
      zone: j.zone,
      category: j.category,
      targetLimit: j.targetLimit,
      status: j.status,
      progress: j.progress,
      totalDiscovered: j.totalDiscovered,
      commercialCount: j.commercialCount,
      discardedCount: j.discardedCount,
      statusMessage: j.statusMessage,
      errorMessage: j.errorMessage,
      createdAt: j.createdAt,
      completedAt: j.completedAt
    });
  }

  const leads = await prisma.leadEngineItem.findMany({
    select: { leadCode: true, companyName: true, category: true, address: true }
  });
  console.log(`\nCurrent total leads in DB: ${leads.length}`);
  console.log(leads);

  const rejected = await prisma.rejectedLead.findMany({
    select: { companyName: true, rejectionReason: true }
  });
  console.log(`\nRejected leads in DB: ${rejected.length}`);
  console.log(rejected);
}

inspectLatestJob()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
