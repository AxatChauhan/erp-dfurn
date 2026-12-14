import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requirePermissionApi } from '@/lib/rbac/server-access';
import {
  hashPhoneForSuppression,
  normalizeCompanySuppressionKey,
} from '@/lib/lead-engine/compliance';
import { isManagerOrAdminRole } from '@/lib/lead-engine/lead-rules';
import { invalidateLeadKpiCache } from '@/lib/lead-engine/lead-service';

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { ctx, errorResponse } = await requirePermissionApi(req, 'leads.edit');
    if (errorResponse) return errorResponse;
    const session = ctx.session;

    if (!isManagerOrAdminRole(session.role)) {
      return NextResponse.json(
        { error: 'Forbidden: Manager or Admin role is required to erase PII.' },
        { status: 403 }
      );
    }

    const { id } = await params;
    if (!id) {
      return NextResponse.json({ error: 'Lead ID is required' }, { status: 400 });
    }

    const lead = await prisma.leadEngineItem.findUnique({
      where: { id },
      select: {
        id: true,
        leadCode: true,
        companyName: true,
        phone: true,
        whatsappPhone: true,
        status: true,
        convertedEnquiryId: true,
        socialLinks: true,
        rawIntelligence: true,
        auditLog: true,
      },
    });

    if (!lead) {
      return NextResponse.json({ error: 'Lead not found' }, { status: 404 });
    }

    const body = await req.json().catch(() => ({}));
    const reason = String(body.reason || 'DPDP_ERASURE').trim().slice(0, 64);
    const now = new Date();
    const nowIso = now.toISOString();

    const social =
      lead.socialLinks && typeof lead.socialLinks === 'object' && !Array.isArray(lead.socialLinks)
        ? ({ ...(lead.socialLinks as Record<string, any>) })
        : {};

    // Collect every personal/direct phone present before scrubbing so none can be re-scraped
    const phoneCandidates: string[] = [];
    if (lead.phone) phoneCandidates.push(lead.phone);
    if (lead.whatsappPhone) phoneCandidates.push(lead.whatsappPhone);
    if (Array.isArray(social.allLabeledPhones)) {
      for (const p of social.allLabeledPhones) {
        if (p?.number) phoneCandidates.push(String(p.number));
      }
    }

    const phoneHashes = Array.from(
      new Set(phoneCandidates.map((p) => hashPhoneForSuppression(p)).filter((h): h is string => Boolean(h)))
    );
    const normalizedCompany = normalizeCompanySuppressionKey(lead.companyName);

    const scrubbedSocial = {
      ...social,
      allLabeledPhones: [],
      labeledPhones: [],
      allEmails: [],
      labeledEmails: [],
      decisionMakers: [],
      linkedInIntel: social.linkedInIntel
        ? { ...social.linkedInIntel, executiveProfiles: [] }
        : undefined,
    };

    const existingAudit = Array.isArray(lead.auditLog) ? (lead.auditLog as any[]) : [];
    const erasureAudit = {
      timestamp: nowIso,
      action: 'DPDP_PII_ERASED',
      changedBy: session.name || session.username || 'Admin',
      userRole: session.role,
      note: `Personal PII erased per DPDP request (${reason}).`,
    };

    await prisma.$transaction(async (tx) => {
      for (const phoneHash of phoneHashes) {
        await tx.dncSuppression.upsert({
          where: { phoneHash },
          update: {
            reason,
            normalizedCompany,
            sourceLeadCode: lead.leadCode,
          },
          create: {
            phoneHash,
            normalizedCompany,
            reason,
            sourceLeadCode: lead.leadCode,
            createdById: session.userId,
          },
        });
      }

      await tx.leadEngineItem.update({
        where: { id: lead.id },
        data: {
          contactPerson: null,
          phone: null,
          whatsappPhone: null,
          email: null,
          primaryDecisionMaker: undefined,
          socialLinks: scrubbedSocial as any,
          rawIntelligence: {
            erasedAt: nowIso,
            erasedReason: reason,
          },
          enrichmentLog: 'Personal data erased per DPDP compliance request.',
          doNotCall: true,
          doNotCallReason: reason,
          doNotCallAt: now,
          erasedAt: now,
          ...(lead.convertedEnquiryId ? {} : { status: 'DISQUALIFIED' }),
          auditLog: [erasureAudit, ...existingAudit].slice(0, 50),
        },
      });

      await tx.telephonyCallSession.updateMany({
        where: { leadId: lead.id },
        data: {
          contactPerson: null,
          recordingUrl: null,
          transcription: '[Erased per DPDP request]',
          aiSummary: '[Erased per DPDP request]',
          quickNotes: null,
        },
      });

      await tx.leadOutreachLog.updateMany({
        where: { leadId: lead.id },
        data: {
          recipientPhone: '[ERASED]',
          recipientEmail: null,
          messageContent: '[Erased per DPDP request]',
        },
      });
    });

    invalidateLeadKpiCache();

    return NextResponse.json({
      success: true,
      leadId: lead.id,
      erasedAt: nowIso,
      suppressedHashesCount: phoneHashes.length,
    });
  } catch (err: any) {
    console.error('DPDP PII erasure error:', err);
    return NextResponse.json({ error: err?.message || 'Failed to erase lead PII' }, { status: 500 });
  }
}
