/**
 * D'furn Lead Engine - DPDP Sec. 8(7) Retention & Cleanup Script
 * Safely scrubs personal data from stale (>180d) rejected leads and untouched NEW leads
 * while preserving deduplication tombstones and never touching active/contacted/converted leads.
 */
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const RETENTION_DAYS = Number(process.env.LEAD_RETENTION_DAYS || 180);
const LOCATION_RETENTION_DAYS = Number(process.env.LOCATION_RETENTION_DAYS || 60);

async function main() {
  const now = new Date();
  const cutoff = new Date(now.getTime() - RETENTION_DAYS * 24 * 60 * 60 * 1000);
  const locationCutoff = new Date(
    now.getTime() - LOCATION_RETENTION_DAYS * 24 * 60 * 60 * 1000
  );

  // 1. Scrub PII from expired RejectedLead rows (retaining normalizedName + rejectionReason tombstone)
  const rejectedScrub = await prisma.rejectedLead.updateMany({
    where: {
      createdAt: { lt: cutoff },
      OR: [{ phone: { not: null } }, { rawAddress: { not: null } }],
    },
    data: {
      phone: null,
      rawAddress: null,
      rawIntelligence: {},
    },
  });

  // 2. Scrub untouched NEW leads past retention window with zero calls, visits, outreach, or boss star
  const expiredLeads = await prisma.leadEngineItem.findMany({
    where: {
      status: 'NEW',
      convertedEnquiryId: null,
      isStarredByBoss: false,
      erasedAt: null,
      OR: [
        { retentionExpiresAt: { lt: now } },
        { retentionExpiresAt: null, createdAt: { lt: cutoff } },
      ],
      callSessions: { none: {} },
      siteVisits: { none: {} },
      outreachLogs: { none: {} },
    },
    select: { id: true, leadCode: true },
  });

  for (const lead of expiredLeads) {
    await prisma.leadEngineItem.update({
      where: { id: lead.id },
      data: {
        contactPerson: null,
        phone: null,
        whatsappPhone: null,
        email: null,
        primaryDecisionMaker: undefined,
        socialLinks: {},
        rawIntelligence: {},
        status: 'DISQUALIFIED',
        doNotCall: true,
        doNotCallReason: 'RETENTION_EXPIRED',
        doNotCallAt: now,
        erasedAt: now,
        icpVerdictReason: `Retention expired after ${RETENTION_DAYS} days with no outreach activity.`,
      },
    });
  }

  const locationPurge = await prisma.agentLocationPing.deleteMany({
    where: {
      recordedAt: { lt: locationCutoff },
    },
  });

  console.log(
    `[RETENTION_PURGE] Scrubbed ${rejectedScrub.count} rejected lead records, ${expiredLeads.length} untouched expired leads, and ${locationPurge.count} GPS pings older than ${LOCATION_RETENTION_DAYS} days.`
  );
}

main()
  .catch((err) => {
    console.error('[RETENTION_PURGE_FATAL]', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
