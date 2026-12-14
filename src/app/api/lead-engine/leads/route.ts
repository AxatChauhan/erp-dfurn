import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCategoryConfig, getSegmentForCategory } from '@/lib/lead-engine/config';
import { computeLeadScore } from '@/lib/lead-engine/scorer';
import { requirePermissionApi } from '@/lib/rbac/server-access';
import {
  fetchLeadsData,
  generateNextLeadCode,
  invalidateLeadKpiCache,
} from '@/lib/lead-engine/lead-service';
import {
  defaultLeadRetentionDate,
  hashPhoneForSuppression,
} from '@/lib/lead-engine/compliance';
import { sendPushToEmployee } from '@/lib/telephony/fcm';

function normalizeIndianPhone(raw: unknown): string {
  const str = String(raw || '').trim();
  const digits = str.replace(/\D/g, '');
  if (digits.length === 10) return `+91 ${digits}`;
  if (digits.length === 12 && digits.startsWith('91')) return `+91 ${digits.slice(2)}`;
  return str;
}

function normalizeWhatsAppPhone(raw: unknown): string | null {
  const str = String(raw || '').trim();
  if (!str) return null;
  const digits = str.replace(/\D/g, '').slice(-10);
  if (digits.length === 10) return `91${digits}`;
  const allDigits = str.replace(/\D/g, '');
  return allDigits.length >= 7 ? allDigits : null;
}

export async function POST(req: Request) {
  const { ctx, errorResponse } = await requirePermissionApi(req, 'leads.addManual');
  if (errorResponse) return errorResponse;
  const session = ctx.session;

  const body = await req.json().catch(() => ({}));
  const companyName = String(body.companyName || '').trim();
  const rawPhone = String(body.phone || '').trim();
  if (companyName.length < 2) {
    return NextResponse.json(
      { error: 'Company name is required (at least 2 characters).' },
      { status: 400 }
    );
  }
  const phoneDigits = rawPhone.replace(/\D/g, '');
  if (phoneDigits.length < 7) {
    return NextResponse.json(
      { error: 'A valid phone number (at least 7 digits) is required.' },
      { status: 400 }
    );
  }

  const normalizedPhone = normalizeIndianPhone(rawPhone);
  const supHash = hashPhoneForSuppression(normalizedPhone);
  if (supHash) {
    const suppressed = await prisma.dncSuppression
      .findUnique({ where: { phoneHash: supHash }, select: { reason: true } })
      .catch(() => null);
    if (suppressed) {
      return NextResponse.json(
        { error: `This phone number is on the Do Not Call / Erasure suppression list (${suppressed.reason}).` },
        { status: 403 }
      );
    }
  }

  const last10 = phoneDigits.slice(-10);
  if (last10.length >= 7) {
    const existing = await prisma.leadEngineItem.findFirst({
      where: {
        OR: [
          { phone: { contains: last10 } },
          { whatsappPhone: { contains: last10 } },
        ],
      },
      select: { id: true, leadCode: true, companyName: true },
    });
    if (existing) {
      return NextResponse.json(
        {
          error: `A lead with this phone number already exists (${existing.leadCode} - ${existing.companyName}).`,
          existingLeadId: existing.id,
        },
        { status: 409 }
      );
    }
  }

  const categoryInput = String(body.category || 'CORPORATE_OFFICE').trim();
  const resolvedCategory = getCategoryConfig(categoryInput).key;
  const resolvedSegment = String(body.segment || '').trim() || getSegmentForCategory(resolvedCategory);
  const city = String(body.city || 'Ahmedabad').trim() || 'Ahmedabad';
  const address = String(body.address || '').trim() || `${city}, Gujarat`;

  const rawContact = String(body.contactPerson || '').trim();
  const rawTitle = String(body.contactTitle || '').trim();
  const contactPerson = rawContact
    ? rawTitle
      ? `${rawContact} (${rawTitle})`
      : rawContact
    : null;

  const whatsappPhone = normalizeWhatsAppPhone(body.whatsappPhone || rawPhone);
  const email = String(body.email || '').trim() || null;
  const website = String(body.website || '').trim() || null;
  const mapsUrl = String(body.mapsUrl || '').trim() || null;
  const scaleSummary = String(body.scaleSummary || '').trim() || null;
  const rawOfficeSqFt = body.officeSqFt != null && body.officeSqFt !== '' ? Number(String(body.officeSqFt).replace(/,/g, '')) : NaN;
  const officeSqFt = Number.isFinite(rawOfficeSqFt) && rawOfficeSqFt >= 100 ? Math.round(rawOfficeSqFt) : null;
  const employeeCount = String(body.employeeCount || '').trim() || null;
  const bossNotes = String(body.bossNotes || '').trim() || null;
  const bossPriorityRaw = String(body.bossPriority || 'NORMAL').trim().toUpperCase();
  const bossPriority = ['HIGH', 'NORMAL', 'LOW'].includes(bossPriorityRaw)
    ? bossPriorityRaw
    : 'NORMAL';
  const isStarredByBoss =
    typeof body.isStarredByBoss === 'boolean'
      ? body.isStarredByBoss
      : bossPriority === 'HIGH';

  let assignedToId: string | null = String(body.assignedToId || '').trim() || null;
  if (session.role === 'SALES' || session.role === 'USER') {
    // Sales reps creating leads always own the created lead in their queue
    assignedToId = session.employeeId || null;
  } else if (assignedToId) {
    const emp = await prisma.employee.findUnique({
      where: { id: assignedToId },
      select: { id: true, isActive: true },
    });
    if (!emp || !emp.isActive) {
      return NextResponse.json(
        { error: 'Selected assignee does not exist or is inactive.' },
        { status: 400 }
      );
    }
  } else {
    assignedToId = null;
  }

  const scored = computeLeadScore(
    {
      contactPerson,
      email,
      phone: normalizedPhone,
      whatsappPhone,
      gstin: null,
      hiringDetected: false,
      commercialFit: 'COMMERCIAL_EXCLUSIVE',
      commercialKeywordsFound: ['Manual Lead Entry'],
      socialLinks: website ? { website } : {},
      enrichmentLog: 'Manual Lead Entry',
    },
    0,
    0,
    Boolean(website),
    resolvedCategory
  );

  const requestedTierRaw = typeof body.leadTier === 'string' ? body.leadTier.trim().toUpperCase() : '';
  const finalLeadTier = ['A+', 'A', 'B', 'C'].includes(requestedTierRaw) ? requestedTierRaw : scored.leadTier;
  const requestedScore = body.qualityScore != null ? Number(body.qualityScore) : NaN;
  const finalQualityScore =
    Number.isFinite(requestedScore) && requestedScore >= 0 && requestedScore <= 100
      ? Math.round(requestedScore)
      : scored.qualityScore;

  const nowIso = new Date().toISOString();
  const leadCode = await generateNextLeadCode();

  const created = await prisma.leadEngineItem.create({
    data: {
      leadCode,
      companyName,
      category: resolvedCategory,
      segment: resolvedSegment,
      contactPerson,
      phone: normalizedPhone,
      whatsappPhone,
      email,
      website,
      address,
      city,
      mapsUrl,
      scaleSummary,
      officeSqFt,
      employeeCount,
      commercialFit: 'COMMERCIAL_EXCLUSIVE',
      qualityScore: finalQualityScore,
      leadTier: finalLeadTier,
      bossPriority,
      isStarredByBoss,
      bossNotes,
      assignedToId,
      status: 'NEW',
      aiStatus: 'PENDING',
      sourceCollectedAt: new Date(),
      retentionExpiresAt: defaultLeadRetentionDate(),
      commercialKeywords: ['Manual Lead Entry'],
      icpVerdictReason: 'Manually added by CRM team.',
      rawIntelligence: {
        source: 'MANUAL_WEB_ENTRY',
        createdByUserId: session.userId,
        createdByName: session.name,
        contactChannels: [],
        leadStageDates: {},
      },
      auditLog: [
        {
          timestamp: nowIso,
          action: 'MANUAL_LEAD_CREATED',
          previousStatus: 'NEW',
          newStatus: 'NEW',
          changedBy: session.name || session.role,
          userRole: session.role,
          note: bossNotes ? `Added manually: ${bossNotes}` : 'Lead added manually via Web ERP',
        },
      ],
    },
    include: {
      assignedTo: {
        select: { id: true, name: true, employeeCode: true, designation: true },
      },
      convertedEnquiry: {
        select: { id: true, enquiryNumber: true, stage: true },
      },
    },
  });

  invalidateLeadKpiCache();
  if (created.assignedToId && created.assignedToId !== session.employeeId) {
    sendPushToEmployee(created.assignedToId, {
      title: 'New Lead Assigned',
      body: `${created.companyName} (${created.leadCode})`,
      data: { type: 'LEAD_ASSIGNED', leadId: created.id },
    }).catch(() => {});
  }
  return NextResponse.json({ success: true, lead: created }, { status: 201 });
}

export async function GET(req: Request) {
  const { ctx, errorResponse } = await requirePermissionApi(req, 'leads.view');
  if (errorResponse) return errorResponse;
  const session = ctx.session;

  const { searchParams } = new URL(req.url);
  const result = await fetchLeadsData(
    {
      category: searchParams.get('category'),
      segment: searchParams.get('segment'),
      zone: searchParams.get('zone'),
      area: searchParams.get('area'),
      tier: searchParams.get('tier'),
      corpItOnly: searchParams.get('corpItOnly') === 'true',
      bossPriorityOnly: searchParams.get('bossPriorityOnly') === 'true',
      aiPendingOnly: searchParams.get('aiPendingOnly') === 'true',
      status: searchParams.get('status'),
      sortBy: searchParams.get('sortBy') || 'priority',
      search: searchParams.get('search'),
      assignedTo: searchParams.get('assignedTo'),
      assignedToId: searchParams.get('assignedToId'),
      page: parseInt(searchParams.get('page') || '1', 10),
      limit: parseInt(searchParams.get('limit') || '50', 10),
      viewMode: searchParams.get('viewMode'),
      batchId: searchParams.get('batchId'),
      batchPage: searchParams.get('batchPage') ? parseInt(searchParams.get('batchPage') || '1', 10) : undefined,
    },
    session
  );

  return NextResponse.json(result);
}

export async function PATCH(req: Request) {
  const { errorResponse } = await requirePermissionApi(req, 'leads.managePriority');
  if (errorResponse) return errorResponse;

  const body = await req.json().catch(() => ({}));
  const { id, ids, isStarredByBoss, bossPriority, bossNotes, segment, assignedToId } = body;

  const updateData: any = {
    ...(typeof isStarredByBoss === 'boolean' ? { isStarredByBoss } : {}),
    ...(bossPriority ? { bossPriority } : {}),
    ...(bossNotes !== undefined ? { bossNotes: bossNotes ? String(bossNotes).trim() : null } : {}),
    ...(segment ? { segment } : {}),
    ...(assignedToId !== undefined ? { assignedToId: assignedToId || null } : {}),
  };

  if (Object.keys(updateData).length === 0) {
    return NextResponse.json({ error: 'No valid update fields provided' }, { status: 400 });
  }

  if (Array.isArray(ids) && ids.length > 0) {
    const bulkResult = await prisma.leadEngineItem.updateMany({
      where: { id: { in: ids } },
      data: updateData,
    });
    invalidateLeadKpiCache();
    return NextResponse.json({ success: true, count: bulkResult.count });
  }

  if (!id) {
    return NextResponse.json({ error: 'Lead ID or IDs array is required' }, { status: 400 });
  }

  const updated = await prisma.leadEngineItem.update({
    where: { id },
    data: updateData,
    include: {
      assignedTo: {
        select: { id: true, name: true, employeeCode: true, designation: true },
      },
    },
  });

  invalidateLeadKpiCache();
  if (updated.assignedToId && (assignedToId !== undefined || bossNotes !== undefined || bossPriority === 'HIGH' || isStarredByBoss === true)) {
    const title =
      assignedToId !== undefined
        ? 'New Lead Assigned'
        : bossNotes !== undefined
        ? 'Admin Reply / Manager Note'
        : 'Priority Directive Updated';
    const bodyText = bossNotes
      ? `${updated.companyName}: ${String(bossNotes).slice(0, 80)}`
      : `${updated.companyName} (${updated.leadCode})`;
    sendPushToEmployee(updated.assignedToId, {
      title,
      body: bodyText,
      data: { type: bossNotes !== undefined && assignedToId === undefined ? 'ADMIN_REPLY' : 'LEAD_ASSIGNED', leadId: updated.id },
    }).catch(() => {});
  }
  return NextResponse.json({ success: true, lead: updated });
}

export async function DELETE(req: Request) {
  const { errorResponse } = await requirePermissionApi(req, 'leads.delete');
  if (errorResponse) return errorResponse;

  const body = await req.json().catch(() => ({}));
  const targetIds: string[] = Array.isArray(body.ids) && body.ids.length > 0
    ? body.ids.map((x: unknown) => String(x)).filter(Boolean)
    : body.id
    ? [String(body.id)]
    : [];

  if (targetIds.length === 0) {
    return NextResponse.json({ error: 'Lead ID or IDs array is required' }, { status: 400 });
  }

  const targets = await prisma.leadEngineItem.findMany({
    where: { id: { in: targetIds } },
    select: {
      id: true,
      leadCode: true,
      convertedEnquiryId: true,
      convertedEnquiry: { select: { enquiryNumber: true } },
    },
  });

  if (targets.length === 0) {
    return NextResponse.json({ error: 'Lead not found' }, { status: 404 });
  }

  const converted = targets.find((t) => Boolean(t.convertedEnquiryId));
  if (converted) {
    return NextResponse.json(
      {
        error: `Cannot delete lead ${converted.leadCode} because it is already converted to Enquiry #${converted.convertedEnquiry?.enquiryNumber || converted.convertedEnquiryId}.`,
      },
      { status: 409 }
    );
  }

  const deleted = await prisma.$transaction(async (tx) => {
    return tx.leadEngineItem.deleteMany({
      where: { id: { in: targets.map((t) => t.id) } },
    });
  });

  invalidateLeadKpiCache();
  return NextResponse.json({ success: true, deletedCount: deleted.count });
}
