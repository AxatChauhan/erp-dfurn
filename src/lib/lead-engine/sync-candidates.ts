import { Client } from 'pg';
import { prisma } from '@/lib/prisma';
import { normalizeIndianPhone } from './enricher';

function mapArchetypeToErpCategory(archetype?: string | null): string {
  switch (archetype) {
    case 'TECH_HUB':
      return 'IT_TECH';
    case 'INDUSTRIAL_FACTORY':
      return 'INDUSTRIAL_FACTORY';
    case 'EDU_INSTITUTE':
      return 'EDU_INSTITUTE';
    case 'HEALTHCARE_LAB':
      return 'HEALTHCARE_LAB';
    case 'ARCHITECT_PMC':
      return 'ARCHITECT';
    case 'COWORKING':
      return 'COWORKING';
    default:
      return 'CORPORATE_OFFICE';
  }
}

/**
 * Synchronizes all verified v2/v3 hybrid scraper leads from lead_engine.candidates
 * into Prisma LeadEngineItem safely without overwriting rep status or assignments.
 */
export async function syncHybridCandidatesToPrisma(): Promise<{
  totalScanned: number;
  created: number;
  updated: number;
}> {
  const directUrl = process.env.DIRECT_URL;
  if (!directUrl) {
    throw new Error('DIRECT_URL environment variable is required to sync candidates.');
  }

  const pgClient = new Client({
    connectionString: directUrl,
  });

  await pgClient.connect();
  let created = 0;
  let updated = 0;
  let totalScanned = 0;

  try {
    const res = await pgClient.query(`
      SELECT id, business_name, contact_person, category, city, address,
             phone, email, website, decision_makers, lead_tier, total_score, operator_notes
      FROM lead_engine.candidates
      WHERE id LIKE 'cand_gemini_%' OR search_id LIKE 'search_gemini_%'
      ORDER BY created_at ASC
    `);

    totalScanned = res.rows.length;
    const currentYear = new Date().getFullYear();

    // Preload existing items for fast deduplication & sequential code numbering
    const BARE_LANDMARKS = new Set([
      'gift city',
      'ahmedabad',
      'gandhinagar',
      'sanand gidc',
      'changodar gidc',
      'head office',
      'corporate office',
      'krish cubical',
    ]);
    const existingItems = await prisma.leadEngineItem.findMany({
      select: {
        id: true,
        leadCode: true,
        phone: true,
        whatsappPhone: true,
        companyName: true,
        mapsUrl: true,
        status: true,
        convertedEnquiryId: true,
      },
    });

    const staleLandmarkIds = existingItems
      .filter((item) => BARE_LANDMARKS.has(item.companyName.toLowerCase().trim()) && item.status === 'NEW' && !item.convertedEnquiryId)
      .map((item) => item.id);
    if (staleLandmarkIds.length > 0) {
      await prisma.leadEngineItem.deleteMany({ where: { id: { in: staleLandmarkIds } } });
    }

    let maxSeq = 0;
    const byPhone = new Map<string, string>();
    const byCompany = new Map<string, string>();

    for (const item of existingItems) {
      if (staleLandmarkIds.includes(item.id)) continue;
      const m = item.leadCode.match(/(\d+)$/);
      if (m) maxSeq = Math.max(maxSeq, parseInt(m[1], 10));
      if (item.phone) byPhone.set(item.phone.replace(/\D/g, '').slice(-10), item.id);
      if (item.whatsappPhone) byPhone.set(item.whatsappPhone.replace(/\D/g, '').slice(-10), item.id);
      byCompany.set(item.companyName.toLowerCase().trim(), item.id);
    }

    for (const row of res.rows) {
      let dm: any = null;
      try {
        dm = typeof row.decision_makers === 'string' ? JSON.parse(row.decision_makers) : row.decision_makers;
      } catch {}

      const isV2Plus = Boolean(dm && !Array.isArray(dm) && Number(dm.version) >= 2);
      const norm = normalizeIndianPhone(row.phone);
      const cleanPhone = norm.phone || row.phone || null;
      const digits10 = (cleanPhone || '').replace(/\D/g, '').slice(-10);

      // Also check for any labeled WhatsApp or Mobile phone in v2/v3 payload
      let whatsappPhone: string | null = norm.whatsappPhone;
      if (!whatsappPhone && isV2Plus && Array.isArray(dm.labeledPhones)) {
        const mobEntry = dm.labeledPhones.find((p: any) => p.type !== 'OFFICE_LANDLINE');
        if (mobEntry) {
          whatsappPhone = normalizeIndianPhone(mobEntry.number).whatsappPhone;
        }
      }

      const keywords: string[] = [];
      if (isV2Plus && Array.isArray(dm.productFit)) keywords.push(...dm.productFit);
      if (isV2Plus && Array.isArray(dm.buyerSignals)) {
        for (const sig of dm.buyerSignals) {
          if (sig?.label) keywords.push(sig.label);
        }
      }

      const buildingTag = isV2Plus && dm.buildingName ? `Building: [${dm.buildingName}]` : '';
      const desksTag = isV2Plus && dm.estimatedDesks ? `Desks: ${dm.estimatedDesks}` : '';
      const fitTag = isV2Plus && Array.isArray(dm.productFit) && dm.productFit.length > 0 ? `Product Fit: ${dm.productFit.join(', ')}` : '';
      const enrichmentLog = [buildingTag, desksTag, fitTag].filter(Boolean).join(' | ') || row.operator_notes || 'Synced from Hybrid B2B Engine';

      const socialPayload = isV2Plus
        ? {
            ...(dm.socialLinks || {}),
            linkedin: dm.linkedinCompanyUrl || dm.socialLinks?.linkedin || undefined,
            website: row.website || undefined,
            decisionMakers: dm.decisionMakers || [],
            labeledPhones: dm.labeledPhones || [],
            labeledEmails: dm.labeledEmails || [],
            mcaIntel: dm.mcaIntel || undefined,
            indiamartIntel: dm.indiamartIntel || undefined,
            gstinIntel: dm.gstinIntel || undefined,
            companySummary: dm.companySummary || undefined,
            productFit: dm.productFit || [],
            buyerSignals: dm.buyerSignals || [],
          }
        : {};

      const mappedCategory = mapArchetypeToErpCategory(row.category);
      const matchedId = (digits10 ? byPhone.get(digits10) : undefined) || byCompany.get((row.business_name || '').toLowerCase().trim());

      if (matchedId) {
        await prisma.leadEngineItem.update({
          where: { id: matchedId },
          data: {
            category: mappedCategory,
            contactPerson: row.contact_person || undefined,
            phone: cleanPhone || undefined,
            whatsappPhone: whatsappPhone || undefined,
            email: row.email || undefined,
            website: row.website || undefined,
            mapsUrl: isV2Plus ? dm.mapsUrl || undefined : undefined,
            address: row.address || undefined,
            city: row.city || 'Ahmedabad',
            commercialFit: 'COMMERCIAL_EXCLUSIVE',
            qualityScore: Number(row.total_score) || 80,
            leadTier: row.lead_tier === 'A' && Number(row.total_score) >= 88 ? 'A+' : row.lead_tier || 'B',
            commercialKeywords: [...new Set(keywords)],
            socialLinks: socialPayload,
            enrichmentLog,
          },
        });
        updated++;
      } else {
        maxSeq++;
        const leadCode = `DF-LEAD-${currentYear}-${String(maxSeq).padStart(5, '0')}`;
        const createdItem = await prisma.leadEngineItem.create({
          data: {
            leadCode,
            companyName: row.business_name,
            category: mappedCategory,
            contactPerson: row.contact_person || null,
            phone: cleanPhone,
            whatsappPhone,
            email: row.email || null,
            website: row.website || null,
            mapsUrl: isV2Plus ? dm.mapsUrl || null : null,
            address: row.address || null,
            city: row.city || 'Ahmedabad',
            commercialFit: 'COMMERCIAL_EXCLUSIVE',
            qualityScore: Number(row.total_score) || 80,
            leadTier: row.lead_tier === 'A' && Number(row.total_score) >= 88 ? 'A+' : row.lead_tier || 'B',
            commercialKeywords: [...new Set(keywords)],
            socialLinks: socialPayload,
            enrichmentLog,
            status: 'NEW',
          },
        });
        if (digits10) byPhone.set(digits10, createdItem.id);
        byCompany.set((row.business_name || '').toLowerCase().trim(), createdItem.id);
        created++;
      }
    }
  } finally {
    await pgClient.end().catch(() => {});
  }

  return { totalScanned, created, updated };
}
