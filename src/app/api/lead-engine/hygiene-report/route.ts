import { NextResponse } from 'next/server';
import { Client } from 'pg';
import { getAuthenticatedSession } from '@/lib/auth';

export async function GET(req: Request) {
  const session = await getAuthenticatedSession(req);
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const pgClient = new Client({
    connectionString:
      process.env.DIRECT_URL ||
      'postgresql://postgres.mwvbjdifhphfpvrnqqhs:superSecretSupabasePassword@aws-0-ap-south-1.pooler.supabase.com:5432/postgres',
  });

  try {
    await pgClient.connect();

    const [rowsRes, dupRes] = await Promise.all([
      pgClient.query(`
        SELECT id, business_name, contact_person, phone, email, website, decision_makers, operator_notes
        FROM lead_engine.candidates
        WHERE id LIKE 'cand_gemini_%' OR search_id LIKE 'search_gemini_%'
      `),
      pgClient.query(`
        SELECT phone, count(*) as cnt
        FROM lead_engine.candidates
        WHERE id LIKE 'cand_gemini_%' OR search_id LIKE 'search_gemini_%'
        GROUP BY phone
        HAVING count(*) > 1
      `),
    ]);

    const rows = rowsRes.rows;
    let labeledPhonesTotal = 0;
    let labeledEmailsTotal = 0;
    let totalDecisionMakers = 0;
    let mcaEnrichedCount = 0;
    let gstinCount = 0;
    let activeHiringCount = 0;
    let directMobileCount = 0;
    let brokenAclkUrls = 0;
    let placeholderNamesCount = 0;
    let scriptLeftovers = 0;

    const badNameRx = /tony fred|john doe|jane doe|kristen lewis|james o'neil|nataliya stepulev|paid company report|purchase report/i;

    for (const r of rows) {
      let dm: any = {};
      try {
        dm = typeof r.decision_makers === 'string' ? JSON.parse(r.decision_makers) : r.decision_makers || {};
      } catch {}

      labeledPhonesTotal += Array.isArray(dm.labeledPhones) ? dm.labeledPhones.length : r.phone ? 1 : 0;
      labeledEmailsTotal += Array.isArray(dm.labeledEmails) ? dm.labeledEmails.length : r.email ? 1 : 0;
      totalDecisionMakers += Array.isArray(dm.decisionMakers) ? dm.decisionMakers.length : 0;
      if (dm.mcaIntel?.cin) mcaEnrichedCount++;
      if (dm.gstinIntel?.gstin || dm.indiamartIntel?.gstin) gstinCount++;
      if (Array.isArray(dm.buyerSignals) && dm.buyerSignals.some((s: any) => s.code === 'ACTIVE_HIRING_EXPANSION')) {
        activeHiringCount++;
      }
      if (dm.primaryPhoneType && dm.primaryPhoneType !== 'OFFICE_LANDLINE') directMobileCount++;
      if (r.website && /\/aclk/i.test(r.website)) brokenAclkUrls++;
      if (r.contact_person && badNameRx.test(r.contact_person)) placeholderNamesCount++;
      if (dm.pitchHook || /Hormozi|Pitch:/i.test(r.operator_notes || '')) scriptLeftovers++;
    }

    const total = rows.length;
    const namedFoundersCount = rows.filter((r) => Boolean(r.contact_person)).length;

    return NextResponse.json({
      success: true,
      status:
        dupRes.rows.length === 0 && brokenAclkUrls === 0 && placeholderNamesCount === 0 && scriptLeftovers === 0
          ? 'PASS'
          : 'ATTENTION_REQUIRED',
      metrics: {
        totalActiveB2BLeads: total,
        directMobileCount,
        directMobilePct: total > 0 ? Number(((directMobileCount / total) * 100).toFixed(1)) : 0,
        namedFoundersCount,
        decisionMakerPct: total > 0 ? Number(((namedFoundersCount / total) * 100).toFixed(1)) : 0,
        totalLabeledPhones: labeledPhonesTotal,
        totalEmailsExtracted: labeledEmailsTotal,
        totalDecisionMakers,
        mcaEnrichedCount,
        gstinCount,
        activeHiringCount,
      },
      hygiene: {
        duplicatePhoneGroups: dupRes.rows.length,
        brokenAclkUrls,
        placeholderNamesCount,
        outreachScriptLeftovers: scriptLeftovers,
      },
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Audit failed' }, { status: 500 });
  } finally {
    await pgClient.end().catch(() => {});
  }
}
