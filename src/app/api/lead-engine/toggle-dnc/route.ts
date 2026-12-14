import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requirePermissionApi } from '@/lib/rbac/server-access';
import {
  hashPhoneForSuppression,
  normalizeCompanySuppressionKey,
} from '@/lib/lead-engine/compliance';
import { invalidateLeadKpiCache } from '@/lib/lead-engine/lead-service';

export async function POST(req: Request) {
  const { ctx, errorResponse } = await requirePermissionApi(req, 'leads.edit');
  if (errorResponse) return errorResponse;
  const session = ctx.session;

  const { leadId, doNotCall, reason } = await req.json().catch(() => ({}));
  if (!leadId) {
    return NextResponse.json({ error: 'leadId is required' }, { status: 400 });
  }

  try {
    const existingLead = await prisma.leadEngineItem.findUnique({
      where: { id: leadId },
      select: {
        id: true,
        leadCode: true,
        companyName: true,
        phone: true,
        whatsappPhone: true,
        assignedToId: true,
        auditLog: true,
      },
    });
    if (!existingLead) {
      return NextResponse.json({ error: 'Lead not found' }, { status: 404 });
    }

    if ((session.role === 'SALES' || session.role === 'USER') && existingLead.assignedToId !== session.employeeId) {
      return NextResponse.json({ error: 'Forbidden: Lead is not assigned to you' }, { status: 403 });
    }

    const nextDnc = Boolean(doNotCall);
    const now = new Date();
    const nowIso = now.toISOString();
    const resolvedReason = nextDnc ? String(reason || 'USER_OPT_OUT').trim().slice(0, 64) : null;
    const existingAudit = Array.isArray(existingLead.auditLog) ? (existingLead.auditLog as any[]) : [];

    const hashes = Array.from(
      new Set(
        [existingLead.phone, existingLead.whatsappPhone]
          .map((p) => hashPhoneForSuppression(p))
          .filter((h): h is string => Boolean(h))
      )
    );
    const normalizedCompany = normalizeCompanySuppressionKey(existingLead.companyName);

    const updated = await prisma.$transaction(async (tx) => {
      const leadRow = await tx.leadEngineItem.update({
        where: { id: leadId },
        data: {
          doNotCall: nextDnc,
          doNotCallReason: resolvedReason,
          doNotCallAt: nextDnc ? now : null,
          auditLog: [
            {
              timestamp: nowIso,
              action: nextDnc ? 'DNC_ENABLED' : 'DNC_CLEARED',
              changedBy: session.name || session.username || 'User',
              userRole: session.role,
              note: nextDnc
                ? `Marked Do Not Call (${resolvedReason})`
                : 'Removed Do Not Call restriction',
            },
            ...existingAudit,
          ].slice(0, 50),
        },
        select: {
          id: true,
          doNotCall: true,
          doNotCallReason: true,
          doNotCallAt: true,
          companyName: true,
        },
      });

      if (hashes.length > 0) {
        if (nextDnc) {
          for (const phoneHash of hashes) {
            await tx.dncSuppression.upsert({
              where: { phoneHash },
              update: {
                reason: resolvedReason || 'USER_OPT_OUT',
                normalizedCompany,
                sourceLeadCode: existingLead.leadCode,
              },
              create: {
                phoneHash,
                normalizedCompany,
                reason: resolvedReason || 'USER_OPT_OUT',
                sourceLeadCode: existingLead.leadCode,
                createdById: session.userId,
              },
            });
          }
        } else {
          await tx.dncSuppression.deleteMany({
            where: { phoneHash: { in: hashes } },
          });
        }
      }

      return leadRow;
    });

    invalidateLeadKpiCache();

    return NextResponse.json({
      success: true,
      leadId: updated.id,
      doNotCall: updated.doNotCall,
      doNotCallReason: updated.doNotCallReason,
      doNotCallAt: updated.doNotCallAt,
      companyName: updated.companyName,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to toggle DNC' }, { status: 500 });
  }
}
