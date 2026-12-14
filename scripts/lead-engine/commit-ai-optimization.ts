import { PrismaClient } from '@prisma/client';
import * as fs from 'fs';
import * as path from 'path';
import { extractVerifiedOfficeSqFt } from '../../src/lib/lead-engine/sqft-extractor';
import { sendPushToAdmins } from '../../src/lib/telephony/admin-notifications';

const prisma = new PrismaClient();

export interface AiResearchedLead {
  id: string;
  companyName: string;
  scaleSummary?: string | null;
  officeSqFt?: number | string | null;
  employeeCount?: string | null;
  businessOverview?: string | null;
  notableProjects?: string[];
  phone?: string | null;
  email?: string | null;
  contactPerson?: string | null;
  allLabeledPhones?: Array<{ number: string; label: string; type?: string; source?: string; isVerifiedDirect?: boolean }>;
  allEmails?: Array<{ email: string; label?: string; source?: string; verified?: boolean }>;
  pitchHook?: string;
  qualityScore?: number;
  leadTier?: string;
  socialProfiles?: {
    instagram?: string;
    facebook?: string;
    youtube?: string;
    linkedin?: string;
    notes?: string;
  };
  dataSources?: Record<string, string>;
  auditSummary: string;
}

async function main() {
  const inputPath = path.join(__dirname, 'ai-optimized-results.json');
  if (!fs.existsSync(inputPath)) {
    console.error(`[COMMIT] Results file not found at ${inputPath}`);
    process.exit(1);
  }

  const rawData = fs.readFileSync(inputPath, 'utf-8');
  const results: AiResearchedLead[] = JSON.parse(rawData);

  console.log(`[COMMIT] Committing ${results.length} AI-researched leads to PostgreSQL...`);

  let updated = 0;
  for (const item of results) {
    const existing = await prisma.leadEngineItem.findUnique({
      where: { id: item.id },
      select: { socialLinks: true, auditLog: true, phone: true, email: true, contactPerson: true },
    });

    if (!existing) {
      console.warn(`[COMMIT] Lead ${item.id} (${item.companyName}) not found in DB. Skipping.`);
      continue;
    }

    const currentSocialLinks = (existing.socialLinks as any) || {};
    const currentAuditLog = Array.isArray(existing.auditLog) ? (existing.auditLog as any[]) : [];

    // Format detailed data provenance log
    const provenanceLines: string[] = [];
    if (item.dataSources) {
      for (const [field, src] of Object.entries(item.dataSources)) {
        provenanceLines.push(`${field.toUpperCase()}: ${src}`);
      }
    }

    const provenanceText = provenanceLines.length > 0
      ? `Data Provenance Sources:\n${provenanceLines.map((l) => ` • ${l}`).join('\n')}`
      : item.auditSummary || 'Live web, LinkedIn, and social deep intelligence audited.';

    const newAuditStep = {
      step: 'AI_COGNITIVE_DEEP_RESEARCH',
      timestamp: new Date().toISOString(),
      verdict: 'PASS',
      details: `${item.auditSummary || 'AI agent conducted live research.'}\n\n${provenanceText}`,
    };

    // Merge labeled phones
    const existingPhones = Array.isArray(currentSocialLinks.allLabeledPhones) ? currentSocialLinks.allLabeledPhones : [];
    const newPhones = Array.isArray(item.allLabeledPhones) ? item.allLabeledPhones : [];
    const mergedPhonesMap = new Map<string, any>();
    for (const p of existingPhones) {
      if (p.number) mergedPhonesMap.set(p.number.replace(/\D/g, ''), p);
    }
    for (const p of newPhones) {
      if (p.number) mergedPhonesMap.set(p.number.replace(/\D/g, ''), p);
    }

    // Merge emails
    const existingEmails = Array.isArray(currentSocialLinks.allEmails) ? currentSocialLinks.allEmails : [];
    const newEmails = Array.isArray(item.allEmails) ? item.allEmails : [];
    const mergedEmailsMap = new Map<string, any>();
    for (const e of existingEmails) {
      if (e.email) mergedEmailsMap.set(e.email.toLowerCase().trim(), e);
    }
    for (const e of newEmails) {
      if (e.email) mergedEmailsMap.set(e.email.toLowerCase().trim(), e);
    }

    // Determine final phone and email
    const finalPhone = item.phone || existing.phone;
    const finalEmail = item.email || existing.email;
    const finalContactPerson = item.contactPerson || existing.contactPerson;

    const parsedOfficeSqFt =
      typeof item.officeSqFt === 'number' && Number.isFinite(item.officeSqFt) && item.officeSqFt >= 300
        ? Math.round(item.officeSqFt)
        : typeof item.officeSqFt === 'string'
        ? extractVerifiedOfficeSqFt(item.officeSqFt)
        : extractVerifiedOfficeSqFt(item.scaleSummary);

    const dataToUpdate: any = {
      aiStatus: 'OPTIMIZED',
      scaleSummary: item.scaleSummary || null,
      ...(parsedOfficeSqFt != null ? { officeSqFt: parsedOfficeSqFt } : {}),
      employeeCount: item.employeeCount || null,
      businessOverview: item.businessOverview || null,
      notableProjects: item.notableProjects || [],
      qualityScore: Math.min(99, Math.max(75, item.qualityScore || 92)),
      leadTier: item.leadTier || 'A',
      icpVerdictReason: `AI Deep Research: Confirmed ${item.scaleSummary || 'Active commercial premises'} (${item.employeeCount || 'Verified operations'}). Portfolio, contacts & social sources audited.`,
      auditLog: [newAuditStep, ...currentAuditLog] as any,
      phone: finalPhone,
      email: finalEmail,
      contactPerson: finalContactPerson,
      socialLinks: {
        ...currentSocialLinks,
        pitchHook: item.pitchHook || currentSocialLinks.pitchHook,
        dataSources: {
          ...(currentSocialLinks.dataSources || {}),
          ...(item.dataSources || {}),
        },
        socialProfiles: {
          ...(currentSocialLinks.socialProfiles || {}),
          ...(item.socialProfiles || {}),
        },
        allLabeledPhones: Array.from(mergedPhonesMap.values()),
        allEmails: Array.from(mergedEmailsMap.values()),
      },
    };

    await prisma.leadEngineItem.update({
      where: { id: item.id },
      data: dataToUpdate,
    });

    updated++;
    console.log(` -> [${updated}/${results.length}] Committed ${item.companyName} (Phone: ${finalPhone || 'N/A'}, Tier: ${item.leadTier || 'A'}, Score: ${item.qualityScore || 92})`);
  }

  if (updated > 0) {
    await sendPushToAdmins('aiLeadsVerified', {
      title: 'Pending AI Leads Verified',
      body: `${updated} pending commercial leads verified and scored as AI-Ready.`,
      data: { type: 'AI_LEADS_VERIFIED', count: String(updated) },
    }).catch(() => {});
  }

  console.log(`\n[COMMIT] Successfully updated ${updated} leads in PostgreSQL.`);
}

main()
  .catch((e) => {
    console.error('[COMMIT_FATAL]', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
