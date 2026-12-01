import { NextResponse } from 'next/server';
import { Client } from 'pg';
import fs from 'fs';

const AUDIT_FILE = 'C:/Users/DELL/.gemini/antigravity/brain/b58e6961-ce56-4899-91b8-d3726fa0db02/gemini-ai-leads-audit.json';

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const scope = searchParams.get('scope') || 'gemini_new'; // default to only the new Gemini AI leads

  const pgClient = new Client({
    connectionString: process.env.DIRECT_URL || 'postgresql://postgres.mwvbjdifhphfpvrnqqhs:superSecretSupabasePassword@aws-0-ap-south-1.pooler.supabase.com:5432/postgres'
  });

  try {
    await pgClient.connect();

    // Condition to isolate the brand-new Gemini AI leads vs all historic leads
    const whereClause = scope === 'gemini_new' 
      ? "WHERE id LIKE 'cand_gemini_%' OR search_id LIKE 'search_gemini_%'"
      : "";

    const [res, totalAllRes, geminiNewRes] = await Promise.all([
      pgClient.query(`
        SELECT 
          id, search_id, business_name, contact_person, category, city, address,
          phone, email, website, decision_makers, lead_tier, total_score,
          fit_score, scale_score, activity_score, accessibility_score, synergy_score,
          operator_notes, created_at
        FROM lead_engine.candidates
        ${whereClause}
        ORDER BY created_at DESC
      `),
      pgClient.query(`SELECT count(*) as total FROM lead_engine.candidates`),
      pgClient.query(`SELECT count(*) as total FROM lead_engine.candidates WHERE id LIKE 'cand_gemini_%' OR search_id LIKE 'search_gemini_%'`)
    ]);

    // Load Gemini AI audit records
    let auditMap: Record<string, any> = {};
    if (fs.existsSync(AUDIT_FILE)) {
      try {
        const auditRecords = JSON.parse(fs.readFileSync(AUDIT_FILE, 'utf8'));
        for (const item of auditRecords) {
          if (item.companyName) {
            auditMap[item.companyName.toLowerCase().trim()] = item;
          }
        }
      } catch (e) {
        console.warn('Failed to parse audit file:', e);
      }
    }

    // Normalize leads (supports v2 & v3 rich structured object & legacy array)
    const defaultProductFitForCategory = (cat: string): string[] => {
      switch (cat) {
        case 'INDUSTRIAL_FACTORY':
          return ['Steel Lockers & Almirahs', 'Canteen Seating', 'Executive & Staff Desks'];
        case 'EDU_INSTITUTE':
          return ['Institutional & Hostel', 'Steel Lockers & Almirahs', 'Office Chairs'];
        case 'HEALTHCARE_LAB':
          return ['Hospital & Lab Furniture', 'Mobile Compactors & Storage', 'Workstations'];
        case 'PROFESSIONAL_PRACTICE':
          return ['Mobile Compactors & Storage', 'Executive & Staff Desks', 'Workstations'];
        case 'ARCHITECT_PMC':
          return ['Turnkey Office Interiors', 'Workstations', 'Executive & Staff Desks'];
        case 'COWORKING':
          return ['Workstations', 'Office Chairs', 'Turnkey Office Interiors'];
        default:
          return ['Workstations', 'Executive & Staff Desks', 'Office Chairs'];
      }
    };

    const leads = res.rows.map((row, idx) => {
      let parsedDM: any = null;
      try {
        parsedDM = typeof row.decision_makers === 'string' ? JSON.parse(row.decision_makers) : row.decision_makers;
      } catch {}

      const isV2Plus = Boolean(parsedDM && !Array.isArray(parsedDM) && Number(parsedDM.version) >= 2);
      const decisionMakers: any[] = isV2Plus
        ? Array.isArray(parsedDM.decisionMakers) ? parsedDM.decisionMakers : []
        : Array.isArray(parsedDM) ? parsedDM : [];
      const primaryDm = decisionMakers[0] || null;
      const audit = auditMap[row.business_name?.toLowerCase().trim()];

      // Building name extraction
      let buildingName = (isV2Plus ? parsedDM.buildingName : primaryDm?.buildingName) || audit?.building || 'Standalone / Commercial Plot';
      if (buildingName === 'Standalone / Commercial Plot' && row.operator_notes) {
        const bMatch = row.operator_notes.match(/Building:\s*\[([^\]]+)\]/);
        if (bMatch) buildingName = bMatch[1];
      }

      // Seating scale extraction
      let estimatedDesks = (isV2Plus ? parsedDM.estimatedDesks : primaryDm?.estimatedDesks) || audit?.estimatedScale || '8-15 desks';
      if (estimatedDesks === '8-15 desks' && row.operator_notes) {
        const dMatch = row.operator_notes.match(/Desks:\s*([^|]+)/);
        if (dMatch) estimatedDesks = dMatch[1].trim();
      }

      const category = row.category || 'CORPORATE_HQ';
      const productFit: string[] =
        (isV2Plus && Array.isArray(parsedDM.productFit) && parsedDM.productFit.length > 0
          ? parsedDM.productFit
          : Array.isArray(audit?.productFit) && audit.productFit.length > 0
            ? audit.productFit
            : defaultProductFitForCategory(category));

      const buyerSignals: { code: string; label: string; points: number }[] =
        (isV2Plus && Array.isArray(parsedDM.buyerSignals) ? parsedDM.buyerSignals : audit?.buyerSignals) || [];
      const intentScore =
        (isV2Plus && typeof parsedDM.intentScore === 'number' ? parsedDM.intentScore : audit?.intentScore) || 0;
      const isPrimaryCorpItTarget = category === 'TECH_HUB' || category === 'CORPORATE_HQ';

      const phone = row.phone || '';
      const cleanPhone = phone.replace(/\D/g, '');
      const isDirectMobile =
        isV2Plus
          ? parsedDM.primaryPhoneType !== 'OFFICE_LANDLINE'
          : ((cleanPhone.length === 10 && /^[6-9]/.test(cleanPhone)) || (cleanPhone.length === 12 && cleanPhone.startsWith('91'))) &&
            !cleanPhone.startsWith('079');

      const contactPersonName = row.contact_person || primaryDm?.name || audit?.founderIdentified || null;
      const cleanContactPerson =
        contactPersonName && !/promoter\s*\/\s*managing director|unspecified/i.test(contactPersonName)
          ? contactPersonName
          : null;

      return {
        id: row.id,
        leadCode: `DF-GEMINI-${String(idx + 1).padStart(4, '0')}`,
        companyName: row.business_name,
        contactPerson: cleanContactPerson,
        jobTitle: primaryDm?.title || audit?.executiveTitle || (cleanContactPerson ? 'Director / Partner' : 'Not Publicly Listed'),
        decisionMakers,
        decisionMakerSource: primaryDm?.source || (cleanContactPerson ? 'VERIFIED' : null),
        category,
        buildingName,
        estimatedDesks,
        phone,
        primaryPhoneLabel: (isV2Plus ? parsedDM.primaryPhoneLabel : null) || (isDirectMobile ? 'Company Mobile / WhatsApp' : 'Office Landline'),
        primaryPhoneType: (isV2Plus ? parsedDM.primaryPhoneType : null) || (isDirectMobile ? 'COMPANY_MOBILE' : 'OFFICE_LANDLINE'),
        labeledPhones: isV2Plus && Array.isArray(parsedDM.labeledPhones) ? parsedDM.labeledPhones : phone ? [{ number: phone, type: isDirectMobile ? 'COMPANY_MOBILE' : 'OFFICE_LANDLINE', source: 'LEGACY', label: isDirectMobile ? 'Company Mobile' : 'Office Landline' }] : [],
        labeledEmails: isV2Plus && Array.isArray(parsedDM.labeledEmails) ? parsedDM.labeledEmails : row.email ? [{ email: row.email, source: 'LEGACY', verified: false }] : [],
        mcaIntel: isV2Plus ? parsedDM.mcaIntel || null : null,
        indiamartIntel: isV2Plus ? parsedDM.indiamartIntel || null : null,
        gstinIntel: isV2Plus ? parsedDM.gstinIntel || null : null,
        smtpCatchAll: isV2Plus ? Boolean(parsedDM.smtpCatchAll) : false,
        productFit,
        buyerSignals,
        intentScore,
        isPrimaryCorpItTarget,
        companySummary: isV2Plus ? parsedDM.companySummary || null : null,
        linkedinCompanyUrl: isV2Plus ? parsedDM.linkedinCompanyUrl || null : null,
        socialLinks: isV2Plus ? parsedDM.socialLinks || {} : {},
        mapsUrl: isV2Plus ? parsedDM.mapsUrl || null : null,
        rating: isV2Plus ? parsedDM.rating || null : null,
        reviewCount: isV2Plus ? parsedDM.reviewCount || null : null,
        isDirectMobile,
        email: row.email,
        website: row.website,
        address: row.address,
        city: row.city || 'Ahmedabad',
        leadTier: row.lead_tier || (isDirectMobile ? 'A' : 'B'),
        totalScore: row.total_score || 75,
        aiAudited: Boolean(audit),
        aiModel: audit?.aiModelUsed || 'gemini-flash-lite-latest / gemini-3.1-flash-lite',
        promptSent: audit?.promptSent || null,
        rawResponse: audit?.rawResponse || null,
        operatorNotes: row.operator_notes,
        createdAt: row.created_at
      };
    });

    await pgClient.end();

    const totalAllCount = parseInt(totalAllRes.rows[0].total, 10);
    const geminiNewCount = parseInt(geminiNewRes.rows[0].total, 10);
    const directMobileCount = leads.filter(l => l.isDirectMobile).length;
    const directMobilePct = leads.length > 0 ? ((directMobileCount / leads.length) * 100).toFixed(1) : '0';
    const namedFoundersCount = leads.filter(l => Boolean(l.contactPerson)).length;
    const highIntentCount = leads.filter(l => (l.intentScore || 0) >= 10 || (l.buyerSignals || []).length > 0).length;

    const phoneCounts = new Map<string, number>();
    let totalLabeledPhones = 0;
    let totalEmailsExtracted = 0;
    let totalDecisionMakers = 0;
    let mcaEnrichedCount = 0;
    let gstinCount = 0;
    let activeHiringCount = 0;
    let brokenAclkUrls = 0;
    let placeholderNamesCount = 0;
    let outreachScriptLeftovers = 0;
    const badNameRx = /tony fred|john doe|jane doe|kristen lewis|james o'neil|nataliya stepulev|paid company report|purchase report/i;

    for (const l of leads) {
      if (l.phone) phoneCounts.set(l.phone, (phoneCounts.get(l.phone) || 0) + 1);
      totalLabeledPhones += (l.labeledPhones || []).length;
      totalEmailsExtracted += (l.labeledEmails || []).length;
      totalDecisionMakers += (l.decisionMakers || []).length;
      if (l.mcaIntel?.cin) mcaEnrichedCount++;
      if (l.gstinIntel?.gstin || l.indiamartIntel?.gstin) gstinCount++;
      if ((l.buyerSignals || []).some((s: any) => s.code === 'ACTIVE_HIRING_EXPANSION')) activeHiringCount++;
      if (l.website && /\/aclk/i.test(l.website)) brokenAclkUrls++;
      if (l.contactPerson && badNameRx.test(l.contactPerson)) placeholderNamesCount++;
      if (/Hormozi|Pitch:/i.test(l.operatorNotes || '')) outreachScriptLeftovers++;
    }
    const duplicatePhoneGroups = Array.from(phoneCounts.values()).filter(c => c > 1).length;
    const hygieneStatus =
      duplicatePhoneGroups === 0 && brokenAclkUrls === 0 && placeholderNamesCount === 0 && outreachScriptLeftovers === 0
        ? 'PASS'
        : 'ATTENTION_REQUIRED';

    return NextResponse.json({
      success: true,
      scope,
      displayedCount: leads.length,
      geminiNewCount,
      historicCount: totalAllCount - geminiNewCount,
      totalAllCount,
      directMobileCount,
      directMobilePct,
      namedFoundersCount,
      highIntentCount,
      hygieneSummary: {
        status: hygieneStatus,
        metrics: {
          totalLabeledPhones,
          totalEmailsExtracted,
          totalDecisionMakers,
          mcaEnrichedCount,
          gstinCount,
          activeHiringCount,
        },
        hygiene: {
          duplicatePhoneGroups,
          brokenAclkUrls,
          placeholderNamesCount,
          outreachScriptLeftovers,
        },
      },
      leads
    });
  } catch (err: any) {
    try { await pgClient.end(); } catch {}
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
