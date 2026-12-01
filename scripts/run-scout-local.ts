/**
 * D'furn Lead Scout - Local Sweep Runner CLI
 * Executes Scout-1 locally with Playwright Chromium, zero API fees.
 * Strictly zero em dashes in code, comments, strings, and logs.
 */

import { prisma } from '../src/lib/prisma';
import { executeScoutMission } from '../src/lib/lead-engine/scout-runner';
import { LEAD_CATEGORIES } from '../src/lib/lead-engine/config';
import { isJobLocked, registerActiveRun, unregisterActiveRun } from '../src/lib/lead-engine/mutex';

async function main() {
  const args = process.argv.slice(2);
  let categoryKey = 'HEALTHCARE_LAB';
  let zone = 'SG Highway';
  let targetLimit = 10;
  let customQuery = '';

  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--category' && args[i + 1]) categoryKey = args[++i];
    else if (args[i] === '--zone' && args[i + 1]) zone = args[++i];
    else if (args[i] === '--limit' && args[i + 1]) targetLimit = parseInt(args[++i], 10) || 10;
    else if (args[i] === '--query' && args[i + 1]) customQuery = args[++i];
  }

  const catConfig = LEAD_CATEGORIES[categoryKey] || LEAD_CATEGORIES.HEALTHCARE_LAB || LEAD_CATEGORIES.CORPORATE_OFFICE;
  const categoryLabel = catConfig.label;
  const query = customQuery || `${categoryLabel} ${zone} Ahmedabad`;

  console.log('='.repeat(70));
  console.log("D'FURN LEAD SCOUT - LOCAL DISCOVERY SWEEP");
  console.log(`Category:     ${categoryLabel} (${categoryKey})`);
  console.log(`Zone:         ${zone}`);
  console.log(`Target:       ${targetLimit} qualified leads`);
  console.log(`Search Query: "${query}"`);
  console.log('='.repeat(70));

  // Check lock
  const lock = await isJobLocked();
  if (lock.locked) {
    console.warn(`[WARNING] A job is already running: ${lock.activeQuery} (Job ID: ${lock.activeJobId})`);
    console.warn('Please wait for it to complete or reset zombie jobs.');
    process.exit(1);
  }

  // Find admin user for triggeredById
  const adminUser = await prisma.user.findFirst({
    where: { role: 'SUPER_ADMIN' },
  });

  const job = await prisma.leadGenerationJob.create({
    data: {
      category: categoryKey,
      zone,
      query,
      targetLimit,
      status: 'PENDING',
      progress: 0,
      statusMessage: `Local CLI job initialized for "${query}"...`,
      triggeredById: adminUser?.id || null,
    },
  });

  console.log(`[JOB CREATED] ID: ${job.id}`);
  const abortController = new AbortController();
  registerActiveRun(job.id, query, abortController);

  const startTime = Date.now();
  try {
    await executeScoutMission({
      jobId: job.id,
      area: zone,
      category: categoryLabel,
      query,
      targetLimit,
      assignedToId: null,
      signal: abortController.signal,
    });

    const elapsedSec = ((Date.now() - startTime) / 1000).toFixed(1);
    console.log('='.repeat(70));
    console.log(`SWEEP COMPLETED IN ${elapsedSec}s!`);

    // Fetch and display newly discovered leads
    const freshLeads = await prisma.leadEngineItem.findMany({
      where: { jobId: job.id },
      orderBy: { createdAt: 'desc' },
      take: targetLimit,
    });

    console.log(`\nDiscovered ${freshLeads.length} Qualified Commercial Leads:`);
    console.log('-'.repeat(70));
    freshLeads.forEach((lead, idx) => {
      console.log(`[${idx + 1}] ${lead.companyName}`);
      console.log(`    Code: ${lead.leadCode} | Tier: ${lead.leadTier} | Score: ${lead.qualityScore}/100`);
      console.log(`    Phone: ${lead.phone || 'N/A'} | Contact: ${lead.contactPerson || 'Decision Maker Pending'}`);
      console.log(`    Address: ${lead.address || 'Ahmedabad'}`);
      if (lead.website) console.log(`    Website: ${lead.website}`);
      console.log('-'.repeat(70));
    });

    console.log(`\nView leads in your browser: http://localhost:3000/lead-engine`);
  } catch (err: any) {
    console.error('[SWEEP ERROR]', err);
  } finally {
    unregisterActiveRun(job.id);
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
