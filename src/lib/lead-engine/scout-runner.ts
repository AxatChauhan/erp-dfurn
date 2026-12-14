/**
 * D'furn Lead Scout - Master Bounded Execution Runner
 * Zero API Fees · Bounded 10-Lead Loop · Dual-Memory Deduplication
 * Strictly zero em dashes.
 */

import { prisma } from '@/lib/prisma';
import type { ScoutMissionInput } from './types';
import { harvestMapsCandidates } from './maps-harvester';
import { crawlWebsiteRaw } from './website-crawler';
import { queryMcaRegistry } from './mca-registry';
import { analyzeLeadDossier } from './agentic-analyzer';
import { generateNextLeadCode, invalidateLeadKpiCache } from './lead-service';
import { unregisterActiveRun } from './mutex';
import {
  defaultLeadRetentionDate,
  hashPhoneForSuppression,
  isForeignPersonalPhone,
} from './compliance';

export function resolveCityForArea(area?: string | null): string {
  if (area && /gift\s*city|infocity|gandhinagar/i.test(area)) {
    return 'Gandhinagar';
  }
  return 'Ahmedabad';
}

function normalizeFuzzyName(name: string): string {
  return name
    .toLowerCase()
    .replace(/\b(private\s+limited|pvt\.?\s*ltd\.?|limited|ltd\.?|llp|co\.?|and|ahmedabad|gujarat)\b/g, ' ')
    .replace(/[^a-z0-9]/g, '');
}

export async function executeScoutMission(input: ScoutMissionInput): Promise<void> {
  const { jobId, area, category = 'IT Companies', query: customQuery, targetLimit = 10, assignedToId, signal } = input;
  let qualifiedCount = 0;
  let rejectedCount = 0;
  let skippedCount = 0;

  try {
    const searchQuery = customQuery || `${category} in ${area} Ahmedabad`;
    console.log(`[SCOUT_RUNNER] Starting mission for job ${jobId}: "${searchQuery}" (Target: ${targetLimit} leads)`);

    // 1. Mark Job as PROCESSING
    await prisma.leadGenerationJob.update({
      where: { id: jobId },
      data: {
        status: 'PROCESSING',
        progress: 5,
        statusMessage: `Launching local discovery sweep for "${searchQuery}"...`,
        startedAt: new Date(),
      },
    });

    if (signal?.aborted) throw new Error('ABORTED_BY_USER');

    // 2. Load Exclusion Memory (Fast O(1) Sets) + DNC Suppression Memory
    const [existingAccepted, existingRejected, suppressedEntries] = await Promise.all([
      prisma.leadEngineItem.findMany({ select: { companyName: true } }),
      prisma.rejectedLead.findMany({ select: { normalizedName: true } }),
      prisma.dncSuppression.findMany({ select: { phoneHash: true, normalizedCompany: true } }).catch(() => []),
    ]);

    const knownExclusionSet = new Set<string>();
    const suppressedPhoneHashes = new Set<string>();
    for (const item of existingAccepted) {
      knownExclusionSet.add(normalizeFuzzyName(item.companyName));
    }
    for (const item of existingRejected) {
      knownExclusionSet.add(item.normalizedName);
    }
    for (const sup of suppressedEntries) {
      suppressedPhoneHashes.add(sup.phoneHash);
      if (sup.normalizedCompany) {
        knownExclusionSet.add(sup.normalizedCompany);
      }
    }
    console.log(`[SCOUT_RUNNER] Exclusion memory: ${knownExclusionSet.size} entities (${suppressedPhoneHashes.size} suppressed hashes) loaded.`);

    await prisma.leadGenerationJob.update({
      where: { id: jobId },
      data: {
        progress: 12,
        statusMessage: `Exclusion memory loaded (${knownExclusionSet.size} known entities). Harvesting candidate companies in ${area}...`,
      },
    });

    if (signal?.aborted) throw new Error('ABORTED_BY_USER');

    // 3. Candidate Discovery Sweep
    console.log(`[SCOUT_RUNNER] Google Maps harvest starting for: "${searchQuery}"...`);
    const candidates = await harvestMapsCandidates({
      query: searchQuery,
      maxCandidates: Math.max(60, targetLimit * 3),
      signal,
      onProgress: (count) => {
        console.log(`[SCOUT_RUNNER] Harvested ${count} candidate listings...`);
        prisma.leadGenerationJob.update({
          where: { id: jobId },
          data: {
            totalDiscovered: count,
            statusMessage: `Harvested ${count} candidate listings in ${area}...`,
          },
        }).catch(() => {});
      },
    });
    console.log(`[SCOUT_RUNNER] Harvest completed: ${candidates.length} candidate places discovered.`);

    if (signal?.aborted) throw new Error('ABORTED_BY_USER');

    // 4. Process Candidates One-by-One until qualifiedCount === targetLimit (10)
    for (let i = 0; i < candidates.length; i++) {
      if (signal?.aborted) throw new Error('ABORTED_BY_USER');
      if (qualifiedCount >= targetLimit) break;

      const candidate = candidates[i];
      const normName = normalizeFuzzyName(candidate.companyName);

      // Fast Memory Check (Duplicates + Opted-out/Erased Suppression)
      const candidatePhoneHash = hashPhoneForSuppression(candidate.phone);
      if (knownExclusionSet.has(normName) || (candidatePhoneHash && suppressedPhoneHashes.has(candidatePhoneHash))) {
        skippedCount++;
        continue;
      }
      knownExclusionSet.add(normName);

      // Update progress in UI
      const currentPct = Math.min(92, Math.round(15 + (qualifiedCount / targetLimit) * 75));
      await prisma.leadGenerationJob.update({
        where: { id: jobId },
        data: {
          progress: currentPct,
          statusMessage: `Inspecting ${candidate.companyName} (${qualifiedCount}/${targetLimit} leads secured · ${skippedCount} skipped)...`,
          commercialCount: qualifiedCount,
          discardedCount: rejectedCount,
        },
      });

      console.log(`[SCOUT_RUNNER] [${i + 1}/${candidates.length}] Inspecting ${candidate.companyName}...`);

      // Step 2: Raw Multi-Page Crawl (Website, Emails, Contextual Phones, LinkedIn, Legal Entity)
      const dossier = await crawlWebsiteRaw(candidate, { timeoutMs: 8000, signal });

      // Step 3: MCA21 / ROC Official Registry Intelligence (CIN, Status, Capital, Directors with DIN)
      const mcaQuery = dossier.legalEntityName || candidate.companyName;
      try {
        const mcaResult = await queryMcaRegistry(mcaQuery, {
          timeoutMs: 6000,
          signal,
          alternateQuery: candidate.companyName,
        });
        dossier.mcaIntelData = mcaResult.mcaIntel;
        dossier.mcaDirectors = mcaResult.mcaDirectors;
      } catch {
        // Non-blocking fallback if registry search is slow
      }

      // Step 4: Multi-Touch Cross-Comparison & Reconciliation
      const analyzed = analyzeLeadDossier(dossier, category, area);

      // Step 4b: Check post-crawl phone hashes against DncSuppression & filter non-Indian phones
      const allowIntl = process.env.ALLOW_INTERNATIONAL_LEADS === 'true';
      if (!allowIntl) {
        if (isForeignPersonalPhone(analyzed.phone)) analyzed.phone = null;
        if (isForeignPersonalPhone(analyzed.whatsappPhone)) analyzed.whatsappPhone = null;
        analyzed.allLabeledPhones = (analyzed.allLabeledPhones || []).filter(
          (p) => !isForeignPersonalPhone(p.number)
        );
        if (!analyzed.phone && analyzed.allLabeledPhones.length > 0) {
          analyzed.phone = analyzed.allLabeledPhones[0].number;
        }
      }

      const analyzedPhoneHashes = [
        analyzed.phone,
        analyzed.whatsappPhone,
        ...(analyzed.allLabeledPhones || []).map((p) => p.number),
      ]
        .map((p) => hashPhoneForSuppression(p))
        .filter((h): h is string => Boolean(h));

      if (analyzedPhoneHashes.some((h) => suppressedPhoneHashes.has(h))) {
        console.log(`[SCOUT_RUNNER] -> SKIPPED (DNC Suppression): ${candidate.companyName}`);
        skippedCount++;
        continue;
      }

      // Pacing delay for rate safety and live UI observability
      await new Promise((resolve) => setTimeout(resolve, 800));

      if (!analyzed.isQualified) {
        console.log(`[SCOUT_RUNNER] -> REJECTED: ${candidate.companyName} (${analyzed.rejectionReason})`);
        // Log to Rejected Exclusion Memory
        await prisma.rejectedLead.create({
          data: {
            companyName: candidate.companyName,
            normalizedName: normName,
            area,
            category,
            rejectionReason: analyzed.rejectionReason || 'REJECTED_COMMERCIAL_FIT',
            rawAddress: candidate.address,
            website: candidate.website,
            phone: candidate.phone,
            rawIntelligence: analyzed.rawIntelligence,
            jobId,
          },
        }).catch(() => {});
        rejectedCount++;
        continue;
      }

      console.log(`[SCOUT_RUNNER] -> QUALIFIED [${qualifiedCount + 1}/${targetLimit}]: ${analyzed.companyName} | Score: ${analyzed.qualityScore} | Phone: ${analyzed.phone || 'N/A'}`);

      // Step 5: Package Qualified Multi-Touch Lead into PostgreSQL
      const leadCode = await generateNextLeadCode();
      const nowIso = new Date().toISOString();

      await prisma.leadEngineItem.create({
        data: {
          leadCode,
          jobId,
          companyName: analyzed.companyName,
          category,
          contactPerson: analyzed.primaryDecisionMaker?.name || null,
          phone: analyzed.phone,
          whatsappPhone: analyzed.whatsappPhone,
          email: analyzed.email,
          website: analyzed.website,
          mapsUrl: analyzed.mapsUrl,
          address: analyzed.address,
          city: resolveCityForArea(area),
          commercialFit: analyzed.commercialFit,
          qualityScore: analyzed.qualityScore,
          leadTier: analyzed.leadTier,
          segment: analyzed.segment || 'COMM-WKSP',
          scaleSummary: analyzed.scaleSummary || null,
          officeSqFt: analyzed.officeSqFt ?? null,
          notableProjects: analyzed.notableProjects || [],
          businessOverview: analyzed.businessOverview || null,
          bossPriority: 'NORMAL',
          isStarredByBoss: false,
          icpVerdictReason: analyzed.icpVerdictReason,
          primaryDecisionMaker: analyzed.primaryDecisionMaker ? (analyzed.primaryDecisionMaker as any) : undefined,
          rawIntelligence: analyzed.rawIntelligence,
          commercialKeywords: [],
          enrichmentLog: `Discovered in ${area} (${resolveCityForArea(area)}).`,
          auditLog: [
            {
              action: 'DISCOVERED',
              timestamp: nowIso,
              by: 'Lead Scout',
              notes: `Discovered via scout job ${jobId} in ${area}.`,
            },
          ],
          socialLinks: {
            linkedin: analyzed.companyLinkedInUrl || undefined,
            legalEntityName: analyzed.legalEntityName || undefined,
            allLabeledPhones: analyzed.allLabeledPhones,
            allEmails: analyzed.allEmails,
            decisionMakers: analyzed.decisionMakers,
            mcaIntel: analyzed.mcaIntel,
            linkedInIntel: analyzed.linkedInIntel,
            pitchHook: analyzed.pitchHook,
            multiTouchAudit: analyzed.multiTouchAudit,
          } as any,
          status: 'NEW',
          sourceCollectedAt: new Date(),
          retentionExpiresAt: defaultLeadRetentionDate(),
          assignedToId: assignedToId || null,
        },
      });

      qualifiedCount++;
    }

    // 5. Finalize Job Status
    console.log(`[SCOUT_RUNNER] Mission Complete: ${qualifiedCount} qualified leads secured in ${area}. ${rejectedCount} rejected, ${skippedCount} duplicates skipped.`);
    await prisma.leadGenerationJob.update({
      where: { id: jobId },
      data: {
        status: 'COMPLETED',
        progress: 100,
        completedAt: new Date(),
        commercialCount: qualifiedCount,
        discardedCount: rejectedCount,
        statusMessage: `Mission Complete: ${qualifiedCount} qualified commercial leads secured in ${area}. ${rejectedCount} rejected businesses memorized (${skippedCount} duplicates skipped).`,
      },
    });
    invalidateLeadKpiCache();
  } catch (err: any) {
    const isAborted = err?.message === 'ABORTED_BY_USER';
    console.error(`[SCOUT_RUNNER] Mission ended with error:`, err?.message || err);
    await prisma.leadGenerationJob.update({
      where: { id: jobId },
      data: {
        status: isAborted ? 'ABORTED' : 'FAILED',
        completedAt: new Date(),
        errorMessage: err?.message || 'Unknown runner error',
        statusMessage: isAborted ? 'Sweep aborted by user.' : `Sweep stopped: ${err?.message}`,
      },
    }).catch(() => {});
  } finally {
    unregisterActiveRun(jobId);
  }
}
