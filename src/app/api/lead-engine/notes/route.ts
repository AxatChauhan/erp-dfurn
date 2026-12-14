import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requirePermissionApi } from '@/lib/rbac/server-access';
import { sendPushToAdmins } from '@/lib/telephony/admin-notifications';

export async function POST(req: Request) {
  try {
    const { ctx, errorResponse } = await requirePermissionApi(req, 'leads.edit');
    if (errorResponse) return errorResponse;
    const session = ctx.session;

    const body = await req.json().catch(() => ({}));
    const leadId = typeof body.leadId === 'string' ? body.leadId.trim() : '';
    const note = typeof body.note === 'string' ? body.note.trim() : '';

    if (!leadId || !note) {
      return NextResponse.json({ error: 'leadId and note are required' }, { status: 400 });
    }

    const lead = await prisma.leadEngineItem.findUnique({
      where: { id: leadId },
      select: {
        id: true,
        companyName: true,
        leadCode: true,
        assignedToId: true,
        auditLog: true,
        enrichmentLog: true,
      },
    });

    if (!lead) {
      return NextResponse.json({ error: 'Lead not found' }, { status: 404 });
    }

    if ((session.role === 'SALES' || session.role === 'USER') && lead.assignedToId !== session.employeeId) {
      return NextResponse.json({ error: 'Forbidden: Lead is not assigned to you' }, { status: 403 });
    }

    const nowIso = new Date().toISOString();
    const existingAudit = Array.isArray(lead.auditLog) ? (lead.auditLog as any[]) : [];
    const entry = {
      timestamp: nowIso,
      action: 'CALLER_NOTE',
      changedBy: session.name || session.username || 'Caller',
      userRole: session.role || 'USER',
      note,
    };

    const nextAudit = [entry, ...existingAudit].slice(0, 50);
    const nextEnrichment = [lead.enrichmentLog, `[Note by ${entry.changedBy}]: ${note}`]
      .filter(Boolean)
      .join(' · ');

    const updated = await prisma.leadEngineItem.update({
      where: { id: leadId },
      data: {
        auditLog: nextAudit,
        enrichmentLog: nextEnrichment,
      },
      select: {
        id: true,
        auditLog: true,
        enrichmentLog: true,
      },
    });

    const roleUpper = String(session.role || '').trim().toUpperCase();
    if (roleUpper !== 'SUPER_ADMIN' && roleUpper !== 'MANAGER') {
      sendPushToAdmins(
        'noteReview',
        {
          title: 'Note for Admin Review',
          body: `${lead.companyName} (${entry.changedBy}): ${note.slice(0, 90)}`,
          data: {
            type: 'ADMIN_NOTE_REVIEW',
            leadId: lead.id,
          },
        },
        session.userId
      ).catch(() => {});
    }

    return NextResponse.json({
      success: true,
      lead: updated,
      entry,
    });
  } catch (err: any) {
    console.error('Lead note POST error:', err);
    return NextResponse.json({ error: err?.message || 'Failed to save note' }, { status: 500 });
  }
}
